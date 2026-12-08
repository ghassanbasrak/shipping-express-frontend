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

Not performed. Both supplied dev accounts were rejected by `POST /v1/auth-sessions/login` (`400 E_INVALID_CREDENTIALS`) on 2026-12-08, with no retries. Until it is run, none of the following is live-verified: KYC submit/review/approve/reject, withdrawal gating against real data, isolation from `isAuthorized`, dashboard counters, merchant performance, recent activity, alerts, carrier report, WMS card. Run `npm run test:e2e:dev` style live checks with `E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD` and `E2E_EMAIL`/`E2E_PASSWORD` exported, plus read-only calls to the endpoints in B12–B18, and record real responses here.
