# Service Request Management System

A full-stack web application where registered users create and track service requests, and administrators manage, search and resolve them.

Built for the **VisionRoot (Pvt) Ltd – Software Engineering Intern Technical Assignment**.

**Objectives**
- Let users raise service requests and follow them until they are resolved.
- Give administrators one place to find, prioritise and resolve every request.
- Enforce the status workflow and access rules on the **backend**, so the API stays safe even without the UI.
- Keep the code easy to maintain and well tested, and the project quick to run (one `docker compose up`).

| | |
|---|---|
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| **Backend** | Node.js 22, Express 5, TypeScript, Zod validation |
| **Database** | PostgreSQL 16 with Prisma ORM (migrations + seed) |
| **Auth** | JWT (Bearer tokens), bcrypt password hashing, role-based access control, token revocation on logout |
| **Testing** | Backend: Vitest + Supertest against a real PostgreSQL database · Frontend: Vitest + React Testing Library |
| **API docs** | OpenAPI 3 / Swagger UI at `/api/docs` |
| **Extras** | File attachments (Multer), email notifications (Nodemailer + Mailpit), dashboard charts, dark mode |
| **DevOps** | Docker Compose, GitHub Actions CI |

---

## Submission checklist (assignment section 17)

| # | Item | Where |
|---|---|---|
| 1 | Repository name | `visionroot-software-engineering-assignment` |
| 2 | Git repository URL | https://github.com/SithumManusha/visionroot-software-engineering-assignment |
| 3 | Drive URL (demo video) | Sent in the submission email |
| 4 | Complete source code | [`backend/`](backend), [`frontend/`](frontend) |
| 5 | README.md | This file |
| 6 | `.env.example` | [`backend/.env.example`](backend/.env.example), [`frontend/.env.example`](frontend/.env.example), [root `.env.example`](.env.example) (Docker) |
| 7 | Database schema documentation | [`docs/DATABASE.md`](docs/DATABASE.md) · [`schema.prisma`](backend/prisma/schema.prisma) · [migrations](backend/prisma/migrations) |
| 8 | API documentation / Postman collection | Swagger UI at `/api/docs` · [Postman collection](docs/postman/SRMS.postman_collection.json) + [environment](docs/postman/SRMS.postman_environment.json) |
| 9 | Automated tests | [`backend/tests/`](backend/tests) (79) · [`frontend/tests/`](frontend/tests) (23) · [CI](.github/workflows/ci.yml) |
| 10 | Setup / run instructions | [Quick start](#2-quick-start) |

## Contents

1. [Features](#1-features)
2. [Quick start](#2-quick-start)
3. [Demo accounts](#3-demo-accounts)
4. [Architecture](#4-architecture)
5. [Database design](#5-database-design)
6. [Business rules](#6-business-rules)
7. [Authentication and authorization](#7-authentication-and-authorization)
8. [API reference](#8-api-reference)
9. [Testing](#9-testing)
10. [Environment variables](#10-environment-variables)
11. [Technology choices](#11-technology-choices)
12. [Assumptions](#12-assumptions)
13. [Known limitations and future improvements](#13-known-limitations-and-future-improvements)

---

## 1. Features

**User**
- Register, log in and log out securely
- Create service requests (title, description, category, priority)
- See only their own requests, with search, filters, sorting and pagination
- View request details and the full status history
- Edit a request while it is `PENDING`
- Cancel a request while it is `PENDING`
- Attach files (PNG, JPG, WEBP, PDF, TXT – up to 5 files, 5 MB each) and download them
- Receive an **email** when an admin changes the status of their request

**Admin**
- Dashboard of **all** requests with counts and **charts** by status, category and priority
- Search (title + description), filter by status / category / priority, sort by any column, paginate
- Change request status following the workflow rules (with a confirmation step)
- Manage users: list, search, filter by role, promote/demote, enable/disable accounts

**Quality**
- Server-side validation of every input, with clear field-level error messages
- Consistent JSON error format and correct HTTP status codes
- Responsive UI (desktop table / mobile cards), loading, empty, error and success states, toast notifications
- **Dark mode** (remembers your choice, follows the system setting by default)
- Status history (audit trail) for every request
- 102 automated tests (79 backend + 23 frontend), CI on every push

## 2. Quick start

### Option A – Docker (one command)

Requires Docker Desktop.

```bash
git clone https://github.com/SithumManusha/visionroot-software-engineering-assignment.git
cd visionroot-software-engineering-assignment
docker compose up --build
```

| Service | URL |
|---|---|
| Web app | http://localhost:3000 |
| REST API | http://localhost:4000/api |
| Swagger UI | http://localhost:4000/api/docs |
| Test email inbox (Mailpit) | http://localhost:8025 |

The API container applies migrations and seeds demo data automatically on start.

### Option B – Run locally (without Docker)

Requires **Node.js 20+** (22 recommended) and **PostgreSQL 14+**.

**1. Create the databases**

```sql
CREATE USER srms WITH PASSWORD 'srms' CREATEDB;
CREATE DATABASE srms OWNER srms;
CREATE DATABASE srms_test OWNER srms;   -- only needed for running tests
```

(Or start only the database with Docker: `docker compose up -d db`.)

**2. Backend**

```bash
cd backend
cp .env.example .env          # then set a strong JWT_SECRET
npm install
npx prisma migrate deploy     # create tables
npm run db:seed               # demo users + sample requests
npm run dev                   # http://localhost:4000
```

`npm install` also runs `prisma generate`. Without `SMTP_HOST`, notification emails are printed in the API console instead of being sent.

**3. Frontend** (new terminal)

```bash
cd frontend
cp .env.example .env.local    # NEXT_PUBLIC_API_URL=http://localhost:4000/api
npm install
npm run dev                   # http://localhost:3000
```

## 3. Demo accounts

Created by the seed script:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@visionroot.lk` | `Admin@12345` |
| User | `user@visionroot.lk` | `User@12345` |

New accounts created through the Register page are always normal users.

## 4. Architecture

```mermaid
flowchart LR
  B[Browser<br/>Next.js + React] -- "HTTPS / JSON<br/>Authorization: Bearer JWT" --> A
  subgraph A[Express API]
    direction TB
    M[Middleware<br/>helmet · cors · json · rate-limit] --> R[Routes]
    R --> V[Zod validation]
    V --> AU[authenticate / authorize]
    AU --> C[Controllers]
    C --> S[Services<br/>business rules]
    S --> P[Prisma Client]
  end
  P --> D[(PostgreSQL)]
```

The backend is organised **by feature (module)**, and each module is split into layers:

```
backend/
├── prisma/
│   ├── schema.prisma          # data model
│   ├── migrations/            # SQL migrations (version-controlled)
│   └── seed.ts                # demo data
├── src/
│   ├── app.ts                 # builds the Express app (used by server and tests)
│   ├── server.ts              # starts HTTP server, graceful shutdown
│   ├── config/env.ts          # validates environment variables at startup
│   ├── lib/prisma.ts          # single shared Prisma client
│   ├── middleware/
│   │   ├── auth.ts            # authenticate (JWT) + authorize (roles)
│   │   ├── validate.ts        # Zod validation for body / query / params
│   │   └── error.ts           # 404 + global error handler
│   ├── utils/                 # AppError, jwt, password helpers
│   ├── docs/openapi.ts        # Swagger / OpenAPI document
│   └── modules/
│       ├── auth/              # register, login, logout, me
│       ├── requests/          # service requests + statusTransitions.ts (workflow rules)
│       └── users/             # admin user management
└── tests/
    ├── unit/                  # pure logic: status rules, validation schemas
    └── integration/           # real HTTP calls through Supertest + real DB
```

**Layer responsibilities**

| Layer | Responsibility |
|---|---|
| Routes | URL + HTTP method → which middleware and controller run |
| Validation | Reject bad input early with a 400 and field details |
| Auth middleware | Who is calling (JWT) and are they allowed (role) |
| Controllers | Translate HTTP ↔ service calls; choose status codes |
| Services | **All business rules** (ownership, editability, status transitions) |
| Prisma | Type-safe database access |

```
frontend/src/
├── app/                       # pages (App Router)
│   ├── (auth)/login, register
│   ├── dashboard/             # USER: my requests
│   ├── requests/new, [id], [id]/edit
│   └── admin/, admin/users    # ADMIN
├── components/                # RequestsView, RequestTable, filters, forms, badges, dialogs, toasts...
└── lib/
    ├── api.ts                 # fetch wrapper: adds token, parses errors into ApiError
    ├── auth.tsx               # AuthProvider (current user, login, logout)
    └── useRequests.ts         # data hook for list + stats (ignores stale responses)
```

## 5. Database design

Full table-by-table documentation: **[docs/DATABASE.md](docs/DATABASE.md)**.

```mermaid
erDiagram
  users ||--o{ service_requests : "owns"
  users ||--o{ request_status_history : "changed by"
  service_requests ||--o{ request_status_history : "has"
  service_requests ||--o{ attachments : "has"
  users ||--o{ attachments : "uploaded"

  users {
    uuid id PK
    varchar name
    varchar email UK
    text passwordHash
    enum role "USER | ADMIN"
    boolean isActive
    timestamp createdAt
    timestamp updatedAt
  }
  service_requests {
    uuid id PK
    varchar title
    text description
    enum category "TECHNICAL | BILLING | ACCOUNT | OTHER"
    enum priority "LOW | MEDIUM | HIGH | URGENT"
    enum status "PENDING | IN_PROGRESS | RESOLVED | CANCELLED"
    uuid ownerId FK
    timestamp createdAt
    timestamp updatedAt
  }
  request_status_history {
    uuid id PK
    enum fromStatus "nullable"
    enum toStatus
    uuid requestId FK
    uuid changedById FK
    timestamp changedAt
  }
  attachments {
    uuid id PK
    varchar originalName
    text storedName UK
    varchar mimeType
    int size
    uuid requestId FK
    uuid uploadedById FK
    timestamp createdAt
  }
  revoked_tokens {
    text jti PK
    timestamp expiresAt
  }
```

**Why PostgreSQL?** The data is clearly relational (users own requests; requests have history), needs integrity (foreign keys, unique email, enums) and needs flexible querying (filters, case-insensitive search, sorting, counting for pagination). A relational database with transactions is the natural fit.

**Design notes**
- **Enums** for role, status, category and priority, so invalid values cannot be stored. The `priority` enum is declared in order `LOW → URGENT`, so sorting by priority is meaningful.
- **Indexes** on `ownerId`, `status`, `category`, `priority` and `createdAt` – the columns used for filtering and sorting.
- **UUID** primary keys, so IDs cannot be guessed by counting.
- **`createdAt` / `updatedAt`** are set automatically by Prisma (`@default(now())`, `@updatedAt`).
- **`request_status_history`** records every status change (who, from, to, when) – an audit trail.
- **`attachments`** stores file metadata only; the file itself is saved on disk (`UPLOAD_DIR`) under a random name, so users cannot choose paths or overwrite files.
- **`revoked_tokens`** stores the IDs of logged-out tokens until they expire (see section 7).
- Migrations live in `backend/prisma/migrations` and are applied with `prisma migrate deploy`.

## 6. Business rules

Status workflow, enforced by the **backend** (`backend/src/modules/requests/statusTransitions.ts`):

```mermaid
stateDiagram-v2
  [*] --> PENDING : created
  PENDING --> IN_PROGRESS : admin
  PENDING --> CANCELLED : admin or owner
  IN_PROGRESS --> RESOLVED : admin
  IN_PROGRESS --> CANCELLED : admin
  RESOLVED --> [*]
  CANCELLED --> [*]
```

| Rule | Where enforced | Result if broken |
|---|---|---|
| New requests always start as `PENDING` (a `status` sent on create is ignored) | create schema + service | – |
| Only the transitions above are allowed; `RESOLVED` and `CANCELLED` are final | `isValidTransition` | `409 INVALID_STATUS_TRANSITION` |
| A USER can only access their own requests | service (`getAccessibleRequest`) | `404` (we do not reveal that the request exists) |
| A USER can edit a request only while it is `PENDING`, and only their own | service | `409 REQUEST_NOT_EDITABLE` / `403` |
| A USER can only cancel (PENDING → CANCELLED); other transitions are admin-only | `canRoleTransition` | `403` |
| An ADMIN can access all requests and perform any valid transition | `canRoleTransition` | – |
| Status cannot be changed through the edit endpoint | update schema is `.strict()` | `400` |
| Two admins changing the same request at once: the second one is rejected, not silently overwritten | `updateMany where status = from` in a transaction | `409 STALE_REQUEST` |
| Every status change is written to history in the same transaction | service | – |
| When an admin changes the status, the owner gets an email (sent in the background; a mail failure never breaks the request) | `notification.service.ts` | – |
| Files can be attached/removed only while the request is open (not RESOLVED/CANCELLED), max 5 per request; users delete only their own files, admins any | `attachment.service.ts` | `409 REQUEST_CLOSED` / `409 ATTACHMENT_LIMIT` / `403` |
| Only PNG, JPG, WEBP, PDF, TXT up to 5 MB; downloads are always sent as attachments with `nosniff` | `attachments/upload.ts` | `400` / `413` |

The frontend only uses these rules to decide which buttons to show – it is never trusted.

## 7. Authentication and authorization

- **Passwords** are hashed with **bcrypt** (12 salt rounds by default) and never returned by the API (a shared `publicUserSelect` excludes `passwordHash`).
- **Password policy:** 8–72 characters, at least one letter and one number (72 = bcrypt's input limit).
- **Login** returns a signed **JWT** (HS256, 1 hour by default) containing the user id (`sub`), `role` and a unique token id (`jti`). The same error message is used for "unknown email" and "wrong password" so emails cannot be discovered.
- **Every protected request** sends `Authorization: Bearer <token>`. The `authenticate` middleware:
  1. verifies the signature and expiry,
  2. checks the token was not logged out (`revoked_tokens`),
  3. loads the user from the database and checks they still exist and are active.
  Because the role is read from the database, a role change or account deactivation takes effect **immediately**.
- **Logout** stores the token's `jti` in `revoked_tokens` until its expiry time, so a logged-out token cannot be reused (plain JWTs cannot be "deleted", so a deny-list is used).
- **Authorization** is role-based: `authorize('ADMIN')` protects `/api/users`; ownership and per-role rules for requests are checked in the service layer.
- **Hardening:** `helmet` security headers, CORS limited to the frontend origin, JSON body size limit, rate limiting on login/register, Zod validation on every input, no stack traces in error responses.

| Status | Meaning |
|---|---|
| 400 | Validation error / malformed JSON / invalid id |
| 401 | Missing, invalid, expired or revoked token; wrong credentials |
| 403 | Logged in but not allowed (wrong role, not owner, disabled account at login) |
| 404 | Resource not found (or not yours) |
| 409 | Conflict: duplicate email, invalid status transition, request not editable, request closed, attachment limit |
| 413 | Uploaded file too large |
| 429 | Too many login/register attempts |

Error response format (always the same shape):

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "field": "title", "message": "Title must be at least 3 characters" }]
  }
}
```

**Token storage (frontend):** the token is kept in `localStorage` and sent as a Bearer header. This keeps the API simple and stateless for any client (web, mobile, Postman). The trade-off is exposure to XSS; React escapes output by default and no HTML is injected from user input. A production version could switch to an `httpOnly` cookie + refresh tokens (see section 13).

## 8. API reference

Interactive documentation: **http://localhost:4000/api/docs** (Swagger UI). Raw OpenAPI JSON: `/api/docs.json`.

**Postman:** import [`docs/postman/SRMS.postman_collection.json`](docs/postman/SRMS.postman_collection.json) and [`docs/postman/SRMS.postman_environment.json`](docs/postman/SRMS.postman_environment.json), select the *SRMS Local* environment, then run *Auth → Login as admin* and *Login as user* (tokens are saved automatically). Requests include test scripts (e.g. the invalid transition returns 409).

Click **Authorize** in Swagger and paste the token from `POST /api/auth/login`.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register a user (always role USER) |
| POST | `/api/auth/login` | Public | Log in, receive JWT |
| POST | `/api/auth/logout` | Logged in | Revoke current token |
| GET | `/api/auth/me` | Logged in | Current user |
| GET | `/api/requests` | Logged in | List requests (USER: own, ADMIN: all) with search/filter/sort/pagination |
| POST | `/api/requests` | Logged in | Create request |
| GET | `/api/requests/stats` | Logged in | Counts per status, category and priority |
| GET | `/api/requests/:id` | Owner / Admin | Request details + status history |
| PUT / PATCH | `/api/requests/:id` | Owner | Edit a PENDING request |
| PATCH | `/api/requests/:id/status` | Owner (cancel only) / Admin | Change status |
| DELETE | `/api/requests/:id` | Owner (PENDING) / Admin | Cancel request (soft delete) |
| POST | `/api/requests/:id/attachments` | Owner / Admin | Upload a file (`multipart/form-data`, field `file`) |
| GET | `/api/requests/:id/attachments/:attachmentId` | Owner / Admin | Download a file |
| DELETE | `/api/requests/:id/attachments/:attachmentId` | Uploader / Admin | Delete a file |
| GET | `/api/users` | Admin | List users (search, role filter, pagination) |
| GET | `/api/users/:id` | Admin | User details |
| PATCH | `/api/users/:id` | Admin | Change role / enable / disable (not yourself) |
| GET | `/api/health` | Public | Health check |

**List query parameters** (`GET /api/requests`)

| Param | Values | Default |
|---|---|---|
| `page` | ≥ 1 | 1 |
| `limit` | 1–100 | 10 |
| `search` | text (title or description, case-insensitive) | – |
| `status` | `PENDING`, `IN_PROGRESS`, `RESOLVED`, `CANCELLED` | – |
| `category` | `TECHNICAL`, `BILLING`, `ACCOUNT`, `OTHER` | – |
| `priority` | `LOW`, `MEDIUM`, `HIGH`, `URGENT` | – |
| `sortBy` | `createdAt`, `updatedAt`, `title`, `priority`, `status`, `category` | `createdAt` |
| `order` | `asc`, `desc` | `desc` |

Example: `GET /api/requests?page=1&limit=10&search=printer&status=PENDING&sortBy=priority&order=desc`

```json
{
  "data": [ { "id": "…", "title": "…", "status": "PENDING", "owner": { "name": "…" } } ],
  "meta": { "page": 1, "limit": 10, "total": 23, "totalPages": 3, "hasNextPage": true, "hasPrevPage": false }
}
```

**Example calls (curl)**

```bash
# log in
TOKEN=$(curl -s -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@visionroot.lk","password":"User@12345"}' | jq -r .token)

# create a request
curl -X POST http://localhost:4000/api/requests -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Printer offline","description":"Floor 2 printer shows offline since morning.","category":"TECHNICAL","priority":"HIGH"}'
```

## 9. Testing

**Backend (79 tests)**

```bash
cd backend
npm run test:setup   # apply migrations to the test database (srms_test)
npm test             # run all tests
npm run test:unit    # only unit tests (no database needed)
```

**Frontend (23 tests)** – no server or database needed:

```bash
cd frontend
npm test
```

The test database URL defaults to `postgresql://srms:srms@localhost:5432/srms_test` and can be changed with `TEST_DATABASE_URL`. Tests empty the tables before each test, so they never touch development data.

**What is tested**

| Area | Examples |
|---|---|
| Status rules (unit) | every allowed and every forbidden transition; final states; what each role may do |
| Validation (unit) | email normalisation, password policy, defaults, edit cannot change status, limit cap |
| Auth (integration) | register hashes password, cannot self-register as admin, duplicate email → 409, wrong password → 401 with same message as unknown email, disabled account, tampered token, logout revokes token |
| Requests (integration) | create starts PENDING + history row, users only see their own, 404 for other users' requests, edit only while PENDING, admin transitions + history, invalid transitions → 409, final states, user cancel rules, editing one field keeps the others |
| Admin listing (integration) | search, combined filters, priority sorting, pagination metadata, invalid query → 400, stats |
| Attachments (integration) | upload + download, wrong type → 400, too large → 413, no file → 400, other users → 404, closed request → 409, max 5 files, delete removes the file from disk |
| Notifications (integration) | owner is emailed when an admin changes status; no email for the owner's own cancellation |
| Frontend – forms | validation messages, trimmed values sent, server field errors shown under inputs |
| Frontend – role-based UI | owner vs admin buttons on PENDING / IN_PROGRESS, final states show no actions or uploads |
| Frontend – API client & components | Bearer token + query string, ApiError details, auto-logout on 401, network error, pagination, charts, badges |
| Users (integration) | USER gets 403, no password hashes in responses, deactivation locks user out immediately, role change applies immediately, admin cannot demote self |

CI (`.github/workflows/ci.yml`) runs type-checking, build and the full test suite against a PostgreSQL service container, plus lint, tests, build and type-check for the frontend, on every push and pull request.

## 10. Environment variables

**backend/.env** (see `backend/.env.example`)

| Variable | Description | Example |
|---|---|---|
| `NODE_ENV` | `development` / `test` / `production` | `development` |
| `PORT` | API port | `4000` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://srms:srms@localhost:5432/srms?schema=public` |
| `JWT_SECRET` | Secret for signing tokens, **min 32 chars** | random string |
| `JWT_EXPIRES_IN` | Token lifetime | `1h` |
| `CORS_ORIGIN` | Allowed frontend origin(s), comma-separated | `http://localhost:3000` |
| `BCRYPT_SALT_ROUNDS` | bcrypt cost | `12` |
| `UPLOAD_DIR` | Folder for uploaded files | `uploads` |
| `MAX_UPLOAD_MB` | Max size per file | `5` |
| `SMTP_HOST` / `SMTP_PORT` | Mail server. Empty host = emails are only logged | `mailpit` / `1025` |
| `SMTP_USER` / `SMTP_PASS` | Mail server login (optional) | – |
| `MAIL_FROM` | Sender of notification emails | `Service Desk <no-reply@…>` |
| `APP_URL` | Frontend URL used for links in emails | `http://localhost:3000` |

The API validates these at startup and exits with a clear message if something is missing.

**frontend/.env.local** (see `frontend/.env.example`)

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_API_URL` | Base URL of the API, e.g. `http://localhost:4000/api` |

`.env` files are git-ignored; only `.env.example` files are committed.

## 11. Technology choices

| Choice | Reason |
|---|---|
| **TypeScript everywhere** | One language for frontend and backend; types catch mistakes early; Prisma generates types from the schema |
| **Express 5** | Small, well-known, explicit middleware pipeline; Express 5 passes async errors to the error handler automatically (no try/catch in every controller) |
| **Zod** | One schema both validates input and gives the TypeScript type; converts query strings to numbers; clear error messages |
| **Prisma** | Type-safe queries, readable schema file, version-controlled migrations, easy seeding |
| **PostgreSQL** | Relational data, foreign keys, enums, transactions, case-insensitive search |
| **JWT** | Stateless auth that works for any client; small deny-list adds real logout |
| **Next.js + Tailwind** | Fast to build a responsive, accessible UI; file-based routing; production build with standalone output for Docker |
| **Multer** | Standard Express middleware for `multipart/form-data` uploads, with size and type limits |
| **Nodemailer + Mailpit** | Works with any SMTP server; Mailpit gives a local inbox to see the emails during development/demo |
| **Dark mode via CSS variables** | Tailwind's colour variables are swapped under a `.dark` class (see `globals.css`), so components did not need separate `dark:` classes |
| **Plain CSS charts** | The dashboard only needs simple bar charts, so no chart library (smaller bundle, accessible `meter` roles) |
| **Vitest + Supertest** | Fast test runner with TypeScript support; Supertest calls the real Express app without opening a port |

## 12. Assumptions

- Anyone can register, but only as a `USER`. The first admin is created by the seed script; admins can promote other users from the Users page.
- "Delete" a request means **cancel** it (soft delete). Records are kept so the history is never lost.
- Admins manage requests but do not edit the content written by users (title/description); they change the status.
- A USER can cancel only `PENDING` requests (as specified). Once work has started, only an admin can cancel.
- A USER who opens another user's request gets **404** rather than 403, so request IDs of other users cannot be confirmed.
- Categories are a fixed list (Technical, Billing, Account, Other) as suggested in the assignment.
- Pagination is offset-based (`page` + `limit`), which suits an admin table with page numbers.

## 13. Known limitations and future improvements

- **Token in localStorage:** move to an `httpOnly` secure cookie with short-lived access tokens + refresh tokens.
- **Emails are sent in-process.** If the API restarts while sending, the email is lost. A queue (e.g. RabbitMQ) with retries would make it reliable.
- **Files are stored on the API server's disk.** With several servers, use object storage (e.g. S3). Files are not virus-scanned.
- **No comments** on requests yet.
- **Search** uses SQL `ILIKE`; for large data, PostgreSQL full-text search or trigram indexes would be faster.
- **Rate limiting** is in-memory (per instance); use Redis when running several API instances.
- **No end-to-end browser tests** (e.g. Playwright) in CI yet; the frontend has component tests only.
- **Admin assignment:** requests could be assigned to a specific admin/agent, with SLA timers per priority.
- **Deployment:** the app is containerised but not deployed to a cloud host (a deliberate choice for this assignment; it runs with one `docker compose up`).
