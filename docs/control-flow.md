# Pothchola System Control Flow

## Authentication

```mermaid
flowchart TD
    A[Visit Pothchola] --> B{Existing account?}
    B -->|No| C[Register owner]
    C --> D[Create user and linked owner profile]
    D --> E[Login]
    B -->|Yes| E
    E --> F{Valid active account?}
    F -->|No| G[Reject login]
    F -->|Yes| H[Issue authenticated session]
    H --> I{User role}
    I --> J[Admin dashboard]
    I --> K[Operator dashboard]
    I --> L[Verifier dashboard]
    I --> M[Owner dashboard]
```

## Intended application and licensing workflow

```mermaid
flowchart TD
    A[Register or select owner] --> B[Manage e-rickshaw]
    B --> C[Register driver]
    C --> D[Submit application]
    D --> E[Upload supporting documents]
    E --> F[Admin reviews application]
    F --> G{Approved?}
    G -->|No| H[Reject with reason]
    G -->|Yes| I[Issue license]
    I --> J[Generate QR verification link]
    J --> K[Public or authorized verifier scans QR]
    K --> L{License status and dates valid?}
    L -->|Yes| M[Show valid license]
    L -->|No| N[Show invalid license status]
    M --> O[Record verification activity]
    N --> O
```

## Session security

- JWT authentication protects private endpoints.
- Role guards enforce authorized access.
- The database session version invalidates previous sessions
  after account deactivation.
- Redis blocks revoked tokens and limits request rates.
- Public responses must not disclose passwords or sensitive
  owner identity documents.

## Integration requirements before production

### Member 2 — Owner and vehicle management

- Enforce owner-specific access to vehicle records.
- Restrict administrative vehicle operations by role.
- Test that one owner cannot access another owner's vehicles.

### Member 3 — Drivers, applications and documents

- Restrict driver, application and document endpoints by role
  and ownership.
- Ensure application approval requires supporting documents.
- Test that unauthorized users cannot edit or delete records.
- Verify the application approval transaction.

### Member 4 — Licenses and verification

- Coordinate license issuance with application approval.
- Issue licenses only for approved applications.
- Prevent duplicate licensing.
- Verify license status, issue date and expiry date.
- Match verifier identifiers to the UUID user primary key.
- Provide a working public QR verification page.
- Test public verification and assigned safety reporting.

### Member 1 — Authentication and deployment

- Verify authentication and role-based integration.
- Maintain backend and frontend CI pipelines.
- Finalize deployment configuration, HTTPS and domain setup.
- Ensure database backup and recovery are documented.