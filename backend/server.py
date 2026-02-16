"""
Game Hosting Panel - Main FastAPI Application
Production-ready game server hosting panel with mock process management
"""
from fastapi import FastAPI, APIRouter, Depends, HTTPException, status, WebSocket, WebSocketDisconnect, Query
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from dotenv import load_dotenv
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, update, delete
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from apscheduler.schedulers.asyncio import AsyncIOScheduler
import os
import logging
import asyncio
import json
from pathlib import Path
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from database import get_db, init_db, AsyncSessionLocal
from models import User, Server, Invoice, RefreshToken, ServerStatus, InvoiceType, InvoiceStatus, GameType
from schemas import (
    UserRegister, UserLogin, TokenResponse, RefreshTokenRequest,
    UserResponse, UserUpdate, BalanceUpdate,
    ServerCreate, ServerResponse, ServerUpdate, ServerAction,
    InvoiceResponse, MockDepositRequest, MockDepositResponse,
    DashboardStats, AdminStats,
    AdminPasswordReset, AdminBalanceAdjust, AdminCreateUser, AdminServerUpdate, UserDetailResponse
)
from auth import (
    hash_password, verify_password, create_access_token, create_refresh_token,
    decode_refresh_token, get_current_user, get_admin_user, require_owner_or_admin
)
from process_manager import process_manager

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Rate limiter
limiter = Limiter(key_func=get_remote_address)

# Scheduler for billing
scheduler = AsyncIOScheduler()

# WebSocket connections manager
class ConnectionManager:
    def __init__(self):
        self.active_connections: dict[int, list[WebSocket]] = {}
    
    async def connect(self, websocket: WebSocket, server_id: int):
        await websocket.accept()
        if server_id not in self.active_connections:
            self.active_connections[server_id] = []
        self.active_connections[server_id].append(websocket)
    
    def disconnect(self, websocket: WebSocket, server_id: int):
        if server_id in self.active_connections:
            try:
                self.active_connections[server_id].remove(websocket)
            except ValueError:
                pass
    
    async def broadcast(self, server_id: int, message: str):
        if server_id in self.active_connections:
            disconnected = []
            for connection in self.active_connections[server_id]:
                try:
                    await connection.send_text(message)
                except:
                    disconnected.append(connection)
            for conn in disconnected:
                self.disconnect(conn, server_id)

ws_manager = ConnectionManager()

# Billing task - charge servers daily
async def daily_billing_task():
    """Charge users for their running servers daily"""
    logger.info("Running daily billing task...")
    async with AsyncSessionLocal() as db:
        try:
            # Get all servers
            result = await db.execute(select(Server))
            servers = result.scalars().all()
            
            for server in servers:
                # Get user
                user_result = await db.execute(select(User).where(User.id == server.user_id))
                user = user_result.scalar_one_or_none()
                
                if not user:
                    continue
                
                # Charge for the server
                if user.balance >= server.price_per_day:
                    user.balance -= server.price_per_day
                    
                    # Create invoice
                    invoice = Invoice(
                        user_id=user.id,
                        server_id=server.id,
                        amount=server.price_per_day,
                        type=InvoiceType.CHARGE.value,
                        status=InvoiceStatus.COMPLETED.value,
                        description=f"Daily charge for server {server.name}"
                    )
                    db.add(invoice)
                    logger.info(f"Charged user {user.id} ${server.price_per_day} for server {server.id}")
                else:
                    # Not enough balance - stop server
                    if server.status == ServerStatus.RUNNING.value:
                        server.status = ServerStatus.STOPPED.value
                        server.pid = None
                        await process_manager.stop_server(server.id)
                        logger.info(f"Stopped server {server.id} due to insufficient balance")
            
            await db.commit()
            logger.info("Daily billing task completed")
        except Exception as e:
            logger.error(f"Error in billing task: {e}")
            await db.rollback()

# Seed admin user
async def seed_admin():
    """Create default admin user if not exists"""
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(User).where(User.email == "admin@gamehost.com"))
        existing = result.scalar_one_or_none()
        
        if not existing:
            admin = User(
                email="admin@gamehost.com",
                password_hash=hash_password("admin123"),
                role="admin",
                balance=1000.0
            )
            db.add(admin)
            await db.commit()
            logger.info("Admin user created: admin@gamehost.com / admin123")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("Starting Game Hosting Panel...")
    await init_db()
    await seed_admin()
    
    # Start scheduler for billing (runs every 24 hours)
    scheduler.add_job(daily_billing_task, 'interval', hours=24, id='daily_billing')
    scheduler.start()
    
    yield
    
    # Shutdown
    scheduler.shutdown()
    logger.info("Game Hosting Panel shutdown")

app = FastAPI(
    title="Game Hosting Panel",
    description="Production-ready game server hosting panel",
    version="1.0.0",
    lifespan=lifespan
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API Router
api_router = APIRouter(prefix="/api")

# ==================== AUTH ENDPOINTS ====================

@api_router.post("/auth/register", response_model=TokenResponse, tags=["Auth"])
async def register(user_data: UserRegister, db: AsyncSession = Depends(get_db)):
    """Register a new user"""
    # Check if email exists
    result = await db.execute(select(User).where(User.email == user_data.email))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user = User(
        email=user_data.email,
        password_hash=hash_password(user_data.password),
        role="user",
        balance=100.0  # Starting bonus
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    
    # Generate tokens
    access_token = create_access_token({"sub": str(user.id)})
    refresh_token, expires = create_refresh_token({"sub": str(user.id)})
    
    # Store refresh token
    token_record = RefreshToken(
        user_id=user.id,
        token=refresh_token,
        expires_at=expires
    )
    db.add(token_record)
    await db.commit()
    
    return TokenResponse(access_token=access_token, refresh_token=refresh_token)

@api_router.post("/auth/login", response_model=TokenResponse, tags=["Auth"])
async def login(user_data: UserLogin, db: AsyncSession = Depends(get_db)):
    """Login and get tokens"""
    result = await db.execute(select(User).where(User.email == user_data.email))
    user = result.scalar_one_or_none()
    
    if not user or not verify_password(user_data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if user.is_blocked:
        raise HTTPException(status_code=403, detail="Account is blocked")
    
    # Generate tokens
    access_token = create_access_token({"sub": str(user.id)})
    refresh_token, expires = create_refresh_token({"sub": str(user.id)})
    
    # Store refresh token
    token_record = RefreshToken(
        user_id=user.id,
        token=refresh_token,
        expires_at=expires
    )
    db.add(token_record)
    await db.commit()
    
    return TokenResponse(access_token=access_token, refresh_token=refresh_token)

@api_router.post("/auth/refresh", response_model=TokenResponse, tags=["Auth"])
async def refresh_token(data: RefreshTokenRequest, db: AsyncSession = Depends(get_db)):
    """Refresh access token"""
    payload = decode_refresh_token(data.refresh_token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    
    # Check if token exists in DB
    result = await db.execute(
        select(RefreshToken).where(RefreshToken.token == data.refresh_token)
    )
    token_record = result.scalar_one_or_none()
    
    if not token_record or token_record.expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Refresh token expired or revoked")
    
    user_id = payload.get("sub")
    
    # Delete old token
    await db.delete(token_record)
    
    # Generate new tokens
    access_token = create_access_token({"sub": user_id})
    new_refresh, expires = create_refresh_token({"sub": user_id})
    
    # Store new refresh token
    new_token_record = RefreshToken(
        user_id=int(user_id),
        token=new_refresh,
        expires_at=expires
    )
    db.add(new_token_record)
    await db.commit()
    
    return TokenResponse(access_token=access_token, refresh_token=new_refresh)

@api_router.post("/auth/logout", tags=["Auth"])
async def logout(
    data: RefreshTokenRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Logout and revoke refresh token"""
    await db.execute(
        delete(RefreshToken).where(RefreshToken.token == data.refresh_token)
    )
    await db.commit()
    return {"message": "Logged out successfully"}

# ==================== USER ENDPOINTS ====================

@api_router.get("/users/me", response_model=UserResponse, tags=["Users"])
async def get_current_user_info(current_user: User = Depends(get_current_user)):
    """Get current user profile"""
    return current_user

@api_router.get("/users/dashboard", response_model=DashboardStats, tags=["Users"])
async def get_dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get dashboard statistics for current user"""
    # Count servers
    total_result = await db.execute(
        select(func.count(Server.id)).where(Server.user_id == current_user.id)
    )
    total_servers = total_result.scalar() or 0
    
    running_result = await db.execute(
        select(func.count(Server.id)).where(
            Server.user_id == current_user.id,
            Server.status == ServerStatus.RUNNING.value
        )
    )
    running_servers = running_result.scalar() or 0
    
    # Total spent
    spent_result = await db.execute(
        select(func.sum(Invoice.amount)).where(
            Invoice.user_id == current_user.id,
            Invoice.type == InvoiceType.CHARGE.value
        )
    )
    total_spent = spent_result.scalar() or 0.0
    
    return DashboardStats(
        total_servers=total_servers,
        running_servers=running_servers,
        stopped_servers=total_servers - running_servers,
        total_balance=current_user.balance,
        total_spent=total_spent
    )

# ==================== SERVER ENDPOINTS ====================

@api_router.get("/servers", response_model=List[ServerResponse], tags=["Servers"])
async def list_servers(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """List user's servers"""
    result = await db.execute(
        select(Server).where(Server.user_id == current_user.id).order_by(Server.created_at.desc())
    )
    return result.scalars().all()

@api_router.post("/servers", response_model=ServerResponse, tags=["Servers"])
async def create_server(
    server_data: ServerCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Create a new game server"""
    # Check if port is already in use
    port_check = await db.execute(
        select(Server).where(Server.port == server_data.port)
    )
    if port_check.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Port already in use")
    
    # Calculate price based on RAM
    price_per_day = (server_data.ram_limit / 1024) * 5.0  # $5 per GB per day
    
    server = Server(
        user_id=current_user.id,
        name=server_data.name,
        game_type=server_data.game_type.value,
        port=server_data.port,
        ram_limit=server_data.ram_limit,
        cpu_limit=server_data.cpu_limit,
        price_per_day=price_per_day,
        directory_path=f"/app/uploads/servers/{current_user.id}/{server_data.name}"
    )
    db.add(server)
    await db.commit()
    await db.refresh(server)
    
    return server

@api_router.get("/servers/{server_id}", response_model=ServerResponse, tags=["Servers"])
async def get_server(
    server_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get server details"""
    result = await db.execute(select(Server).where(Server.id == server_id))
    server = result.scalar_one_or_none()
    
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")
    
    require_owner_or_admin(server.user_id, current_user)
    return server

@api_router.put("/servers/{server_id}", response_model=ServerResponse, tags=["Servers"])
async def update_server(
    server_id: int,
    server_data: ServerUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Update server settings"""
    result = await db.execute(select(Server).where(Server.id == server_id))
    server = result.scalar_one_or_none()
    
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")
    
    require_owner_or_admin(server.user_id, current_user)
    
    if server_data.name:
        server.name = server_data.name
    if server_data.ram_limit:
        server.ram_limit = server_data.ram_limit
        server.price_per_day = (server_data.ram_limit / 1024) * 5.0
    if server_data.cpu_limit:
        server.cpu_limit = server_data.cpu_limit
    
    await db.commit()
    await db.refresh(server)
    return server

@api_router.delete("/servers/{server_id}", tags=["Servers"])
async def delete_server(
    server_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Delete a server"""
    result = await db.execute(select(Server).where(Server.id == server_id))
    server = result.scalar_one_or_none()
    
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")
    
    require_owner_or_admin(server.user_id, current_user)
    
    # Stop if running
    if process_manager.is_running(server_id):
        await process_manager.stop_server(server_id)
    
    await db.delete(server)
    await db.commit()
    return {"message": "Server deleted"}

@api_router.post("/servers/{server_id}/action", response_model=ServerResponse, tags=["Servers"])
async def server_action(
    server_id: int,
    action: ServerAction,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Start, stop, or restart a server"""
    result = await db.execute(select(Server).where(Server.id == server_id))
    server = result.scalar_one_or_none()
    
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")
    
    require_owner_or_admin(server.user_id, current_user)
    
    # Check balance for start
    if action.action == "start" and current_user.balance < server.price_per_day:
        raise HTTPException(status_code=400, detail="Insufficient balance")
    
    if action.action == "start":
        if server.status == ServerStatus.RUNNING.value:
            raise HTTPException(status_code=400, detail="Server is already running")
        
        server.status = ServerStatus.STARTING.value
        await db.commit()
        
        pid = await process_manager.start_server(
            server.id, server.game_type, server.port, server.ram_limit
        )
        
        server.status = ServerStatus.RUNNING.value
        server.pid = pid
        server.last_started = datetime.now(timezone.utc)
        
        # Start mock activity generator
        asyncio.create_task(process_manager.generate_mock_activity(server.id))
        
    elif action.action == "stop":
        if server.status != ServerStatus.RUNNING.value:
            raise HTTPException(status_code=400, detail="Server is not running")
        
        server.status = ServerStatus.STOPPING.value
        await db.commit()
        
        await process_manager.stop_server(server.id)
        
        server.status = ServerStatus.STOPPED.value
        server.pid = None
        
    elif action.action == "restart":
        server.status = ServerStatus.STARTING.value
        await db.commit()
        
        pid = await process_manager.restart_server(
            server.id, server.game_type, server.port, server.ram_limit
        )
        
        server.status = ServerStatus.RUNNING.value
        server.pid = pid
        server.last_started = datetime.now(timezone.utc)
        
        asyncio.create_task(process_manager.generate_mock_activity(server.id))
    
    await db.commit()
    await db.refresh(server)
    return server

@api_router.get("/servers/{server_id}/logs", tags=["Servers"])
async def get_server_logs(
    server_id: int,
    limit: int = Query(default=100, le=500),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get server logs"""
    result = await db.execute(select(Server).where(Server.id == server_id))
    server = result.scalar_one_or_none()
    
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")
    
    require_owner_or_admin(server.user_id, current_user)
    
    logs = process_manager.get_logs(server_id, limit)
    return {"logs": logs}

# ==================== BILLING ENDPOINTS ====================

@api_router.post("/billing/deposit", response_model=MockDepositResponse, tags=["Billing"])
async def mock_deposit(
    deposit: MockDepositRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Mock payment - add balance"""
    # Simulate payment processing
    current_user.balance += deposit.amount
    
    # Create invoice
    invoice = Invoice(
        user_id=current_user.id,
        amount=deposit.amount,
        type=InvoiceType.DEPOSIT.value,
        status=InvoiceStatus.COMPLETED.value,
        description=f"Deposit via card ending in {deposit.card_number[-4:]}"
    )
    db.add(invoice)
    await db.commit()
    await db.refresh(invoice)
    
    return MockDepositResponse(
        success=True,
        message="Deposit successful",
        new_balance=current_user.balance,
        invoice_id=invoice.id
    )

@api_router.get("/billing/invoices", response_model=List[InvoiceResponse], tags=["Billing"])
async def list_invoices(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """List user's invoices"""
    result = await db.execute(
        select(Invoice).where(Invoice.user_id == current_user.id).order_by(Invoice.created_at.desc())
    )
    return result.scalars().all()

# ==================== ADMIN ENDPOINTS ====================

@api_router.get("/admin/stats", response_model=AdminStats, tags=["Admin"])
async def admin_stats(
    current_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """Get admin statistics"""
    users_count = await db.execute(select(func.count(User.id)))
    servers_count = await db.execute(select(func.count(Server.id)))
    revenue = await db.execute(
        select(func.sum(Invoice.amount)).where(Invoice.type == InvoiceType.DEPOSIT.value)
    )
    active_users = await db.execute(
        select(func.count(User.id)).where(User.is_blocked == False)
    )
    
    return AdminStats(
        total_users=users_count.scalar() or 0,
        total_servers=servers_count.scalar() or 0,
        total_revenue=revenue.scalar() or 0.0,
        active_users=active_users.scalar() or 0
    )

@api_router.get("/admin/users", response_model=List[UserResponse], tags=["Admin"])
async def admin_list_users(
    current_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """List all users (admin only)"""
    result = await db.execute(select(User).order_by(User.created_at.desc()))
    return result.scalars().all()

@api_router.put("/admin/users/{user_id}", response_model=UserResponse, tags=["Admin"])
async def admin_update_user(
    user_id: int,
    user_data: UserUpdate,
    current_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """Update user (admin only)"""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if user_data.email:
        user.email = user_data.email
    if user_data.role:
        user.role = user_data.role.value
    if user_data.balance is not None:
        user.balance = user_data.balance
    if user_data.is_blocked is not None:
        user.is_blocked = user_data.is_blocked
    
    await db.commit()
    await db.refresh(user)
    return user

@api_router.get("/admin/servers", response_model=List[ServerResponse], tags=["Admin"])
async def admin_list_servers(
    current_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """List all servers (admin only)"""
    result = await db.execute(select(Server).order_by(Server.created_at.desc()))
    return result.scalars().all()

@api_router.get("/admin/invoices", response_model=List[InvoiceResponse], tags=["Admin"])
async def admin_list_invoices(
    current_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """List all invoices (admin only)"""
    result = await db.execute(select(Invoice).order_by(Invoice.created_at.desc()))
    return result.scalars().all()

# ==================== EXTENDED ADMIN ENDPOINTS ====================

@api_router.get("/admin/users/{user_id}", response_model=UserDetailResponse, tags=["Admin"])
async def admin_get_user_detail(
    user_id: int,
    current_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """Get detailed user info (admin only)"""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Get servers count
    servers_result = await db.execute(
        select(func.count(Server.id)).where(Server.user_id == user_id)
    )
    servers_count = servers_result.scalar() or 0
    
    # Get total spent
    spent_result = await db.execute(
        select(func.sum(Invoice.amount)).where(
            Invoice.user_id == user_id,
            Invoice.type.in_(["charge", "admin_debit"])
        )
    )
    total_spent = spent_result.scalar() or 0.0
    
    # Get total deposited
    deposited_result = await db.execute(
        select(func.sum(Invoice.amount)).where(
            Invoice.user_id == user_id,
            Invoice.type.in_(["deposit", "admin_credit"])
        )
    )
    total_deposited = deposited_result.scalar() or 0.0
    
    return UserDetailResponse(
        id=user.id,
        email=user.email,
        role=user.role,
        balance=user.balance,
        is_blocked=user.is_blocked,
        created_at=user.created_at,
        servers_count=servers_count,
        total_spent=total_spent,
        total_deposited=total_deposited
    )

@api_router.post("/admin/users", response_model=UserResponse, tags=["Admin"])
async def admin_create_user(
    user_data: AdminCreateUser,
    current_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """Create new user (admin only)"""
    # Check if email exists
    result = await db.execute(select(User).where(User.email == user_data.email))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user = User(
        email=user_data.email,
        password_hash=hash_password(user_data.password),
        role=user_data.role.value,
        balance=user_data.balance
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    
    logger.info(f"Admin {current_user.email} created user {user.email}")
    return user

@api_router.delete("/admin/users/{user_id}", tags=["Admin"])
async def admin_delete_user(
    user_id: int,
    current_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """Delete user and all their servers (admin only)"""
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Stop all user's running servers
    servers_result = await db.execute(select(Server).where(Server.user_id == user_id))
    servers = servers_result.scalars().all()
    
    for server in servers:
        if process_manager.is_running(server.id):
            await process_manager.stop_server(server.id)
    
    await db.delete(user)
    await db.commit()
    
    logger.info(f"Admin {current_user.email} deleted user {user.email}")
    return {"message": f"User {user.email} deleted successfully"}

@api_router.post("/admin/users/{user_id}/reset-password", tags=["Admin"])
async def admin_reset_password(
    user_id: int,
    data: AdminPasswordReset,
    current_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """Reset user password (admin only)"""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user.password_hash = hash_password(data.new_password)
    
    # Revoke all refresh tokens
    await db.execute(delete(RefreshToken).where(RefreshToken.user_id == user_id))
    
    await db.commit()
    
    logger.info(f"Admin {current_user.email} reset password for {user.email}")
    return {"message": f"Password reset for {user.email}"}

@api_router.post("/admin/users/{user_id}/adjust-balance", response_model=UserResponse, tags=["Admin"])
async def admin_adjust_balance(
    user_id: int,
    data: AdminBalanceAdjust,
    current_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """Adjust user balance (admin only)"""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    old_balance = user.balance
    user.balance += data.amount
    
    # Prevent negative balance
    if user.balance < 0:
        user.balance = 0
    
    # Create invoice record
    invoice_type = "admin_credit" if data.amount > 0 else "admin_debit"
    invoice = Invoice(
        user_id=user.id,
        amount=abs(data.amount),
        type=invoice_type,
        status="completed",
        description=f"Admin adjustment: {data.reason} (by {current_user.email})"
    )
    db.add(invoice)
    
    await db.commit()
    await db.refresh(user)
    
    logger.info(f"Admin {current_user.email} adjusted balance for {user.email}: {old_balance} -> {user.balance} ({data.reason})")
    return user

@api_router.post("/admin/users/{user_id}/toggle-role", response_model=UserResponse, tags=["Admin"])
async def admin_toggle_role(
    user_id: int,
    current_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """Toggle user role between admin and user (admin only)"""
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot change your own role")
    
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user.role = "user" if user.role == "admin" else "admin"
    
    await db.commit()
    await db.refresh(user)
    
    logger.info(f"Admin {current_user.email} changed role for {user.email} to {user.role}")
    return user

@api_router.put("/admin/servers/{server_id}", response_model=ServerResponse, tags=["Admin"])
async def admin_update_server(
    server_id: int,
    data: AdminServerUpdate,
    current_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """Update any server (admin only)"""
    result = await db.execute(select(Server).where(Server.id == server_id))
    server = result.scalar_one_or_none()
    
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")
    
    if data.name:
        server.name = data.name
    if data.ram_limit:
        server.ram_limit = data.ram_limit
    if data.cpu_limit:
        server.cpu_limit = data.cpu_limit
    if data.price_per_day is not None:
        server.price_per_day = data.price_per_day
    if data.user_id:
        # Verify new owner exists
        user_result = await db.execute(select(User).where(User.id == data.user_id))
        if not user_result.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="New owner not found")
        server.user_id = data.user_id
    
    await db.commit()
    await db.refresh(server)
    
    logger.info(f"Admin {current_user.email} updated server {server.id}")
    return server

@api_router.delete("/admin/servers/{server_id}", tags=["Admin"])
async def admin_delete_server(
    server_id: int,
    current_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """Delete any server (admin only)"""
    result = await db.execute(select(Server).where(Server.id == server_id))
    server = result.scalar_one_or_none()
    
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")
    
    # Stop if running
    if process_manager.is_running(server_id):
        await process_manager.stop_server(server_id)
    
    await db.delete(server)
    await db.commit()
    
    logger.info(f"Admin {current_user.email} deleted server {server_id}")
    return {"message": "Server deleted"}

@api_router.post("/admin/servers/{server_id}/action", response_model=ServerResponse, tags=["Admin"])
async def admin_server_action(
    server_id: int,
    action: ServerAction,
    current_user: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """Control any server (admin only) - bypasses balance check"""
    result = await db.execute(select(Server).where(Server.id == server_id))
    server = result.scalar_one_or_none()
    
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")
    
    if action.action == "start":
        if server.status == ServerStatus.RUNNING.value:
            raise HTTPException(status_code=400, detail="Server is already running")
        
        server.status = ServerStatus.STARTING.value
        await db.commit()
        
        pid = await process_manager.start_server(
            server.id, server.game_type, server.port, server.ram_limit
        )
        
        server.status = ServerStatus.RUNNING.value
        server.pid = pid
        server.last_started = datetime.now(timezone.utc)
        
        asyncio.create_task(process_manager.generate_mock_activity(server.id))
        
    elif action.action == "stop":
        if server.status != ServerStatus.RUNNING.value:
            raise HTTPException(status_code=400, detail="Server is not running")
        
        server.status = ServerStatus.STOPPING.value
        await db.commit()
        
        await process_manager.stop_server(server.id)
        
        server.status = ServerStatus.STOPPED.value
        server.pid = None
        
    elif action.action == "restart":
        server.status = ServerStatus.STARTING.value
        await db.commit()
        
        pid = await process_manager.restart_server(
            server.id, server.game_type, server.port, server.ram_limit
        )
        
        server.status = ServerStatus.RUNNING.value
        server.pid = pid
        server.last_started = datetime.now(timezone.utc)
        
        asyncio.create_task(process_manager.generate_mock_activity(server.id))
    
    await db.commit()
    await db.refresh(server)
    
    logger.info(f"Admin {current_user.email} {action.action}ed server {server_id}")
    return server

# ==================== WEBSOCKET ENDPOINTS ====================

@app.websocket("/ws/console/{server_id}")
async def websocket_console(
    websocket: WebSocket,
    server_id: int,
    token: str = Query(...)
):
    """WebSocket endpoint for real-time server console"""
    from auth import decode_access_token
    
    # Verify token
    payload = decode_access_token(token)
    if not payload:
        await websocket.close(code=4001)
        return
    
    user_id = int(payload.get("sub"))
    
    # Verify server ownership
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(Server).where(Server.id == server_id))
        server = result.scalar_one_or_none()
        
        if not server:
            await websocket.close(code=4004)
            return
        
        # Check if user owns server or is admin
        user_result = await db.execute(select(User).where(User.id == user_id))
        user = user_result.scalar_one_or_none()
        
        if not user or (server.user_id != user_id and user.role != "admin"):
            await websocket.close(code=4003)
            return
    
    await ws_manager.connect(websocket, server_id)
    
    # Set up log callback
    async def log_callback(logs):
        for log in logs:
            await ws_manager.broadcast(server_id, json.dumps({"type": "log", "data": log}))
    
    process_manager.subscribe_logs(server_id, log_callback)
    
    try:
        # Send existing logs
        existing_logs = process_manager.get_logs(server_id, 50)
        for log in existing_logs:
            await websocket.send_text(json.dumps({"type": "log", "data": log}))
        
        while True:
            data = await websocket.receive_text()
            # Could handle commands here if needed
            logger.info(f"Received from client: {data}")
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket, server_id)
        process_manager.unsubscribe_logs(server_id, log_callback)

# Health check
@api_router.get("/health", tags=["Health"])
async def health_check():
    return {"status": "healthy", "service": "game-hosting-panel"}

# Include router
app.include_router(api_router)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
