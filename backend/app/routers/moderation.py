"""Sikayet, engelleme ve admin moderasyonu.

Kullanici: POST /reports (oda, quiz ya da kullanici bildir), /blocks (engelle, kaldir, listele).
Admin (panelde "Sikayetler"): acik sikayetleri gorur, icerigi siler, hesabi kapatir, sikayeti kapatir.
"""
import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select, delete, func
from sqlalchemy.ext.asyncio import AsyncSession

from app import models
from app.database import get_db
from app.core.security import get_current_user, get_current_admin

router = APIRouter()

TARGETS = ("room", "quiz", "user")


class ReportIn(BaseModel):
    target_type: str
    target_id: int
    reason: str = Field(min_length=1, max_length=64)
    details: Optional[str] = Field(default=None, max_length=500)


async def _target(db: AsyncSession, kind: str, tid: int):
    model = {"room": models.Room, "quiz": models.Quiz, "user": models.User}[kind]
    return (await db.execute(select(model).where(model.id == tid))).scalar_one_or_none()


@router.post("/reports", status_code=201)
async def create_report(payload: ReportIn, db: AsyncSession = Depends(get_db),
                        user: models.User = Depends(get_current_user)):
    if payload.target_type not in TARGETS:
        raise HTTPException(status_code=422, detail="Geçersiz şikayet türü")
    if payload.target_type == "user" and payload.target_id == user.id:
        raise HTTPException(status_code=422, detail="Kendini şikayet edemezsin")
    if not await _target(db, payload.target_type, payload.target_id):
        raise HTTPException(status_code=404, detail="Şikayet edilen içerik bulunamadı")
    dup = await db.execute(select(models.Report.id).where(
        (models.Report.reporter_id == user.id) & (models.Report.target_type == payload.target_type)
        & (models.Report.target_id == payload.target_id) & (models.Report.status == "open")).limit(1))
    if dup.scalar_one_or_none() is None:
        db.add(models.Report(reporter_id=user.id, target_type=payload.target_type, target_id=payload.target_id,
                             reason=payload.reason.strip(), details=(payload.details or "").strip() or None))
        await db.commit()
    return {"status": "received"}


@router.get("/blocks")
async def list_blocks(db: AsyncSession = Depends(get_db), user: models.User = Depends(get_current_user)):
    rows = await db.execute(
        select(models.User).join(models.UserBlock, models.UserBlock.blocked_id == models.User.id)
        .where(models.UserBlock.blocker_id == user.id).order_by(models.UserBlock.created_at.desc()))
    return [{"id": u.id, "username": u.username, "avatar_url": u.avatar_url} for u in rows.scalars().all()]


@router.post("/blocks/{user_id}", status_code=201)
async def block_user(user_id: int, db: AsyncSession = Depends(get_db), user: models.User = Depends(get_current_user)):
    if user_id == user.id:
        raise HTTPException(status_code=422, detail="Kendini engelleyemezsin")
    if not await _target(db, "user", user_id):
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")
    exists = await db.execute(select(models.UserBlock).where(
        (models.UserBlock.blocker_id == user.id) & (models.UserBlock.blocked_id == user_id)))
    if exists.scalar_one_or_none() is None:
        db.add(models.UserBlock(blocker_id=user.id, blocked_id=user_id))
        await db.commit()
    return {"status": "blocked"}


@router.delete("/blocks/{user_id}")
async def unblock_user(user_id: int, db: AsyncSession = Depends(get_db), user: models.User = Depends(get_current_user)):
    await db.execute(delete(models.UserBlock).where(
        (models.UserBlock.blocker_id == user.id) & (models.UserBlock.blocked_id == user_id)))
    await db.commit()
    return {"status": "unblocked"}


# --- admin --------------------------------------------------------------------

async def _summary(db: AsyncSession, kind: str, tid: int) -> dict:
    """Panelde sikayet edilen seyi gostermek icin kisa ozet."""
    t = await _target(db, kind, tid)
    if t is None:
        return {"exists": False, "label": "(silinmiş)"}
    if kind == "user":
        return {"exists": True, "label": t.username, "owner_id": t.id, "owner": t.username,
                "active": t.is_active is not False, "avatar_url": t.avatar_url}
    owner_id = t.host_id if kind == "room" else t.author_id
    owner = (await _target(db, "user", owner_id)) if owner_id else None
    out = {"exists": True, "label": t.name if kind == "room" else t.title, "owner_id": owner_id,
           "owner": owner.username if owner else None, "active": owner is None or owner.is_active is not False}
    if kind == "quiz":
        qs = (await db.execute(select(models.Question).where(models.Question.quiz_id == t.id))).scalars().all()
        out["description"] = t.description
        out["questions"] = [{"text": q.text, "choices": json.loads(q.choices or "[]"), "image_url": q.image_url}
                            for q in qs]
    else:
        titles = (await db.execute(select(models.Quiz.title).where(models.Quiz.room_id == t.id))).scalars().all()
        out["quizzes"] = list(titles)
    return out


@router.get("/admin/reports")
async def admin_reports(status: str = "open", db: AsyncSession = Depends(get_db),
                        admin: models.User = Depends(get_current_admin)):
    rows = (await db.execute(select(models.Report).where(models.Report.status == status)
                             .order_by(models.Report.created_at.desc()).limit(200))).scalars().all()
    out = []
    for r in rows:
        reporter = await _target(db, "user", r.reporter_id) if r.reporter_id else None
        out.append({"id": r.id, "target_type": r.target_type, "target_id": r.target_id, "reason": r.reason,
                    "details": r.details, "status": r.status,
                    "created_at": r.created_at.isoformat() if r.created_at else None,
                    "reporter": reporter.username if reporter else None,
                    "target": await _summary(db, r.target_type, r.target_id)})
    return out


@router.get("/admin/reports/count")
async def admin_report_count(db: AsyncSession = Depends(get_db), admin: models.User = Depends(get_current_admin)):
    n = await db.execute(select(func.count(models.Report.id)).where(models.Report.status == "open"))
    return {"open": n.scalar_one()}


async def _resolve_target(db: AsyncSession, kind: str, tid: int):
    await db.execute(models.Report.__table__.update()
                     .where((models.Report.target_type == kind) & (models.Report.target_id == tid))
                     .values(status="resolved"))


@router.post("/admin/reports/{report_id}/resolve")
async def admin_resolve(report_id: int, db: AsyncSession = Depends(get_db),
                        admin: models.User = Depends(get_current_admin)):
    r = (await db.execute(select(models.Report).where(models.Report.id == report_id))).scalar_one_or_none()
    if not r:
        raise HTTPException(status_code=404, detail="Şikayet bulunamadı")
    r.status = "resolved"
    await db.commit()
    return {"status": "resolved"}


async def _delete_quiz(db: AsyncSession, quiz_id: int):
    await db.execute(delete(models.Result).where(models.Result.quiz_id == quiz_id))
    await db.execute(delete(models.Question).where(models.Question.quiz_id == quiz_id))
    await db.execute(delete(models.Quiz).where(models.Quiz.id == quiz_id))


@router.post("/admin/content/{kind}/{target_id}/delete")
async def admin_delete_content(kind: str, target_id: int, db: AsyncSession = Depends(get_db),
                               admin: models.User = Depends(get_current_admin)):
    if kind not in ("room", "quiz"):
        raise HTTPException(status_code=422, detail="Yalnızca oda ya da quiz silinebilir")
    if not await _target(db, kind, target_id):
        raise HTTPException(status_code=404, detail="Bulunamadı")
    if kind == "quiz":
        await _delete_quiz(db, target_id)
    else:
        quiz_ids = (await db.execute(select(models.Quiz.id).where(models.Quiz.room_id == target_id))).scalars().all()
        for qid in quiz_ids:
            await _delete_quiz(db, qid)
            await _resolve_target(db, "quiz", qid)
        await db.execute(delete(models.UserRoom).where(models.UserRoom.room_id == target_id))
        await db.execute(delete(models.Room).where(models.Room.id == target_id))
    await _resolve_target(db, kind, target_id)
    await db.commit()
    return {"status": "deleted"}


@router.post("/admin/users/{user_id}/ban")
async def admin_ban_user(user_id: int, db: AsyncSession = Depends(get_db),
                         admin: models.User = Depends(get_current_admin)):
    """Hesabi kapatir: giris yapamaz, siralamalarda gorunmez. Icerigi ayrica silinebilir."""
    u = await _target(db, "user", user_id)
    if not u:
        raise HTTPException(status_code=404, detail="Kullanıcı bulunamadı")
    if u.id == admin.id:
        raise HTTPException(status_code=422, detail="Kendi hesabını kapatamazsın")
    u.is_active = False
    await _resolve_target(db, "user", user_id)
    await db.commit()
    return {"status": "banned"}
