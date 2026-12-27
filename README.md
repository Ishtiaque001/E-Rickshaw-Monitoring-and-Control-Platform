# Pothchola — পথচলা
## E-Rickshaw Monitoring and Control Platform

Advanced Web Technologies • American International University-Bangladesh (AIUB)

Pothchola is a vehicle registration, licensing and verification platform for Bangladesh's e-rickshaw ecosystem. The project keeps the NestJS backend and Next.js frontend in separate repositories and aims to provide one public website with Bengali and English interfaces.

**Project status (27 December 2026):** Shared backend infrastructure verified. Frontend integration, role/workflow changes, new public safety reporting and production deployment are still pending.

Backend repository: [Ishtiaque001/E-Rickshaw-Monitoring-and-Control-Platform](https://github.com/Ishtiaque001/E-Rickshaw-Monitoring-and-Control-Platform)

## 1. Technology and architecture

| Component | Technology | Purpose |
|---|---|---|
| Frontend | Next.js, TypeScript | Public pages and role-based dashboards (in progress) |
| Backend | NestJS, TypeScript, Node.js 24 | REST API and application logic |
| Database | PostgreSQL 16, TypeORM | Persistent relational data |
| Rate limiting | Redis 7 | Centralized API request counters |
| Authentication | JWT, bcrypt | Token verification and password hashing |
| API documentation | Swagger | API contract and manual testing |
| Runtime | Docker, Docker Compose | Consistent backend, database and Redis environments |
| Automation | GitHub Actions, Vitest | Build, audit, migration and test checks |
| Collaboration | Figma, Trello, Notion, GitHub | Design, work tracking, decisions and code |

### Local architecture

```mermaid
flowchart LR
    A["Next.js frontend :3000"] -->|"HTTP + bearer JWT"| B["NestJS API :4000"]
    B --> C["Redis rate limiter"]
    B --> D["Authentication and authorization"]
    D --> E["Module services"]
    E --> F[("PostgreSQL 16")]
    E --> G[("Persistent uploads volume")]
    subgraph Docker["Docker Compose"]
        B
        C
        D
        E
        F
        G
    end
```

PostgreSQL and Redis are not published to the host by the current Docker Compose configuration. The backend binds to the host loopback address and is accessed locally at http://localhost:4000. For production, the public frontend and reverse proxy will expose only the required HTTPS endpoints; this is not yet deployed.

## 2. Run the backend locally

### Prerequisites

- Git and Docker Desktop (Docker Compose included).
- VS Code or another editor.
- Node.js 24/npm only if running backend development commands directly on the host, or developing the Next.js frontend.

Every teammate can use Docker to run PostgreSQL, Redis and the backend without installing these database services separately. Teammates may also use one agreed development backend if securely configured; localhost is not shared across computers.

### First-time setup

```bash
git clone https://github.com/Ishtiaque001/E-Rickshaw-Monitoring-and-Control-Platform.git
cd E-Rickshaw-Monitoring-and-Control-Platform
```

Create a local environment file only if one does not already exist:

```bash
test -f .env.docker || cp .env.example .env.docker
```

In VS Code, open `.env.docker` and replace the placeholder values for `DB_PASSWORD` and `JWT_SECRET` with your own strong random secrets. If needed, generate each using `openssl rand -hex 32`. Keep the other values as provided for local Docker use. Do not overwrite the credentials for an already initialized PostgreSQL volume.

The template includes:

```dotenv
PORT=3000
DB_HOST=postgres
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=replace_with_your_password
DB_NAME=e_rickshaw_db
JWT_SECRET=replace_with_your_secret
REDIS_URL=redis://redis:6379
FRONTEND_ORIGINS=http://localhost:3000
```

Start the databases, build and migrate, then start the API.

```bash
docker compose --env-file .env.docker up -d --wait postgres redis
docker compose --env-file .env.docker build backend
docker compose --env-file .env.docker run --rm --no-deps backend npm run migration:run
docker compose --env-file .env.docker up -d --wait backend
docker compose --env-file .env.docker ps
curl http://localhost:4000
```

- Backend: http://localhost:4000
- Swagger API documentation: http://localhost:4000/api
- Expected root response: `Hello World!`
- Next.js local origin: http://localhost:3000 (use the frontend repository)

### Update an existing local checkout

Only pull when your working tree is clean or your own changes are safely committed.

```bash
git status
git pull --ff-only origin main
docker compose --env-file .env.docker build backend
docker compose --env-file .env.docker up -d --wait postgres redis
docker compose --env-file .env.docker stop backend
docker compose --env-file .env.docker run --rm --no-deps backend npm run migration:run
docker compose --env-file .env.docker up -d --wait backend
```

Back up any important local data before migrations. Do not run `docker compose down -v` unless intentionally deleting the database and uploads. Never commit `.env.docker`, `.env`, actual secrets, personal documents or database backup files.

If using a host Node.js environment for development, install the locked packages with `npm ci`, then run `npm run build` and `npm test`. Starting the API outside Docker also requires reachable PostgreSQL and Redis services and correctly configured environment variables; the current Docker networking hostnames are for containers.

## 3. Current database ER diagram

The following is based on the applied initial migration and index migration. It shows the nine current domain tables, with key fields selected for readability. The TypeORM `migrations` history table is infrastructure, not a domain entity.

```mermaid
erDiagram
    USERS {
        uuid id PK
        string name
        string email UK
        string passwordHash
        enum role
        boolean isActive
    }
    OWNERS {
        int id PK
        string name
        string phone UK
        string address
        string identityDocumentReference
    }
    RICKSHAWS {
        int id PK
        int ownerId FK
        string registrationNumber UK
        string chassisNumber UK
        string model
        enum status
    }
    DRIVERS {
        int id PK
        string name
        string phone
        date dateOfBirth
        string address
    }
    APPLICATIONS {
        int id PK
        int driverId FK
        int rickshawId FK
        uuid submittedBy FK
        uuid reviewedBy FK
        enum status
        string rejectionReason
        timestamp submittedAt
    }
    DOCUMENTS {
        int id PK
        int applicationId FK
        string documentType
        string filePath
        string mimeType
    }
    LICENSES {
        int id PK
        int applicationId FK,UK
        string licenseNumber UK
        string verificationToken UK
        date issueDate
        date expiryDate
        enum status
    }
    VERIFICATION_LOGS {
        int id PK
        int licenseId FK
        uuid verifiedBy FK
        string result
        timestamp verifiedAt
    }
    AUDIT_LOGS {
        uuid id PK
        uuid actorId
        enum actorRole
        enum action
        string targetType
        string targetId
        timestamp createdAt
    }
    OWNERS ||--o{ RICKSHAWS : owns
    DRIVERS ||--o{ APPLICATIONS : associated_with
    RICKSHAWS ||--o{ APPLICATIONS : included_in
    USERS ||--o{ APPLICATIONS : submits
    USERS |o--o{ APPLICATIONS : reviews
    APPLICATIONS ||--o{ DOCUMENTS : contains
    APPLICATIONS ||--o| LICENSES : receives
    LICENSES ||--o{ VERIFICATION_LOGS : checked_in
    USERS |o--o{ VERIFICATION_LOGS : verifies
```

**Notes**

- A licence references exactly one application; the application may have zero or one licence because `licenses.applicationId` is unique.
- Review and verification user references may be null, including for public verification.
- `audit_logs.actorId` is an actor snapshot, intentionally not a foreign key. This preserves history without a cascading relationship.
- Owner and driver records are distinct from login accounts. The current database does not yet link owner/driver accounts to users. Any new role or relationship requires an agreed migration.
- Sensitive personal information, password hashes and internal document paths must not be exposed by public verification pages.

### Indexing

PostgreSQL has seven newly added indexes: rickshaw owner; application driver, rickshaw, status/submission date and submission date; document application; verification licence. The audit table already has three explicit indexes. Existing primary and unique constraints provide additional indexes. The local database verification listed 27 indexes in total. Indexes support lookup and filtering; actual scalability must still be evaluated with realistic workloads.

## 4. Control flow

### Authentication and access

```mermaid
flowchart TD
    A["Open website"] --> B{"Login or public verification?"}
    B -->|Login| C["POST /auth/login"]
    B -->|Public verification| Q["GET /verify/:token"]
    C --> E{"Rate limit allowed?"}
    E -->|No| R["429 Too Many Requests"]
    E -->|Yes| F{"Credentials valid and account active?"}
    F -->|No| G["401 Unauthorized / validation error"]
    F -->|Yes| H["Return JWT and user role"]
    H --> I["Next.js loads permitted dashboard"]
    I --> J["Protected API request with bearer token"]
    J --> K{"JWT valid and account active?"}
    K -->|No| G
    K -->|Yes| L{"Role and record access allowed?"}
    L -->|No| M["403 Forbidden"]
    L -->|Yes| N["Execute module service"]
    N --> O["Database update or read"]
    Q --> P["Return limited public licence status"]
```

The role and record-access decision is the **required final contract**. JWT and role guards exist, but several module controllers need a complete authorization review. Frontend role selection must never grant access by itself.

### Intended application and licensing flow (team agreement required)

```mermaid
flowchart TD
    A["Register owner and vehicle"] --> B["Register driver"]
    B --> C["Create licence application"]
    C --> D["Upload supporting documents"]
    D --> E["Admin reviews PENDING application"]
    E --> F{"Decision"}
    F -->|Reject| G["REJECTED with reason"]
    F -->|Approve| H["APPROVED"]
    H --> I["Issue licence once"]
    I --> J["Generate public QR link"]
    J --> K["Scan QR on mobile"]
    K --> L["Check licence status and expiry"]
    L --> M["Display permitted verification details"]
    M --> N["Optional public safety report - planned"]
```

**Important integration blocker:** the current application approval method sets `APPROVED`, whereas the existing licence issuance method expects `PENDING` and itself changes the status to `APPROVED`. Members 3 and 4 must agree on one workflow before integrating these screens. Recommended target: authorized approval first, followed by one-time issuance, with all document, permission and transaction checks preserved. This is a proposed change, not the current verified behavior.

Public safety reporting is a planned feature, not a completed endpoint. Keep it minimal: QR identifies the vehicle/licence; the citizen submits a safety concern; an authorized reviewer sees the report. Do not publish private contact, identity or document data, and do not represent a project report as an official police complaint.

## 5. API contract for frontend integration

Swagger at `/api` and the current DTOs are the source of truth for fields, types, pagination and response schemas.

| Owner | Existing API routes | Frontend responsibilities |
|---|---|---|
| Member 1 — Zidan | `POST /auth/login`, `GET /auth/me`, `/users`, `/audit-logs` | Login, logout behavior, authorized dashboard, user/account management and audit views; agree on registration and new role requirements |
| Member 2 | `/owners`, `/owners/:id/rickshaws`, `/rickshaws` | Owner and vehicle forms, lists, details and permitted updates; validate access rules |
| Member 3 | `/drivers`, `/applications`, `/applications/:id/approve`, `/applications/:id/reject`, `/applications/:applicationId/documents` | Driver and application pages, document upload and review flow |
| Member 4 | `/licenses`, `POST /licenses/issue`, `GET /verify/:token` | Licence pages, QR public verification, report form and authorized report review (new) |

Current defined roles: ADMIN, OPERATOR, VERIFIER. Public owner registration and a dedicated server-side logout endpoint are not yet implemented. Choose the final session handling and any owner role with an agreed account-to-owner relationship. Do not allow self-registration as ADMIN/OPERATOR/VERIFIER. Use server-side guard enforcement.

For every button or form:
1. Confirm the corresponding Swagger method and payload.
2. Validate and display errors (400/401/403/404/409/429 as applicable).
3. Show loading, empty and success states.
4. Confirm the persisted data with a follow-up request.
5. Test the action as each permitted and forbidden role.
6. Check English and Bengali labels, phone layouts, accessibility and desktop layout.

## 6. Engineering decisions (ADRs)

| Decision | Reason | Trade-off / follow-up |
|---|---|---|
| Two repositories; one final public domain | Keep backend and frontend ownership clear without an extra deployment repository | Coordinate API changes and deploy compatible commits |
| Docker Compose for the API, PostgreSQL and Redis | Repeatable dependencies and local setup | Docker Desktop consumes local resources; production hosting still needs operations |
| PostgreSQL + TypeORM | Relational integrity for users, owners, vehicles, applications and licences | Back up data before schema changes |
| Version-controlled migrations; synchronize disabled | Reviewable schema evolution, reliable fresh deployments | Every entity change needs a matching reviewed migration |
| Targeted database indexes | Improve frequent relationship, filtering and verification lookups | Additional write/storage cost; performance measurements still needed |
| JWT, bcrypt and role guards | Authenticate accounts and protect privileged routes | Consistent endpoint/record authorization and final role model still need testing |
| Redis-backed rate limiting | Shared request counters across possible API instances | Does not stop all DDoS attacks; add edge protection and trusted proxy configuration at deployment |
| Docker health checks and GH Actions CI | Detect startup and integration failures automatically | Tests cover foundation and selected security cases, not every business workflow |
| Environment variables and persistent volumes | Keep secrets out of code and retain database/uploads | Secure backups, secret rotation and restore verification still required |
| Direct main workflow for this course project | Minimize coordination complexity for four members | Commit small tested changes, pull before editing, never force-push; green CI required before deployment |
| Bilingual responsive Next.js interface | Accessibility and usability for Bangladeshi users | Validate real Bengali copy, mobile layout and role-specific actions |

A new feature requiring a schema or API change should update this file, the migration, Swagger/DTOs, the corresponding Figma screen and the Trello card. Record the decision, why it was selected, alternatives rejected, affected modules, and test evidence.

## 7. Verified infrastructure and quality

CI run [#2, commit 6a7a213](https://github.com/Ishtiaque001/E-Rickshaw-Monitoring-and-Control-Platform/actions/runs/52020300218) passed after correcting the Docker Compose health-check placement.

- NestJS build and 16 automated unit tests passed.
- Production npm dependency audit reported zero vulnerabilities at that run.
- Fresh Docker database migrations passed.
- Backend, PostgreSQL and Redis startup and health checks passed.
- Protected endpoint without credentials returned 401.
- Invalid login requests returned 400 and exceeded requests returned 429.
- Local CORS verification returned 204 and allowed the configured frontend origin.

These results do not certify every business workflow, end-user session behavior, file upload security, scalability under load or deployed security. Those remain acceptance tasks.

## 8. Team plan and tracking

| Dates | Deliverable |
|---|---|
| Dec 27 | Shared backend foundation and design/engineering documentation |
| Dec 28–30 | All members: assigned Next.js screens and NestJS API alignment |
| Dec 31–Jan 1 | Integrated flows, actual button actions, role and language testing |
| Jan 2 | Full regression, privacy, security, migration and deployment rehearsal |
| Jan 3 | Production deployment, domain, HTTPS, edge protection and CD |
| Jan 4 | Bug fixes, demo accounts and presentation rehearsal |
| Jan 5–6 | Final submission and demonstration |

**Trello:** create columns Backlog, Today, In Progress, Review/Testing, Done. One card per screen/API workflow; assign owner, due date, Figma link, API endpoints, acceptance tests and CI commit. Move cards to Done only after successful checks.

**Figma:** use the approved Pothchola design, mobile and desktop layouts, English/Bangla labels, and aligned components. Review login, owner/driver dashboards, applications, licence and QR/report pages. Do not use a role-switcher to simulate real authorization.

**Notion:** use one central page for project scope, ER diagram/control flow, the engineering decision table, team assignments, API contract, deployment checklist and progress. Link GitHub commits and Figma/Trello instead of maintaining conflicting versions.

## 9. Production deployment acceptance checklist (pending)

- [ ] All agreed frontend and backend workflows complete and verified.
- [ ] Every dashboard route uses real role checks, not a role-switching mock.
- [ ] QR verification works on a phone and discloses only allowed information.
- [ ] Any new reporting feature is functional and privacy-reviewed.
- [ ] Production host and domain selected; HTTPS and reverse proxy configured.
- [ ] Database/Redis not publicly exposed; production secrets managed securely.
- [ ] Migrations executed once per release; backups and restore plan tested.
- [ ] Rate limiting works behind trusted proxy; edge/DDoS protection configured.
- [ ] Persistent uploads protected and backed up; no real personal test data published.
- [ ] One public frontend deployment connects to the backend through the intended URL.
- [ ] CD/release procedure, rollback approach and health checks documented.
- [ ] Teacher can visit the domain, access safe demo accounts and complete all demo actions.
- [ ] Final GitHub Actions green; Trello, Figma and Notion aligned.

**Scope decision:** avoid additional features until the required deployment and agreed core flows are stable.
## Local Database Management

The backend uses PostgreSQL 16 inside Docker.
Local PostgreSQL installations are separate from the Docker database.

To access the Docker database through pgAdmin,
create a local docker-compose.override.yml file:

```yaml
services:
  postgres:
    ports:
      - "127.0.0.1:5433:5432"
```

Connect pgAdmin using:
- Host: 127.0.0.1
- Port: 5433
- Database: e_rickshaw_db
- Username and password: from .env.docker

This configuration is for local development only.
Production PostgreSQL must remain private.

Use the authenticated user API to create accounts
and record audit logs.