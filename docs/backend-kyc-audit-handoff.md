> Update — 2026-12-10: the eight KYC/dashboard items selected by the user have now been implemented locally in the backend and frontend. See [implementation and test results](kyc-dashboard-implementation-20261210.md). Deployed browser retest is now recorded in that report, with partial/unverified checks explicitly separated. The older findings below are historical evidence, not the current implementation status.

# Backend handoff: merchant KYC and audit slides 2–3 (2026-12-08)

Source: "Ashamco Express Audit – waybills & WMS, Version 1", slides 2 (Onboarding & KYC) and 3 (Admin dashboards).
Backend contract inspected: OpenAPI embedded in `https://api.v1.dev.e5hh6.ashamcoexpress.com/docs` (113 paths). It documents request bodies and query parameters but **almost no response schemas**, so every response-shape assumption below is unverified. The backend repo is not available to the frontend team; no backend source was modified.

## 1. Merchant KYC

Frontend (src/app/main/kyc-app): persistent `KycAlert` for merchants, `Verify` dialog, withdrawal gate, administrator review list at `/kyc-requests/:userId`, KYC row on the merchant profile.

Contract used (already in the spec):
- Submit: `POST /v1/requests` `{type:"authorization", userType, name?, crNumber?, crUrl?, taxNumber?, taxCertificateUrl?, identityUrl?, freelanceDocumentUrl?, notes?}`
- List: `GET /v1/requests?type=authorization[&userId&status&userType&search&page&pageSize]`
- Review: `PATCH /v1/requests/:id` `{status:"approved"}` or `{status:"rejected", notes}` (admin only)
- "KYC approved" = the merchant has an approved `authorization` request. `user.isAuthorized` is **not** used: it already gates carriers with `isAuthorizationRequired`.

Backend work needed:
1. **Server-side enforcement.** `POST /v1/requests` with `type=withdrew|walletCharge` must reject merchants without an approved `authorization` request. Today the block exists only in the frontend and can be bypassed with a direct API call.
2. **IBAN certificate and short national address.** The audit lists them as mandatory KYC fields. No request field exists. The frontend shows both disabled and never sends, stores, or hides them in `description`/`notes`. Please add fields (for example `ibanCertificateUrl`, `nationalAddress`) and tell us the names.
3. **Required fields per `userType`.** The spec does not say which fields each type requires. The frontend assumes: individual → `identityUrl`; company → `crNumber`, `crUrl`, `taxNumber`, `taxCertificateUrl`; smallStore → `freelanceDocumentUrl`; other → `notes`. Please confirm or correct.
4. **Staff grant.** The staff feature enum in `PATCH /v1/users/{id}` has no KYC feature, so review is administrator-only. Add a grant (or confirm reuse of an existing one).
5. **One active submission.** Confirm behaviour for resubmission after rejection and for duplicate pending submissions (the frontend lets a merchant resubmit only after rejection).
6. **Response schemas** for `GET/PATCH /v1/requests` (fields `userId`, `user`, `updatedBy`, `status`, KYC fields) and `GET /v1/requests` `search` coverage.
7. **File URLs.** `crUrl`, `taxCertificateUrl`, `identityUrl`, `freelanceDocumentUrl` are plain strings in the spec (no `format: uri`). Confirm allowed hosts (presigned upload URLs) and that PDFs/images are accepted.

## 2. Slide 2, other items

| Requirement | Frontend status | Backend dependency |
|---|---|---|
| Quick activation with OTP, then KYC | KYC added. OTP/phone/email-linking left as the current policy (phone/email contact verification stays as restored on 2026-11-16). **Conflict with the audit is open for separate confirmation.** | none new |
| Affiliate isolation | Info tab now shows a "Net commission" card (the summary's `profits`). The **Customers tab still shows referred merchants' names, shipment counts and prices** and lets affiliates edit those prices (AGENTS.md rule). Not changed: needs a product decision. | `POST /v1/users/affiliates/summary` response is undocumented: confirm whether `profits` is net commission. `GET /v1/users?referredById` response fields undocumented: confirm the backend returns only what an affiliate may see. |
| Admin RBAC | One-click presets (operations manager, accountant, technical support) in the admin editor, applied only on click. Warehouse keeper preset is shown disabled. | No grantable feature for storage/warehouse (storage endpoints are administrator-only). `applications`, `customers`, `affiliate-merchants` are used by the frontend but absent from the spec's feature enum; `products`, `package-requests`, `plans`, `notifications` are in the enum but not editable. |
| Audit log for every edit | Log viewer is read-only and administrator-only; type filter now covers all 8 spec types. | Cannot confirm every edit (including permission changes) is logged. `GET /v1/logs` response is undocumented, `dateFrom`/`dateTo` are sent but not in the spec. |
| Public registration gate | No "coming soon" notice exists in this repo (the public site is a separate project). `/sign-up` is a working form. | An approval status for new merchants plus approve/reject endpoints (an "admin approval board") does not exist. |

## 3. Slide 3, dashboards

Frontend changes: calendar-period defaults and explicit scope labels, status filter limited to the spec enum, tolerant mappers with distinct unexpected/empty/zero states, alert rows, WMS card, `/shipment-reports` page (per-carrier delivered/returned/canceled rates).

Backend work / verification needed:
1. **Zero shipments vs revenue.** Could not reproduce without credentials. The old default `last_week` is a deprecated alias; the default is now `month`. Please confirm the keys returned by `total-summary` (`total`, `change`).
2. **Response schemas** for `total-summary`, `active-summary`, `top-performance`, `recent-activity`, `process-flow`, `revenue/summary`. Only `alerts` is documented.
3. **`process-flow` `type`.** The spec defines a single `type`; the old frontend sent `types=local,international,cod`. The frontend now sends `type` (omitted for "all") and accepts both a keyed `{local,international,cod}` and a flat stage object. Confirm the real shape; the "all" rate view sums local + international.
4. **Rate denominator.** Rates assume `order + processing + delivered + canceled + returned` are mutually exclusive. Confirm.
5. **Per-carrier analytics endpoint.** The report page issues one `process-flow` request per active carrier (up to 100). A single aggregated endpoint (delivered/returned rate per carrier) is preferable.
6. **Needs attention.** Only counters exist (`urgent_support_tickets`, `shipments_delayed`, `pending_payments`). No list endpoint, no SLA/support routes, no `companyId`. Support tickets cannot link anywhere. The audit's "merchants awaiting approval" alert has no response field (`merchants_need_approval` renders only if present).
7. **`top-performance` `companyId`** is listed in the spec and is now sent when a carrier is chosen (AGENTS.md previously said all-carrier). Confirm it is honoured.
8. **WMS.** The spec lists only POST/PATCH for `v1/warehouses[/admin]` and `v1/storage/supply-requests[/admin]`; the frontend already relies on the GET forms. Document them. A summary endpoint (pending inbound, total stocked units) would avoid downloading full lists.

## 4. Consolidated backend dependencies (slides 2 and 3)

Evidence column: "spec" = the OpenAPI embedded in `https://api.v1.dev.e5hh6.ashamcoexpress.com/docs` (fetched 2026-12-08); "code" = frontend source; "live" = a real dev-backend response. Live results from 2026-12-08 are in section 6 (items L1-L8).

| # | Slide | Dependency | Needed from backend | Evidence |
|---|---|---|---|---|
| B1 | 2 | Withdrawal enforcement | `POST /v1/requests` with `type=withdrew\|walletCharge` must reject merchants without an approved `authorization` request (and return a distinguishable error type). Today only the frontend blocks. | code: `kyc-app/hooks/useKycWithdrawalAction.tsx`, `KycGate.tsx` |
| B2 | 2 | IBAN certificate, national short address | New request fields (suggested `ibanCertificateUrl`, `nationalAddress`); confirm names. Frontend shows both disabled and never sends them. | spec: `POST /v1/requests` has no such fields |
| B3 | 2 | Required fields per `userType` | Confirm individual/company/smallStore/other rules and server-side validation. | code: `kyc-app/models/KycSchema.ts` (assumed) |
| B4 | 2 | Staff KYC review grant | A grantable feature (or confirmation to reuse one). Review is administrator-only meanwhile. | spec: no KYC feature in the staff feature enum |
| B5 | 2 | Resubmission rules | Behaviour for duplicate pending submissions and resubmission after rejection. | code: frontend allows resubmit only after rejection |
| B6 | 2 | Request response schemas | `GET/PATCH /v1/requests` fields (`userId`, `user`, `updatedBy`, `status`, KYC fields) and `search` coverage. | spec: 200 responses undocumented |
| B7 | 2 | Document URL policy | Allowed hosts/schemes and file types for `crUrl`, `taxCertificateUrl`, `identityUrl`, `freelanceDocumentUrl`; validate scheme server-side (frontend only renders http(s) links). | spec: plain strings; review finding #1 |
| B8 | 2 | Affiliate data isolation | Confirm `POST /v1/users/affiliates/summary` `profits` = net commission; confirm `GET /v1/users?referredById` returns only what an affiliate may see. | spec: responses undocumented |
| B9 | 2 | Grantable features | Warehouse/storage feature for the warehouse-keeper preset; add `applications`, `customers`, `affiliate-merchants` to the documented enum. | spec feature enum; code: `admins-app/Utils.ts` |
| B10 | 2 | Audit log completeness | Confirm every edit (including permission changes) writes a log; document `GET /v1/logs` response and the `dateFrom`/`dateTo` params the frontend sends. | spec: `GET /v1/logs` response undocumented |
| B11 | 2 | Registration approval board | A merchant approval status plus approve/reject endpoints, if the "admin approval board" is wanted beyond KYC. | spec: none exists |
| B12 | 3 | Dashboard response schemas | 200 schemas for `total-summary`, `active-summary`, `top-performance`, `recent-activity`, `process-flow`, `revenue/summary`. | spec: `total-summary` and `process-flow` list only a generic 200 |
| B13 | 3 | Counter mismatch | Confirm `total-summary` keys/period semantics so a zero total cannot coexist with non-zero revenue. Not reproduced live with identical periods (section 6). | live: shipments 6 = revenue counters consistent |
| B14 | 3 | `process-flow` shape | Confirm single `type` vs the keyed `{local,international,cod}` shape and that stages are mutually exclusive. | spec: only `type` query documented |
| B15 | 3 | Per-carrier analytics | One aggregated endpoint for delivered/returned/canceled rate per carrier (the report page currently issues one request per carrier, up to 100). | code: `shipment-reports-app` |
| B16 | 3 | Needs-attention detail | List/link endpoints for delayed shipments (SLA), urgent support tickets, merchants awaiting approval; `companyId` filter. Spec returns three integer counters only. | spec: `/v1/admin/dashboard/alerts` |
| B17 | 3 | `top-performance` `companyId` | Honoured when sent (empty list for a carrier with no sales). | live: confirmed |
| B18 | 3 | WMS reads and summary | Document the GET forms the frontend already uses (`warehouses`, `storage/supply-requests[/admin]` lists; the spec has only `GET /v1/warehouses/{id}` plus POST/PATCH) and add a summary endpoint (pending inbound, stocked units). | spec path list |

## 5. Product decisions needed (not backend, not frontend-blocking)

- **OTP-first quick activation vs current contact-verification policy.** Slide 2 describes OTP at sign-up; the project policy (2026-11-16) keeps phone/email code verification. Not changed.
- **Affiliate Customers tab.** Shows referred merchants' names, shipment counts and prices, and affiliates can edit prices. Slide 2 asks for isolation. Needs a decision on hiding data versus the affiliate price-editing rule.
- **Public "coming soon" registration gate.** Lives on the separate public site, not in this repo.
- **Support-ticket destination.** No support workspace exists; urgent tickets stay a count with no link.
- **Meaning of "net commission".** Frontend shows the summary's `profits`; confirm with B8.

## 6. Live verification (2026-12-08, dev backend, test accounts)

Run against `https://api.v1.dev.e5hh6.ashamcoexpress.com` with three dedicated test accounts (administrator, merchant, affiliate). Credentials, tokens, ids, contact data and document URLs are deliberately not recorded here. Documents were synthetic placeholders (no real files). No withdrawal or financial transaction was created. **The KYC lifecycle was stopped at the approval step because approval changed the merchant's `isAuthorized` flag (L1).** The frontend was exercised against live data in a second pass (section 8).

### Findings that changed the picture

- **L1, confirmed, needs a backend/product decision: approving an `authorization` request sets `user.isAuthorized = true`.** Before: `false` for admin, merchant and affiliate. After submit, reject and resubmit: still `false`. Immediately after the administrator approved: merchant `true`, others `false`. KYC approval therefore also flips the carrier-authorization flag (`isAuthorizationRequired` flow). This contradicts the project rule that the two are independent. The frontend does not read `isAuthorized` for KYC (it uses the approved request), so KYC state stays correct, but carrier authorization is now granted as a side effect.
- **Security findings (password hash in `GET /v1/users/me`, over-exposed referred-merchant record for affiliates)** are documented separately, outside this repository's commits (a local, git-ignored `docs/backend-security-findings.md` meant for the backend team through a private channel), and were not investigated further.
- **L4, confirmed bug: `GET /v1/requests?type=authorization&search=` matches nothing** for a request's name, CR number or note (three searches against a known request returned 0). The frontend's KYC review search box therefore cannot find requests live.
- **L5, confirmed gap: duplicate pending submissions are accepted.** A merchant with a pending `authorization` request can POST another (201, a second pending request). Resubmission after rejection works (201).
- **L6, documentation gap/unexpected shape: `process-flow` with a single `type` returns a flat stage object** (`{order,processing,delivered,canceled,returned[,refundedToCustomer]}`), without `type` it returns `{local,international,cod}`. The legacy parameter name `types` is silently ignored (returns all); an invalid `type` returns `422 E_INVALID_QUERY_STRING`. The frontend mapper already accepts both shapes and sends `type`.
- **L7, confirmed inconsistency: `process-flow` ignores `companyId` for the COD block.** With a carrier that has no local shipments, local/international were zero while COD `refundedToCustomer` stayed `1`. `total-summary` and `revenue/summary` honour `companyId` (both 0 for that carrier); `top-performance` with `companyId` returns an empty list.
- **L8, documentation gap: `POST /v1/users/affiliates/summary` ignores `affiliateId`.** Sending another account's id returned the caller's own numbers (no cross-affiliate leak, but the parameter is meaningless). `GET /v1/affiliate-transactions?userId=` is likewise scoped to the caller. `profits` was `2` with `pendingProfits` `0`; whether `profits` is net commission still needs a backend answer.

### Dashboard counters (administrator, identical periods, no filters)

Same request time (2026-12-08 18:33 UTC), same `period` for every endpoint, no carrier filter:

| period | shipments `total` | `revenue` (SAR) | `activeMerchants` | `process-flow` sum |
|---|---|---|---|---|
| day, week | 0 | 0 | 0 | 0 |
| month, quarter, year | 6 | 200 | 3 | 5 local + 1 COD refunded = 6 |

`top-performance` (month, orders) summed to 6 orders and 200 in sales, equal to the two counters. Under identical periods there is **no counter mismatch**; the audit's mismatch is most likely different periods or filters between cards. Caveats: `change` shows `100` (month) and `-100` (week) with a zero previous/current baseline (percentage over zero), and the sample is only 6 shipments, so this does not prove larger datasets agree. `alerts` returned three zero counters; `recent-activity` honours `time_filter` (today: all zero; last_month: `new_merchants` 2). `warehouses/admin` and `storage/supply-requests/admin` returned raw arrays with data.

### Role-based access

Merchant and affiliate calls to every administrator dashboard/WMS endpoint (`revenue/summary`, `top-performance`, `total-summary`, `alerts`, `warehouses/admin`, `supply-requests/admin`) returned `403 E_FORBIDDEN`. The merchant also got `403` on `GET /v1/users?role=user|admin`. The affiliate got `200` with scoped results (own referral only) on `GET /v1/users`.

### KYC request isolation and review authority

Baseline: the test merchant had zero authorization requests (nothing existed to preserve or reset).
- A merchant-submitted `authorization` request is stored with owner = the merchant, status `pending`, supported fields only; no IBAN or national-address fields.
- The merchant sees only its own requests; the affiliate saw 0, also when passing the merchant's `userId`; the administrator sees all, with populated `user` and `updatedBy`.
- Merchant `PATCH /v1/requests/:id {status:"approved"}` and affiliate `PATCH` both returned `403 E_FORBIDDEN`; the request stayed `pending`.
- Administrator rejection with `notes` kept the notes, set `updatedBy`, and left `isAuthorized` unchanged; the merchant sees the rejected request.
- Administrator approval of the resubmission succeeded (200) and set `isAuthorized` (L1). Testing stopped there.

**State left on the dev backend (not reverted, awaiting a decision):** the test merchant has three authorization requests (rejected, approved, and one pending duplicate from the B5 probe) and `isAuthorized = true`.

### Still not live-verified

- **B1 server-side withdrawal enforcement.** Not tested on purpose (it would create a withdrawal request). Only the frontend gate exists.
- The frontend against live data (alert, gate, review table, dashboards, reports, en/ar desktop/mobile).
- Re-review of an already-final request, reviewer `notes` on approval, and the carrier-authorization effect of rejecting after approval (cut by the stop).
- iPhone/WebKit browser tests (see section 7).

### Backend requirements by type (from live evidence)

| Type | Items |
|---|---|
| Confirmed bugs | L4 (request `search` matches nothing), L7 (`process-flow` COD ignores `companyId`) |
| Confirmed behaviour to decide | L1 (KYC approval sets `isAuthorized`), L5 (duplicate pending submissions accepted; B5) |
| Missing features | B1 (withdrawal enforcement, still unverified), B2, B4, B11, B15, B16, B18 summary endpoint, B20 |
| Documentation gaps | L6, L8, B6, B7, B12 (now with real shapes above), B14 (resolved by L6), B17 (resolved: honoured), B3 |
| Product decisions | L1 intent, affiliate customer visibility (section 5), net-commission meaning (L8/B8), B13 (see counter table: not reproduced) |

## 7. Final frontend verification (2026-12-08, commits 96524c5 and 6c8e1d7)

Reproduced from a clean checkout of 6c8e1d7 (fresh worktree, repo `node_modules`): `npm run typecheck` clean; `test:kyc` 23, `test:admin-presets` 11, `test:dashboard-mappers` 23, `test:home-dashboard-api` 13, all passing; demo build; Playwright `qa/` (2 committed specs) 44/44 on desktop-en, desktop-ar, android-en, android-ar.

Full QA with the 8-spec local suite (before this pass): 320 passed, 166 failed of 486. 162 are iphone-en/iphone-ar tests that never ran, 4 are the ledger PDF download timeouts. The PDF test fails identically on develop b90e5e0 (built in a separate worktree), so it is not a regression.

**WebKit (iPhone projects): browser installed, tests still not run.** Playwright WebKit 2104 downloaded, but the host lacks a system library (`libavif13`). Run `sudo apt-get install libavif13` (or `sudo npx playwright install-deps webkit`) and then `npx playwright test -c playwright.qa.config.ts --project=iphone-en --project=iphone-ar`. Until then iPhone/WebKit behaviour is unverified, including the two new specs.

Fixes in this pass (each test failed before the fix and passes after):
- KYC review actions were clipped or off-screen on phones and in RTL. They now wrap, and the actions column is pinned (right in LTR, left in RTL, which MUI X mirrors to the start edge, so Arabic shows it on the right). For a pending row the third action (View documents) sits in the row's More menu, as in the shared table.
- Arabic phone cards split "SAR" across lines because Intl joins code and amount with a no-break space. It is now an ordinary space (wraps between amount and code).
- The demo-only upload relaxation is limited to `data:(application/pdf|image/png|jpeg|webp|gif);base64`. The allowlist string appears once in the demo bundle and zero times in a production bundle (checked with `npm run build`). Production still accepts only http(s).

Independent review of 96524c5: no unrelated hunks, no `user.isAuthorized` use for KYC, no withdrawal-gate bypass, review is administrator-only in routes and checks. Its five low findings were: unreproducible evidence in the status file (fixed by committing the specs, config and scripts), the loose demo `data:` check (fixed), up to 100 parallel `process-flow` requests on `/shipment-reports` and full-list downloads on the WMS card (documented as B15 and B18), and two dead exports (removed). An architecture-guidance review was not run.

### Known limitations and follow-ups (frontend)
- `useKycStatus` reports an error only when no cached data exists, so a failed refetch after a cached "approved" keeps the gate open. This is UI only; server enforcement (B1) is the real control.
- The merchant status read asks for the first 50 authorization requests with no status filter or ordering (`kyc-app/KycApi.ts`). A merchant with more than 50 could have an approved request missed. See B20.
- Applying an admin permission preset removes every grant the preset omits from the form (documented in the UI; nothing is saved until Save).
- Scope of evidence: the `/admins` permission presets UI was captured only in the demo build (editor `/admins/demo-employee`, en/ar, desktop/phone, all four layouts readable, no overflow).

### Added backend requirements
| # | Slide | Dependency | Needed from backend | Evidence |
|---|---|---|---|---|
| B19 | both | Dev QA accounts | Two valid, active test accounts (administrator, merchant) on dev, and confirmation of how test accounts are provisioned | live: the first two supplied pairs returned `400 E_INVALID_CREDENTIALS`; three later test accounts worked (resolved; keep provisioning documented) |
| B20 | 2 | Current KYC status | A way to read a merchant's latest authorization status without paging (status/latest filter, or a `GET` for the current account) | code: `KycApi.ts` `getMyKyc` (`pageSize: 50`, no ordering) |

## 8. Frontend against the dev backend (2026-12-08, Playwright) and requirement status

**Method.** A production build of this branch (default API host = dev) was served locally and driven with Playwright through the real sign-in for the administrator, merchant and affiliate test accounts. 60 page loads (3 roles x en/ar x desktop 1440 / phone 390) plus interaction runs. Every non-GET request except sign-in and the two read-style POSTs (`v1/users/affiliates/summary`, `v1/users/statistics`) was blocked and logged: **no write reached the backend, no withdrawal or financial transaction was created, and existing KYC records were not changed.** Result: no page errors, no horizontal overflow, no 4xx/5xx from the API on any loaded page. The only console noise was the third-party requests the harness aborts and the MUI X Pro "missing license key" notice/watermark on data grids (needs a license key in the deployment; not changed here).

**What the live run found and fixed in the frontend (this pass).**
- Needs attention had no "merchants awaiting approval" item (the alerts endpoint does not send it). It now shows the pending authorization requests count from `GET /v1/requests?type=authorization&status=pending` (administrator only, not period-scoped, labelled as such) with a link that opens `/kyc-requests/all?status=pending` already filtered. Live: count 1, link opens one pending row, en/ar.
- On phones (Arabic) the new row squeezed its title into a word-per-line column; rows now wrap with the title on its own line.
- In Arabic the signed growth value rendered as `100%+`; the sign is now kept first with left-to-right marks.

**Dashboard counters, same period and filters (verified live).** Total shipments 6, active merchants 3, revenue SAR 200, growth +100% for month/quarter/year; zeros for day and week; top-performance sums to the same 6 orders / 200; recent activity (`time_filter=month`) 6 orders. All nine period values (`day, week, month, quarter, year, today, yesterday, last_week, last_month`) are accepted by every dashboard endpoint, so the UI's legacy aliases are valid. Selecting a carrier sends `companyId` to total, active merchants, revenue, growth, ranking and local/international stages; the COD stage request correctly omits it and the card says "All carriers".

**Requirement status.**

| # | Requirement (slide) | Status | Evidence / blocker |
|---|---|---|---|
| 2.1 | Quick OTP activation | Requires a product decision | Contact-verification policy (2026-11-16) kept; no change |
| 2.2 | KYC dialog: account types, required documents, IBAN certificate and national short address visible but disabled | Fully working, live-verified (UI) | Opened on an unapproved account, en/ar desktop/phone; fields disabled, nothing submitted. Submit/validation covered by local Playwright |
| 2.3 | IBAN certificate / national short address sent to the server | Blocked by backend | `POST /v1/requests` (`type=authorization`) must accept `ibanCertificateUrl` and `nationalAddress` (names to confirm) and return them on `GET /v1/requests` |
| 2.4 | Verification alert: none, approved | Fully working, live-verified | Unapproved account sees "Verification required for withdrawals" + Verify; approved merchant sees none |
| 2.5 | Alert/status for pending and rejected; rejection feedback; resubmission UI | Implemented, not live-verified | Verified only with local Playwright on demo data (pending keeps gate, rejected offers Verify again). Live API stores rejection notes and accepts resubmission (section 6), but the single test merchant is approved and its records must stay unchanged |
| 2.6 | Admin KYC review list, filters, approve/reject dialogs | Fully working for list/filter/deep link, live-verified; decisions local | List shows pending/approved/rejected rows live. Approve/reject decisions were exercised live at API level (section 6) and with local Playwright; not repeated through the UI to leave records unchanged. Text search is blocked by backend: `GET /v1/requests?type=authorization&search=` matches no field (L4) |
| 2.7 | Merchant profile KYC integration | Fully working, live-verified | "Verification (KYC): Approved" on the merchant profile as administrator |
| 2.8 | COD withdrawal gate | Frontend: fully working, live-verified. Server enforcement: blocked by backend | Unapproved account: list button opens Verify, direct `/withdraw-requests/all/new` shows the gate with no form, no POST sent. Approved merchant reaches the form. Backend must reject `POST /v1/requests` with `type=withdrew` or `walletCharge` for a merchant without an approved authorization request (distinguishable error type); not tested, because it would create a withdrawal |
| 2.9 | KYC approval must not change carrier authorization | Blocked by backend / product decision | Live: approval sets `user.isAuthorized` (L1) |
| 2.10 | Affiliate dashboard: referral link, merchants count, executed shipments, net commission | Fully working, live-verified (UI) | Info tab shows customers 1, net commission 2.00 SAR, total/delivered shipments 1, referral link. Whether `profits` is net commission still needs backend confirmation (B8) |
| 2.11 | Affiliate must not see merchants' data | Requires a product decision (UI); API over-exposure is a separate security item | Customers tab lists referred merchants' names and prices and allows price editing (decision recorded in section 5); API payload over-exposure is recorded in the separate security note (see section 6) |
| 2.12 | Admin permission presets (operations manager, accountant, technical support, warehouse keeper) | Fully working, live-verified (UI); saving not exercised | Presets render in the staff editor live (en/ar). Applying only edits the form. Saving was not run because that would change a staff account. Warehouse keeper stays disabled: blocked by backend, needs a grantable warehouse/storage feature in the staff feature enum |
| 2.13 | Audit log for every edit | Blocked by backend | `/logs` renders live but is empty (`GET /v1/logs` total 0) after KYC rejections and approvals: `PATCH /v1/requests/:id` (and staff permission changes) must write log entries |
| 2.14 | Public registration gateway replacing "coming soon", linked to the approval board | Implemented, not live-verified; partly outside this repo | The "coming soon" page is on the separate public site. In this repo sign-up and affiliate sign-up exist (not submitted live: creates accounts) and feed the KYC review. A merchant approval board beyond KYC needs `GET/PATCH` endpoints (B11) |
| 3.1 | Shipments vs revenue counters | Fully working, live-verified | Consistent under identical period and filters (6 shipments = 6 ranked orders, 200 = 200); cards label scope and period |
| 3.2 | Needs attention | Fully working where APIs exist, live-verified | Delayed shipments, pending payments from alerts; merchants awaiting approval from the requests list. Urgent support tickets: no ticket endpoint or workspace exists (product decision + backend list endpoint); delayed-shipment link opens the plain shipments list because `GET /v1/shipments` has no delayed/SLA filter (backend) |
| 3.3 | Merchant performance and recent activity | Fully working, live-verified | Ranking rows and activity values match the API for the same period; activity honours `time_filter` |
| 3.4 | Date ranges | Fully working, live-verified | Day/week/month/quarter/year plus legacy aliases; day shows zeros; revenue period independent and labelled |
| 3.5 | Company/carrier filters | Fully working, live-verified | `companyId` reaches every endpoint that honours it; COD stages stay all-carrier and say so. Backend: `process-flow` with `type=cod` must honour `companyId` (L7) |
| 3.6 | Carrier reports with delivered/returned/canceled rates | Fully working for local/international, live-verified | Per-carrier rows (e.g. 5 total, 2 delivered 40%). COD is deliberately excluded until L7 is fixed so per-carrier COD never repeats the same numbers. Backend nicety: one aggregated per-carrier endpoint (B15) |
| 3.7 | WMS summary card | Fully working, live-verified | UI 3 pending inbound, 564 units over 9 lines equals the sums computed from the raw `supply-requests/admin` and `products/admin` responses. A server summary endpoint would avoid downloading full lists (B18) |
| 3.8 | Report headings not tied to data ("Reports & Marketing") | Fully working | Carrier shipment reports page is live and reachable from the menu |

**Not verified anywhere:** iPhone/WebKit browser tests (host lacks `libavif13`); B1 server enforcement (by design); KYC pending/rejected/resubmit states against the live backend (records must stay unchanged).
