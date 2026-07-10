# Millenia BOS — Phase 1 Full-Stack

## Quick Start

```bash
# 1. Start PostgreSQL
docker compose up -d

# 2. Backend setup
cd server
cp .env.example .env
npm install
npm run migrate
npm run seed
npm run dev

# 3. Frontend (new terminal)
cd ..
npm install
npm run dev
```

- **Frontend:** http://localhost:5173
- **API:** http://localhost:3001
- **Health:** http://localhost:3001/health

## Demo Login

| Email | Role | Password |
|-------|------|----------|
| daniel@millenia.co.ke | Director | demo |
| hod@millenia.co.ke | HOD | demo |
| staff@millenia.co.ke | Staff | demo |

## Architecture

- **Frontend:** React + Vite + Tailwind (existing `src/`)
- **Backend:** Node.js + Express + PostgreSQL (`server/`)
- **Real-time:** Socket.io (payment notifications)
- **Auth:** JWT access + refresh token rotation
- **RBAC:** Row-level scoping by `department_id` and role at query level
- **Audit:** Central `audit_log` on all mutations

## API Modules

| Module | Base Path |
|--------|-----------|
| Auth | `/api/auth` |
| CRM | `/api/leads`, `/api/opportunities`, `/api/quotes`, `/api/customers` |
| Finance | `/api/finance/*`, `/api/invoices`, `/api/payments` |
| ISP Billing | `/api/isp/*` |
| Help Desk | `/api/tickets`, `/api/kb`, `/api/helpdesk` |
| Customer Portal | `/api/portal/*` |

## Scheduled Jobs

- Daily: mark overdue invoices, ISP auto-renewal + STK push
- Hourly: SLA escalation notifications
- Grace period → suspended (configurable via env)

## Build Sequence (per brief)

1. Global tables + auth + RBAC + audit ✅
2. Finance core (multicurrency, GL, invoices, payments) ✅
3. CRM (leads, opportunities, quotes, customers) ✅
4. ISP Billing (M-Pesa callback, auto-renewal) ✅
5. Help Desk (SLA, KB, portal) ✅
