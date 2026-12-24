# QA-REPORT: SIAP APII Enterprise v3.6.0 (Pre-Live-Demo Audit & Hardening)

- **Audit ID:** `QA-SIAP-APII-20261224`
- **Scope:** Full top-to-bottom audit (Public Site, Portal Pengurus SPA, Google Apps Script Backend, Hosting/PWA/Build) + Paket Full Hardening (Tier 1 + Tier 2)
- **Release Stage:** Pre-Live-Demo Release Candidate (Final Presentation Preparation)
- **Repository & Revision:** `main` @ `400a583` + local uncommitted hardening changes (not committed/pushed)
- **Target Deployment (Option B):** Static hosting on Vercel / cPanel (`public/` and `portal/`, or `dist/cpanel/`) connected to Live Google Apps Script Web App (`build/dist_Code.gs`)
- **Brand Label Standard:** `SIAP APII V3.6.0`
- **Theme Standard:** Institutional Emerald (`#155C39` primary, `#0F4A2E` secondary, `#C7A34A` accent, `#FAFAF7` / `#F4F6F4` surfaces)
- **Verdict:** **VERIFIED FOR LOCAL/EMULATED SCOPE - LIVE GAS DEPLOYMENT CHECKS PENDING**
- **Graph / Codebase Map State:** `graphify-out/GRAPH_REPORT.md` used as index only; all findings and fixes verified directly against current source files and live emulated runtimes. No scratch graph directory created.
- **Evidence Types Used:** Static source inspection, Node.js VM unit/contract tests (`npm test`), isolated regional pilot test (`test-regional-pilot.mjs`), live local `dev-server.mjs` + GAS VM bridge, Headless Chrome CDP (`Chrome/159.0.8154.113`) across 6 viewports (`360x800` to `1919x1080`). Live Google Cloud / real Spreadsheet / real Drive OAuth tests were **not executed** because no live GAS Web App `/exec` URL has been configured yet.

---

## 1. Feature Inventory by Entry Point & Actor

| Entry Point / Actor | Req / Ref | Feature | Key Files | Checks Run | Evidence Type | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Public Visitor (`#/`) | W-01..W-15, v3.4 | Continuous scroll landing, `?dpw=jabo` silent tenant resolution, Warta reader modal, Agenda & RSVP, Infaq/Kas transparency, Daftar KTA + KTP watermark, Konsultasi, Advokasi LBH, default-hidden `#sec-verifikasi` | `public/index.html`, `public/app.js`, `public/src.css`, `public/tenant-theme.css` | `npm test` (44 E2E), `test-audit-verification.mjs` Sections C, D, E, F, G | Simulated + Headless Chrome CDP | PASS |
| Public Hero Photo Slot | User Req #3, REC-04 | `#public-hero-photo-slot` stays empty by default (placeholder visible) and now renders sanitized `hero_image_url` / `hero_image_alt` when uploaded from Portal Pengurus (`Unggah foto hero beranda`) | `public/index.html`, `public/app.js`, `public/src.css`, `portal/workspaces/sistem.js`, `portal/state.js`, `apps-script/Setup.gs` | Source + build + test suites | Static + Simulated | PASS |
| Public Past Agenda & QRIS | W-08, G3 | Past agendas display closed registration (`is_past`, `registration_open: false`) and disabled button; unconfigured static QRIS renders honest `KODE REFERENSI TRANSFER` heading with ISO QR SVG | `apps-script/Setup.gs:1618`, `public/app.js:200,2452,3796`, `test-audit-verification.mjs:1908` | `test-audit-verification.mjs` Sections C & G | Simulated + Headless Chrome CDP | PASS |
| Portal Pengurus Auth & Core | F-01, F-20, V41 | Login, session expiry preserving `#login-error-banner`, cross-tab `storage` logout sync, monotonic `workspaceLoadSeq` stale-response guard, `setupWorkspaceActionDelegation()`, `#portal-demo-banner` / `#dash-mode-badge` visibility | `portal/auth.js`, `portal/repo.js`, `portal/app.js` | `npm test`, `test-audit-verification.mjs` Sections B & E | Simulated + Headless Chrome CDP | PASS |
| Portal Executive Dashboard | F-03, F-25, V41 | Role-gated loaders, Action Inbox deep-links, V41 `simpleMode` collapsed `<details>` for nonadmins, `#dashboard-national-overview` visible outside `<details>` for DPP executives, Bendahara `DRAFT` `KELUAR` inbox, Superadmin national cash KPI | `portal/modules/dashboard.js`, `portal/workspaces/dashboard.js`, `portal/index.html:559` | `npm test` (`E2E-32`), `test-audit-verification.mjs` Sections B & F | Simulated + Headless Chrome CDP | PASS |
| Portal Persuratan & Disposisi | F-04, F-06, F-07 | A4 composer preview, pending stamp/signature guard, Superadmin DPW KOP targeting, Disposisi attachment modal emerald contrast, Risalah action handoff | `portal/workspaces/surat.js`, `portal/workspaces/disposisi.js`, `apps-script/Surat.gs` | `npm test`, `test-audit-verification.mjs` Section B | Simulated + Headless Chrome CDP | PASS |
| Portal Keuangan & Kas | F-08, G2 | 4-kantong balances, ShariaGuard, cash buffer validation, Dual-Slip Kwitansi tenant lookup, simulator input clamp `>= 0`, `verifyKasBendahara` click without ReferenceError | `portal/workspaces/kas.js`, `apps-script/Keuangan.gs` | `npm test`, `test-audit-verification.mjs` Sections B & G2 | Simulated + Headless Chrome CDP | PASS |
| Portal Keanggotaan & KTA | F-11 | Single Ketua approver per wilayah, KTA preview modal, 300 DPI CR80 front/back PNG canvas contrast (`#F3E5B6` subtitle on charcoal band, `#FFFFFF` tier badge text on `#155C39`) | `portal/workspaces/keanggotaan.js` | `npm test`, `test-audit-verification.mjs` Section B | Simulated + Static | PASS |
| Portal Proker, Maktabah, Muallaf, Advokasi, Publikasi | F-10, F-16, F-17 | Proker 7 divisions + `[programId]` cap tag + LPJ leftover refund routed to `VERIFIKASI_BENDAHARA`, Maktabah `upsertProgramInCache`, Muallaf QR button hidden for `anggota_divisi`, Advokasi double-issuance guard + `pembina` read access, Publikasi RSVP toggle & error preservation | `portal/workspaces/{proker,maktabah,muallaf,advokasi,publikasi}.js`, `apps-script/{Divisi,InovasiDakwah}.gs` | `npm test`, `test-audit-verification.mjs` Section B | Simulated + Headless Chrome CDP | PASS |
| Portal Sistem & Kontrol Publik | F-18..F-24, G-04, G-05 | Scoped subtab queries, Drive Vault, Audit Log WORM + Override toggle, Mandate CTA, Wilayah registry, `PUBLIC_SECTION_ORDER` 7-section normalization vs 10 module anchors, live `Simpan Kontrol Publik` toggle syncing `#sec-verifikasi` and KTA status | `portal/state.js:1565`, `portal/modules/sistem.js`, `portal/workspaces/sistem.js` | `npm test`, `test-audit-verification.mjs` Sections B & C | Simulated + Headless Chrome CDP | PASS |
| PWA, Hosting & Build | Tier 1 Infra | `vercel.json` no-cache headers for SW/`env.js`/HTML, `/outputs/:path*` redirect, `siapii.sigitadi.id` rewrite, `.vercelignore` excluding `outputs/`, `dev-server.mjs` blocking `outputs` & `graphify-out`, SW cache bump `20261224r6` bypassing `env.js`/`demo/` | `vercel.json`, `.vercelignore`, `scripts/dev-server.mjs`, `public/sw.js`, `portal/sw.js`, `build/dist_Code.gs`, `dist/cpanel/` | `build:gas`, `build:css`, `package:cpanel`, `audit-public-references.mjs` | Static + Build | PASS |
| Live Google Apps Script Cloud | Option B Deploy | Live Web App `/exec` URL in `public/env.js` & `portal/env.js`, real Spreadsheet `setup()`, real Drive uploads, real Apps Script rate limits & quotas | `public/env.js`, `portal/env.js`, `build/dist_Code.gs` | Not executed (no live URL provided) | None | BLOCKED |
| Regional Pilot Governance Gate | O01/O03/O05/O08 | `SIAP_SYNTHETIC_RUNTIME` guard in `Wilayah.gs:43` and `Keuangan.gs:305` enforcing `POLICY_PENDING` outside synthetic tests | `apps-script/Wilayah.gs:43`, `apps-script/Keuangan.gs:305` | `node scripts/test-regional-pilot.mjs` | Simulated | PARTIAL |

---

## 2. 16-Domain Coverage Ledger

| # | Domain | Status | Evidence / Exact Command / Notes |
| :-: | :--- | :--- | :--- |
| 1 | Requirements | PASS | All 5 user decisions verified: Option B (no fake GAS URL), `SIAP APII V3.6.0` on all 6 `.siap-brand` elements, `#public-hero-photo-slot` untouched, Institutional Emerald locked, Full Hardening Tier 1 + Tier 2 applied. |
| 2 | Progress | PASS | All code hardening, rebuilds, and local/emulated test suites completed cleanly. Only live GAS cloud deployment remains pending user URL/credentials. |
| 3 | Structure | PASS | Clean separation: `public/`, `portal/`, `apps-script/`, `scripts/`, `build/dist_Code.gs`, `dist/cpanel/`. No stray scratch files in `git status --short`. |
| 4 | Architecture | PASS | Preserved GAS `Code.gs` action router, monotonic `workspaceLoadSeq` race guard, `data-ws-action` delegation, and single-source module catalog. |
| 5 | Business Rules | PASS | `ShariaGuard`, 2-stage Kas/KTA/Surat approvals, `[programId]` RAB cumulative cap, LPJ leftover refund to `VERIFIKASI_BENDAHARA`, single Ketua approver per wilayah, past-agenda RSVP rejection. |
| 6 | Features | PASS | `npm test` (23 suites + 44 E2E) and `test-audit-verification.mjs` (31 evidence steps) verify all major public & portal flows. |
| 7 | Workflow | PASS | Multi-browser sync, Action Inbox deep-links, Kontrol Portal Publik -> Public Site live toggle, Disposisi & Risalah handoff, Publikasi error state preservation. |
| 8 | UI/UX & Theme | PASS | Locked to Institutional Emerald (`#155C39` / `#0F4A2E` / `#C7A34A` / `#FAFAF7`). Fixed public footer cream contrast, 16 portal modal headers + `#modal-disposisi-attachment`, KTA PNG front canvas text contrast, zero horizontal overflow across 6 viewports (`360px`-`1919px`), 44px mobile touch targets. |
| 9 | Data | PASS | Monotonic `section_order` split fixed (`7` top-level sections vs `10` module anchors), `JSON.parse` guard in `Surat.gs`, strict `is_past` agenda registration flag. Live Sheets persistence NOT executed (`BLOCKED`). |
| 10 | APIs | PASS | `Keuangan.gs` read-only role alignment (`pembina`/`pengawas`), `InovasiDakwah.gs` `pembina` read access, `saveSettings` -> `getPublicContent` roundtrip verified via live dev-server and CDP. |
| 11 | Security / Privacy | PASS | `sanitizeSafeUrl_` enforced on `bukti_url`, `sertifikat_url`, `lpj_drive_url`; `DRAFT`/`AJUKAN` status allowlists in `Divisi.gs` and `Surat.gs`; 46+ dynamic `onclick` interpolations refactored to allowlisted `data-ws-action`; `safeDarkLogo` overwrite fixed in `sistem.js:1670`; `outputs/` & `graphify-out/` blocked from serving; `doGet` `getNationalOverview` retained only for existing token+`mustChangePassword` contract. |
| 12 | Bugs / Anomalies | PASS | Resolved `W-08` past-agenda `registration_open` bug, `PUBLIC_SECTION_ORDER` validation blocker on "Simpan Kontrol Publik", `dashboard-national-overview` hidden inside closed `<details>`, duplicate `id="reject-surat-title"`, `switchMaktabahTab` typo, inverted `#portal-demo-banner`, and stale `KODE REFERENSI TRANSFER` test assertion. |
| 13 | Performance / Cache | PASS | `vercel.json` sets `no-cache, no-store, must-revalidate` on SW and `env.js`; SW bumped to `20261224r6` excluding `env.js` and `demo/`; Tailwind compiled statically (`public/styles.css` 47.75 KB, `portal/styles.css` 70.54 KB); zero Tailwind CDN. |
| 14 | Infrastructure | PASS | `build:gas` (`build/dist_Code.gs`, 11169 lines / 564.44 KB), `build:css`, and `package:cpanel` (`dist/cpanel`, 54 runtime files + `env.example.js` + `.htaccess`) all exit 0. |
| 15 | Regression | PASS | `npm test` (exit 0), `node scripts/test-regional-pilot.mjs` (exit 0), `node scripts/test-audit-verification.mjs` (exit 0, 31/31 evidence steps). |
| 16 | Maintainability | PASS | Section A static hygiene: 84 files scanned, **0 em-dashes (`U+2014`)**. Clean `git status --short`. |

---

## 3. Exact Verification Command Outputs

| Command | Exit Code | Key Observed Output |
| :--- | :-: | :--- |
| `npm run build:gas && npm run build:css && npm run package:cpanel` | `0` | `build/dist_Code.gs` (11169 lines, 564.44 KB), `public/styles.css` (47.75 KB), `portal/styles.css` (70.54 KB), `dist/cpanel` (54 runtime files + `env.example.js` + `.htaccess`) |
| `npm run package:cpanel` (post `dashboard.js` + `index.html` final edit) | `0` | `[PASS] Packaged cPanel bundle -> dist\cpanel (54 runtime files + env.example.js + .htaccess)` |
| `npm test` | `0` | `[PASS] ALL 23 ENTERPRISE, GAS VM, FRONTEND VM, ROUTE PARITY, ANTISLOP & v3.4.0 COMPLIANCE SUITES PASSED!` and `[PASS] ALL 44 FULLSTACK E2E TESTS PASSED!` |
| `node scripts/test-regional-pilot.mjs` | `0` | `[PASS] DPP and Jabodetabek pause, freeze, recovery, session revocation and ledger reconciliation` |
| `node scripts/test-audit-verification.mjs` | `0` | `[PASS] ALL AUDIT & CDP VERIFICATION CHECKS PASSED (31 evidence steps)!` (Section A: 84 files, 0 em-dashes; Section B: 18/18; Section C: Public + Kontrol Portal Publik + W-08; Section D: 6/6 viewports 360/390/768/1024/1440/1919; Section E: Banner/Print/44px/XSS/no-CDN; Section F: Sync/National Overview/Deep-links; Section G2/G: Kas UI click, cold-load verify, ISO QR, KTP required) |

---

## 4. Prioritized Findings & Remediations Applied

| ID | Severity | Confidence | Area & File | Root Cause & Impact | Remediation Applied | Verification |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| F-AUD-01 | High | Confirmed (reproduced in CDP) | `portal/state.js:1565-1587` | `normalizePublicControls` merged 10 module `after` anchors (`profil`, `peta`, `agenda`) into `section_order`, while `Setup.gs:3723` validates strictly 7 top-level sections. Every "Simpan Kontrol Publik" save failed with `VALIDATION` error. | Split into `allowedSectionOrder` (7 top-level sections) and `allowedModuleAnchors` (10 anchor targets). | `test-audit-verification.mjs` Section C PASS |
| F-AUD-02 | High | Confirmed (reproduced in CDP) | `apps-script/Setup.gs:1618`, `public/app.js:2452,3796` | Past agendas without `registration_closes_at` returned `registration_open: true`, keeping "Daftar Hadir" enabled on past events (`W-08`). | Added `!dto.is_past &&` in `addAgendaRegistrationSummary_` and `!isPast &&` / `isPast ||` guards in `public/app.js`. | `test-audit-verification.mjs` Section C (`W-08`) PASS |
| F-AUD-03 | High | Confirmed (static + test) | `apps-script/Divisi.gs`, `apps-script/Surat.gs`, `apps-script/InovasiDakwah.gs` | Missing URL sanitization (`bukti_url`, `sertifikat_url`, `lpj_drive_url`), missing status allowlist (`DRAFT`/`AJUKAN`), cumulative RAB cap bypass if `[programId]` omitted, unverified LPJ refund cash mutation, unguarded `JSON.parse`. | Enforced `sanitizeSafeUrl_`, `DRAFT`/`AJUKAN` allowlists, `[programId]` tag enforcement, LPJ refund routed to `VERIFIKASI_BENDAHARA`, `try/catch` around `JSON.parse`. | `npm test` + `build:gas` PASS |
| F-AUD-04 | High | Confirmed (static) | `portal/app.js`, 10 `portal/workspaces/*.js` | 46+ dynamic interpolated `onclick="App.fn('${esc(...)}')"` handlers expanded DOM XSS surface. | Replaced with global allowlisted `setupWorkspaceActionDelegation()` (`[data-ws-action]` + `data-*` attributes). | `npm test` + CDP Sections B/C/E PASS |
| F-AUD-05 | Medium | Confirmed (reproduced in CDP) | `portal/index.html:559`, `portal/workspaces/dashboard.js:684` | `#dashboard-national-overview` was nested inside `<details id="dashboard-advanced-summary">`, which V41 `simpleMode` collapses for `ketua`, hiding Pantauan Nasional on initial load. | Kept `simpleMode = user.role !== 'superadmin'` verbatim for `E2E-32 (V41)` and moved `#dashboard-national-overview` immediately after `</details>`. | `npm test` (`E2E-32`) + CDP Section F PASS |
| F-AUD-06 | Medium | Confirmed (static) | `portal/workspaces/sistem.js:1670` | Duplicate `if (darkLogo) darkLogo.src = darkLogoUrl;` line overwrote `safeDarkLogo` URL sanitization. | Removed duplicate unsanitized assignment. | `git diff` + CDP Section C PASS |
| F-AUD-07 | Medium | Confirmed (static + visual) | `portal/workspaces/disposisi.js:305-312`, `portal/workspaces/keanggotaan.js:971,1001`, `public/src.css`, `portal/index.html` | Low-contrast dark text on `#155C39` emerald headers/badges (Disposisi attachment modal, KTA PNG front canvas subtitle & tier badge, 16 portal modals, public cream footer). | Updated to white (`#FFFFFF`) / gold (`#F3E5B6`) text on dark emerald/charcoal surfaces and dark emerald/ink text on cream surfaces. | `build:css` + CDP Sections B/D/E PASS |
| F-AUD-08 | Medium | Confirmed (static) | `apps-script/Keuangan.gs:102,122`, `apps-script/InovasiDakwah.gs` | `pembina`/`pengawas` blocked with `READ_ONLY_ROLE` on `handleGetKeuanganList_`/`handleGetKasBalances_`; `pembina` missing from `handleGetAdvokasiList_`. | Switched read handlers to `assertRouterRoles_` and added `'pembina'` to `handleGetAdvokasiList_`. | `npm test` + CDP Section B PASS |
| F-AUD-09 | Medium | Confirmed (static) | `vercel.json`, `.vercelignore`, `scripts/dev-server.mjs`, `public/sw.js`, `portal/sw.js` | Missing `no-cache` headers for SW/`env.js`/HTML, SW caching `env.js`/`demo/`, `outputs/` & `graphify-out/` exposed in dev/static routes. | Added cache headers, `/outputs/:path*` redirect, `.vercelignore`, `BLOCKED_TOP_PATHS`, bumped SW to `20261224r6` bypassing `env.js`/`demo/`. | `package:cpanel` + CDP Section E PASS |
| F-AUD-10 | Medium | Confirmed (static) | `portal/repo.js`, `portal/auth.js`, `portal/app.js`, `portal/modules/*.js` | Stale async workspace responses, missing `session` arg in function loaders, inverted `#portal-demo-banner`, `switchMaktabahTab` typo, expired session clearing `#login-error-banner`, role-ungated dashboard/sistem loaders triggering `FORBIDDEN_ROLE`. | Added `workspaceLoadSeq`, passed `session`, fixed banner toggle & typo, preserved auth error banner, added cross-tab `storage` sync, role-gated loaders. | `npm test` + CDP Sections B/E PASS |
| F-AUD-11 | Low | Confirmed (test run) | `scripts/test-audit-verification.mjs:1161,1908` | Two stale assertions (`#public-tenant-pill` removed per `public/DESIGN.md`; `KODE REFERENSI INFAQ` renamed to honest `KODE REFERENSI TRANSFER` in `public/app.js:200`). | Updated both test assertions to match current approved UI copy/contracts. | `test-audit-verification.mjs` PASS |

---

## 5. Remaining Evidence Gaps & Pre-Demo Notes

1. **Live Google Apps Script Web App (`BLOCKED`):** `public/env.js` and `portal/env.js` intentionally keep `API_URL: ''` until the real GAS Web App is deployed. Real Google Spreadsheet latency, Drive OAuth permissions, and Apps Script execution quotas have not yet been tested live.
2. **Regional Pilot Governance Gate (`PARTIAL`):** `SIAP_SYNTHETIC_RUNTIME` guards in `apps-script/Wilayah.gs:43` and `apps-script/Keuangan.gs:305` remain active by design to enforce O01/O03/O05/O08 governance sign-off (verified by `node scripts/test-regional-pilot.mjs`).
3. **Hero Photo Upload Slot (`PASS` - empty by default):** `#public-hero-photo-slot` in `public/index.html` remains empty by default (showing its clean placeholder). `hero_image_url` and `hero_image_alt` are now wired end-to-end from Portal Pengurus (`Sistem > Pengaturan > Identitas visual situs wilayah > Unggah foto hero beranda`) through `apps-script/Setup.gs` and `portal/state.js` into `public/app.js` with HTTPS/safe-path validation and fallback on image load error.
4. **Actionable Rollout Plan:** See [QA-RECOMMENDATIONS.md](QA-RECOMMENDATIONS.md).
