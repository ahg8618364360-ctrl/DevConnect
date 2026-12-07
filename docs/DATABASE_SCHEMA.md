# DevConnect Database Schema

PostgreSQL schema managed by Prisma ORM in [server/prisma/schema.prisma](../server/prisma/schema.prisma) with SQL migrations stored under `server/prisma/migrations/`.

## Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Project : "authors"
    User ||--o{ BlogPost : "publishes"
    User ||--o{ Skill : "lists"
    User ||--o{ Endorsement : "gives (endorsedByUserId)"
    Skill ||--o{ Endorsement : "receives"
    User ||--o{ Connection : "requests (requesterId)"
    User ||--o{ Connection : "receives (receiverId)"
    User ||--o{ Notification : "receives (recipientId)"
    User ||--o{ Notification : "triggers (actorId, optional)"

    User {
        string id PK "UUID"
        string name
        string username UK "Unique handle"
        string email UK "Private email"
        string passwordHash "Never exposed in APIs"
        string avatar "Nullable Cloudinary URL"
        string bio "Nullable"
        string location "Nullable"
        string githubUrl "Nullable"
        string linkedinUrl "Nullable"
        string portfolioUrl "Nullable"
        datetime createdAt
        datetime updatedAt
    }

    Project {
        string id PK "UUID"
        string userId FK
        string title
        string description
        string[] techStack
        string githubUrl "Nullable"
        string liveUrl "Nullable"
        datetime createdAt
        datetime updatedAt
    }

    BlogPost {
        string id PK "UUID"
        string userId FK
        string title
        string slug UK "Unique slug"
        string content "Markdown body"
        string excerpt "Nullable"
        boolean published "Default false"
        datetime createdAt
        datetime updatedAt
    }

    Skill {
        string id PK "UUID"
        string userId FK
        string name "Unique per userId"
    }

    Endorsement {
        string id PK "UUID"
        string skillId FK
        string endorsedByUserId FK
        datetime createdAt
    }

    Connection {
        string id PK "UUID"
        string requesterId FK
        string receiverId FK
        ConnectionStatus status "PENDING | ACCEPTED | REJECTED"
        datetime createdAt
        datetime updatedAt
    }

    Notification {
        string id PK "UUID"
        string recipientId FK
        string actorId FK "Nullable (OnDelete SetNull)"
        NotificationType type "CONNECTION_REQUEST | CONNECTION_ACCEPTED | SKILL_ENDORSED | SYSTEM"
        string message
        boolean read "Default false"
        datetime createdAt
    }
```

## Key Constraints & Integrity Guarantees

- **Unique Identifiers**: All primary keys use UUIDs (`@default(uuid())`). `User.username`, `User.email`, and `BlogPost.slug` have database-level unique constraints.
- **Per-User Skill Uniqueness**: `Skill` enforces `@@unique([userId, name])`.
- **Single Endorsement per Peer**: `Endorsement` enforces `@@unique([skillId, endorsedByUserId])`. Application services additionally enforce connected-status validation and prohibit self-endorsements inside transactions.
- **Connection Pair Integrity**: `Connection` enforces `@@unique([requesterId, receiverId])`, complemented by canonical unordered pair PostgreSQL advisory locks (`pg_advisory_xact_lock`) inside `connection.service.ts` to prevent reverse-direction duplicates and concurrent race conditions.
- **Query Performance Indexes**:
  - `User`: `@@index([name])`, `@@index([createdAt])`
  - `Project`: `@@index([userId])`, `@@index([createdAt])`
  - `BlogPost`: `@@index([userId])`, `@@index([published, createdAt])`
  - `Skill`: `@@index([userId])`, `@@index([name])`
  - `Endorsement`: `@@index([skillId])`, `@@index([endorsedByUserId])`
  - `Connection`: `@@index([requesterId])`, `@@index([receiverId])`, `@@index([status])`
  - `Notification`: `@@index([recipientId, read])`, `@@index([recipientId, createdAt])`, `@@index([actorId])`
