# Pothchola Entity Relationship Diagram

```mermaid
erDiagram
    USERS |o--o| OWNERS : linked_account
    OWNERS ||--o{ RICKSHAWS : owns
    DRIVERS ||--o{ APPLICATIONS : assigned_to
    RICKSHAWS ||--o{ APPLICATIONS : registered_for
    USERS ||--o{ APPLICATIONS : submits
    USERS |o--o{ APPLICATIONS : reviews
    APPLICATIONS ||--o{ DOCUMENTS : contains
    APPLICATIONS ||--o| LICENSES : receives
    LICENSES ||--o{ VERIFICATION_LOGS : generates
    USERS |o--o{ VERIFICATION_LOGS : verifies

    USERS {
        uuid id PK
        string name
        string email UK
        string passwordHash
        enum role
        boolean isActive
        int sessionVersion
        timestamp createdAt
        timestamp updatedAt
    }

    OWNERS {
        int id PK
        uuid userId FK,UK
        string name
        string phone UK
        string address
        string identityDocumentReference
        timestamp createdAt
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
        timestamp uploadedAt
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
```

## Engineering notes

- One owner can manage multiple e-rickshaws.
- An owner profile can optionally be linked to a user account.
- Each application references one driver and one rickshaw.
- An application may have multiple supporting documents.
- Each application can have at most one license.
- A license can have multiple verification logs.
- Audit logs preserve historical actor identifiers without
  enforcing a foreign key to the user table.
- Session versions permanently invalidate outdated JWTs.