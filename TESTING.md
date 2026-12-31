# Testing AI Creator Toolkit

The project includes a dependency-free smoke and service test suite using Node.js built-in modules.

## Run the tests

From the repository root, with Node.js 20 or newer:

```bash
node --test tests/smoke.test.js
```

The suite checks:
- JavaScript syntax and service loading order.
- Unique HTML IDs and application DOM references.
- Storage adapter validation and persistence behavior.
- Backup validation and rollback after a simulated storage failure.
- Project edit/delete controls and dependency-safe project, episode, and scene cleanup.
- API client configuration, path validation, JSON requests, and cookie credentials.
- Stylesheet selector integrity and project-form event-listener uniqueness.

These are automated source and service tests. They do not replace testing the interface in real desktop and mobile browsers.
