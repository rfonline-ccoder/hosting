"""
SQLAlchemy models for Game Hosting Panel
"""
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Enum, Text
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
import enum
from database import Base

class UserRole(str, enum.Enum):
    ADMIN = "admin"
    USER = "user"

class ServerStatus(str, enum.Enum):
    STOPPED = "stopped"
    RUNNING = "running"
    STARTING = "starting"
    STOPPING = "stopping"
    ERROR = "error"

class GameType(str, enum.Enum):
    MINECRAFT = "minecraft"
    CS2 = "cs2"
    CUSTOM = "custom"

class InvoiceType(str, enum.Enum):
    DEPOSIT = "deposit"
    CHARGE = "charge"

class InvoiceStatus(str, enum.Enum):
    PENDING = "pending"
    COMPLETED = "completed"
    FAILED = "failed"

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), default=UserRole.USER.value)
    balance = Column(Float, default=0.0)
    is_blocked = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    servers = relationship("Server", back_populates="owner", cascade="all, delete-orphan")
    invoices = relationship("Invoice", back_populates="user", cascade="all, delete-orphan")
    refresh_tokens = relationship("RefreshToken", back_populates="user", cascade="all, delete-orphan")

class Server(Base):
    __tablename__ = "servers"
    
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String(100), nullable=False)
    game_type = Column(String(20), default=GameType.MINECRAFT.value)
    directory_path = Column(String(500), nullable=True)
    port = Column(Integer, nullable=False)
    ram_limit = Column(Integer, default=1024)  # MB
    cpu_limit = Column(Integer, default=100)   # Percentage
    pid = Column(Integer, nullable=True)
    price_per_day = Column(Float, default=10.0)
    status = Column(String(20), default=ServerStatus.STOPPED.value)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    last_started = Column(DateTime, nullable=True)
    
    owner = relationship("User", back_populates="servers")

class Invoice(Base):
    __tablename__ = "invoices"
    
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    server_id = Column(Integer, ForeignKey("servers.id"), nullable=True)
    amount = Column(Float, nullable=False)
    type = Column(String(20), nullable=False)
    status = Column(String(20), default=InvoiceStatus.COMPLETED.value)
    description = Column(String(500), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    user = relationship("User", back_populates="invoices")

class RefreshToken(Base):
    __tablename__ = "refresh_tokens"
    
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    token = Column(String(500), unique=True, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    user = relationship("User", back_populates="refresh_tokens")
