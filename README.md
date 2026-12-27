# Chess Coach

![Java 21](https://img.shields.io/badge/Java-21-007396?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.5.15-6DB33F?logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

Chess Coach is a full-stack chess analysis and coaching application that pairs **Stockfish** UCI evaluations with **LLM** explanations grounded in actual engine lines. Import PGN games, review moves with classifications and an interactive advantage graph, test candidate lines without overwriting game history, and ask position-aware coaching questions using either a server-configured AI provider or your own API key.

**Status:** `v1.0.0` — **Live Demo:** [`https://chess-coach-lac.vercel.app`](https://chess-coach-lac.vercel.app)  
*(Free-tier note: the backend runs on SnapDeploy's free container tier, which sleeps after 15 minutes of inactivity and may need to be woken up manually before API requests respond. See [Roadmap](#roadmap) for planned Phase 2 work and [CONTRIBUTING.md](CONTRIBUTING.md) to contribute.)*

---

## Screenshots

| Analysis Board (`1440×900`) | Game Library & Inspector (`1440×900`) |
|---|---|
| ![Analysis Board](docs/screenshot-analysis.png) | ![Game Library](docs/screenshot-library.png) |

<details>
<summary>Login Screen</summary>

![Login Screen](docs/screenshot-login.png)

</details>

---

## Key Features

- **PGN Import & Game Library**: Upload single-game `.pgn` files (max 1 MB) parsed server-side with `chesslib` and stored per user in PostgreSQL. Includes summary KPI cards, W/D/L distribution bar, result filters (`All` / `1–0` / `0–1` / `½`), and a sticky game Inspector with Opening/Final board toggle.
- **Stockfish Engine Analysis**: Java `ProcessBuilder` UCI integration backed by a persistent PostgreSQL `position_cache` (FEN-indexed JSONB) plus client-side caching. Supports live evaluation bar, best-move arrows, SAN principal variations, move-quality badges (`Best`, `Excellent`, `Good`, `Inaccuracy`, `Mistake`, `Blunder`), and rate-limit-aware batch scanning.
- **Interactive Board & Pullable Advantage Drawer**: Warm graphite and antique brass studio UI (`Newsreader`, `Schibsted Grotesk`, `DM Mono`) with custom cel-shaded Staunton piece assets, external non-overlapping coordinates, a collapsible Advantage sparkline drawer (hover scrub + click-to-jump + transport controls), and non-destructive custom variation lines over loaded PGNs.
- **Grounded AI Coach with BYOK**:
  - Persisted multi-turn coaching threads per game (`/api/chat/sessions`) and stateless quick explanations in sandbox mode (`/api/coach/explain`).
  - Prompts normalize evaluations and mate scores to **White's POV** and convert engine UCI lines to **SAN** via `chesslib` so explanations stay aligned with the board.
  - **Bring Your Own Key (BYOK)** right in the UI (`Connect LLM` panel): supports **Groq**, **Google Gemini**, **OpenRouter**, and **OpenAI** over a fixed backend HTTPS allowlist (`X-LLM-Provider`, `X-LLM-Api-Key`, `X-LLM-Model`). Keys stay in browser storage only, are cleared on logout/401, and are never persisted in PostgreSQL.
  - Request resilience: `10s` connect / `30s` read backend timeouts, `35s` client timeout, `AbortController` cancel/Stop button, XSS-safe markdown rendering, and active model label shown beside replies.
- **Stateless Auth & Rate Limiting**: `HS256` JWT authentication with BCrypt password hashing, safe `UserDto` responses, and in-memory sliding-window rate limiting (`HTTP 429` + `Retry-After`) per user or IP on analysis and LLM endpoints.

---

## Architecture

```text
Browser (React 19 + Vite + Zustand + Axios)
        │  HTTP / JSON + JWT Bearer Token (+ optional X-LLM-* BYOK headers)
        ▼
Nginx (frontend container :5173 -> :80)   /   Vite Dev (:5173)
        │
        ▼
Spring Boot 3.5 API (backend container :8080/api)
   ├── JwtAuthenticationFilter (stateless HS256 JWT)
   ├── RateLimitFilter (sliding window: /analysis 20/60s, /chat & /coach 10/60s; excludes /coach/status)
   ├── PgnParserService (chesslib 1.3.3)
   ├── StockfishClient (UCI subprocess at /usr/games/stockfish)
   ├── AnalysisService (PostgreSQL FEN JSONB position_cache)
   └── LlmService (Spring AI 1.1: server provider OR allowlisted BYOK OpenAI-compatible client)
        │
        ├── PostgreSQL 15 + Flyway (V1–V5 migrations)
        └── LLM Provider (Groq / Gemini / OpenRouter / OpenAI / Ollama)
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Java 21, Spring Boot `3.5.15`, Spring Security, Spring Data JPA, Spring AI `1.1.8` |
| **Database** | PostgreSQL 15, Flyway (`V1`–`V5`) |
| **Chess Engine** | Stockfish (UCI via `ProcessBuilder`), `com.github.bhlangonijr:chesslib:1.3.3` |
| **Auth** | `jjwt 0.11.5` (`HS256`), BCrypt |
| **Frontend** | React `19.2`, TypeScript, Vite `8.0`, Tailwind CSS `4.3`, Zustand `5`, Axios, `react-chessboard 5.10`, `chess.js 1.4` |
| **Packaging** | Docker (multi-stage Maven + Stockfish JRE, Vite + Nginx), Docker Compose |

---

## Quick Start (One-Command Docker)

### 1. Clone the repository
```bash
git clone https://github.com/Alan-John-Thomas/chess-coach.git
cd chess-coach
```

### 2. Create `.env` from `.env.example`
**PowerShell (Windows):**
```powershell
Copy-Item .env.example .env
```
**Bash (macOS / Linux):**
```bash
cp .env.example .env
```

### 3. Generate and set `JWT_SECRET` (required)
Generate a random 256-bit Base64 secret:

**PowerShell:**
```powershell
$b = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
[Convert]::ToBase64String($b)
```
**Bash / OpenSSL:**
```bash
openssl rand -base64 32
```
Set it in `.env`:
```env
JWT_SECRET=<your-generated-secret>
```

*(You can leave `OPENAI_API_KEY` empty and still boot cleanly: authentication, PGN import, Stockfish analysis, and board playback all work, and users can paste a key in the UI's `Connect LLM` panel.)*

### 4. Start the full stack
```bash
docker compose up --build
```

Open **`http://localhost:5173`**, register an account, and upload a single-game `.pgn` file or jump straight to the analysis board.

---

## Free Cloud Deployment (Vercel + Render + Neon)

This repository includes ready-to-use configs for zero-cost hosting:
- **Database**: [Neon](https://neon.tech/) or [Supabase](https://supabase.com/) free PostgreSQL 15+ tier.
- **Backend**: [`render.yaml`](render.yaml) deploys `backend/Dockerfile` (Java 21 + Stockfish) on Render's free Docker web service tier.
- **Frontend**: [`frontend/vercel.json`](frontend/vercel.json) configures Vite + React Router SPA rewrites for Vercel.

### 1. Provision PostgreSQL (Neon / Supabase)
Create a database and note its **JDBC URL** (`jdbc:postgresql://<host>/<db>?sslmode=require`), username, and password. Flyway runs `V1`–`V5` automatically on startup.

### 2. Deploy Backend (Render Blueprint)
1. In Render, choose **New → Blueprint** and select this repository (uses [`render.yaml`](render.yaml)).
2. Fill the prompted secret environment variables:
   - `DATABASE_URL` — JDBC URL from Step 1
   - `DB_USERNAME` / `DB_PASSWORD`
   - `JWT_SECRET` — generate with `openssl rand -base64 32` (44 Base64 chars)
   - `CORS_ALLOWED_ORIGINS` — your Vercel URL (update after Step 3, e.g. `https://chess-coach.vercel.app`, no trailing slash)
   - *(Optional)* `OPENAI_API_KEY` — leave `not-configured` for pure browser BYOK mode, or set a free Groq key to enable coach chat without user keys.
3. Note the deployed Render backend URL (e.g. `https://chess-coach-backend.onrender.com`).

*(Note: `STOCKFISH_DEPTH` defaults to `14` in `render.yaml` for free-tier latency; Render free services also spin down when idle.)*

### 3. Deploy Frontend (Vercel)
1. Import this repository in Vercel with **Root Directory** set to `frontend` (picks up [`frontend/vercel.json`](frontend/vercel.json)).
2. Add environment variable (see [`frontend/.env.example`](frontend/.env.example)):
   ```env
   VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api
   ```
3. Deploy, then paste the live Vercel origin back into Render's `CORS_ALLOWED_ORIGINS` and trigger a redeploy.

---

## Connecting an AI Provider (Coach Chat)

Coach chat supports three ways to connect an LLM:

### Option A — Bring Your Own Key in the UI (No `.env` edits required)
When no server key is configured, the right-hand **Coach** sidebar displays the **Connect LLM** panel. Choose a provider, paste an API key, and optionally override the model ID. The backend validates providers against a fixed HTTPS allowlist in [`LlmService.java`](backend/src/main/java/com/chesscoach/backend/llm/service/LlmService.java):

| Provider | Allowlisted Base URL | Completions Path | Default Model |
|---|---|---|---|
| **Groq** | `https://api.groq.com/openai` | `/v1/chat/completions` | `openai/gpt-oss-120b` |
| **Gemini** | `https://generativelanguage.googleapis.com/v1beta/openai` | `/chat/completions` | `gemini-3.1-flash-lite` |
| **OpenRouter** | `https://openrouter.ai/api` | `/v1/chat/completions` | `openrouter/free` |
| **OpenAI** | `https://api.openai.com` | `/v1/chat/completions` | `gpt-4o-mini` |

BYOK keys are stored only in `localStorage` for the active browser session, sent per request via headers, cleared on logout or HTTP `401`, and never saved on the server.

### Option B — Server-Side OpenAI-Compatible Key (`.env`)
Configure one shared provider for all users (never commit `.env` or API keys to Git):

**Groq:**
```env
APP_LLM_PROVIDER=openai
OPENAI_BASE_URL=https://api.groq.com/openai
OPENAI_API_KEY=gsk_your_key_here
OPENAI_MODEL=openai/gpt-oss-120b
```

**OpenRouter (`:free` models):**
```env
APP_LLM_PROVIDER=openai
OPENAI_BASE_URL=https://openrouter.ai/api
OPENAI_API_KEY=sk-or-your_key_here
OPENAI_MODEL=openrouter/free
```

**OpenAI directly:**
```env
APP_LLM_PROVIDER=openai
OPENAI_BASE_URL=https://api.openai.com
OPENAI_API_KEY=sk-your_key_here
OPENAI_MODEL=gpt-4o-mini
```

*(Note: Google Gemini's OpenAI-compatible endpoint expects `/chat/completions` without a duplicate `/v1` segment. To use Gemini as the server-side key, also set `SPRING_AI_OPENAI_CHAT_COMPLETIONS_PATH=/chat/completions` in the environment — Spring Boot relaxed binding maps it directly to `spring.ai.openai.chat.completions-path`. In browser BYOK mode, `LlmService.java` handles this automatically.)*

### Option C — Local Ollama (No API Key Required)
1. Install [Ollama](https://ollama.com/) on the host machine and pull a model:
   ```bash
   ollama pull deepseek-r1:1.5b   # ~1.1 GB, fits lower-VRAM GPUs
   # or: ollama pull deepseek-r1:7b
   ```
2. Set in `.env`:
   ```env
   APP_LLM_PROVIDER=ollama
   OLLAMA_ENABLED=true
   OLLAMA_BASE_URL=http://host.docker.internal:11434
   LLM_MODEL=deepseek-r1:1.5b
   ```
3. Restart the backend container:
   ```bash
   docker compose up -d backend
   ```

*(When running Spring Boot directly with the `dev` profile, `application-dev.yml` defaults to `http://localhost:11434` and `deepseek-r1:7b`.)*

---

## Local Development (Without Full Docker)

Prerequisites: **Java 21**, **Node 24+**, **Docker** (for PostgreSQL), and a local **Stockfish** binary.

```bash
# 1. Start PostgreSQL only
docker compose up -d db

# 2. Start Spring Boot backend (uses application-dev.yml)
cd backend
./mvnw spring-boot:run

# 3. Start Vite dev server (new terminal)
cd frontend
npm install
npm run dev
```

*(On Windows, set `STOCKFISH_PATH` or update `app.stockfish.path` in `backend/src/main/resources/application-dev.yml` to your local Stockfish executable path.)*

---

## Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `DB_NAME` | `chesscoach` | PostgreSQL database name |
| `DB_USERNAME` | `postgres` | PostgreSQL username |
| `DB_PASSWORD` | `postgres` | PostgreSQL password |
| `JWT_SECRET` | *(required)* | Base64-encoded 256-bit HS256 signing secret |
| `JWT_EXPIRATION_MS` | `86400000` | Token TTL in ms (24h) |
| `APP_LLM_PROVIDER` | `openai` (prod) / `ollama` (dev) | Selects `openAiChatModel` or `ollamaChatModel` |
| `OPENAI_BASE_URL` | `https://api.openai.com` | OpenAI-compatible API base URL |
| `OPENAI_API_KEY` | `not-configured` | Server API key for OpenAI-compatible provider |
| `OPENAI_MODEL` | `gpt-4o-mini` | Model ID for server provider |
| `OLLAMA_ENABLED` | `false` (prod) | Set `true` to enable Ollama in prod/Docker |
| `OLLAMA_BASE_URL` | `http://host.docker.internal:11434` | Ollama server URL |
| `LLM_MODEL` | `deepseek-r1:7b` | Ollama model tag |
| `STOCKFISH_PATH` | `/usr/games/stockfish` | Path to Stockfish executable |
| `STOCKFISH_DEPTH` | `16` (prod) / `18` (dev) | Default engine search depth |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | Comma-separated allowed browser origins |
| `VITE_API_BASE_URL` | `http://localhost:8080/api` | API base URL baked into frontend build |

---

## API Overview

Base path: `/api`

| Method & Path | Auth | Rate Limit | Description |
|---|---|---|---|
| `POST /auth/register` | Public | — | Register user, returns safe `UserDto` |
| `POST /auth/login` | Public | — | Authenticate, returns JWT `AuthResponse` |
| `POST /games/upload` | JWT | — | Upload single-game `.pgn` (max 1 MB) |
| `GET /games` | JWT | — | List authenticated user's saved games |
| `GET /games/{id}` | JWT | — | Fetch game metadata, moves, and FEN array |
| `POST /analysis` | JWT | `20 / 60s` | Evaluate FEN via Stockfish (cached in Postgres) |
| `GET /coach/status` | JWT | — | Check whether a server LLM key is configured |
| `GET /coach/explain` | JWT | `10 / 60s` | Stateless quick explanation (sandbox mode) |
| `POST /chat/sessions` | JWT | `10 / 60s` | Create or fetch persisted chat session for a game |
| `GET /chat/sessions/{sessionId}/messages` | JWT | `10 / 60s` | Retrieve chat messages for a session |
| `POST /chat/sessions/{sessionId}/messages` | JWT | `10 / 60s` | Send coaching question grounded in FEN + eval |

Optional BYOK headers accepted on `/coach/explain` and `POST /chat/sessions/{sessionId}/messages`:
- `X-LLM-Provider` (`groq` | `gemini` | `openrouter` | `openai`)
- `X-LLM-Api-Key`
- `X-LLM-Model` *(optional override)*

---

## Running Tests & Checks

```bash
# Backend unit tests (no database required)
cd backend
./mvnw test "-Dtest=AuthServiceTest,PgnParserServiceTest,RateLimitFilterTest,ChatServiceTest,CoachServiceTest"

# Full backend suite (requires Postgres via `docker compose up -d db`)
./mvnw test
```

```bash
# Frontend typecheck, lint, and production build
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```

---

## Project Structure

```text
chess-coach/
├── backend/
│   ├── Dockerfile                 # Multi-stage Maven build + Stockfish JRE
│   ├── src/main/java/com/chesscoach/backend/
│   │   ├── GlobalExceptionHandler.java
│   │   ├── auth/                  # User, UserDto, AuthController, AuthService, JwtService
│   │   ├── game/                  # PgnParserService, GameController, GameService, exceptions
│   │   ├── analysis/              # StockfishClient, AnalysisService, PositionCache
│   │   ├── chat/                  # ChatSession, ChatMessage, BoardVariationService
│   │   ├── llm/                   # LlmService (allowlisted BYOK + server selector), ChessPromptBuilder, CoachController
│   │   └── config/                # SecurityConfig, JwtAuthenticationFilter, RateLimitFilter
│   ├── src/main/resources/
│   │   ├── db/migration/          # Flyway SQL migrations (V1–V5)
│   │   ├── application.yml
│   │   ├── application-dev.yml
│   │   └── application-prod.yml
│   └── src/test/java/             # Unit and integration tests
├── frontend/
│   ├── Dockerfile                 # Multi-stage Vite build + Nginx SPA server
│   ├── nginx.conf                 # SPA history fallback & static asset caching
│   ├── vercel.json                # Vercel SPA rewrites for React Router
│   ├── .env.example               # Frontend API URL template
│   ├── public/
│   │   ├── images/                # login-hero.jpg, brand-emblem.png
│   │   └── pieces/                # Custom illustrated Staunton PNG piece set
│   └── src/
│       ├── api/                   # Axios client (JWT + BYOK header injection) & endpoint modules
│       ├── store/                 # Zustand stores (auth, game, analysis, chat, llm)
│       ├── components/            # board, stockfish, coach, game, ui
│       ├── pages/                 # LoginPage, GamesPage, AnalysisPage
│       ├── types/
│       └── utils/                 # evalUtils, formatters
├── docs/
│   ├── backend_architecture_uml.png
│   ├── screenshot-analysis.png
│   ├── screenshot-library.png
│   └── screenshot-login.png
├── docker-compose.yaml            # db + backend + frontend one-command stack
├── render.yaml                    # Render free-tier Docker blueprint (backend)
├── .env.example
├── CONTRIBUTING.md
├── LICENSE
└── README.md
```

---

## Roadmap

Planned Phase 2 enhancements:

- **Chess.com Game Sync**: Connect by Chess.com username using the public Chess.com API to browse monthly archives and import games directly into the Library with deduplication.
- **Expanded Game Stats & Analytics**: Compute per-player **accuracy %**, **estimated game rating**, average centipawn loss (ACPL), phase-by-phase breakdowns (opening / middlegame / endgame), and trend charts across saved games.
- **Full-Game Batch Engine Review**: Server-side queued review job so entire games can be evaluated cleanly without hitting interactive per-minute rate limits.
- **Multi-Game PGN Archive Import**: Upload multi-game `.pgn` files with a game picker.
- **Streaming Coach Responses**: Server-Sent Events (SSE) for incremental coaching output.
- **Distributed Rate Limiting**: Redis-backed sliding-window counters for multi-instance deployments.
- **Encrypted User Provider Settings**: Optional server-side storage for user LLM preferences and opt-in self-hosted Ollama URL support with strict SSRF controls.

---

## Contributing

Contributions are welcome — bug fixes, tests, docs, and Roadmap features. Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## License

MIT License
