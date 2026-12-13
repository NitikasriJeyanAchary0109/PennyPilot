# 🪙 Penny Pilot

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![React Native](https://img.shields.io/badge/React_Native-0.81.5-61dafb.svg?logo=react&logoColor=white)](https://reactnative.dev)
[![Expo SDK](https://img.shields.io/badge/Expo-v54.0.37-000020.svg?logo=expo&logoColor=white)](https://expo.dev)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.162-009688.svg?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Python](https://img.shields.io/badge/Python-3.11+-3776ab.svg?logo=python&logoColor=white)](https://www.python.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.2-3178c6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![TailwindCSS / NativeWind](https://img.shields.io/badge/NativeWind-v4.1.23-38bdf8.svg?logo=tailwindcss&logoColor=white)](https://www.nativewind.dev)
[![Colour contrast](https://img.shields.io/badge/Text_contrast-WCAG_AA_checked-144a32.svg)](docs/evidence/ui/step2/contrast.txt)
[![Zero-Arithmetic Rule](https://img.shields.io/badge/Zero--Arithmetic-Backend_Deterministic-gold.svg)](#zero-arithmetic-rule)

**Penny Pilot** is an automated micro-savings, intelligent budgeting, and financial literacy platform tailored specifically for college students.

By transforming loose digital change from everyday transactions into purpose-driven savings, Penny Pilot helps students painlessly achieve financial milestones. It couples deterministic financial math with an on-device, privacy-preserving AI financial coach (**LLaMA 3 via Ollama**) to explain spending patterns, flag recurring subscription leakages, and instill lifelong financial discipline.

---

## 📑 Table of Contents

- [What the Project Does](#-what-the-project-does)
- [Why Penny Pilot](#-why-penny-pilot)
- [Visual Feature Tour](#-visual-feature-tour)
- [Demo Walk-Through](#-demo-walk-through)
- [System Architecture](#-system-architecture)
- [How Users Can Get Started](#-how-users-can-get-started)
  - [Prerequisites](#prerequisites)
  - [Local Development Setup](#local-development-setup)
  - [Docker Production Deployment](#docker-production-deployment)
  - [Environment Variables](#environment-variables)
- [Engineering Standards & Compliance](#-engineering-standards--compliance)
  - [Zero-Arithmetic Rule](#zero-arithmetic-rule)
  - [Single Currency Standard (INR ₹)](#single-currency-standard-inr-)
  - [WCAG 2.1 AA Color Contrast](#wcag-21-aa-color-contrast)
- [Repository Structure](#-repository-structure)
- [Where Users Can Get Help](#-where-users-can-get-help)
- [Maintainers & Contributing](#-maintainers--contributing)

---

## 🎯 What the Project Does

For many college students, managing personal finances is intimidating, opaque, and stressful. Most budgeting apps rely on tedious manual categorization, sell user transaction histories to data brokers, or present discouraging debt graphs that heighten financial anxiety.

**Penny Pilot bridges this gap through an empathetic, student-centric platform:**

- **Automated Round-Up Engine**: Rounds a purchase with paise up to the next rupee (₹127.60 → ₹0.40 saved) and a whole-rupee purchase up to the next ₹10 — or, if the student picks their own rule in Settings, up to the next multiple of any ₹1–₹500 step — and channels the difference into your oldest active savings goal.
- **Bank Statement Import & Spending Analysis**: Upload a bank statement CSV (HDFC/ICICI/SBI-style columns work as-is; see `docs/samples/bank_statement_sample.csv`). Categories are inferred from narrations, and Penny Pilot shows your typical month, where it goes, repeating charges, suggested budgets and what round-ups would have saved.
- **Bank Sandbox**: No real bank is connected. "Simulate a payment" creates the next transaction a bank feed might deliver, modelled on your own imported history, and runs it through round-ups and budget alerts (labelled *Simulated*).
- **Deterministic Progress Tracking**: Goals, balances, and savings forecasts are calculated securely by the backend engine, preventing confusing rounding discrepancies on client devices.
- **Private AI Financial Coach**: Students converse with an empathetic, local AI coach that offers clear, non-judgmental guidance and personalized spending insights grounded in your own transactions, goals and budgets.
- **Impulse Check**: Before a planned purchase, shows how it would move your goal date, in plain language rather than guilt-inducing metrics.
- **Emergency Withdrawals**: Money can be released from a goal at any time with a reason; Penny Pilot records it so balances and history stay accurate (it can't move money in a bank).
- **Account Safety**: 15-minute access tokens with rotating refresh tokens, sign out of all devices, password change and e-mailed reset codes, and rate limits on every sign-in path.
- **Fix What the App Got Wrong**: Statement rows are categorised by keyword rules, so any transaction's category can be corrected (for every purchase from that merchant at once); goals can be edited or deleted.

---

## 💡 Why Penny Pilot

| Feature | Legacy Financial Apps | Penny Pilot Advantage |
| :--- | :--- | :--- |
| **Privacy & Data Safety** | Transaction data sold to marketing brokers; cloud AI APIs inspect financial records | **Local AI inference (Ollama LLaMA-3)**; zero third-party data transmission |
| **Savings Automation** | Requires manual transfers or high minimum deposits | **Micro-savings round-ups** starting from ₹1 of spare change |
| **Calculation Accuracy** | Client apps calculate math locally, leading to sync drifts and rounding errors | **Strict Zero-Arithmetic Rule**: Backend is the single source of truth |
| **Behavioral Tone** | Fear-based "Regret Meters" and warning banners | **Constructive Impulse Monitor** with empathetic, warm nudges |
| **Currency Consistency** | Mixed USD/EUR/INR symbols and inconsistent commas | **100% Indian Rupee (INR `₹`)** standard with `en-IN` formatting |
| **Accessibility (a11y)** | Low-contrast grey-on-grey text, undersized tap targets | Text colours checked against WCAG 2.1 AA contrast (≥ 4.5:1, see `docs/evidence`), 44pt-minimum buttons, labelled controls |

---

## 📸 Visual Feature Tour

Screens captured from the running web build with the demo account (`backend/scripts/seed_demo.py`), phone width. The design system is **Warm Cream & Forest Green** (`#fbf7ee` canvas, `#ffffff` cards, `#144a32` primary).

| | | |
| :---: | :---: | :---: |
| <img src="docs/screenshots/app/01_login.jpg" width="250" alt="Sign in"/> | <img src="docs/screenshots/app/02_home.jpg" width="250" alt="Home"/> | <img src="docs/screenshots/app/03_spending_habits.jpg" width="250" alt="Spending habits"/> |
| **Sign in** — email/password or Google, forgot-password link | **Home** — auto-saved total, active goal, log a purchase (the backend computes the round-up) | **Spending habits** — typical month, where it goes and repeating charges, all from your imported statement |
| <img src="docs/screenshots/app/04_insights.jpg" width="250" alt="Insights"/> | <img src="docs/screenshots/app/05_chat.jpg" width="250" alt="Coach"/> | <img src="docs/screenshots/app/06_goal_detail.jpg" width="250" alt="Goal detail"/> |
| **Insights** — wellness and stress scores come back instantly; the AI wording is added afterwards | **Coach** — instant answers for common questions, local AI for the rest | **Goal** — edit or delete it, honest projection ("not enough recent savings" instead of a date in the year 4442) |
| <img src="docs/screenshots/app/07_transactions.jpg" width="250" alt="Transactions"/> | <img src="docs/screenshots/app/08_budgets.jpg" width="250" alt="Budgets"/> | <img src="docs/screenshots/app/09_subscription_pause.jpg" width="250" alt="Subscription pause"/> |
| **Transactions** — imported, simulated and manual rows are labelled; categories can be fixed | **Budgets** — per-category limits with live spend | **Subscriptions** — detected from your own payments; shows what pausing one would do to your goal date |
| <img src="docs/screenshots/app/10_profile.jpg" width="250" alt="Profile"/> | <img src="docs/screenshots/app/11_onboarding.jpg" width="250" alt="Onboarding"/> | <img src="docs/screenshots/app/12_goals.jpg" width="250" alt="Goals"/> |
| **Profile** — change password, sign out of all devices | **Onboarding** — how round-ups work, then a first goal or your spending (a new account is signed in straight away) | **Goals** — shows which goal is receiving round-ups and which are already reached |

---

## 🎬 Demo Walk-Through

A five-minute tour with talking points is in [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md); the project's architecture, concepts and honest limitations are in [`docs/PROJECT_GUIDE.md`](docs/PROJECT_GUIDE.md).

---

### 7. Warm Cream Design System Tokens & Typography Scale
A soothing visual palette, typography scale, and accessible spacing tokens built specifically to reduce student financial anxiety.

<p align="center">
  <img src="docs/screenshots/14_design_moodboard.png" alt="Design System Mood Board" width="800" />
</p>
<p align="center">
  <em>Curated warm palette (#fbf7ee, #144a32, #a88544), Inter typography hierarchy, and WCAG AA contrast tokens.</em>
</p>

---

## 🏗️ System Architecture

```
                      ┌────────────────────────────────────────┐
                      │        React Native / Expo Client      │
                      │  (iOS, Android, Web - Port 8081)       │
                      │  • NativeWind v4 (Tailwind CSS)        │
                      │  • Inter Font Family                   │
                      │  • Zero-Arithmetic UI Layer            │
                      └───────────────────┬────────────────────┘
                                          │ REST / JSON (JWT Auth)
                                          ▼
                      ┌────────────────────────────────────────┐
                      │            FastAPI Backend             │
                      │  (Python 3.11+, Uvicorn - Port 8000)   │
                      │  • Business Logic & Rule Engine        │
                      │  • Deterministic Calculation Service   │
                      │  • Alembic Database Migrations         │
                      └───────────┬────────────────┬───────────┘
                                  │                │
                   SQLAlchemy ORM │                │ Local HTTP (Ollama API)
                                  ▼                ▼
        ┌───────────────────────────────┐    ┌──────────────────────────────┐
        │       Relational Database     │    │       Local AI Engine        │
        │  • SQLite (Local Development) │    │  • Ollama (LLaMA 3 8B)       │
        │  • PostgreSQL 15 (Docker)     │    │  • Zero-Cloud Data Leakage   │
        └───────────────────────────────┘    └──────────────────────────────┘
```

---

## 🚀 How Users Can Get Started

### Prerequisites

Ensure you have the following installed on your development machine:
- **Node.js**: `v18.0.0` or higher ([Download Node.js](https://nodejs.org))
- **Python**: `3.11` or higher ([Download Python](https://www.python.org))
- **Git**: `2.30+`
- **Docker & Docker Compose** *(optional, for containerized deployment)*
- **Ollama** *(optional, for local AI chat)*: ([Download Ollama](https://ollama.com))

---

### Local Development Setup

#### 1. Clone the Repository
```bash
git clone https://github.com/NitikasriJeyanAchary0109/PennyPilot.git
cd PennyPilot
```

#### 2. Backend Setup (FastAPI)
```bash
# Navigate to the backend directory
cd backend

# Create and activate a Python virtual environment
python3 -m venv venv
source venv/bin/activate       # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure your environment
cp .env.example .env

# Run database migrations
alembic upgrade head

# Start the FastAPI server with live reload
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
- API will be accessible at: `http://localhost:8000`
- Interactive Swagger docs at: `http://localhost:8000/docs`
- Health check endpoint: `http://localhost:8000/health`

#### 3. Frontend Setup (Expo / React Native)
```bash
# Open a new terminal and navigate to frontend
cd frontend

# Install dependencies
npm install

# Verify TypeScript types
npm run ts:check

# Start the Expo development server
npm run start
```
- Press `w` in your terminal to open the web application at `http://localhost:8081`.
- Scan the QR code using the **Expo Go** app on your physical iOS or Android device.

#### Making the AI faster
Penny Pilot already keeps the model off the critical path: logging a purchase, the wellness score and common chat questions ("How much have I saved?", "How is my goal going?", "Which budgets am I close to?", "What subscriptions do I have?") answer instantly from your data; only open-ended questions wait for the model. If those still feel slow:
- **Free memory.** A local model on an 8 GB machine that is already swapping (check *Activity Monitor → Memory → Swap Used*) will crawl whatever the code does. Close heavy apps, or run Ollama on a machine with more RAM.
- **Use a smaller model:** `ollama pull llama3.2:3b`, then set `OLLAMA_MODEL=llama3.2:3b`.
- The API loads the model at start-up (`OLLAMA_WARMUP`), caches repeated answers (`AI_REPLY_CACHE_SECONDS`) and keeps prompts small (`OLLAMA_NUM_CTX`).

#### Demo account (local development only)
```bash
cd backend && python scripts/seed_demo.py
```
Creates a ready-to-use student (onboarding done, a savings goal, the sample bank statement imported) and prints its login. The credentials live in `backend/app/services/demo_seed.py`; the script refuses to run when `ENVIRONMENT=production`.

#### 4. Local AI Engine Setup (Ollama)
To enable the offline AI financial coach:
```bash
# Install and run Ollama, then pull LLaMA 3
ollama pull llama3

# Verify Ollama is listening
curl http://localhost:11434/api/generate
```
*Note: If Ollama is not running, AI features (coach, money-basics Q&A, purchase advice, goal narration) return a clear "temporarily unavailable" message — nothing is made up. Deterministic features (round-ups, budgets, scores, forecasts dates) keep working, and the round-up explanation and wellness summary fall back to plain factual sentences built from your real figures.*

---

### Docker Production Deployment

To run the complete production stack (FastAPI + PostgreSQL + Caddy HTTPS Reverse Proxy + Ollama):

```bash
# Build and spin up all services
docker compose up --build -d

# Download LLaMA 3 weights inside the running container
docker exec -it ollama_ai ollama pull llama3

# Check container status
docker compose ps
```

---

### Environment Variables

Configure these settings in your `backend/.env` file:

| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `DATABASE_URL` | `sqlite:///./campus_drift.db` | Database connection string (SQLite or PostgreSQL) |
| `JWT_SECRET` | `dev_secret_key` | Secret key for signing access tokens. **Required and must be a unique random string of ≥ 32 chars when `ENVIRONMENT=production`** (the API refuses to start otherwise; `docker compose` reads it from `.env`) |
| `JWT_ALGORITHM` | `HS256` | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `10080` (7 days) | Token expiration duration |
| `OLLAMA_URL` | `http://localhost:11434/api/generate` | Local Ollama AI inference endpoint |
| `ENVIRONMENT` | `development` | Runtime mode (`development` or `production`) |
| `GOOGLE_CLIENT_ID` | `your_google_client_id` | OAuth 2.0 Client ID for Google login |
| `GOOGLE_CLIENT_SECRET` | `your_google_client_secret` | OAuth 2.0 Client Secret for Google login |

Frontend environment (`frontend/.env`):
```bash
EXPO_PUBLIC_API_URL=http://localhost:8000
```

---

## 🛡️ Engineering Standards & Compliance

### Zero-Arithmetic Rule
To eliminate calculation drifts between platforms, the frontend code strictly adheres to the **Zero-Arithmetic Rule**:
- **0 client-side financial calculations**: The frontend never calculates `target - saved`, `saved / target * 100`, or `amount % 10`.
- Every percentage bar, remaining balance, and savings summary is calculated deterministically on the backend via SQLAlchemy and Pydantic schemas.
- Verified by continuous integration regression tests.

### Single Currency Standard (INR ₹)
- All monetary displays use the Indian Rupee standard symbol (`₹`) formatted with `Intl.NumberFormat('en-IN')`.
- Zero raw dollar (`$`) or foreign currency symbols appear in active student screens.

### WCAG 2.1 AA Color Contrast
Every visual color token is validated against the Web Content Accessibility Guidelines:

```
Color Pair / Use Case                            | Ratio   | Status
------------------------------------------------------------------
Body text primary (#0d3a2b) on cream (#fbf7ee)   | 11.85:1 | PASS (AA >= 4.5:1)
Secondary text (#525956) on cream (#fbf7ee)      |  6.72:1 | PASS (AA >= 4.5:1)
Muted caption (#666e69) on cream (#fbf7ee)       |  4.91:1 | PASS (AA >= 4.5:1)
White inputs placeholder (#707773) on white      |  4.59:1 | PASS (AA >= 4.5:1)
Gold UI icon accent (#a88544) on cream           |  3.22:1 | PASS (AA >= 3.0:1)
Gold text / links (#856529) on cream             |  5.05:1 | PASS (AA >= 4.5:1)
Forest green button (#144a32) with white text    | 10.22:1 | PASS (AA >= 4.5:1)
```

Run the contrast verification script anytime:
```bash
python3 docs/evidence/ui/step2/scripts/generate_contrast_report.py
```

---

## 📂 Repository Structure

```
PennyPilot/
├── backend/
│   ├── alembic/                # Database schema migrations
│   ├── app/
│   │   ├── main.py             # FastAPI application entrypoint & middleware
│   │   ├── database.py         # SQLAlchemy engine & session dependency
│   │   ├── models/             # Database models (User, Goal, Transaction, etc.)
│   │   ├── routers/            # API endpoints (goals, auth, savings, roundups, ai)
│   │   ├── schemas/            # Pydantic request/response validation schemas
│   │   └── services/           # Deterministic business rules & AI engine
│   ├── requirements.txt        # Backend dependencies
│   └── tests/                  # Pytest test suites (zero-arithmetic, security)
├── frontend/
│   ├── App.tsx                 # Root mobile/web application wrapper
│   ├── src/
│   │   ├── components/ui/      # Warm cream accessible UI components (Button, Card, Input, ScreenContainer, etc.)
│   │   ├── context/            # AuthContext and state providers
│   │   ├── navigation/         # Tab and Stack navigators (Student & Onboarding)
│   │   ├── screens/
│   │   │   ├── auth/           # LoginScreen, RegisterScreen
│   │   │   ├── onboarding/     # CSVUploadScreen (bank statement parser)
│   │   │   └── student/        # Core student tabs (HomeScreen, GoalsScreen, ChatScreen, BudgetsScreen)
│   │   │                       # Action screens (RoundupTracker, SubscriptionNegotiator, EmergencyWithdrawal)
│   │   │                       # Guided onboarding flow (OnboardingSetup, SpendingEntryChoice, ManualIncomeExpense, CreateGoal)
│   │   └── services/           # Typed Axios API client
│   ├── tailwind.config.js      # Design tokens (warm cream, forest green, accessible gold)
│   └── package.json            # Expo dependencies & scripts
├── docs/
│   ├── screenshots/            # Feature screenshots embedded in README
│   ├── evidence/               # Step audits, contrast reports, and reproduction scripts
│   └── ux/                     # UX audit specifications and design guidelines
├── docker-compose.yml          # Containerized production stack
├── Caddyfile                   # Automatic HTTPS reverse proxy config
└── README.md                   # Project documentation
```

---

## 🆘 Where Users Can Get Help

- **Documentation**: Explore comprehensive architecture and design specs in [`docs/ux/audit.md`](docs/ux/audit.md).
- **Interactive API Docs**: Once the backend is running, visit `http://localhost:8000/docs` for interactive OpenAPI Swagger exploration.
- **Reporting Bugs & Feature Requests**: Open an issue on our [GitHub Issues Tracker](https://github.com/NitikasriJeyanAchary0109/PennyPilot/issues).
- **Discussions**: Join our community conversations on [GitHub Discussions](https://github.com/NitikasriJeyanAchary0109/PennyPilot/discussions).

---

## 👥 Maintainers & Contributing

Penny Pilot is actively maintained by **Nitikasri Jeyan Achary** and the open source community.

We welcome contributions from developers, designers, and students! To contribute:
1. Fork the repository.
2. Create a feature branch: `git checkout -b feat/your-feature-name`.
3. Adhere to the **Zero-Arithmetic Rule** and run type checks: `npm run ts:check`.
4. Commit using [Conventional Commits](https://www.conventionalcommits.org) (e.g. `feat(goals): add goal deadline notification`).
5. Open a Pull Request against `main`.

---

<p align="center">
  Built with ❤️ for student financial empowerment.
</p>
