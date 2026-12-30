"""Canli duello.

Her kullanici tek bir WebSocket ile baglanir (/api/duel/ws?token=...). Eslesme iki yoldan olur:
- Davet: oyuncu bir quiz secip kod alir, arkadasi kodla katilir (oda quizleri sadece oda uyelerine).
- Rastgele: "Rakip bul"a basan iki kisi eslesir, genel quizlerden biri rastgele secilir.

Oyun sirasindaki durum bellekte tutulur (API tek islemle calisiyor); biten duellolar
duel_matches tablosuna yazilir. Duello sonuclari genel quiz puanini etkilemez.

Istemci -> sunucu: queue | invite{quiz_id} | join{code} | cancel | answer{index, choice} | leave
Sunucu -> istemci: queued | invite_created | matched | countdown | question | opponent_answered |
                   reveal | finished | opponent_disconnected | opponent_reconnected | error
"""
import asyncio
import json
import logging
import os
import random
import secrets
import time
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import models
from app.core.moderation import block_pairs, is_blocked_pair
from app.core.security import get_current_user, is_admin_user, user_from_token
from app.database import AsyncSessionLocal, get_db

logger = logging.getLogger(__name__)
router = APIRouter()

# Sureler testte kisaltilabilsin diye ortam degiskeninden okunur (canlida varsayilanlar)
QUESTION_TIME = float(os.getenv("DUEL_QUESTION_TIME", "15"))  # saniye
REVEAL_TIME = float(os.getenv("DUEL_REVEAL_TIME", "3"))
COUNTDOWN = int(os.getenv("DUEL_COUNTDOWN", "3"))
MAX_QUESTIONS = 10
MIN_QUESTIONS = 3       # rastgele eslesmede secilecek quizin en az soru sayisi
RECONNECT_GRACE = float(os.getenv("DUEL_RECONNECT_GRACE", "15"))  # baglantisi kopan oyuncu bu sure icinde donmezse hukmen kaybeder
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # karisan harfler (O/0, I/1) yok


class Player:
    def __init__(self, user: models.User):
        self.user_id = user.id
        self.username = user.username
        self.avatar_url = user.avatar_url
        self.score = 0
        self.correct = 0
        self.answer: Optional[dict] = None  # o anki sorunun cevabi
        self.connected = True
        self.forfeit_task: Optional[asyncio.Task] = None

    def public(self):
        return {"id": self.user_id, "username": self.username, "avatar_url": self.avatar_url}


class Match:
    def __init__(self, mode: str, quiz: dict, host: Player):
        self.id = secrets.token_hex(6)
        self.mode = mode
        self.quiz = quiz  # {id, title, room_id, questions:[{id,text,choices,correct,image_url}]}
        self.players: List[Player] = [host]
        self.code: Optional[str] = None
        self.state = "waiting"  # waiting | countdown | question | reveal | finished
        self.q_index = -1
        self.q_started = 0.0
        self.all_answered = asyncio.Event()
        self.task: Optional[asyncio.Task] = None

    def player(self, user_id: int) -> Optional[Player]:
        return next((p for p in self.players if p.user_id == user_id), None)

    def opponent(self, user_id: int) -> Optional[Player]:
        return next((p for p in self.players if p.user_id != user_id), None)


class DuelHub:
    def __init__(self):
        self.sockets: Dict[int, WebSocket] = {}
        self.matches: Dict[str, Match] = {}
        self.user_match: Dict[int, str] = {}
        self.invites: Dict[str, str] = {}  # kod -> match id
        self.queue: List[int] = []         # rastgele eslesme bekleyenler
        self.queue_users: Dict[int, models.User] = {}

    async def send(self, user_id: int, msg: dict):
        ws = self.sockets.get(user_id)
        if not ws:
            return
        try:
            await ws.send_text(json.dumps(msg, ensure_ascii=False))
        except Exception:
            pass

    async def send_all(self, match: Match, msg: dict):
        for p in match.players:
            await self.send(p.user_id, msg)

    def match_of(self, user_id: int) -> Optional[Match]:
        mid = self.user_match.get(user_id)
        return self.matches.get(mid) if mid else None

    def new_code(self) -> str:
        while True:
            code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))
            if code not in self.invites:
                return code

    def drop_match(self, match: Match):
        self.matches.pop(match.id, None)
        if match.code:
            self.invites.pop(match.code, None)
        for p in match.players:
            if self.user_match.get(p.user_id) == match.id:
                self.user_match.pop(p.user_id, None)
            if p.forfeit_task:
                p.forfeit_task.cancel()

    def leave_queue(self, user_id: int):
        if user_id in self.queue:
            self.queue.remove(user_id)
        self.queue_users.pop(user_id, None)


hub = DuelHub()


# --- veri yardimcilari -------------------------------------------------------

async def _can_use_quiz(db: AsyncSession, quiz: models.Quiz, user: models.User) -> bool:
    """Genel quizleri herkes, oda quizlerini oda sahibi / onayli uye / admin duelloya acabilir."""
    if quiz.room_id is None or is_admin_user(user):
        return True
    room = (await db.execute(select(models.Room).where(models.Room.id == quiz.room_id))).scalar_one_or_none()
    if room and room.host_id == user.id:
        return True
    ur = (await db.execute(select(models.UserRoom).where(
        (models.UserRoom.room_id == quiz.room_id) & (models.UserRoom.user_id == user.id)))).scalar_one_or_none()
    return bool(ur and ur.status == "approved")


async def _load_quiz(db: AsyncSession, quiz: models.Quiz) -> Optional[dict]:
    rows = (await db.execute(select(models.Question).where(models.Question.quiz_id == quiz.id))).scalars().all()
    questions = []
    for q in rows:
        try:
            choices = json.loads(q.choices) if q.choices else []
        except Exception:
            continue
        if len(choices) < 2 or q.correct_choice is None or not (0 <= q.correct_choice < len(choices)):
            continue
        questions.append({"id": q.id, "text": q.text, "choices": choices,
                          "correct": q.correct_choice, "image_url": q.image_url})
    if not questions:
        return None
    random.shuffle(questions)
    return {"id": quiz.id, "title": quiz.title, "description": quiz.description,
            "room_id": quiz.room_id, "questions": questions[:MAX_QUESTIONS]}


async def _random_global_quiz(db: AsyncSession) -> Optional[dict]:
    counts = (await db.execute(
        select(models.Quiz, func.count(models.Question.id))
        .join(models.Question, models.Question.quiz_id == models.Quiz.id)
        .where(models.Quiz.room_id.is_(None))
        .group_by(models.Quiz.id)
    )).all()
    pool = [qz for qz, n in counts if n >= MIN_QUESTIONS]
    random.shuffle(pool)
    for qz in pool:
        loaded = await _load_quiz(db, qz)
        if loaded:
            return loaded
    return None


async def _save_result(match: Match, winner_id: Optional[int], reason: str):
    p1, p2 = match.players[0], match.players[1]
    try:
        async with AsyncSessionLocal() as db:
            db.add(models.DuelMatch(
                quiz_id=match.quiz["id"], mode=match.mode,
                player1_id=p1.user_id, player2_id=p2.user_id,
                player1_score=p1.score, player2_score=p2.score,
                player1_correct=p1.correct, player2_correct=p2.correct,
                question_count=len(match.quiz["questions"]),
                winner_id=winner_id, end_reason=reason,
            ))
            await db.commit()
    except Exception:
        logger.exception("duello sonucu kaydedilemedi")


# --- oyun akisi --------------------------------------------------------------

def _question_msg(match: Match, user_id: int) -> dict:
    q = match.quiz["questions"][match.q_index]
    remaining = max(0.0, QUESTION_TIME - (time.monotonic() - match.q_started))
    me = match.player(user_id)
    return {"type": "question", "index": match.q_index, "total": len(match.quiz["questions"]),
            "text": q["text"], "choices": q["choices"], "image_url": q["image_url"],
            "time_limit": QUESTION_TIME, "remaining": round(remaining, 1),
            "answered": bool(me and me.answer is not None)}


def _matched_msg(match: Match, user_id: int) -> dict:
    me, opp = match.player(user_id), match.opponent(user_id)
    return {"type": "matched", "match_id": match.id, "mode": match.mode,
            "quiz": {"id": match.quiz["id"], "title": match.quiz["title"],
                     "description": match.quiz.get("description")},
            "total": len(match.quiz["questions"]), "you": me.public(), "opponent": opp.public(),
            "scores": {"you": me.score, "opponent": opp.score}}


async def _run_match(match: Match):
    try:
        match.state = "countdown"
        for p in match.players:
            await hub.send(p.user_id, _matched_msg(match, p.user_id))
        await hub.send_all(match, {"type": "countdown", "seconds": COUNTDOWN})
        await asyncio.sleep(COUNTDOWN)

        for i, q in enumerate(match.quiz["questions"]):
            match.q_index = i
            for p in match.players:
                p.answer = None
            match.all_answered = asyncio.Event()
            match.q_started = time.monotonic()
            match.state = "question"
            for p in match.players:
                await hub.send(p.user_id, _question_msg(match, p.user_id))
            try:
                await asyncio.wait_for(match.all_answered.wait(), QUESTION_TIME + 0.5)
            except asyncio.TimeoutError:
                pass

            match.state = "reveal"
            for p in match.players:
                if p.answer is None:
                    p.answer = {"choice": -1, "correct": False, "gained": 0}
            for p in match.players:
                opp = match.opponent(p.user_id)
                await hub.send(p.user_id, {
                    "type": "reveal", "index": i, "correct_choice": q["correct"],
                    "you": {**p.answer, "score": p.score},
                    "opponent": {**opp.answer, "score": opp.score},
                })
            await asyncio.sleep(REVEAL_TIME)

        await _finish(match, reason="normal")
    except asyncio.CancelledError:
        pass
    except Exception:
        logger.exception("duello akisi hatasi")
        await hub.send_all(match, {"type": "error", "message": "Düello yarıda kaldı."})
        hub.drop_match(match)


async def _finish(match: Match, reason: str, loser_id: Optional[int] = None):
    if match.state == "finished":
        return
    match.state = "finished"
    p1, p2 = match.players
    if loser_id is not None:
        winner_id = p2.user_id if loser_id == p1.user_id else p1.user_id
    elif p1.score != p2.score:
        winner_id = p1.user_id if p1.score > p2.score else p2.user_id
    else:
        winner_id = None
    await _save_result(match, winner_id, reason)
    for p in match.players:
        opp = match.opponent(p.user_id)
        result = "draw" if winner_id is None else ("win" if winner_id == p.user_id else "loss")
        await hub.send(p.user_id, {
            "type": "finished", "result": result, "reason": reason,
            "total": len(match.quiz["questions"]),
            "you": {"score": p.score, "correct": p.correct},
            "opponent": {"score": opp.score, "correct": opp.correct, "username": opp.username},
        })
    current = asyncio.current_task()
    if match.task and match.task is not current:
        match.task.cancel()
    hub.drop_match(match)


async def _start(match: Match):
    match.state = "countdown"
    if match.code:
        hub.invites.pop(match.code, None)
    for p in match.players:
        hub.user_match[p.user_id] = match.id
    match.task = asyncio.create_task(_run_match(match))


async def _forfeit_later(match: Match, user_id: int):
    try:
        await asyncio.sleep(RECONNECT_GRACE)
    except asyncio.CancelledError:
        return
    p = match.player(user_id)
    if p and not p.connected and match.state != "finished":
        opp = match.opponent(user_id)
        if opp and not opp.connected:
            # ikisi de gitti: kayit tutmadan kapat
            match.state = "finished"
            if match.task:
                match.task.cancel()
            hub.drop_match(match)
        else:
            await _finish(match, reason="forfeit", loser_id=user_id)


# --- mesaj isleyicileri ------------------------------------------------------

async def _on_queue(user: models.User):
    if hub.match_of(user.id):
        return await hub.send(user.id, {"type": "error", "message": "Zaten bir düellodasın."})
    hub.leave_queue(user.id)
    candidates = [uid for uid in hub.queue if uid != user.id and uid in hub.sockets]
    if candidates:  # birbirini engelleyenler eslesmez
        async with AsyncSessionLocal() as db:
            pairs = await block_pairs(db, candidates + [user.id])
        candidates = [uid for uid in candidates if frozenset((uid, user.id)) not in pairs]
    other_id = candidates[0] if candidates else None
    if other_id is None:
        hub.queue.append(user.id)
        hub.queue_users[user.id] = user
        return await hub.send(user.id, {"type": "queued"})
    other = hub.queue_users[other_id]
    hub.leave_queue(other_id)
    async with AsyncSessionLocal() as db:
        quiz = await _random_global_quiz(db)
    if not quiz:
        for uid in (user.id, other_id):
            await hub.send(uid, {"type": "error", "message": "Düello için uygun quiz yok."})
        return
    match = Match("random", quiz, Player(other))
    match.players.append(Player(user))
    hub.matches[match.id] = match
    await _start(match)


async def _on_invite(user: models.User, quiz_id):
    if hub.match_of(user.id):
        return await hub.send(user.id, {"type": "error", "message": "Zaten bir düellodasın."})
    hub.leave_queue(user.id)
    async with AsyncSessionLocal() as db:
        quiz = (await db.execute(select(models.Quiz).where(models.Quiz.id == quiz_id))).scalar_one_or_none() \
            if isinstance(quiz_id, int) else None
        if not quiz or not await _can_use_quiz(db, quiz, user):
            return await hub.send(user.id, {"type": "error", "message": "Bu quizle düello açamazsın."})
        loaded = await _load_quiz(db, quiz)
    if not loaded:
        return await hub.send(user.id, {"type": "error", "message": "Bu quizde soru yok."})
    match = Match("invite", loaded, Player(user))
    match.code = hub.new_code()
    hub.matches[match.id] = match
    hub.invites[match.code] = match.id
    hub.user_match[user.id] = match.id
    await hub.send(user.id, {"type": "invite_created", "code": match.code,
                             "quiz": {"id": loaded["id"], "title": loaded["title"]},
                             "total": len(loaded["questions"])})


async def _on_join(user: models.User, code):
    code = str(code or "").strip().upper()
    match = hub.matches.get(hub.invites.get(code, ""))
    if not match or match.state != "waiting":
        return await hub.send(user.id, {"type": "error", "message": "Bu kodla açık bir düello yok."})
    if match.players[0].user_id == user.id:
        return await hub.send(user.id, {"type": "error", "message": "Kendi düellona katılamazsın."})
    if hub.match_of(user.id):
        return await hub.send(user.id, {"type": "error", "message": "Zaten bir düellodasın."})
    async with AsyncSessionLocal() as db:
        if await is_blocked_pair(db, user.id, match.players[0].user_id):
            return await hub.send(user.id, {"type": "error", "message": "Bu kullanıcıyla düello yapamazsın."})
    if match.quiz["room_id"] is not None:
        async with AsyncSessionLocal() as db:
            quiz = (await db.execute(select(models.Quiz).where(models.Quiz.id == match.quiz["id"]))).scalar_one_or_none()
            if not quiz or not await _can_use_quiz(db, quiz, user):
                return await hub.send(user.id, {"type": "error", "message": "Bu düello bir odaya ait; önce odaya katılmalısın."})
    hub.leave_queue(user.id)
    match.players.append(Player(user))
    await _start(match)


async def _on_cancel(user: models.User):
    hub.leave_queue(user.id)
    match = hub.match_of(user.id)
    if match and match.state == "waiting":
        hub.drop_match(match)
    await hub.send(user.id, {"type": "cancelled"})


async def _on_leave(user: models.User):
    match = hub.match_of(user.id)
    if not match:
        return await _on_cancel(user)
    if match.state == "waiting":
        return await _on_cancel(user)
    await _finish(match, reason="forfeit", loser_id=user.id)


async def _on_answer(user: models.User, msg: dict):
    match = hub.match_of(user.id)
    if not match or match.state != "question":
        return
    if msg.get("index") != match.q_index:
        return
    p = match.player(user.id)
    if p.answer is not None:
        return
    q = match.quiz["questions"][match.q_index]
    choice = msg.get("choice")
    if not isinstance(choice, int) or not (0 <= choice < len(q["choices"])):
        return
    elapsed = time.monotonic() - match.q_started
    correct = choice == q["correct"]
    gained = 0
    if correct and elapsed <= QUESTION_TIME + 0.5:
        remaining = max(0.0, QUESTION_TIME - elapsed)
        gained = int(80 + (remaining / QUESTION_TIME) * 20)
        p.correct += 1
    p.score += gained
    p.answer = {"choice": choice, "correct": correct, "gained": gained}
    await hub.send(user.id, {"type": "answer_ack", "index": match.q_index})
    opp = match.opponent(user.id)
    await hub.send(opp.user_id, {"type": "opponent_answered", "index": match.q_index})
    if all(pl.answer is not None for pl in match.players):
        match.all_answered.set()


async def _on_disconnect(user_id: int, ws: WebSocket):
    if hub.sockets.get(user_id) is not ws:
        return  # bu kullanici yeni bir baglantiyla donmus
    hub.sockets.pop(user_id, None)
    hub.leave_queue(user_id)
    match = hub.match_of(user_id)
    if not match:
        return
    if match.state == "waiting":
        hub.drop_match(match)  # davet acan ayrildi: davet kapanir
        return
    p = match.player(user_id)
    p.connected = False
    opp = match.opponent(user_id)
    await hub.send(opp.user_id, {"type": "opponent_disconnected", "grace": RECONNECT_GRACE})
    p.forfeit_task = asyncio.create_task(_forfeit_later(match, user_id))


async def _resume(user: models.User):
    """Baglantisi kopup donen oyuncuya duellonun o anki halini gonderir."""
    match = hub.match_of(user.id)
    if not match or match.state in ("waiting", "finished"):
        return
    p = match.player(user.id)
    p.connected = True
    if p.forfeit_task:
        p.forfeit_task.cancel()
        p.forfeit_task = None
    await hub.send(user.id, _matched_msg(match, user.id))
    if match.state == "question":
        await hub.send(user.id, _question_msg(match, user.id))
    await hub.send(match.opponent(user.id).user_id, {"type": "opponent_reconnected"})


@router.websocket("/ws")
async def duel_ws(websocket: WebSocket):
    async with AsyncSessionLocal() as db:
        user = await user_from_token(websocket.query_params.get("token"), db)
    # Once kabul et: kabulden once kapatmak HTTP 403 olur, uygulama 4401'i hic gormez
    await websocket.accept()
    if not user:
        await websocket.close(code=4401)
        return
    old = hub.sockets.get(user.id)
    hub.sockets[user.id] = websocket
    if old is not None:
        try:
            await old.close(code=4000)
        except Exception:
            pass
    await _resume(user)
    try:
        while True:
            raw = await websocket.receive_text()
            try:
                msg = json.loads(raw)
            except Exception:
                continue
            kind = msg.get("type")
            if kind == "queue":
                await _on_queue(user)
            elif kind == "invite":
                await _on_invite(user, msg.get("quiz_id"))
            elif kind == "join":
                await _on_join(user, msg.get("code"))
            elif kind == "answer":
                await _on_answer(user, msg)
            elif kind == "cancel":
                await _on_cancel(user)
            elif kind == "leave":
                await _on_leave(user)
            elif kind == "ping":
                await hub.send(user.id, {"type": "pong"})
    except WebSocketDisconnect:
        pass
    except Exception:
        logger.exception("duello baglanti hatasi")
    finally:
        await _on_disconnect(user.id, websocket)


# --- REST: istatistik, gecmis, odadaki acik davetler -------------------------

@router.get("/me")
async def my_duels(db: AsyncSession = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    uid = current_user.id
    rows = (await db.execute(
        select(models.DuelMatch)
        .where(or_(models.DuelMatch.player1_id == uid, models.DuelMatch.player2_id == uid))
        .order_by(models.DuelMatch.id.desc())
    )).scalars().all()
    wins = sum(1 for r in rows if r.winner_id == uid)
    draws = sum(1 for r in rows if r.winner_id is None)
    recent = []
    for r in rows[:10]:
        me_first = r.player1_id == uid
        opp_id = r.player2_id if me_first else r.player1_id
        opp = (await db.execute(select(models.User).where(models.User.id == opp_id))).scalar_one_or_none()
        quiz = (await db.execute(select(models.Quiz.title).where(models.Quiz.id == r.quiz_id))).scalar_one_or_none() \
            if r.quiz_id else None
        recent.append({
            "id": r.id,
            "result": "draw" if r.winner_id is None else ("win" if r.winner_id == uid else "loss"),
            "reason": r.end_reason,
            "quiz_title": quiz or "Silinmiş quiz",
            "opponent": opp.username if opp else "?",
            "you": r.player1_score if me_first else r.player2_score,
            "opponent_score": r.player2_score if me_first else r.player1_score,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        })
    return {"played": len(rows), "wins": wins, "draws": draws, "losses": len(rows) - wins - draws,
            "recent": recent}


@router.get("/leaderboard")
async def duel_leaderboard(db: AsyncSession = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    rows = (await db.execute(
        select(models.User.id, models.User.username, models.User.avatar_url, func.count(models.DuelMatch.id))
        .join(models.DuelMatch, models.DuelMatch.winner_id == models.User.id)
        .where(models.User.is_active != False)
        .group_by(models.User.id)
        .order_by(func.count(models.DuelMatch.id).desc())
        .limit(20)
    )).all()
    return [{"id": r[0], "username": r[1], "avatar_url": r[2], "wins": r[3]} for r in rows]


@router.get("/open")
async def open_invites(room_id: int, db: AsyncSession = Depends(get_db),
                       current_user: models.User = Depends(get_current_user)):
    """Bir odadaki bekleyen duello davetleri (uye olmayan goremez)."""
    room = (await db.execute(select(models.Room).where(models.Room.id == room_id))).scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    allowed = is_admin_user(current_user) or room.host_id == current_user.id
    if not allowed:
        ur = (await db.execute(select(models.UserRoom).where(
            (models.UserRoom.room_id == room_id) & (models.UserRoom.user_id == current_user.id)))).scalar_one_or_none()
        allowed = bool(ur and ur.status == "approved")
    if not allowed:
        raise HTTPException(status_code=403, detail="Not a member of this room")
    out = []
    for code, mid in list(hub.invites.items()):
        m = hub.matches.get(mid)
        if m and m.state == "waiting" and m.quiz["room_id"] == room_id:
            host = m.players[0]
            out.append({"code": code, "quiz_title": m.quiz["title"], "quiz_id": m.quiz["id"],
                        "host": host.username, "mine": host.user_id == current_user.id})
    return out
