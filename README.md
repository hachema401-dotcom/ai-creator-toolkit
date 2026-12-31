# AI Creator Toolkit

An open-source workspace for planning, scripting, and organizing AI-generated video projects.

## What it does

AI Creator Toolkit keeps a video project organized from the first idea through production planning and release tracking.

### Creator workspace

- **Dashboard** — live counts, project-level production progress, and actionable next steps for episodes without scenes, scenes without prompts, unfinished assets, and unreleased items.
- **Projects** — create, edit, and delete video series; deleting a project safely removes its linked characters, episodes, scenes, assets, and release records after confirmation. Deleting an episode or scene also removes its dependent records.
- **Characters** — reusable character profiles with appearance, personality, and project assignment.
- **Episodes** — episode outlines with hooks, story development, endings, and production status.
- **Storyboard** — numbered scenes with shot type, visual direction, character action, camera direction, dialogue, duration, and generation prompt.
- **Prompt Library** — save, search, filter, copy, and export reusable prompts.
- **AI Assistant** — a creator-focused chat interface with suggested workflows and optional, limited workspace context. Live replies require a configured secure backend.
- **Production & Assets** — track generated media and link assets to episodes and scenes.
- **Publishing Center** — plan platforms, release dates, statuses, and published links.
- **Developer Hub** — export and import a workspace backup as JSON.

## Run it locally

This is a static front-end project. You can open `index.html` in a browser or serve the repository with any static file server.

No package installation is required for the application.

## Data and privacy

- Project data is currently stored in the browser using `localStorage`.
- Use the Developer Hub to export a JSON backup regularly.
- Import validates the backup structure and record IDs before replacing the included sections.
- Browser data is local to that browser and device; it is not automatically synchronized to an account or cloud.
- Do not put private API keys or provider secrets in front-end JavaScript.

## Architecture

- `index.html` — application shell and page markup.
- `assets/css/app.css` — visual design and responsive layout.
- `assets/js/app.js` — UI behavior and creator workflows.
- `assets/js/services/storage.js` — browser persistence and backup validation.
- `assets/js/config.js` — public backend URL configuration (no secrets).
- `assets/js/services/api-client.js` — secure backend request boundary.
- `assets/js/services/assistant-client.js` — validates assistant messages and calls the backend chat endpoint.
- `tests/smoke.test.js` — automated source and service tests.

The AI Assistant UI and provider-neutral client are in place, but no live AI model is connected yet. A first Cloudflare Worker scaffold is available in `backend/worker.js`, with setup notes in [`backend/README.md`](backend/README.md) and deployment configuration in `wrangler.toml`. It is not deployed or connected yet; the browser API URL remains blank until a protected backend is configured. Configure apiBaseUrl in assets/js/config.js with your backend URL. The backend must implement POST /assistant/chat and return JSON with a non-empty reply string. It must keep provider credentials server-side, authenticate users, validate input, enforce rate limits, and handle model-provider calls. Workspace context is off by default and only a limited summary is sent when the user opts in. No cloud database, authentication system, or publishing provider is connected yet. A production backend must keep provider credentials server-side and enforce authentication, authorization, validation, and rate limits.

## Run automated tests

Requires Node.js 20 or newer:

```bash
node --test tests/smoke.test.js
```

GitHub Actions runs the same suite for pushes and pull requests targeting `version-2`.

## Development branch

Active improvements are being made on `version-2`. The `main` branch remains separate and is not changed by development commits.
