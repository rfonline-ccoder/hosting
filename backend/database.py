"""
Database configuration and session management
Uses SQLite for demo (MySQL schema provided in comments)
"""
import os
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# For production MySQL:
# MYSQL_HOST = os.environ.get('MYSQL_HOST', 'localhost')
# MYSQL_PORT = os.environ.get('MYSQL_PORT', '3306')
# MYSQL_USER = os.environ.get('MYSQL_USER', 'root')
# MYSQL_PASSWORD = os.environ.get('MYSQL_PASSWORD', 'root123')
# MYSQL_DATABASE = os.environ.get('MYSQL_DATABASE', 'game_hosting')
# DATABASE_URL = f"mysql+aiomysql://{MYSQL_USER}:{MYSQL_PASSWORD}@{MYSQL_HOST}:{MYSQL_PORT}/{MYSQL_DATABASE}"

# Using SQLite for demo environment
DATABASE_URL = "sqlite+aiosqlite:///./game_hosting.db"

engine = create_async_engine(
    DATABASE_URL,
    echo=False,
    connect_args={"check_same_thread": False}
)

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False
)

class Base(DeclarativeBase):
    pass

async def get_db():
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()

async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
