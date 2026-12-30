from sqlalchemy import Column, Integer, String, Boolean, ForeignKey, DateTime, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.ext.declarative import declarative_base

Base = declarative_base()



class UserRoom(Base):
    __tablename__ = "user_rooms"
    user_id = Column(Integer, ForeignKey("users.id"), primary_key=True)
    room_id = Column(Integer, ForeignKey("rooms.id"), primary_key=True)
    status = Column(String(20), default="pending") # pending, approved, rejected
    can_create_quiz = Column(Boolean, default=False)
    joined_at = Column(DateTime(timezone=True), server_default=func.now())

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(128), unique=True, index=True, nullable=False)
    email = Column(String(256), unique=True, index=True, nullable=False)
    hashed_password = Column(String(256), nullable=False)
    avatar_url = Column(String(512), nullable=True)  # /static/uploads/... veya tam URL
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    rooms = relationship("Room", secondary="user_rooms", back_populates="members")


class Quiz(Base):
    __tablename__ = "quizzes"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(256), nullable=False)
    description = Column(Text)
    author_id = Column(Integer, ForeignKey("users.id"))
    room_id = Column(Integer, ForeignKey("rooms.id"))  # <<< EKLENDİ
    is_featured = Column(Boolean, default=False)
    is_retakeable = Column(Boolean, default=False)  # Tekrar çözülebilir mi?
    scoring_mode = Column(String(20), default="first_score")  # "first_score" ya da "best_score"
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    room = relationship("Room", back_populates="quizzes")
    questions = relationship("Question", back_populates="quiz", cascade="all, delete")



class Question(Base):
    __tablename__ = "questions"
    id = Column(Integer, primary_key=True, index=True)
    quiz_id = Column(Integer, ForeignKey("quizzes.id", ondelete="CASCADE"))
    text = Column(Text, nullable=False)
    image_url = Column(String(512), nullable=True) # URL to uploaded image
    choices = Column(Text)  # JSON encoded list as string (simple)
    correct_choice = Column(Integer)  # index of correct choice
    quiz = relationship("Quiz", back_populates="questions")


class Room(Base):
    __tablename__ = "rooms"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(256), nullable=False)
    code = Column(String(10), unique=True, index=True) # Unique 6-char code
    host_id = Column(Integer, ForeignKey("users.id"))
    is_private = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    quizzes = relationship("Quiz", back_populates="room", cascade="all, delete")
    members = relationship("User", secondary="user_rooms", back_populates="rooms")


class Duel(Base):
    __tablename__ = "duels"
    id = Column(Integer, primary_key=True, index=True)
    room_id = Column(Integer, ForeignKey("rooms.id"))
    quiz_id = Column(Integer, ForeignKey("quizzes.id"))
    started_at = Column(DateTime(timezone=True), server_default=func.now())


class DuelMatch(Base):
    """Biten canli duellolar (oyun sirasindaki durum bellekte tutulur, bkz. routers/duel.py)."""
    __tablename__ = "duel_matches"
    id = Column(Integer, primary_key=True, index=True)
    quiz_id = Column(Integer, ForeignKey("quizzes.id", ondelete="SET NULL"), nullable=True)
    mode = Column(String(16), nullable=False)  # invite | random
    player1_id = Column(Integer, ForeignKey("users.id"), index=True, nullable=False)
    player2_id = Column(Integer, ForeignKey("users.id"), index=True, nullable=False)
    player1_score = Column(Integer, default=0)
    player2_score = Column(Integer, default=0)
    player1_correct = Column(Integer, default=0)
    player2_correct = Column(Integer, default=0)
    question_count = Column(Integer, default=0)
    winner_id = Column(Integer, nullable=True)  # None: berabere
    end_reason = Column(String(16), default="normal")  # normal | forfeit
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Result(Base):
    __tablename__ = "results"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    quiz_id = Column(Integer, ForeignKey("quizzes.id"))
    score = Column(Integer, default=0)
    answers = Column(Text, nullable=True) # JSON encoded answers
    created_at = Column(DateTime(timezone=True), server_default=func.now())



class Report(Base):
    """Kullanici sikayeti (App Store 1.2: kullanici icerigi bildirilebilmeli). Admin panelinden incelenir."""
    __tablename__ = "reports"
    id = Column(Integer, primary_key=True, index=True)
    reporter_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    target_type = Column(String(16), nullable=False)  # room | quiz | user
    target_id = Column(Integer, nullable=False)
    reason = Column(String(64), nullable=False)
    details = Column(Text, nullable=True)
    status = Column(String(16), default="open", index=True)  # open | resolved
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class UserBlock(Base):
    """blocker, blocked'un odalarini, quizlerini ve siralama satirlarini gormez; ikisi duelloda eslesmez."""
    __tablename__ = "user_blocks"
    blocker_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    blocked_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
