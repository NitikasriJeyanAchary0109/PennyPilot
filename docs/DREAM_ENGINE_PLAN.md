# Dream Engine — implementation plan

**Status:** proposed (2026-11-20). Not started.

## 1. What it was, and why it went

The original "Dream Engine" was `GET /goal/{id}/forecast` (`routers/dream.py`): it took
the goal's savings rate over the last 30 days, projected a finish date, and asked the
model for an encouraging paragraph. It duplicated `GET /goals/{id}/forecast`, so both the
router and its name were removed on 2026-11-15. What is left today:

| Piece | Where | What it does |
|---|---|---|
| Goal forecast | `GET /goals/{id}/forecast` | 30-day savings into the goal → projected date; AI paragraph; **503 if the model is down**; writes a `dream_engine:` row to `ChatHistory` on every view |
| Faster-saving options | `rule_engine.calculate_accelerated_savings_options` | "+₹250 / ₹500 / ₹1000 a month → n months sooner" (only fed to the prompt, never shown as numbers) |
| Pause impact | `POST /negotiator/evaluate` with `kind="pause"` | "reaches 'Laptop' about 90 days sooner" |
| Spending profile | `GET /analysis/spending` | Average monthly spend per category, recurring merchants, estimated monthly round-up (now uses the student's round-up rule) |
| Round-up rule | `GET/PUT /roundups/setting` | The student's step: smart, or ₹1–₹500 |

The forecast only answers "when, if nothing changes". Students can't ask "what if I
change something?"

## 2. What the new Dream Engine is

A **what-if simulator for one goal**: the student turns on one or more levers and sees,
straight away, the new finish date and how many days sooner it is. Every figure is
computed by the rule engine. The model only writes an optional summary afterwards, as
the wellness narration does.

Levers, each turned into an extra amount per month:

| Lever | Monthly amount | Source of truth |
|---|---|---|
| Round-up rule | est. round-ups with the new step − with the current step | `spending_profile(..., roundup_step=)` |
| Extra top-up | the amount chosen (₹250 / ₹500 / ₹1000 / custom) | input |
| Pause a subscription | its monthly charge | detected subscriptions (negotiator) |
| Trim a category | average monthly spend × chosen % (10 / 25 / 50) | spending profile `top_categories` |

**Honesty rules:**
- The round-up lever applies only to the goal that receives round-ups (`pick_roundup_goal`, the oldest active goal). For any other goal it is shown disabled, with the reason.
- Pausing and trimming are things the *student* does. The app cannot pause a subscription or move money, and the copy must never say otherwise.
- "Apply" exists only where the app can really act:
  - **Round-up rule:** `PUT /roundups/setting`.
  - **Category trim:** create a budget for the trimmed amount (`POST /budgets`).
  - **Subscription pause:** reuse the existing "How to pause" guidance.
- With no savings history the baseline has no date. The simulator says so rather than inventing one; levers can still give the goal its first date.

## 3. Backend

### 3.1 Pure maths — `services/rule_engine.py`

```python
def simulate_goal(target, current, base_monthly, lever_monthly: dict[str, Decimal]) -> dict:
    """{base_date, new_date, new_monthly, days_sooner, reachable, breakdown}"""
```

- Reuses `goal_forecast` and `MAX_FORECAST_DAYS` (anything beyond 10 years → no date).
- `days_sooner`:
  - `None` when there is no baseline date.
  - `0` when the levers make no difference.
- Hypothesis properties:
  - no levers = baseline;
  - adding a lever never makes the date later;
  - `new_monthly` = base + sum of levers.

### 3.2 Lever amounts — `services/dream.py` (new, DB-reading helper like `ledger.py`)

- `lever_options(db, user, goal)` returns, for one goal:
  - its baseline;
  - whether it receives round-ups;
  - each preset step's round-up delta;
  - the student's subscriptions with their monthly charges;
  - the top 5 spending categories with their monthly averages.
- One spending-profile pass, simulated rows excluded as in `/analysis/spending`.

### 3.3 Endpoints — `routers/goals.py`

| Method | Path | Body / result | Notes |
|---|---|---|---|
| GET | `/goals/{id}/dream` | baseline + lever options | 404 if not the student's goal |
| POST | `/goals/{id}/dream/simulate` | `{roundup_step?, extra_monthly?, pause_subscriptions: [id], trims: [{category, percent}]}` → `simulate_goal` result | **No writes**. Validation (422): `extra_monthly` 0–100000, percent ∈ {10, 25, 50}, each subscription id must be one detected in *this* student's transactions (ids like `sub-netflix` come from a fixed catalogue, they are not stored rows), category must be in their profile |
| POST | `/goals/{id}/dream/narrate` | same body → `{text, source: "ai" \| "template"}` | Runs through `call_llama` + `ai_guard`; template fallback; never 503 |

**Clean-up in the same change:**
- Stop `GET /goals/{id}/forecast` writing `ChatHistory` rows: a GET with a side effect, and the reason for audit fix B14's filter. Move its narration to the same narrate-later pattern.
- Show the faster-saving options as numbers on screen, not only inside the prompt.

### 3.4 Prompt — `utils/prompts.py`

`dream_scenario_prompt(goal, baseline, scenario)` gets only precomputed figures: dates,
"41 days sooner", and each lever's monthly amount. Add it to
`test_zero_arithmetic_contract.py`, so every number in the prompt must come from the
scenario.

No migration is needed. Scenarios are not stored in v1 (see §6).

## 4. App

- **Goal detail:** replace the "In plain words" block with a "Dream Engine" card. It shows the baseline date and a "Try what-ifs →" button.
- **`DreamEngineScreen`** (new, stack route `DreamEngine`, param `goalId`):
  - **Header:** goal name, baseline ("At your current pace: 14 Aug 2027", or "No date yet: nothing saved into this goal in the last 30 days").
  - **Lever sections:**
    - **Round-up rule:** radio rows, each showing "+₹x/month".
    - **Top-up:** chips plus a custom amount.
    - **Subscriptions:** toggles.
    - **Categories:** a % chip per category.
  - **Result card:** new date, "41 days sooner", and a per-lever breakdown. Recomputed with `POST …/simulate`, debounced 300 ms and guarded by a latest-request counter (the same pattern as the Round-up tracker and Transactions search).
  - **AI summary:** fetched only on tap ("Explain this plan"), with a template fallback.
  - **Apply buttons:** "Use this round-up rule" and "Set a ₹x budget for Food". Each confirms with `confirmAction` first, then reloads the baseline.
- **API helpers in `services/api.ts`:** `getDreamOptions`, `simulateDream`, `narrateDream`.
- Remove the memory rule "no 'Dream Engine' wording" once this ships.

## 5. Tests

**Backend** (new `tests/test_dream_engine.py`, conftest fixtures):

| Area | Cases |
|---|---|
| `simulate_goal` | baseline unchanged with no levers; days sooner for one and several levers; first date for a goal with no savings; >10 years → no date; hypothesis properties above |
| Lever options | round-up delta follows the step; disabled for a goal that doesn't receive round-ups; subscriptions and categories come from the student's own rows only; simulated bank rows ignored |
| Simulate API | 404 for another student's goal; 422 for a subscription the student doesn't have, bad percent, negative or huge top-up, unknown category; makes **no** database writes (row counts unchanged) |
| Narrate API | reply with an invented number → template; model down → template, 200 |
| Forecast clean-up | viewing a forecast adds no `ChatHistory` row |
| Journey | register → goal → purchases → simulate with a ₹10 step → apply → the next purchase saves at ₹10 |

**Frontend:**
- **`DreamEngineScreen`:**
  - baseline with and without a date;
  - turning on a lever re-simulates;
  - a stale simulate answer is ignored;
  - the round-up lever is disabled for a goal that doesn't receive round-ups;
  - each apply button confirms first, then calls the right API;
  - the AI summary falls back to the template.
- **Goal detail:** the card opens the screen.

## 6. Order of work

1. `simulate_goal` and its unit + property tests (half a day).
2. `services/dream.py` lever options and the three endpoints; the forecast clean-up (1–1.5 days).
3. App screen, goal-detail card, apply actions (1.5 days).
4. Prompt, narration, zero-arithmetic test (half a day).
5. Docs: `DEMO_SCRIPT.md` step, `PROJECT_GUIDE.md` API table, `AUDIT_CURRENT.md`; screenshots (half a day).

About 4–5 days. Each step can be merged on its own; the screen ships last.

## 7. Decisions to make before starting

1. **Baseline for a goal with no 30-day history.** Show no date (current behaviour, honest), or estimate from the spending profile's round-up figure when it is the round-up goal? Recommended: no date, plus a line saying which levers would give it one.
2. **Saved plans.** v1 keeps scenarios on screen only. Saving one ("My Laptop plan") needs a table and a migration; leave it for v2 unless it's wanted for the demo.
3. **Name.** Bring back "Dream Engine" (it's in old audit docs and the interview story) or call it "What-if planner". The plan above uses "Dream Engine".
