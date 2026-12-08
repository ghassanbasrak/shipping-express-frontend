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

Evidence column: "spec" = the OpenAPI embedded in `https://api.v1.dev.e5hh6.ashamcoexpress.com/docs` (fetched 2026-12-08); "code" = frontend source; "live" = a real dev-backend response. **No "live" evidence exists yet: live verification is pending (see section 5).**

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
| B13 | 3 | Counter mismatch | Confirm `total-summary` keys/period semantics so a zero total cannot coexist with non-zero revenue. Could not reproduce without live access. | live: pending |
| B14 | 3 | `process-flow` shape | Confirm single `type` vs the keyed `{local,international,cod}` shape and that stages are mutually exclusive. | spec: only `type` query documented |
| B15 | 3 | Per-carrier analytics | One aggregated endpoint for delivered/returned/canceled rate per carrier (the report page currently issues one request per carrier, up to 100). | code: `shipment-reports-app` |
| B16 | 3 | Needs-attention detail | List/link endpoints for delayed shipments (SLA), urgent support tickets, merchants awaiting approval; `companyId` filter. Spec returns three integer counters only. | spec: `/v1/admin/dashboard/alerts` |
| B17 | 3 | `top-performance` `companyId` | Confirm it is honoured when sent. | spec lists the param; live: pending |
| B18 | 3 | WMS reads and summary | Document the GET forms the frontend already uses (`warehouses`, `storage/supply-requests[/admin]` lists; the spec has only `GET /v1/warehouses/{id}` plus POST/PATCH) and add a summary endpoint (pending inbound, stocked units). | spec path list |

## 5. Product decisions needed (not backend, not frontend-blocking)

- **OTP-first quick activation vs current contact-verification policy.** Slide 2 describes OTP at sign-up; the project policy (2026-11-16) keeps phone/email code verification. Not changed.
- **Affiliate Customers tab.** Shows referred merchants' names, shipment counts and prices, and affiliates can edit prices. Slide 2 asks for isolation. Needs a decision on hiding data versus the affiliate price-editing rule.
- **Public "coming soon" registration gate.** Lives on the separate public site, not in this repo.
- **Support-ticket destination.** No support workspace exists; urgent tickets stay a count with no link.
- **Meaning of "net commission".** Frontend shows the summary's `profits`; confirm with B8.

## 6. Live verification: PENDING

Not performed. Both supplied dev accounts were rejected by `POST /v1/auth-sessions/login` (`400 E_INVALID_CREDENTIALS`) on 2026-12-08, with no retries. Until it is run, none of the following is live-verified: KYC submit/review/approve/reject, withdrawal gating against real data, isolation from `isAuthorized`, dashboard counters, merchant performance, recent activity, alerts, carrier report, WMS card. The dev portal (`dev.portal.ashamcoexpress.com`) bundle uses the same API host, and the app sends exactly `{ email, password }` to `POST v1/auth-sessions/login`, so the rejection is the same one a browser sign-in would get.

**Prerequisite:** one valid administrator test account and one valid merchant test account on dev (confirm the accounts exist and are active; the supplied pairs return `E_INVALID_CREDENTIALS`). Then, read-only first:
1. Sign in as the administrator and `GET` the endpoints in B12–B18 (`v1/shipments/admin/shipments/total-summary`, `.../process-flow`, `v1/admin/revenue/summary`, `v1/admin/merchants/top-performance`, `v1/admin/dashboard/alerts`, `v1/admin/dashboard/recent-activity`, `v1/warehouses/admin`, `v1/storage/supply-requests/admin`) with the same period, then compare keys and the shipment-versus-revenue counters.
2. As the merchant: submit one `authorization` request, approve then reject a second one as the administrator (test accounts only), and confirm the withdrawal gate, the carrier `isAuthorized` flag staying untouched, and whether `POST v1/requests` with `type=withdrew` is rejected server-side (B1).
3. Record the real responses in this document and update `migration-status.json`.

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
| B19 | both | Dev QA accounts | Two valid, active test accounts (administrator, merchant) on dev, and confirmation of how test accounts are provisioned | live: both supplied pairs returned `400 E_INVALID_CREDENTIALS`; dev portal bundle uses the same API host |
| B20 | 2 | Current KYC status | A way to read a merchant's latest authorization status without paging (status/latest filter, or a `GET` for the current account) | code: `KycApi.ts` `getMyKyc` (`pageSize: 50`, no ordering) |
