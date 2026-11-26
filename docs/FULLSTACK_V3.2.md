# SIAP APII v3.2.0: Fullstack Server-Authoritative (Portal <-> GAS)

## Decisions (Final)

1. **Goal:** both portals read and write through the GAS + Sheets backend, and the server is the source of truth.
2. **Demo mode stays, but only when asked for explicitly:** `RUNTIME_MODE='demo'` only when the host matches `^(www\.)?siapii\.sigitadi\.id$` or the URL has `?demo=1` (persisted in sessionStorage for the tab). Demo mode shows a visible "MODE DEMO" banner. Every other host runs `'server'`. **Remove the silent fallback to localStorage when the API fails.** In server mode, a missing API or a network failure shows an error state with a retry button.
3. **Sync is server-authoritative.** Each write awaits GAS while its button shows a loading/disabled state. The server returns the final record(s), including numbers it assigns (surat/BKM/BKK/NIA/agenda via LockService), and the in-memory cache is updated from that. Reads: a per-workspace snapshot loads when the workspace opens or the tenant switches, plus a "Muat ulang" button. In server mode the db snapshot is **never persisted to localStorage** (UU PDP). Only the session token is stored.
4. **Accounts:** `setup()` creates only **1 Superadmin with a random password** printed via `Logger.log`, and that user must change the password on first login. Other users are created through IAM (`saveUser`) with a temporary password, and they also must change it. Fixture accounts with known passwords (the current roster, `Demo123`) are seeded **only** by an explicit `seedDevFixtures_()` called from the dev-server/test harness. They are never created by `setup()`.
5. **Uploads:** base64 inside the JSON POST. Images are compressed in the browser to WebP (KTP <200KB, other photos <500KB). PDF max 5MB. A mime allowlist applies. Files are stored **private** in Drive Vault and viewed through a role-checked server action that returns base64.
6. **Scope:** all 10 workspaces (dashboard, surat, disposisi, kas, proker, keanggotaan, advokasi, muallaf, maktabah, sistem) plus the Portal Publik, in phases: foundation, then core modules, then the rest.
7. **Verification:** local end-to-end through the dev-server GAS VM bridge, plus an extended test suite. The user deploys to Apps Script manually, guided by a README section. No clasp, no deploy from this machine.
8. **Split `portal/app.js` per workspace** (classic scripts, no bundler) so workers own separate files.
9. **Docs:** log "Revisi v3.2.0" in `revisi.md` before any code. At the end, update `README.md` (manual GAS deploy steps and demo mode) and the status/log section of `prd.md` (section D, "Log Pembaruan Resmi"), and set `package.json` version to 3.2.0.

## Target Architecture (Contract for Every Worker)

- **Envelope:** every GAS response is `{ ok: boolean, data?: any, error?: string, code?: string }`. Codes: `AUTH_EXPIRED`, `PASSWORD_CHANGE_REQUIRED`, `READ_ONLY_ROLE`, `FORBIDDEN_TENANT`, `VALIDATION`, `SHARIA_GUARD`, `NOT_FOUND`. Every mutation returns the full updated record(s) in snake_case in `data`.
- **Script load order in `portal/index.html`:** `config.js` -> `state.js` -> `repo.js` -> `adapters.js` -> `demo/core.js` -> `demo/accounts.js` -> `modules/*.js` -> `lib/a4.js` -> `auth.js` -> `workspaces/*.js` -> `app.js` (shell; `init` on DOMContentLoaded). `window.App` stays the single public namespace, so every `App.xxx` used by inline `onclick` handlers in `index.html` and in template strings must still exist.
- **`portal/repo.js` (Repo core):** `Repo.call(action, payload, {timeoutMs})` returns a Promise of the envelope. In server mode it goes through `ApiClient.request`. In demo mode it calls `DemoBackend.handle(action, payload, session)`. It also provides `Repo.loadWorkspace(ws, {tenant})`, which runs the module's declared loaders in parallel and fills the in-memory cache. `Repo.status(ws)` returns `'idle'|'loading'|'ready'|'error'` plus the error message. There is an event hook so the UI can re-render. A global handler sends `AUTH_EXPIRED` to the login screen with a message and `PASSWORD_CHANGE_REQUIRED` to a forced change-password modal. Upload actions use a 30s timeout; everything else uses 10s.
- **`portal/modules/<ws>.js`** (one per workspace, owned by that module's worker): `fromServer` adapters (snake_case to the existing client shape, so render code changes little), the loader list (which `get*` actions the workspace needs), and **demo handlers**. Demo handlers carry the business logic now inline in app.js (status transitions, `generateNextNomor*`, Sharia guard, audit) moved behind the same action names as GAS and registered through `DemoBackend.register(action, fn)`.
- **`portal/workspaces/<ws>.js`:** UI only. It renders from the cache and calls `Repo.call(...)` for every write, never `State.getDb()` mutation plus `saveDatabase()`. **Every data view needs loading, empty and error states (antislop R-27).** Buttons are disabled while busy, and toasts show the server error text.
- **`public/`:** reads warta/agenda/wilayah/causes/kas transparency (aggregated balances only)/verification from GAS GET actions. Writes (registerMember with the watermarked KTP as base64 WebP, advokasi, konsultasi, recordVisitor) use POST. Demo mode keeps the shared localStorage db.
- **Database.gs:** new columns are appended at the **end** of the schema arrays only (index-based mapping). `setup()` must idempotently append missing headers to existing sheets. New column: `must_change_password` on `Sheet_Users`.

## File Ownership (No Two Authors Share a File)

| Worker | Owns |
|---|---|
| `backend` | `apps-script/*.gs`, `build/dist_Code.gs` (only via `npm run build:gas`), `scripts/dev-server.mjs`, new `scripts/lib/gas-vm.mjs`, `docs/API_CONTRACT.md` |
| `client` | `portal/config.js`, `portal/state.js`, `portal/auth.js`, new `portal/repo.js`, `portal/adapters.js`, `portal/demo/core.js`, `portal/demo/accounts.js`, `portal/sw.js`, `portal/manifest.json`, `public/config.js`, and, **from Phase B on**, `portal/index.html` (module workers request markup changes from client on the board) |
| `splitter` (Phase A only) | `portal/app.js`, `portal/index.html` (script tags only), new `portal/workspaces/*.js`, `portal/lib/a4.js`, harness load paths in `scripts/test-superadmin-suite.mjs` |
| `mod-surat`, `mod-disposisi`, `mod-kas`, `mod-anggota` (Phase B) | `portal/workspaces/<ws>.js` and `portal/modules/<ws>.js` for their module. `mod-surat` also owns `portal/lib/a4.js` |
| `public` (Phase B) | `public/app.js`, `public/index.html`, `public/sw.js` |
| `verifier` | new `scripts/test-fullstack-e2e.mjs`, the `package.json` `test` script, `.github/workflows/ci.yml`. Reports only; never fixes others' files |
| `qa` (Phase B on) | no source files. Runs the dev-server and browser/CDP click-throughs, posts findings by name to the owning worker |
