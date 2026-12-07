# DevConnect API & Real-Time Events Documentation

All REST endpoints are mounted under `/api` and return consistent JSON envelopes (`{ success, data, message }` or `{ success: false, error: { code, message, details? } }`). State-changing routes (`POST`, `PATCH`, `PUT`, `DELETE`) use Origin/Referer validation against `ALLOWED_ORIGINS` when those headers are supplied.

---

## 1. Health

| Method | Path          | Auth   | Description                                                                      |
| ------ | ------------- | ------ | -------------------------------------------------------------------------------- |
| `GET`  | `/api/health` | Public | Returns service status, environment, uptime, and PostgreSQL connectivity status. |

## 2. Authentication (`/api/auth`)

Auth login/register/OAuth endpoints apply per-IP rate limiting via `express-rate-limit`.

| Method | Path                        | Auth     | Description                                                                                                                                         |
| ------ | --------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST` | `/api/auth/register`        | Public   | Create user (`name`, `username`, `email`, `password`, optional `rememberMe`), hash password with bcrypt (`12` rounds), issue `HttpOnly` JWT cookie. |
| `POST` | `/api/auth/login`           | Public   | Verify credentials (`email`, `password`, optional `rememberMe`), issue `HttpOnly` JWT cookie.                                                       |
| `POST` | `/api/auth/logout`          | Public   | Clear `devconnect_token` auth cookie.                                                                                                               |
| `GET`  | `/api/auth/me`              | Required | Return currently authenticated user (`id`, `name`, `username`, `email`, `avatar`).                                                                  |
| `GET`  | `/api/auth/github`          | Public   | Set signed HMAC OAuth state cookie and redirect to GitHub OAuth consent screen (`503` if unconfigured).                                             |
| `GET`  | `/api/auth/github/callback` | Public   | Verify state signature, exchange GitHub code, upsert developer profile, issue auth cookie, redirect to `CLIENT_URL`.                                |

## 3. Profiles & Skills (`/api/profiles`)

| Method   | Path                               | Auth             | Description                                                                                                            |
| -------- | ---------------------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/profiles/me`                 | Required         | Return authenticated developer's private profile, skills, projects, and connection count.                              |
| `PATCH`  | `/api/profiles/me`                 | Required         | Update `name`, `bio`, `location`, `githubUrl`, `linkedinUrl`, `portfolioUrl` (URLs validated to `http://`/`https://`). |
| `POST`   | `/api/profiles/me/avatar`          | Required         | Multipart upload (`avatar` field, max `2 MB`, JPEG/PNG/WebP MIME + magic bytes) persisted via Cloudinary.              |
| `POST`   | `/api/profiles/me/skills`          | Required         | Add a skill (`name`) to the authenticated profile.                                                                     |
| `PATCH`  | `/api/profiles/me/skills/:skillId` | Required (Owner) | Rename an owned skill (`skillId` UUID).                                                                                |
| `DELETE` | `/api/profiles/me/skills/:skillId` | Required (Owner) | Delete an owned skill (`skillId` UUID).                                                                                |
| `GET`    | `/api/profiles/:username`          | Public           | Fetch public developer profile, skills (with endorsement counts), and projects (`email` & `passwordHash` omitted).     |

## 4. Portfolio Projects (`/api/projects`)

| Method   | Path                           | Auth             | Description                                                                                |
| -------- | ------------------------------ | ---------------- | ------------------------------------------------------------------------------------------ |
| `GET`    | `/api/projects/me`             | Required         | List projects owned by the authenticated developer.                                        |
| `GET`    | `/api/projects/user/:username` | Public           | List projects belonging to `:username`.                                                    |
| `POST`   | `/api/projects`                | Required         | Create a project (`title`, `description`, `techStack[]`, optional `githubUrl`, `liveUrl`). |
| `GET`    | `/api/projects/:projectId`     | Public           | Fetch single project details (`projectId` UUID).                                           |
| `PATCH`  | `/api/projects/:projectId`     | Required (Owner) | Update project fields; rejects non-owners with `403 FORBIDDEN`.                            |
| `DELETE` | `/api/projects/:projectId`     | Required (Owner) | Delete project; rejects non-owners with `403 FORBIDDEN`.                                   |

## 5. Technical Blog (`/api/blogs`)

| Method   | Path                          | Auth              | Description                                                                                       |
| -------- | ----------------------------- | ----------------- | ------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/blogs`                  | Public            | List published blog posts.                                                                        |
| `GET`    | `/api/blogs/me`               | Required          | List all posts (drafts and published) authored by the signed-in user.                             |
| `GET`    | `/api/blogs/user/:username`   | Optional          | List published posts by `:username`, plus drafts when requester matches the author.               |
| `GET`    | `/api/blogs/author/:username` | Optional          | Alias for `/api/blogs/user/:username`.                                                            |
| `POST`   | `/api/blogs`                  | Required          | Create blog post (`title`, `content`, optional `excerpt`, `published`), generating a unique slug. |
| `GET`    | `/api/blogs/:idOrSlug`        | Optional          | Fetch blog post by UUID or slug. Drafts return `404` to non-authors and `200` to the author.      |
| `PATCH`  | `/api/blogs/:idOrSlug`        | Required (Author) | Update blog post (`403 FORBIDDEN` for non-authors).                                               |
| `DELETE` | `/api/blogs/:idOrSlug`        | Required (Author) | Delete blog post (`403 FORBIDDEN` for non-authors).                                               |

## 6. Developer Discovery (`/api/users`)

| Method | Path         | Auth   | Description                                                                                                                                                                                                                                                                    |
| ------ | ------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET`  | `/api/users` | Public | Search & filter developers without exposing `email` or `passwordHash`. Query params: `q` (name/username, optional `@` prefix), `skill`, `location`, `page` (`>= 1`, default `1`), `limit` (`1`–`50`, default `9`), `sort` (`newest` \| `oldest` \| `name_asc` \| `name_desc`). |

## 7. Connections (`/api/connections`)

All routes under `/api/connections` require authentication (`requireAuth`).

| Method   | Path                                    | Description                                                                                                                                                                              |
| -------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/connections`                      | List accepted connections for the signed-in user.                                                                                                                                        |
| `POST`   | `/api/connections`                      | Send connection request by `{ receiverId }` or `{ username }`. Prevents self-requests, duplicate requests, and reverse-direction duplicates; triggers `CONNECTION_REQUEST` notification. |
| `GET`    | `/api/connections/requests/received`    | List incoming `PENDING` requests.                                                                                                                                                        |
| `GET`    | `/api/connections/requests/sent`        | List outgoing `PENDING` requests.                                                                                                                                                        |
| `GET`    | `/api/connections/mutual/:target`       | List accepted mutual connections with target developer (`userId` or `username`).                                                                                                         |
| `GET`    | `/api/connections/status/:target`       | Return relationship status (`NONE`, `SELF`, `PENDING_SENT`, `PENDING_RECEIVED`, `CONNECTED`, `REJECTED`) with target developer.                                                          |
| `PATCH`  | `/api/connections/:connectionId/accept` | Accept incoming `PENDING` request (receiver only); triggers `CONNECTION_ACCEPTED` notification.                                                                                          |
| `PATCH`  | `/api/connections/:connectionId/reject` | Reject incoming `PENDING` request (receiver only).                                                                                                                                       |
| `DELETE` | `/api/connections/:connectionId/cancel` | Cancel outgoing `PENDING` request (requester only).                                                                                                                                      |
| `DELETE` | `/api/connections/:connectionId`        | Remove an `ACCEPTED` connection (either participant).                                                                                                                                    |

## 8. Skill Endorsements (`/api/endorsements`)

| Method   | Path                                  | Auth             | Description                                                                                                                                  |
| -------- | ------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/endorsements/popular-skills`    | Public           | Top endorsed skills across DevConnect (query `limit`: `1`–`25`, default `8`).                                                                |
| `GET`    | `/api/endorsements/skill/:skillId`    | Optional         | Endorsements and count for a specific skill (`viewerHasEndorsed` included when signed in).                                                   |
| `GET`    | `/api/endorsements/developer/:target` | Optional         | All skill endorsement summaries & total endorsements received by `:target` (`userId` or `username`).                                         |
| `POST`   | `/api/endorsements`                   | Required         | Endorse `{ skillId }`. Requires accepted connection, blocks self-endorsement and duplicates (`409`); triggers `SKILL_ENDORSED` notification. |
| `DELETE` | `/api/endorsements/:endorsementId`    | Required (Owner) | Remove an endorsement created by the authenticated endorser (`403 FORBIDDEN` otherwise).                                                     |

## 9. Notifications (`/api/notifications`) & Socket.io

All `/api/notifications` REST endpoints require authentication (`requireAuth`).

| Method  | Path                                      | Description                                                                                    |
| ------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `GET`   | `/api/notifications`                      | List notifications (query params: `unreadOnly=true\|false`, `limit`: `1`–`100`, default `50`). |
| `GET`   | `/api/notifications/unread-count`         | Return current unread count (`{ unreadCount }`).                                               |
| `PATCH` | `/api/notifications/read-all`             | Mark all unread notifications for the authenticated user as read.                              |
| `PATCH` | `/api/notifications/:notificationId/read` | Mark a single notification owned by the user as read (`403` if owned by another user).         |

### Socket.io Protocol

- **Handshake Auth**: `server/src/lib/socket.ts` verifies the `devconnect_token` HTTP-only cookie (or Bearer token), confirms user existence in PostgreSQL, checks `ALLOWED_ORIGINS`, and joins the socket strictly to `user:<authenticatedUserId>`.
- **Emitted Server Events** (`@devconnect/shared` `SOCKET_EVENTS`):
  - `notification:new`: `{ notification, unreadCount }` sent to `user:<recipientId>` when a connection request, accepted request, or endorsement is committed.
  - `notification:read`: `{ notificationId, unreadCount }` synced across tabs for `user:<recipientId>`.
  - `notification:read-all`: `{ unreadCount: 0 }` synced across tabs for `user:<recipientId>`.

## 10. Personalized Dashboard (`/api/dashboard`)

| Method | Path             | Auth     | Description                                                                                                                                                                                                                                    |
| ------ | ---------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/dashboard` | Required | Returns live PostgreSQL summary (`profile`, stats for connections/projects/endorsements, recent activity feed, shared-skill developer suggestions excluding connected/pending users, trending published blog posts, and recent notifications). |

