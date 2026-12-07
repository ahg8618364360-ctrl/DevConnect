# DevConnect User Flow Diagrams

Key end-to-end workflows across the DevConnect React client, Express API, PostgreSQL database, and Socket.io notification server.

## 1. Authentication & Session Establishment (Email/Password & GitHub OAuth)

```mermaid
flowchart TD
    Visitor([Developer Visitor]) --> Choice{Auth Method}
    Choice -->|Register / Login Form| Submit["POST /api/auth/register or /login"]
    Submit --> RateLimit["express-rate-limit check"]
    RateLimit --> Validate["Zod validation + bcrypt (12 rounds)"]
    Validate -->|Valid| Cookie["Set HttpOnly HS256 JWT cookie (devconnect_token)"]
    Choice -->|GitHub OAuth| OAuthStart["GET /api/auth/github"]
    OAuthStart --> StateCookie["Sign HMAC-SHA256 state cookie -> GitHub Consent"]
    StateCookie --> Callback["GET /api/auth/github/callback"]
    Callback --> Upsert["Verify state + Exchange GitHub token + Upsert User"]
    Upsert --> Cookie
    Cookie --> Hydrate["React Query GET /api/auth/me"]
    Hydrate --> Socket["Socket.io handshake validates cookie -> Join user:&lt;id&gt; room"]
    Socket --> Dashboard(["Personalized Dashboard (/)"])
```

## 2. Discovery, Connections, Skill Endorsements & Real-Time Notifications

```mermaid
sequenceDiagram
    actor Alice as Developer Alice
    participant ClientA as React Client (Alice)
    participant API as Express API + Prisma
    participant DB as PostgreSQL
    participant IO as Socket.io Server
    actor Bob as Developer Bob
    participant ClientB as React Client (Bob)

    Alice->>ClientA: Search /developers?q=...&skill=...
    ClientA->>API: GET /api/users?q=...&skill=...
    API->>DB: Query User + Skill summary (no private fields)
    DB-->>ClientA: Paginated developer cards

    Alice->>ClientA: Click Connect on Bob
    ClientA->>API: POST /api/connections { receiverId: Bob.id }
    API->>DB: Advisory lock + Create PENDING Connection + Persist Notification
    API->>IO: Emit notification:new to room "user:<Bob.id>"
    IO-->>ClientB: Real-time badge increment + dropdown update

    Bob->>ClientB: Click Accept on incoming request
    ClientB->>API: PATCH /api/connections/:id/accept
    API->>DB: Update status ACCEPTED + Persist Notification
    API->>IO: Emit notification:new to room "user:<Alice.id>"
    IO-->>ClientA: Real-time "accepted your connection request" alert

    Alice->>ClientA: Endorse Bob's skill
    ClientA->>API: POST /api/endorsements { skillId }
    API->>DB: Verify ACCEPTED connection, insert Endorsement, save Notification
    API->>IO: Emit notification:new to room "user:<Bob.id>"
    IO-->>ClientB: Instant notification + updated endorsement count
```

## 3. Technical Blog Publishing & Draft Privacy

```mermaid
flowchart LR
    Author([Signed-in Author]) --> Write["/blogs/new Live Markdown + Preview Editor"]
    Write --> Sanitize["Client MarkdownArticle blocks unsafe links (javascript:, data:)"]
    Write --> Save["POST /api/blogs { title, content, published }"]
    Save --> Slug["Server generates unique slug + stores BlogPost"]
    Slug --> State{published?}
    State -->|false Draft| DraftOnly["Visible only in /blogs/me & GET /api/blogs/:slug for Author (404 to others)"]
    State -->|true Published| PublicFeed["Visible publicly on /blogs, Author profile, and Dashboard Trending Posts"]
```

## 4. Complete Developer Journey (Registration -> Profile -> Connect -> Endorse)

```mermaid
flowchart TD
    Start([New Developer]) --> Register["Register with email/password or GitHub OAuth"]
    Register --> Login["Establish authenticated session"]
    Login --> Profile["Complete developer profile"]
    Profile --> Skills["Add skills, bio, location and portfolio projects"]
    Skills --> Discover["Discover developers by skill or location"]
    Discover --> Select["Open another developer's profile"]
    Select --> Connect["Send connection request"]
    Connect --> Pending["Connection request stored as PENDING"]
    Pending --> Accept{"Recipient accepts request?"}
    Accept -->|No| Wait["Wait for recipient response"]
    Wait --> Accept
    Accept -->|Yes| Mutual["Connection becomes ACCEPTED"]
    Mutual --> Endorse["Endorse a skill on the connected developer's profile"]
    Endorse --> Validate["Server validates connection and endorsement rules"]
    Validate --> Saved["Save endorsement and notification"]
    Saved --> Notify["Recipient receives real-time notification"]
    Notify --> Done([Developer networking journey completed])
```

