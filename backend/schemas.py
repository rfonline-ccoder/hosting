"""
Pydantic schemas for request/response validation
"""
from pydantic import BaseModel, EmailStr, Field, ConfigDict
from typing import Optional, List
from datetime import datetime
from enum import Enum

# Enums
class UserRole(str, Enum):
    ADMIN = "admin"
    USER = "user"

class ServerStatus(str, Enum):
    STOPPED = "stopped"
    RUNNING = "running"
    STARTING = "starting"
    STOPPING = "stopping"
    ERROR = "error"

class GameType(str, Enum):
    MINECRAFT = "minecraft"
    CS2 = "cs2"
    CUSTOM = "custom"

class InvoiceType(str, Enum):
    DEPOSIT = "deposit"
    CHARGE = "charge"
    ADMIN_CREDIT = "admin_credit"
    ADMIN_DEBIT = "admin_debit"

# Auth Schemas
class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=100)

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"

class RefreshTokenRequest(BaseModel):
    refresh_token: str

# User Schemas
class UserBase(BaseModel):
    email: EmailStr
    role: UserRole = UserRole.USER
    balance: float = 0.0
    is_blocked: bool = False

class UserCreate(UserBase):
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    email: str
    role: str
    balance: float
    is_blocked: bool
    created_at: datetime

class UserUpdate(BaseModel):
    email: Optional[EmailStr] = None
    role: Optional[UserRole] = None
    balance: Optional[float] = None
    is_blocked: Optional[bool] = None

# Admin User Management Schemas
class AdminPasswordReset(BaseModel):
    new_password: str = Field(min_length=6, max_length=100)

class AdminBalanceAdjust(BaseModel):
    amount: float = Field(description="Amount to add (positive) or subtract (negative)")
    reason: str = Field(min_length=1, max_length=500)

class AdminCreateUser(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=100)
    role: UserRole = UserRole.USER
    balance: float = Field(default=0.0)

class AdminServerUpdate(BaseModel):
    name: Optional[str] = None
    ram_limit: Optional[int] = None
    cpu_limit: Optional[int] = None
    price_per_day: Optional[float] = None
    user_id: Optional[int] = None

class UserDetailResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    email: str
    role: str
    balance: float
    is_blocked: bool
    created_at: datetime
    servers_count: int = 0
    total_spent: float = 0.0
    total_deposited: float = 0.0

class BalanceUpdate(BaseModel):
    amount: float = Field(gt=0, description="Amount to add to balance")

# Server Schemas
class ServerCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    game_type: GameType = GameType.MINECRAFT
    port: int = Field(ge=10000, le=65535)
    ram_limit: int = Field(ge=512, le=16384, default=1024)
    cpu_limit: int = Field(ge=10, le=100, default=100)

class ServerResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    user_id: int
    name: str
    game_type: str
    directory_path: Optional[str]
    port: int
    ram_limit: int
    cpu_limit: int
    pid: Optional[int]
    price_per_day: float
    status: str
    created_at: datetime
    last_started: Optional[datetime]

class ServerUpdate(BaseModel):
    name: Optional[str] = None
    ram_limit: Optional[int] = None
    cpu_limit: Optional[int] = None

class ServerAction(BaseModel):
    action: str = Field(pattern="^(start|stop|restart)$")

# Invoice Schemas
class InvoiceCreate(BaseModel):
    amount: float
    type: InvoiceType
    description: Optional[str] = None

class InvoiceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    id: int
    user_id: int
    server_id: Optional[int]
    amount: float
    type: str
    status: str
    description: Optional[str]
    created_at: datetime

# Mock Payment
class MockDepositRequest(BaseModel):
    amount: float = Field(gt=0, le=10000, description="Amount to deposit")
    card_number: str = Field(pattern="^[0-9]{16}$", description="Mock card number (16 digits)")

class MockDepositResponse(BaseModel):
    success: bool
    message: str
    new_balance: float
    invoice_id: int

# Stats
class DashboardStats(BaseModel):
    total_servers: int
    running_servers: int
    stopped_servers: int
    total_balance: float
    total_spent: float

class AdminStats(BaseModel):
    total_users: int
    total_servers: int
    total_revenue: float
    active_users: int
