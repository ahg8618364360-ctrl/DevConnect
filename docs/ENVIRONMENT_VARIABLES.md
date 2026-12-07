# DevConnect Environment Variable Guide

All backend environment variables are parsed and validated in [server/src/config/env.ts](../server/src/config/env.ts). Client runtime configuration is read via Vite build-time env vars (`import.meta.env.VITE_*`).

## Backend Variables (`server/.env`)

| Variable                  | Required  | Default                                                           | Description & Production Notes                                                                                                     |
| ------------------------- | --------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`                    | No        | `5000`                                                            | HTTP port (`1`–`65535`). Railway injects `PORT` automatically.                                                                     |
| `NODE_ENV`                | No        | `development`                                                     | Set to `production` on Railway (enables `trust proxy` = `1` and HTTPS `Secure` cookies).                                           |
| `CLIENT_URL`              | Prod: Yes | `http://localhost:5173`                                           | Primary frontend origin used as fallback CORS origin and OAuth post-login redirect target. Set to `https://<your-app>.vercel.app`. |
| `ALLOWED_ORIGINS`         | Prod: Yes | Value of `CLIENT_URL`                                             | Comma-separated list of trusted origins for Express CORS, `verifyOrigin` CSRF middleware, and Socket.io CORS.                      |
| `DATABASE_URL`            | Yes       | `undefined`                                                       | PostgreSQL connection string. Use Neon pooled/direct URL with `?sslmode=require` in production.                                    |
| `JWT_SECRET`              | Yes       | `undefined`                                                       | Signing secret for HS256 JWT cookies and HMAC-SHA256 OAuth state (`>= 32` characters). Generate with `openssl rand -hex 32`.       |
| `JWT_EXPIRES_IN`          | No        | `7d`                                                              | Persistent session JWT lifetime when `rememberMe` is enabled.                                                                      |
| `JWT_ISSUER`              | No        | `devconnect-api`                                                  | Expected `iss` claim validated on every JWT verification.                                                                          |
| `JWT_AUDIENCE`            | No        | `devconnect-client`                                               | Expected `aud` claim validated on every JWT verification.                                                                          |
| `AUTH_COOKIE_NAME`        | No        | `devconnect_token`                                                | HTTP-only cookie name storing the JWT.                                                                                             |
| `COOKIE_SAME_SITE`        | Prod: Yes | `lax`                                                             | Allowed values: `lax`, `strict`, `none`. **Must be `none` when Vercel and Railway use different domains.**                         |
| `COOKIE_SECURE`           | No        | Auto (`true` if `NODE_ENV=production` or `COOKIE_SAME_SITE=none`) | Enforces `Secure` attribute on auth cookies (`true` recommended explicitly in production).                                         |
| `RATE_LIMIT_WINDOW_MS`    | No        | `900000`                                                          | Auth rate-limit window duration in ms (`15` minutes).                                                                              |
| `RATE_LIMIT_LOGIN_MAX`    | No        | `20`                                                              | Max login attempts per IP per window.                                                                                              |
| `RATE_LIMIT_REGISTER_MAX` | No        | `10`                                                              | Max registrations per IP per window.                                                                                               |
| `RATE_LIMIT_OAUTH_MAX`    | No        | `20`                                                              | Max GitHub OAuth requests per IP per window.                                                                                       |
| `GITHUB_CLIENT_ID`        | Optional  | `undefined`                                                       | GitHub OAuth App Client ID. If unset, GitHub OAuth endpoints return `503 OAUTH_NOT_CONFIGURED`.                                    |
| `GITHUB_CLIENT_SECRET`    | Optional  | `undefined`                                                       | GitHub OAuth App Client Secret.                                                                                                    |
| `GITHUB_CALLBACK_URL`     | Optional  | `http://localhost:5000/api/auth/github/callback`                  | Set to `https://<your-api>.up.railway.app/api/auth/github/callback` in production.                                                 |
| `CLOUDINARY_CLOUD_NAME`   | Optional  | `undefined`                                                       | Cloudinary cloud name for avatar upload storage. If unset, avatar upload returns `503`.                                            |
| `CLOUDINARY_API_KEY`      | Optional  | `undefined`                                                       | Cloudinary API key.                                                                                                                |
| `CLOUDINARY_API_SECRET`   | Optional  | `undefined`                                                       | Cloudinary API secret.                                                                                                             |
| `CLOUDINARY_FOLDER`       | No        | `devconnect/avatars`                                              | Target Cloudinary folder for uploaded avatars.                                                                                     |

## Frontend Variables (`client/.env` / Vercel)

| Variable       | Required  | Default      | Description                                                                                                                              |
| -------------- | --------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_URL` | Prod: Yes | `""` (empty) | Backend API & Socket.io origin (`https://<your-api>.up.railway.app`, no trailing slash). Leave unset or `http://localhost:5000` locally. |

## Cross-Origin Production Checklist (Vercel + Railway)

When deploying the frontend to Vercel (`https://devconnect.vercel.app`) and the API to Railway (`https://devconnect-api.up.railway.app`):

1. Set `CLIENT_URL=https://devconnect.vercel.app` and `ALLOWED_ORIGINS=https://devconnect.vercel.app` on Railway (no trailing slashes).
2. Set `COOKIE_SAME_SITE=none` and `COOKIE_SECURE=true` on Railway so browsers transmit the `HttpOnly` JWT cookie across origins over HTTPS (`credentials: 'include'` on fetch and `withCredentials: true` on Socket.io).
3. Set `VITE_API_URL=https://devconnect-api.up.railway.app` in Vercel Environment Variables and trigger a rebuild (Vite bakes `VITE_*` variables into the static client bundle at build time).
