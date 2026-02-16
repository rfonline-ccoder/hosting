# Game Hosting Panel - Protocol 7

## Original Problem Statement
Production-ready игровая хостинг-панель для Windows Server с функциями:
- JWT аутентификация (access + refresh tokens)
- RBAC (admin, user)
- Управление игровыми серверами (Minecraft, CS2)
- Mock-биллинг
- Real-time консоль через WebSocket

## Architecture
- **Backend**: FastAPI + SQLAlchemy + SQLite (demo) / MySQL (production)
- **Frontend**: React + Tailwind CSS + Shadcn UI
- **Auth**: JWT with refresh tokens
- **Real-time**: WebSocket for server console

## User Personas
1. **Gamer/Server Admin**: Creates and manages game servers
2. **Admin**: Manages users, servers, billing

## Core Requirements
- [x] User registration and login
- [x] JWT authentication with refresh tokens
- [x] Server CRUD operations
- [x] Server start/stop/restart
- [x] Real-time console (WebSocket)
- [x] Mock billing (balance, deposits)
- [x] Admin panel (users, servers, invoices)
- [x] Daily billing cron job

## What's Been Implemented (Feb 2026)
### Backend
- Full auth module (register, login, refresh, logout)
- Server management with mock process manager
- Billing endpoints with mock payments
- Admin endpoints (users, servers, invoices, stats)
- WebSocket console streaming
- APScheduler for daily billing

### Frontend
- Gaming UI theme "Protocol 7"
- Login/Register pages
- Dashboard with stats
- Server management (create, start/stop, console)
- Billing page with deposit modal
- Admin panel (users, servers, invoices)

## API Endpoints
- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/refresh
- POST /api/auth/logout
- GET /api/users/me
- GET /api/users/dashboard
- GET/POST /api/servers
- GET/PUT/DELETE /api/servers/{id}
- POST /api/servers/{id}/action
- GET /api/servers/{id}/logs
- POST /api/billing/deposit
- GET /api/billing/invoices
- GET /api/admin/stats
- GET /api/admin/users
- PUT /api/admin/users/{id}
- GET /api/admin/servers
- GET /api/admin/invoices
- WS /ws/console/{server_id}

## Mocked Components
- Process Manager (simulates game server processes)
- Payment gateway (mock deposits)

## Demo Credentials
- Admin: admin@gamehost.com / admin123
- New users get $100 starting balance

## Next Tasks (P0/P1/P2)
### P0 (Critical)
- None - MVP complete

### P1 (Important)
- MySQL production setup
- Real process management for Windows
- Actual game server file management
- Backup functionality

### P2 (Nice to have)
- Server file browser
- Multi-game support expansion
- Usage analytics
- Email notifications
