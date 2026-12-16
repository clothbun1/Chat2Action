# Chat2Action Deployment, Staging & Recovery Runbook

## 1. Environment Variables & Bindings

| Name | Where Used | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Cloudflare Secret / Pages Env / Node `.env` | Required server-side Google Gemini API key. Never expose to the browser. |
| `GEMINI_MODEL` | Cloudflare Var / Node `.env` | Optional model override (defaults to `gemini-3.5-flash-lite`) for instant model failover without a code change. |
| `ALLOWED_ORIGINS` | Cloudflare Var / Node `.env` | Optional comma-separated additional allowed origins (staging / custom domains) merged with default origins (`https://chat2action.app`, `https://www.chat2action.app`, localhost). |
| `RATE_LIMITER` | Cloudflare Workers Binding | Recommended Cloudflare Rate Limiting binding for distributed edge rate enforcement (`20 req / 60s` per IP fallback exists in-memory). |

## 2. Staging Deployment & Verification

1. **Build and test locally first:**
   ```bash
   npm run lint
   npm test
   npm run build
   ```
2. **Configure staging secret (one-time per environment):**
   ```bash
   npx wrangler secret put GEMINI_API_KEY --env staging
   ```
3. **Deploy to staging:**
   ```bash
   npx wrangler deploy --env staging
   ```
4. **Verify staging health & security headers:**
   - `GET https://<staging-worker-url>/api/health` returns `200 OK` with `{"ok":true,"service":"chat2action"}`.
   - `GET https://<staging-worker-url>/non-existent-route` returns `404` HTML with `X-Robots-Tag: noindex, nofollow`.
   - `GET https://<staging-worker-url>/privacy` and `/terms` return `200 OK` with `Content-Security-Policy` containing `script-src 'self'`.
   - Run a live text, audio, and screenshot extraction against `/api/extract`.

## 3. Production Deployment

1. Ensure CI checks (`lint`, `test`, `build`, `npm audit`) are green.
2. Set production secret (first-time setup):
   ```bash
   npx wrangler secret put GEMINI_API_KEY
   ```
3. Build and deploy:
   ```bash
   npm run build
   npx wrangler deploy
   ```
4. Confirm `GET https://chat2action.app/api/health` returns HTTP `200`.

## 4. Rollback Procedure

If a production deployment shows elevated `5xx` error rates in structured JSON logs or broken extraction behavior:

```bash
# Inspect recent deployments
npx wrangler deployments list

# Immediately roll back to the previous healthy version
npx wrangler rollback
```

If an upstream Gemini model incident causes timeouts (`504`) or `502`/`503` responses, fail over without redeploying source code by updating `GEMINI_MODEL` in Cloudflare Dashboard -> Workers -> Settings -> Variables & Secrets (or via `wrangler.jsonc` vars) to another supported Gemini Flash model.

## 5. Disaster Recovery & Data Model

- Chat2Action maintains **zero server-side database state**; all user history resides locally in each user's browser (`localStorage`) and can be cleared per device via **Recent History -> Delete All Local Browser Data** or the **Privacy Policy** dialog.
- Recovery from a Worker/Pages outage requires only re-deploying this stateless repository from Git and restoring the `GEMINI_API_KEY` secret binding.
