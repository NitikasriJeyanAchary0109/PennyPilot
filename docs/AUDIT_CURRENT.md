# Penny Pilot — Current-State Audit

Point-in-time audit of branch `ui-pennypilot` at commit `08231ca18` (2026-10-23), working tree clean.
This is a fresh pass over the code *as it is now*; the history of what was fixed earlier is in
[`AUDIT_REPORT.md`](AUDIT_REPORT.md). Ratings are my judgement, backed by the evidence in §2.

> **Update 2026-11-08 — remediation pass.** Every Medium and Low finding below was worked on; §0 says exactly
> what was fixed, what was only partly fixed and what was deliberately left. The findings in §3 are kept as written
> (they describe the code *before* this pass) so the history stays readable.

---

## 0. Status after the remediation pass

Verified: ruff, black, mypy clean · **419 backend tests** (was 168) pass on SQLite **and** on PostgreSQL 18 (99 % line coverage) ·
`pip-audit` reports no known vulnerabilities · `tsc` clean · **159 Jest tests** (was 34) · web bundle builds ·
migrations 001–011 build exactly the model schema on PostgreSQL (`check_schema.py`, re-run is a no-op).
Also checked by hand in the web app: password reset, change-password screen, category correction for a whole
merchant, goal edit/delete screen and the on-track card.

| # | Was | Now | What was done / what is left |
|---|---|---|---|
| A1 | Medium | **Fixed** | `python-multipart` 0.0.20 → 0.0.33. It needs Python ≥ 3.10, so the Docker image, CI and tooling moved from 3.9 to 3.11. |
| A2 | Low–Med | **Fixed** | `python-jose` replaced by `PyJWT` 2.15.1 (same HS256 tokens, so existing sessions keep working). `types-python-jose` dropped. |
| A3 | Low | **Fixed** | `python-dotenv` 1.2.4. |
| A4 | Medium | **Mostly fixed** | `axios` → 1.21.0 (shipped in the app); `npm audit fix` plus overrides for `postcss` and `decode-uri-component`. 70 → **21** findings left (7 low, 13 moderate, 1 high), all build tooling that needs a major Expo SDK upgrade; `image-size` (Metro) was not overridden because its fix is a major version of a package Metro pins. None of it is in the shipped bundle. |
| — | new | **Fixed** | `pip-audit` also flagged `starlette` and `authlib` (newer advisories). Upgraded: FastAPI 0.162.2, Starlette 1.10.0, Authlib 1.9.5. |
| A5 | Medium | **Mostly fixed** | Per-address throttling on sign-up (every attempt), Google sign-in and refresh (failures), plus the new reset and change-password endpoints. Still open: sign-up answers "already exists" (throttled, not hidden), no e-mail verification, and the counters are in-process. |
| A6 | Low | **Fixed (b)** | The session cookie used for browser Google sign-in now has its own key derived from the JWT secret. (a) needed nothing. |
| A7 | Low | **Fixed** | The "any localhost origin" CORS rule is only added outside production. |
| A8 | Low | **Fixed** | Change-password (signs out other devices), forgot/reset password by one-time e-mailed code (hashed, 30 min, single use, signs out everywhere), and "Sign out of all devices" in Profile. Production needs SMTP settings; without them the code is logged in development only. |
| A9 | Info | Accepted | Unchanged (deliberately strict). |
| B1 | Medium | **Fixed** | Edit/delete a goal (saved money moves back to general savings), edit merchant/category of a transaction (optionally for every transaction from that merchant), delete a transaction (its round-up is reversed). The app does not learn from corrections for later imports. |
| B2 | Low | **Fixed** | Notifications can be removed one by one or cleared. No preferences screen. |
| B3 | Low | **Fixed** | With recorded income the stress score is relative to it (saving 20 % of income is healthy; spending all of it is the cap). Without income the fixed benchmarks apply and the summary says so. |
| C1 | Medium | **Fixed** | `apply_roundup_if_eligible` moved from `rule_engine.py` to `services/ledger.py`; the rule engine no longer touches the database. |
| C2 | Low | **Fixed** | Deleted the unused endpoints (`POST /forecast`, `POST /stress/`, `GET /goal/{id}/forecast`, `/calculations/net-savings-rate`, `/round-up-projection`, `/stress-score`) with their tests and the unused app methods; the goal screen now shows `goal-feasibility` (weekly amount needed). Anything else of that kind that turns up should be deleted rather than kept. |
| C3 | Low | **Fixed** | Stale "Member 1" comments and the unused JWT refresh helpers removed. |
| C4 | Low | **Fixed** | `rule_engine.py` 797 → 480 lines (the spending profile moved to `services/spending_profile.py`, the manual sanity-check block was dropped because unit and property tests cover it). `HomeScreen.tsx` 716 → ~500 lines, with the sandbox, log-purchase and recent-transactions cards in `screens/student/home/`. `SubscriptionNegotiatorScreen.tsx` (643) was left alone. |
| E1 | Medium | **Fixed** | `COPY . /app` had no `backend/.dockerignore`, so `.env`, local `*.db` files and `venv/` were baked into the image. Added the ignore file (tests/dev tooling excluded too). |
| E2 | Medium | **Fixed** | Behind Caddy every request looked like it came from Caddy's container, so per-IP rate limits shared one bucket and audit rows held the wrong address. Uvicorn now runs with `--proxy-headers --forwarded-allow-ips '*'`; safe only while port 8000 stays unpublished (noted in the Dockerfile). Guarded by `tests/test_deployment_files.py`. Not run against a real Caddy. |
| D1 | Medium | **Fixed** | CI now runs the whole suite on the PostgreSQL service as well (`TEST_DATABASE_URL`). Running it locally on PostgreSQL found one test inserting rows for a user that doesn't exist (SQLite ignores foreign keys); fixed. |
| D2 | Low | **Fixed** | `google_auth.py` is covered on every rejection path; token validation, health check, DB session lifecycle and start-up are covered; total backend coverage is 96 %. |
| D3 | Low | **Fixed** | Screen-level tests (React Native Testing Library): Home and its three cards, Transactions, Forgot/Change password, Notifications, Goal detail, Chat, Spending habits, Sign in, Register, Create goal, Goals list, Insights, Budgets, Withdrawal, Negotiator, Profile, Round-up tracker and every onboarding screen, plus `AuthContext`. Every student screen now has a screen-level test (the unused `GoalsDashboardScreen` re-export was deleted). Writing the Round-up tracker tests exposed a race: switching period before the first load finished let the older, slower response overwrite the newer figures; the screen now ignores any response that isn't the latest request. The same race existed in two more places and is fixed the same way: the Transactions search (results for "sw" arriving after "swiggy" replaced the list) and the Insights AI summary (wording for an older report arriving after a refresh replaced the new report's summary, so the text could quote a score no longer on screen). Each has a test that failed before the fix. Screen tests also flaked on a heavily loaded machine: the library's async wait is now 5 s (`frontend/test/setup.js`), and the Negotiator pause tests wait for the button to be enabled instead of pressing it while still disabled. |

**UI polish pass (2026-11-10):** every main screen was reviewed at phone width in the web build and fixed where
needed — Chat had no title and an invisible send button; the Insights label was truncated; the goal screen showed
"July 4442" (forecasts beyond ten years are now reported as unpredictable) and a broken row; Home put the sandbox
above the main "log a purchase" flow; Spending Habits mixed decimal styles and always said "Continue"; the in-progress
month was dragging the monthly averages down (it is now left out when enough other months exist); the demo account
lacked budgets and this month's income. README screenshots were retaken and the README's overstated claims
(WCAG "certified", round-up tiers, "multi-step" emergency modals) were corrected; `docs/DEMO_SCRIPT.md` is new.

**Second UI pass (2026-11-15), the screens the first pass skipped:** the Register password field showed what was
typed (the shared `Input` only hid text for `isPassword`, not `secureTextEntry`; it now honours both), its fields
were double height, and a new account had to sign in again (it is now signed in straight away). Raw validator text
("The part after the @-sign is a special-use…") reached the user; it now reads "Enter a valid email address".
Enter submits sign-in and sign-up, and web inputs no longer draw a second square focus box. The onboarding
welcome had an off-palette image covering its own text; it now uses the brand illustration and explains the three
steps. Create goal said "Step 2", saved the chip's emoji into the goal name and promised a "pause deposits" feature
that doesn't exist. The Goals tab and goal screen still said "Dream Engine" (a deleted feature) and now show which
goal is receiving round-ups. The withdrawal screen offered ₹500/₹1,000 chips with ₹2.30 available, pushed the ₹
sign off-screen on web, and implied money is moved (it isn't). Covered by `src/__tests__/onboarding.test.tsx`.

**Test pass (2026-11-16):** 75 backend and 23 frontend tests were added for behaviour that had none:
ownership boundaries for every record endpoint (`test_ownership_boundaries.py`), ledger rules
(`test_ledger_rules.py`), what the model is sent and how each AI feature fails (`test_ai_context.py`), Google
callback rejections and account linking (`test_google_signin.py`), wellness reasons and edit validation
(`test_scores_and_validation.py`), API-level user journeys (`test_user_journeys.py`), and screen tests for Sign in,
Insights, Budgets and Withdrawal (`login.test.tsx`, `money.test.tsx`). Doing so exposed a **test-isolation bug**:
`test_budgets.py`, `test_transactions.py` and `test_new_features.py` replaced `require_student` with "always user 1"
(two of them at import time) and never restored it, so the first test of each later module ran with authentication
switched off. The shared `client` fixture now starts from the real dependencies and those modules clean up after
themselves. Also noticed: `apiService.manualSave` (no caller) omits the `source` field that `/savings/manual`
requires, so it would get a 422 if anything used it.

A second pass the same day added 26 backend tests (negotiator purchase/pause impact wording, subscription
detection, savings-ledger edit rules, goal creation limits, CSV edge cases: `test_impact_and_ledger_edits.py`) and 27
frontend tests (`authContext.test.tsx` for session restore/sign-in/sign-out, `setup-and-negotiator.test.tsx` for the
onboarding screens and the Negotiator).

**A bug found along the way (not in the original audit):** on the web build `Alert.alert` does nothing, so Sign Out,
Delete budget and every error pop-up silently did nothing. All screens now use a shared dialog helper that uses the
browser's `alert` / `confirm` on web (tested).

**Operational notes:** rebuild the Docker image (Python 3.11, new dependencies) and recreate the repo-root `.venv` on
Python ≥ 3.10; migration 010 adds the `password_resets` table.

---

## 1. Scorecard

| Area | Rating | Why |
|---|---|---|
| **Money correctness** | 🟢 Good | Deterministic `Decimal` rule engine, property-tested; budgets, scores and projections use real windows; ledger can't go negative or be edited directly. |
| **Honesty of the UI** | 🟢 Good | No API call returns substitute data on failure (enforced by Jest tests); simulated rows are labelled; limits of the product (no bank, no money movement) are stated in the UI. |
| **Authentication** | 🟢 Good | 15-min access tokens, rotating refresh with replay detection, session-wide logout, throttling on login / sign-up / Google / refresh / reset, Google ID-token verification, password change and e-mail reset. Gaps: in-process throttle counters, no e-mail verification at sign-up. |
| **Dependencies** | 🟡 Better | Python audit clean; `axios` fixed; 21 npm findings remain, all build tooling behind a major Expo SDK upgrade. |
| **Data / deployment** | 🟢 Good | Migrations 001–011 build exactly the model schema on PostgreSQL (checked by `scripts/check_schema.py`, wired into CI); container migrates on start; production refuses a default JWT secret. |
| **Test coverage** | 🟢 Good backend, growing frontend | Backend 419 tests on SQLite and PostgreSQL, 99 % line coverage, including API-level user journeys. Frontend: 159 tests (API/session layer, auth context and every student screen). |
| **Maintainability** | 🟡 Fair | Layering restored (rule engine is pure again), stale code removed. Still: a few unused endpoints and two oversized files. |

---

## 2. What was verified in this audit

| Check | Result |
|---|---|
| `ruff`, `black --check`, `mypy backend/app` | clean (53 files / 37 sources) |
| `pytest` with coverage | **168 passed**, 93 % (CI gate 85 %) |
| `tsc --noEmit` | clean |
| Jest | **30 passed** |
| `pip-audit` on `requirements.txt` | **8 advisories in 3 packages** (A1–A3) |
| `npm audit --omit=dev` | **70 findings** (1 critical, 55 high, 14 moderate) — triaged in A4 |
| Secret scan of tracked files | clean (only the `GOCSPX-your_…` placeholder in `.env.example`) |
| Token logging in the app | none (only a "failed to read token" error, no value) |
| Migrations → schema vs models (PostgreSQL 18) | "Schema matches the models" for fresh, `create_all`-built, old-schema-with-data and re-run paths (run earlier this session; code unchanged since) |
| Dead API surface | computed by comparing FastAPI routes with what the app calls (C2) |

**Not verifiable here:** visual rendering on a device/simulator, real Ollama output and latency, a live Google sign-in, the pytest suite on PostgreSQL, behaviour under concurrent load.

---

## 3. Findings

Severity: **High** = exploitable or wrong results in normal use · **Medium** = real risk or gap, needs scheduling · **Low** = hygiene.

### Dependencies and supply chain

| # | Sev | Finding | Recommendation |
|---|---|---|---|
| A1 | **Medium** | `python-multipart 0.0.20` has 6 advisories (5 denial-of-service in multipart / form parsing, 1 path traversal that needs non-default `UPLOAD_*` options we don't use). It parses **every login form and every CSV upload**. Fixed in 0.0.31. | Bump to ≥ 0.0.31, re-run tests. Cheap and low-risk. |
| A2 | **Low–Medium** | `python-jose 3.5.0` (JWT library) — advisory PYSEC-2026-4298: HMAC verification accepts asymmetric public-key material, letting someone who holds a service's *public key* forge HS256 tokens. **Not exploitable as configured** (HS256 with a random symmetric secret; no public key exists), but there is no fixed release and the library is lightly maintained. | Move to PyJWT or `authlib.jose` (Authlib is already a dependency). Contained change in `utils/security.py`. |
| A3 | Low | `python-dotenv 1.2.1`: `set_key()` follows symlinks (needs a local attacker; we only read `.env`). | Bump to ≥ 1.2.2 with A1. |
| A4 | **Medium** | Frontend: `axios ^1.6.8` has high-severity advisories (prototype-pollution gadgets in the fetch adapter / default instance) and it **ships in the app**. The other 69 findings are almost all transitive Expo / React Native / Jest **build-time** tooling (including the one *critical*, `shell-quote` command injection, reached through dev tooling, not the shipped bundle). | Bump `axios` to the latest 1.x now. Run `npm audit fix` (non-breaking). Treat the Expo SDK / RN upgrade as planned maintenance, not an emergency. |

### Authentication and abuse

| # | Sev | Finding | Recommendation |
|---|---|---|---|
| A5 | **Medium** | Only password login is throttled. `POST /auth/register`, `/auth/google`, `/auth/refresh` are not. Register also answers "already exists", so it can be used to test whether an email has an account. Refresh tokens are 384-bit random, so guessing them isn't realistic; the concern is volume (account spam, hashing cost, DB growth). | Reuse `AttemptLimiter` per IP on register / Google; consider a generic "account created" response + email verification. |
| A6 | Low | (a) Access tokens issued **before** the session-id change have no `sid` and are checked by `jti` only; they die at most 24 h after deploy. (b) `SessionMiddleware` and the JWT use the same `JWT_SECRET` (no key separation). | (a) none needed; (b) derive a second secret or drop the session middleware if Authlib's flow allows. |
| A7 | Low | CORS regex allows any `localhost` / `127.0.0.1` origin **with credentials**, in production too. The app authenticates with bearer tokens, not cookies, so the practical risk is small. | Only add the regex when `ENVIRONMENT != production`. |
| A8 | Low | No password-reset / account-recovery flow, and no change-password endpoint. A student who forgets a password is locked out. `/auth/logout-all` exists but the app has no button for it. | Plan reset by email; add "Sign out of all devices" to Profile. |
| A9 | Info | A refresh response lost in transit makes the retry look like a replay and signs the user out once (deliberately strict). | Accept, or add a short grace window. |

### Product / UX gaps (implemented in the API, missing in the app)

| # | Sev | Finding |
|---|---|---|
| B1 | **Medium** | There is **no way to delete or edit a goal, edit or delete a transaction, or fix a wrong category** from the UI, although the endpoints exist. Auto-categorisation (keyword rules) will sometimes be wrong, and the student cannot correct it. This is the most user-visible gap now. |
| B2 | Low | Notifications can be read but not cleared; no notification preferences. |
| B3 | Low | The stress-score benchmarks (₹3,000 healthy savings, ₹15,000 spend cap) are fixed numbers, not relative to the student's income. A student on a ₹5,000 allowance will always look "stressed". |

### Maintainability

| # | Sev | Finding | Recommendation |
|---|---|---|---|
| C1 | Medium | `rule_engine.py` declares "NEVER … makes any network/DB I/O" but `apply_roundup_if_eligible` (a legacy shim in the same file) **writes to the database**, and the file is ~800 lines. The contract is violated in the one place it matters most. | Move that function to `services/ledger.py`; keep `rule_engine` pure so the contract holds again. |
| C2 | Low | Dead surface: `/api/calculations/*` (4 endpoints), `/api/stress/`, `/api/goal/{id}/forecast`, `POST /api/forecast/`, and the app methods `deleteGoal`, `forecastSavings`, `getRoundups`, `logoutEverywhere` have no caller. Most are covered by tests, so they will keep costing maintenance. `net-savings-rate` and `goal-feasibility` would suit the Goal detail screen. | Either surface them in the UI or delete them (the deprecated ones are already flagged in OpenAPI). |
| C3 | Low | Stale comments: "confirm with Member 1" TODOs in `negotiator.py` and `rule_engine.py`; `create_refresh_token` / `decode_refresh_token` (JWT refresh) are unused now that refresh tokens are opaque. | Delete. |
| C4 | Low | Largest files: `rule_engine.py` 797 lines, `HomeScreen.tsx` 716, `SubscriptionNegotiatorScreen.tsx` 643. Home now holds three features (log purchase, sandbox, dashboard). | Split Home into cards when next touched. |

### Testing

| # | Sev | Finding |
|---|---|---|
| D1 | Medium | Tests run on SQLite only. PostgreSQL behaviour (row locking via `with_for_update`, `Numeric` handling, case-insensitive `lower()` filters) is exercised only by the manual end-to-end runs. **Add a CI job that runs pytest against the Postgres service** that CI already starts for the migration check. |
| D2 | Low | Weakest backend modules: `google_auth.py` 70 % (network-error and bad-payload branches), `database.py` 67 %, `wellness.py` 81 %, `goals.py` 83 %, `calculations.py` 83 %. |
| D3 | Low | No screen-level frontend tests; UI regressions (e.g. a screen reading the wrong field, as the Round-up Tracker once did) would not be caught. |

---

## 4. Residual-risk summary

- **Highest value, lowest effort:** bump `python-multipart` + `python-dotenv` + `axios` (A1, A3, A4) — one PR, then re-run both test suites.
- **Next:** category/goal/transaction editing in the app (B1); throttle register / Google (A5); run pytest on Postgres in CI (D1).
- **Scheduled maintenance:** replace `python-jose` (A2); plan password reset (A8); Expo SDK upgrade for the transitive npm findings (A4); move the legacy round-up helper out of the rule engine (C1).
- **Product boundary, unchanged:** no live bank connection and no real money movement. The app now says so wherever it matters, and offers a statement-import + sandbox substitute.

## 5. Suggested order of work

| Order | Item | Effort |
|---|---|---|
| 1 | Dependency bumps (A1, A3, A4), re-test | ½ day |
| 2 | CI: pytest against PostgreSQL (D1) | ½ day |
| 3 | Edit/delete goal & transaction + recategorise UI (B1) | 2–3 days |
| 4 | Throttle register/Google; CORS regex only outside production (A5, A7) | ½ day |
| 5 | Move `apply_roundup_if_eligible` to `ledger.py`; delete dead code and stale TODOs (C1–C3) | ½–1 day |
| 6 | Replace `python-jose` (A2) | 1 day |
| 7 | Password reset + sign-out-everywhere button (A8) | 2–3 days |
