"""Icerik filtresi ve engelleme yardimcilari.

App Store 1.2 kullanici iceriginde uc sey ister: uygunsuz icerigi suzme, bildirme ve
kullanici engelleme. Bu dosya suzmeyi (kaba kelime listesi) ve engelleme sorgularini toplar;
bildirme ve engelleme uclari routers/moderation.py'de.
"""
import re
from typing import Iterable, Set

from fastapi import HTTPException
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app import models

# Turkce harfler (ı/i, ş/s, ç/c ...) ayri tutulur: "şık", "sık", "sıkışık" gibi gunluk kelimeler
# kufurle karismasin. Kufurlerin hem Turkce hem ASCII yazilisi listede.
# Kelimenin tamami eslesmeli (kisa olanlar baska kelimelerin icinde gecebilir: "sik" -> "musiki")
_EXACT = {
    "amk", "aq", "amq", "mk", "sik", "sikik", "sikim", "sikem", "sikeyim", "sikerim", "siktim",
    "piç", "pic", "piçi", "pici", "ibne", "amcık", "amcik", "yavşak", "yavsak", "gavat", "kahpe", "göt", "götü",
}
# Kelime bu koklerden biriyle baslarsa (Turkce ekler: "orospunun", "siktirgit")
_PREFIX = (
    "orospu", "orosbu", "siktir", "sikiş", "sikis", "yarrak", "yarağ", "amına", "amina", "amını", "amini",
    "amcığ", "amcig", "pezevenk", "kaltak", "şerefsiz", "serefsiz", "götveren", "gotveren", "götlek",
    "fuck", "motherf", "shit", "bitch", "nigger", "nigga", "cunt", "whore", "slut", "pussy", "porn",
)
_LEET = str.maketrans({"0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s"})


def _words(text: str):
    t = (text or "").replace("İ", "i").replace("I", "ı").lower().translate(_LEET)
    # "s.i.k" ya da "s i k" gibi harf harf yazilanlari birlestir
    t = re.sub(r"\b(\w)[\s.\-_*]+(?=\w\b)", r"\1", t)
    for w in re.findall(r"[a-zçğıöşü]+", t):
        yield re.sub(r"(.)\1{2,}", r"\1", w)  # "siiiik" -> "sik"


def has_profanity(*texts: str) -> bool:
    for text in texts:
        for w in _words(text):
            if w in _EXACT or w.startswith(_PREFIX):
                return True
    return False


def ensure_clean(*texts: str):
    if has_profanity(*texts):
        raise HTTPException(status_code=422, detail="Metinde uygunsuz bir ifade var; lütfen düzelt.")


async def blocked_ids(db: AsyncSession, user_id) -> Set[int]:
    """Kullanicinin engelledigi kisiler (icerikleri ona gosterilmez)."""
    if not user_id:
        return set()
    rows = await db.execute(select(models.UserBlock.blocked_id).where(models.UserBlock.blocker_id == user_id))
    return set(rows.scalars().all())


async def is_blocked_pair(db: AsyncSession, a: int, b: int) -> bool:
    """Iki kisiden biri digerini engellediyse True (duello eslesmesi icin)."""
    row = await db.execute(select(models.UserBlock).where(or_(
        (models.UserBlock.blocker_id == a) & (models.UserBlock.blocked_id == b),
        (models.UserBlock.blocker_id == b) & (models.UserBlock.blocked_id == a),
    )).limit(1))
    return row.scalar_one_or_none() is not None


async def block_pairs(db: AsyncSession, user_ids: Iterable[int]) -> Set[frozenset]:
    ids = list(user_ids)
    if len(ids) < 2:
        return set()
    rows = await db.execute(select(models.UserBlock.blocker_id, models.UserBlock.blocked_id)
                            .where(models.UserBlock.blocker_id.in_(ids) & models.UserBlock.blocked_id.in_(ids)))
    return {frozenset(r) for r in rows.all()}
