# Database Schema

**Database:** PostgreSQL 16 · **ORM / migrations:** Prisma 6

| File | Purpose |
|---|---|
| [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma) | Data model (single source of truth) |
| [`backend/prisma/migrations/`](../backend/prisma/migrations) | Version-controlled SQL migrations |
| [`backend/prisma/seed.ts`](../backend/prisma/seed.ts) | Demo users and sample requests |

## Why PostgreSQL

The data is relational: users own requests, requests have a status history and attachments. It needs integrity (foreign keys, a unique email, enums), transactions (a status change and its history row are saved together), and flexible queries (filters, case-insensitive search, sorting, counts for pagination). A relational database fits that better than a document store.

## Entity–relationship diagram

```mermaid
erDiagram
  users ||--o{ service_requests : "owns"
  users ||--o{ request_status_history : "changed by"
  users ||--o{ attachments : "uploaded"
  service_requests ||--o{ request_status_history : "has"
  service_requests ||--o{ attachments : "has"

  users {
    uuid id PK
    varchar(100) name
    varchar(255) email UK
    text passwordHash
    Role role
    boolean isActive
    timestamp createdAt
    timestamp updatedAt
  }
  service_requests {
    uuid id PK
    varchar(150) title
    text description
    RequestCategory category
    RequestPriority priority
    RequestStatus status
    uuid ownerId FK
    timestamp createdAt
    timestamp updatedAt
  }
  request_status_history {
    uuid id PK
    RequestStatus fromStatus "nullable"
    RequestStatus toStatus
    uuid requestId FK
    uuid changedById FK
    timestamp changedAt
  }
  attachments {
    uuid id PK
    varchar(255) originalName
    text storedName UK
    varchar(100) mimeType
    int size
    uuid requestId FK
    uuid uploadedById FK
    timestamp createdAt
  }
  revoked_tokens {
    text jti PK
    timestamp expiresAt
    timestamp createdAt
  }
```

## Enums

| Enum | Values | Notes |
|---|---|---|
| `Role` | `USER`, `ADMIN` | Registration always creates `USER` |
| `RequestStatus` | `PENDING`, `IN_PROGRESS`, `RESOLVED`, `CANCELLED` | `RESOLVED` and `CANCELLED` are final |
| `RequestCategory` | `TECHNICAL`, `BILLING`, `ACCOUNT`, `OTHER` | |
| `RequestPriority` | `LOW`, `MEDIUM`, `HIGH`, `URGENT` | Declared in this order, so sorting by priority is meaningful |

## Tables

### `users`
| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK, default `uuid()` |
| name | varchar(100) | not null |
| email | varchar(255) | **unique**, stored lower-case |
| passwordHash | text | bcrypt hash, never returned by the API |
| role | Role | default `USER` |
| isActive | boolean | default `true`; disabled users cannot log in or use existing tokens |
| createdAt / updatedAt | timestamp | set automatically |

### `service_requests`
| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| title | varchar(150) | not null (3–150 chars, validated by the API) |
| description | text | not null (10–5000 chars) |
| category | RequestCategory | not null |
| priority | RequestPriority | default `MEDIUM` |
| status | RequestStatus | default `PENDING` |
| ownerId | uuid | FK → users.id, `ON DELETE CASCADE` |
| createdAt / updatedAt | timestamp | set automatically |

**Indexes:** `ownerId`, `status`, `category`, `priority`, `createdAt`. These are the columns used to filter, sort, and limit a USER to their own rows.

### `request_status_history`
One row per status change, plus one row when a request is created (`fromStatus = null`). This gives an audit trail of who changed what and when.

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| fromStatus | RequestStatus | nullable |
| toStatus | RequestStatus | not null |
| requestId | uuid | FK → service_requests.id, cascade; indexed |
| changedById | uuid | FK → users.id, cascade |
| changedAt | timestamp | default now |

### `attachments`
Metadata only. The file itself is stored on disk in `UPLOAD_DIR` under a random `storedName`.

| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| originalName | varchar(255) | file name shown to users |
| storedName | text | **unique** random name on disk |
| mimeType | varchar(100) | one of png / jpeg / webp / pdf / txt |
| size | int | bytes (max 5 MB) |
| requestId | uuid | FK → service_requests.id, cascade; indexed |
| uploadedById | uuid | FK → users.id, cascade |
| createdAt | timestamp | default now |

### `revoked_tokens`
A deny-list of logged-out JWTs, kept until each token would have expired anyway. Expired rows are cleaned up on logout.

| Column | Type | Constraints |
|---|---|---|
| jti | text | PK (the token's unique id) |
| expiresAt | timestamp | indexed |
| createdAt | timestamp | default now |

## Integrity and consistency rules

- Foreign keys enforce ownership and history links. Deleting a user cascades to their requests, history and attachments.
- A status change and its history row are written in **one transaction**. The update uses `WHERE id = ? AND status = <old status>`, so if two admins change the same request at once, the second change is rejected (409) instead of overwriting the first.
- Requests are never hard-deleted by the API. "Delete" sets the status to `CANCELLED`, which keeps the history.

## Migrations

| Migration | What it does |
|---|---|
| `…_init` | users, service_requests, request_status_history, revoked_tokens, enums, indexes |
| `…_add_attachments` | attachments table |

```bash
cd backend
npx prisma migrate deploy   # apply migrations
npm run db:seed             # demo data (safe to run more than once)
npx prisma studio           # optional: browse the data in a GUI
```
