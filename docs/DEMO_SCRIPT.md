# Penny Pilot — five-minute demo script

For showing the project to an interviewer. Everything below works with the seeded demo account; no real bank or
real money is involved, and the app says so.

## Before you start (2 minutes, once)

```bash
cd backend
python scripts/seed_demo.py --reset     # demo student: goal, budgets, allowance, 81 statement rows, 3 simulated payments
uvicorn app.main:app --port 8000        # API
```

```bash
cd frontend
npx expo start --web                    # do not set CI=1: it turns off file watching
```

The demo e-mail and password are the constants in `backend/app/services/demo_seed.py` (local development only).
Optional: run Ollama (`ollama serve`, model from `OLLAMA_MODEL`) to show the AI wording; without it every screen
still works and says plainly that the AI text is unavailable.

## The story in 30 seconds

"Students lose small amounts every day and never save them. Penny Pilot rounds each purchase up to the next rupee
(or next ₹10 for whole-rupee amounts; a student can pick their own step, ₹1–₹500, under Profile → Round-up rule) and puts the difference into a savings goal. The rule I care most about: **the
backend computes every number, the AI only words them, and the app only shows them** — and a guard rejects any AI
reply that contains a figure the backend didn't supply."

## Walk-through

| # | Screen | Do | Say |
|---|---|---|---|
| 1 | **Home** | Log "Campus Coffee", ₹127.60 | "₹0.40 went to my laptop goal. The number came back instantly; the AI explanation is fetched afterwards, so a slow model never blocks the screen." |
| 2 | **Home → Bank sandbox** | Tap *Simulate a payment* | "There's no real bank. The sandbox invents the next payment from the student's own imported history, labels it *Simulated*, and runs it through the same round-up and budget pipeline." |
| 3 | **Spending habits** | Open it | "From one imported statement: typical month, where it goes, repeating charges (Netflix, Spotify, hostel mess), and what round-ups would have saved. The month still in progress is left out so it can't drag the averages down." |
| 4 | **Insights** | Open it | "Wellness and stress scores are plain arithmetic on the student's own data, and relative to the income they recorded. They return immediately; the friendly wording is added in the background." |
| 5 | **Chat** | Tap *How much have I saved so far?* | "Common questions are answered instantly from the database, with no model call. Anything open-ended goes to the local model, and its reply is checked for invented numbers." |
| 6 | **Goal** | Open the goal, tap *Edit goal* | "Goals can be edited or deleted; money already saved moves back to general savings. If the pace is too slow to predict, it says so instead of showing a date years away." |
| 7 | **Profile → Transactions** | Open a row, change its category, tick *every other transaction from this merchant* | "Categories come from keyword rules, so they're sometimes wrong. The student can fix one or every purchase from that merchant." |
| 8 | **Profile** | Show *Change password* and *Sign out of all devices* | "Access tokens last 15 minutes; refresh tokens rotate and a replayed one kills the session." |

## Design decisions worth naming

- **Zero-Arithmetic rule** — `rule_engine.py` is pure maths on `Decimal`; `ai_guard.py` rejects replies with numbers not in the prompt; tested.
- **AI off the critical path** — instant factual answers first, AI wording second; one model call is abandoned after 45 s and never retried.
- **Money is a ledger** — balances change only through recorded entries (deposit, round-up, withdrawal), never by editing a total.
- **Auth** — 15-minute JWT with a session id, opaque single-use refresh tokens (only a hash is stored), session-wide logout, throttling on every sign-in path.
- **Schema safety** — Alembic migrations 001–011 plus a check that they build exactly the model schema; CI runs the whole test suite on PostgreSQL as well as SQLite.

## Say this before they ask

- Not connected to a real bank; "simulate" is a sandbox, clearly labelled.
- Categories are keyword-based and don't learn from corrections yet.
- Local-model speed depends on the machine (20–40 s on an 8 GB laptop); that's why the app never waits on it.
- Only the web build has been exercised end to end; native iOS/Android were not checked.
- Open items are listed in `docs/AUDIT_CURRENT.md` (section 0) and `docs/PROJECT_GUIDE.md` (section 10).

## Likely questions

**Why not let the AI do the maths?** It gets it wrong and can't be tested. Code computes, the model words, and a guard enforces it.

**What if the AI is down?** Every number, score and common chat answer still works; AI text is replaced by a plain factual sentence.

**How do you stop one user reading another's data?** Every query filters by the signed-in user's id; foreign ids return 404; tests cover it.

**How do you know the migrations are right?** `scripts/check_schema.py` compares the migrated PostgreSQL schema with the models and CI runs it.

**What would you do next?** Learn from category corrections, e-mail verification at sign-up, shared (Redis) rate limits, and the Expo SDK upgrade to clear build-tool advisories.
