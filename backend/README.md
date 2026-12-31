# AI Creator Toolkit backend

This folder contains the first server-side assistant gateway. The static GitHub
Pages site cannot safely hold a model-provider API key, so this Worker keeps the
provider call on the server.

## Current status

- The Worker implements `POST /assistant/chat`.
- It validates the origin, request size, message length, and response shape.
- It keeps the provider key in a server-side environment secret.
- It includes a small in-memory per-IP throttle as a development safeguard.
- It is **not production-ready authentication or abuse protection**. In-memory
  limits can reset or differ across Worker instances. Add Cloudflare rate-limiting
  rules and a real user/session or bot-verification layer before public launch.

## Configure when an adult account owner is ready

1. Deploy this folder as a Cloudflare Worker using the Cloudflare dashboard or Wrangler.
2. Set `APP_ORIGIN` to the exact GitHub Pages origin, without a trailing slash:
   `https://hachema401-dotcom.github.io`
3. Set `AI_MODEL` to a model supported by the chosen OpenAI-compatible provider.
4. Add `AI_API_KEY` as a Worker secret. Never put it in GitHub files, frontend
   JavaScript, screenshots, or chat messages.
5. Add provider billing only after an adult account owner reviews pricing and limits.
6. Configure Cloudflare rate limits and access/bot protection before sharing the
   endpoint publicly.
7. Set `apiBaseUrl` in `assets/js/config.js` to the deployed Worker base URL.

The Worker accepts an optional `AI_API_URL` environment variable for a compatible
chat-completions endpoint. If omitted, it uses the OpenAI API endpoint.

## Local contract

Request:
```json
{ "message": "Help improve this episode idea", "context": {} }
```

Success:
```json
{ "reply": "..." }
```

No API key or provider secret is required to commit this source code.
