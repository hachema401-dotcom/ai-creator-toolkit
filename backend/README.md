# AI Creator Toolkit backend

The authoritative backend entrypoint is the repository-root worker.js. The legacy backend/worker.js file re-exports that implementation so older references cannot drift into a different provider architecture.

## Cloudflare bindings

The Worker expects:

- AI: Cloudflare Workers AI binding.
- CHAT_LIMITER: Cloudflare Rate Limiting binding (8 requests per 60 seconds, per configured key and Cloudflare location).

The matching Wrangler configuration is in wrangler.toml. Keep the binding namespace ID aligned with the Cloudflare account configuration. Never commit provider keys or other secrets.

## API

- GET /api/health reports whether the AI and rate-limit bindings are available.
- POST /assistant/chat accepts JSON with a message (up to 4,000 characters) and optional workspace context; success returns a non-empty reply.

The endpoint has an origin allowlist and rate limiting, but origin checks are not authentication. There is no user account system or cloud workspace database yet. Treat the current backend as a development-stage assistant service, not as a complete multi-user production platform.
