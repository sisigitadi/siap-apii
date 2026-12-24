# QA-RECOMMENDATIONS: SIAP APII Enterprise v3.6.0 (Pre-Live-Demo & Post-Demo Plan)

- **Audit ID:** `QA-SIAP-APII-20261224`
- **Companion Report:** [QA-REPORT.md](QA-REPORT.md)
- **Target Deployment:** Option B (Vercel / cPanel static hosting + Live Google Apps Script Web App)
- **Note:** This document separates release-blocking live-demo steps from near-term enhancements and post-demo architectural investments.

---

## Ordered Action Table

| ID | Type | Priority | Related Finding / Evidence | Affected Modules | Technical Reason | Expected Outcome | Prerequisites | Implementation Steps | Risk | Acceptance Test |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| REC-01 | Update | **Release Blocker** | Live GAS Cloud `BLOCKED` (`QA-REPORT.md` Sec. 1 & 5) | `build/dist_Code.gs`, Google Apps Script project, Google Sheet | Backend GAS has been validated in Node VM only; live Google Sheet/Drive deployment is required for live demo mode. | Live `/exec` endpoint serves API requests backed by production spreadsheet and Drive vault. | Google account owner access to target Spreadsheet & Drive folder. | 1) Create/open target GAS project. 2) Paste `build/dist_Code.gs` (11169 lines, 564.44 KB). 3) Run `setup()` once on clean spreadsheet. 4) Deploy > New Deployment > Web App (`Execute as: Me`, `Who has access: Anyone`). 5) Copy `/exec` URL. | Low (fresh sheet recommended; do not overwrite existing live data without backup). | `GET <exec-url>?action=ping` returns `{ ok: true }` with `SIAP APII` metadata. |
| REC-02 | Update | **Release Blocker** | `API_URL: ''` intentionally blank in `public/env.js` & `portal/env.js` | `public/env.js`, `portal/env.js`, `dist/cpanel/env.js` (or `env.example.js`) | Without `API_URL`, frontend defaults to Demo Mode or shows unconfigured API banner. | Public site and Portal Pengurus talk directly to Live GAS; `#portal-demo-banner` and `#dash-mode-badge` remain hidden. | Completed `REC-01` (`/exec` URL ready). | 1) Paste `/exec` URL into `API_URL` in `public/env.js` and `portal/env.js` (for Vercel) or `dist/cpanel/env.js` (for cPanel). 2) Redeploy static files (note: `vercel.json` disables caching on `env.js` and SW). 3) Hard-refresh browser (`Ctrl+Shift+R`) to confirm SW `20261224r6`. | Low; rollback by clearing `API_URL` or reverting previous deployment. | Open `/` and `/pengurus/`: zero demo banner visible, login authenticates against live GAS, `#sec-verifikasi` toggle saves and persists after reload. |
| REC-03 | Revision | **Pre-Rollout Gate (DPW)** | `SIAP_SYNTHETIC_RUNTIME` guard (`Wilayah.gs:43`, `Keuangan.gs:305`) | `apps-script/Wilayah.gs`, `apps-script/Keuangan.gs`, `scripts/test-regional-pilot.mjs` | Regional onboarding & pilot accounting mutations enforce `POLICY_PENDING` outside synthetic tests until O01/O03/O05/O08 governance decisions are formally signed off. | Intentional safety gate prevents unapproved multi-DPW production mutations before leadership sign-off. | Written sign-off from DPP leadership on O01, O03, O05, O08 governance policies. | Keep guards intact for DPP-centered live demo. Only after formal sign-off, update policy flags with regression updates to `scripts/test-regional-pilot.mjs`. | Medium (financial/authority impact if lifted prematurely). | `node scripts/test-regional-pilot.mjs` updated and passing against new policy matrix. |
| REC-04 | Upgrade | **Done (Local/Emulated)** | `#public-hero-photo-slot` upload wiring (`QA-REPORT.md` Sec. 5) | `portal/workspaces/sistem.js`, `portal/state.js`, `apps-script/Setup.gs`, `public/app.js`, `public/src.css` | Implemented end-to-end `hero_image_url` + `hero_image_alt` branding fields (empty by default, max 1600px edge / 500 KB WebP upload to `06_ASSET_CMS`, strict HTTPS/safe-path validation, `onerror` placeholder fallback). | Pengurus can upload/replace the public landing hero photo directly from Portal Pengurus. | None (completed). | Deployed with Vercel frontend; live Drive upload awaits `REC-01` & `REC-02`. | Low (additive optional field). | Uploading a photo in Portal Pengurus renders inside `#public-hero-photo-slot` on `/` without layout shift or XSS risk. |
| REC-05 | Hardening | **Pre-Demo Quick Check** | Uncommitted `outputs/` folder & `dist/cpanel/` verification | `vercel.json`, `.vercelignore`, `scripts/dev-server.mjs`, `outputs/` | `outputs/` is blocked from Vercel/dev-server, yet remains untracked in git workspace. | Clean repository before release tagging and no accidental static leaks. | Review whether any reference snapshots in `outputs/` must be kept locally. | Verify `outputs/` is absent from deployed Vercel output and cPanel zip; add `outputs/` to `.gitignore` if it is purely local scratch output. | Low. | Visiting `<host>/outputs/` redirects to `/` (Vercel) or returns 403/404 (cPanel/dev-server). |
| REC-06 | Hardening | **Post-Demo (Tier 3)** | Session token storage & live telemetry | `portal/auth.js`, `apps-script/Auth.gs`, `apps-script/Code.gs` | Browser-stored bearer tokens depend on strict XSS hygiene; live GAS lacks structured quota/error alerting. | Reduced session hijack blast radius and proactive visibility into GAS 429/timeout spikes. | Post-demo engineering sprint. | 1) Evaluate shorter TTL + sliding token rotation and CSP tightening after live domain finalization. 2) Add optional daily GAS error/quota digest log in `Sheet_AuditLog`. | Medium (requires auth session contract coordination). | Expired/rotated tokens return `AUTH_EXPIRED` cleanly across tabs without data loss. |
| REC-07 | Upgrade | **Post-Demo (Tier 3)** | Automated CI quality gates | `.github/workflows/` (new), `scripts/test-audit-verification.mjs` | All 3 test suites pass locally, but regressions can slip if not gated on every PR. | Automated Lighthouse/axe contrast, `npm test`, `test-regional-pilot.mjs`, and Headless Chrome CDP checks on push/PR. | Git hosting CI enabled. | Add CI workflow running `build:gas`, `build:css`, `package:cpanel`, `npm test`, `test-regional-pilot.mjs`, and `test-audit-verification.mjs`. | Low. | CI blocks merges when any suite or zero em-dash check fails. |

---

## Pre-Demo Deployment Checklist (3 Steps)

1. **Deploy Live Google Apps Script (`REC-01`):**
   - Paste [dist_Code.gs](../../build/dist_Code.gs) into your GAS project, run `setup()` once on the clean Spreadsheet, and deploy as Web App (`Execute as: Me`, `Who has access: Anyone`). Copy the `/exec` URL.
2. **Configure `env.js` & Deploy Static Site (`REC-02`):**
   - Set `API_URL` in `public/env.js` and `portal/env.js` (for Vercel) or `dist/cpanel/env.js` (when uploading [dist/cpanel/](../../dist/cpanel/) to cPanel).
   - Confirm `#portal-demo-banner` and `#dash-mode-badge` are hidden on live URL, and verify `Kontrol Portal Publik` saves and toggles `#sec-verifikasi` cleanly.
3. **Test Hero Photo Upload (`REC-04`):**
   - After live GAS (`REC-01`) & `env.js` (`REC-02`) are connected, test **Unggah foto hero beranda** inside **Portal Pengurus > Sistem > Pengaturan > Identitas visual situs wilayah** and click **Simpan Kontrol Publik**. `#public-hero-photo-slot` remains a clean placeholder until a photo is uploaded.

---

## Note on Existing Verified Guards (Do Not Remove Without Sign-Off)

- Keep `SIAP_SYNTHETIC_RUNTIME` guards in `apps-script/Wilayah.gs:43` and `apps-script/Keuangan.gs:305` until `REC-03` (O01/O03/O05/O08) governance approval is recorded.
- Keep `simpleMode = user.role !== 'superadmin'` in `portal/workspaces/dashboard.js:684` (enforced by `E2E-32 V41`); Pantauan Nasional stays visible to DPP executives because `#dashboard-national-overview` now sits directly outside `<details id="dashboard-advanced-summary">` in `portal/index.html:559`.
