# AI Creator Toolkit

An open-source workspace for planning, scripting, and organizing AI-generated video projects.

## Creator workspace

- **Dashboard** — live counts, production progress, and actionable next steps.
- **Projects, characters and episodes** — organize a series and its recurring cast.
- **Storyboard** — plan numbered scenes, shots, action, camera direction, dialogue and generation prompts.
- **Prompt Library** — save, search, filter and export reusable prompts.
- **AI Assistant** — creator-focused chat powered by the secure Cloudflare Workers AI backend.
- **Production & Assets** — track media and link assets to episodes and scenes.
- **Publishing Center** — plan platforms, release dates, statuses and public links.
- **Developer Hub** — export and import a JSON workspace backup.

## Run it locally

The frontend is static HTML, CSS and JavaScript. Open index.html or serve the repository with a static file server. No frontend package installation is required.

## Data and privacy

- Workspace records are stored in browser localStorage; they are not automatically synced between devices.
- Export a backup regularly from the Developer Hub.
- Workspace context is off by default. When enabled, a short summary is sent with the assistant request.
- Never put provider credentials in frontend files or commit secrets to GitHub.

## Architecture

- index.html — application shell.
- assets/css/app.css — responsive styling.
- assets/js/app.js — application workflows and UI.
- assets/js/services/storage.js — local persistence and backup validation.
- assets/js/config.js — public Worker URL only.
- assets/js/services/api-client.js — API request boundary and live health check.
- assets/js/services/assistant-client.js — assistant request validation.
- worker.js — Cloudflare Workers AI API, origin checks, and rate limiting.
- wrangler.toml — Worker entrypoint and bindings.
- tests/smoke.test.js — source, service, startup and assistant-submit regression tests.

## AI backend

The frontend calls POST /assistant/chat on the Cloudflare Worker. The Worker uses its AI binding and CHAT_LIMITER binding; provider credentials are not stored in the browser. GET /api/health reports whether both bindings are available, and the UI checks this endpoint rather than treating a configured URL as proof that the AI is online.

The endpoint currently uses an origin allowlist and Cloudflare rate limiting. An origin allowlist is not user authentication, so this is not a complete production identity system. Do not treat workspace data as cloud-synced or private to a signed-in account; there is no account system or cloud database yet.

## Tests

Requires Node.js 20 or newer:

    node --test tests/smoke.test.js

GitHub Actions runs the suite for pushes and pull requests on main and version-2.

## Branches

main is the published GitHub Pages branch. version-2 is the active development branch. Shared fixes should be applied to both until the branches are deliberately reconciled.
