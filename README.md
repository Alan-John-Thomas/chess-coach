# Chess Coach (v1.0.0)

Chess Coach is a full-stack chess analysis and coaching application that pairs **Stockfish** engine evaluations with **LLM** explanations grounded in engine output. Import PGN games, step through moves and candidate lines on an interactive board, review move classifications, and ask position-aware coaching questions.

**Release Status:** `v1.0.0` (Phase 1 complete — ready for self-hosting and cloud deployment).  
For planned follow-up work, see [Phase 2 Roadmap](#phase-2-roadmap).

---

## Key Features

- **PGN Import & Game Library**: Upload single-game `.pgn` files (max 1 MB) parsed server-side with `chesslib`, stored per user in PostgreSQL.
- **Stockfish Engine Analysis**: Java `ProcessBuilder` UCI integration with persistent PostgreSQL `position_cache` (FEN-indexed JSONB) and instant client-side caching.
- **Move Review & Evaluation Bar**: Live win-probability evaluation bar, best-move arrow, SAN principal variation line, and move-quality classifications (`Best`, `Inaccuracy`, `Mistake`, `Blunder`).
- **Grounded AI Coach**: Multi-turn persisted chat threads per game (`/chat/sessions`) and stateless quick explanations in sandbox mode (`/coach/explain`). Prompts inject the active FEN and Stockfish lines so the LLM explains engine output instead of inventing lines.
- **Interactive Variation Playback**: Play coach-suggested engine lines directly over the board with play/pause/step controls without overwriting the game move history.
- **Stateless Auth & Rate Limiting**: JWT authentication (`HS256` + BCrypt), safe DTO responses (`UserDto`), and sliding-window per-user/IP rate limiting (`HTTP 429` + `Retry-After`) on analysis and AI endpoints.
- **Custom Illustrated Frontend**: React 19 + TypeScript + Tailwind CSS v4 studio UI with custom cel-shaded Staunton piece assets, external non-overlapping coordinates, and floating pine-and-ivory layout.

---

## Architecture

```text
Browser (React 19 + Vite + Zustand + Axios)
        │  HTTP / JSON + JWT Bearer Token
        ▼
Nginx (frontend container :5173 -> :80)   /   Vite Dev (:5173)
        │
        ▼
Spring Boot 3.5 API (backend container :8080/api)
   ├── JwtAuthenticationFilter (stateless HS256 JWT)
   ├── RateLimitFilter (sliding window: /analysis 20/m, /chat & /coach 10/m)
   ├── PgnParserService (chesslib)
   ├── StockfishClient (UCI subprocess at /usr/games/stockfish)
   ├── AnalysisService (PostgreSQL FEN JSONB cache)
   └── LlmService (Spring AI: OpenAI-compatible API or local Ollama)
        │
        ├── PostgreSQL 15 + Flyway (V1–V4 migrations)
        └── LLM Provider (Groq / Gemini / OpenRouter / OpenAI / Ollama)
```

![Backend Class Diagram](docs/backend_architecture_uml.png)

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Java 21, Spring Boot 3.5, Spring Security, Spring Data JPA, Spring AI 1.1 |
| **Database** | PostgreSQL 15, Flyway (`V1`–`V4`) |
| **Chess Engine** | Stockfish (UCI via `ProcessBuilder`), `bhlangonijr/chesslib` |
| **Auth** | JWT (`jjwt`), BCrypt |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Zustand, Axios, `react-chessboard` v5, `chess.js` |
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
Paste the output into `.env`:
```env
JWT_SECRET=<your-generated-secret>
```

*(Optional: configure an AI provider now using the section below. Without one, authentication, PGN import, Stockfish analysis, and board playback still boot and run cleanly.)*

### 4. Start the full stack
```bash
docker compose up --build
```

Open **`http://localhost:5173`**, register an account, and import a single-game `.pgn` file (or open the analysis board directly).

---

## Connecting an AI Provider (Coach Chat)

The backend uses Spring AI's `Map<String, ChatModel>` selector driven by `APP_LLM_PROVIDER`. Never commit API keys to Git — configure them in `.env` (local/Docker) or your hosting provider's secret env vars (production).

### Option A — Free Cloud OpenAI-Compatible APIs (Recommended for v1.0)
`openAiChatModel` talks to any provider supporting `/v1/chat/completions`. Set these three variables in `.env`:

**Groq (free tier):**
```env
APP_LLM_PROVIDER=openai
OPENAI_BASE_URL=https://api.groq.com/openai
OPENAI_API_KEY=gsk_your_key_here
OPENAI_MODEL=llama-3.3-70b-versatile
```

**Google Gemini (OpenAI-compat endpoint):**
```env
APP_LLM_PROVIDER=openai
OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
OPENAI_API_KEY=your_gemini_key_here
OPENAI_MODEL=gemini-2.0-flash
```

**OpenRouter (`:free` models):**
```env
APP_LLM_PROVIDER=openai
OPENAI_BASE_URL=https://openrouter.ai/api
OPENAI_API_KEY=sk-or-your_key_here
OPENAI_MODEL=deepseek/deepseek-r1:free
```

**OpenAI directly:**
```env
APP_LLM_PROVIDER=openai
OPENAI_BASE_URL=https://api.openai.com
OPENAI_API_KEY=sk-your_key_here
OPENAI_MODEL=gpt-4o-mini
```

### Option B — Local Ollama (No API Key Required)
1. Install [Ollama](https://ollama.com/) on your host machine and pull a model:
   ```bash
   ollama pull deepseek-r1:1.5b   # fast (~1.1 GB, fits 6 GB VRAM)
   # or: ollama pull deepseek-r1:7b
   ```
2. Set in `.env`:
   ```env
   APP_LLM_PROVIDER=ollama
   OLLAMA_ENABLED=true
   OLLAMA_BASE_URL=http://host.docker.internal:11434
   LLM_MODEL=deepseek-r1:1.5b
   ```
3. Restart the backend container (no rebuild required):
   ```bash
   docker compose up -d backend
   ```

*(If running Spring Boot directly on your host with the `dev` profile, `application-dev.yml` already defaults to `http://localhost:11434` and `deepseek-r1:7b`.)*

---

## Local Development (Without Full Docker)

Prerequisites: Java 21, Node 24+, Docker (for Postgres only), local Stockfish binary.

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

*(Note: on Windows, update `app.stockfish.path` in `backend/src/main/resources/application-dev.yml` or pass `STOCKFISH_PATH` to match your local Stockfish path.)*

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
| `OPENAI_API_KEY` | `not-configured` | API key for OpenAI-compatible provider |
| `OPENAI_MODEL` | `gpt-4o-mini` | Model ID for cloud provider |
| `OLLAMA_ENABLED` | `false` (prod) | Set `true` to enable Ollama in prod/Docker |
| `OLLAMA_BASE_URL` | `http://host.docker.internal:11434` | Ollama server URL |
| `LLM_MODEL` | `deepseek-r1:7b` | Ollama model tag |
| `STOCKFISH_PATH` | `/usr/games/stockfish` | Path to Stockfish executable |
| `STOCKFISH_DEPTH` | `16` (prod) / `18` (dev) | Engine search depth |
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
| `GET /games/{id}` | JWT | — | Get game metadata, moves, and FEN array |
| `POST /analysis` | JWT | `20 / 60s` | Evaluate FEN via Stockfish (cached in Postgres) |
| `GET /coach/explain` | JWT | `10 / 60s` | Stateless quick explanation for sandbox mode |
| `POST /chat/sessions` | JWT | `10 / 60s` | Create or fetch chat session for a game |
| `GET /chat/sessions/{id}/messages` | JWT | `10 / 60s` | Retrieve persisted chat messages |
| `POST /chat/sessions/{id}/messages` | JWT | `10 / 60s` | Send coaching question grounded in FEN + eval |

---

## Running Tests

```bash
cd backend

# Pure unit tests (no database required)
./mvnw test "-Dtest=AuthServiceTest,PgnParserServiceTest,RateLimitFilterTest"

# Full test suite (requires Postgres running via `docker compose up -d db`)
./mvnw test
```

```bash
cd frontend
npx tsc --noEmit
npm run build
```

---

## Project Structure

```text
chess-coach/
├── backend/
│   ├── Dockerfile                 # Multi-stage Maven build + Stockfish JRE (-Xmx280m)
│   ├── src/main/java/com/chesscoach/backend/
│   │   ├── auth/                  # User, UserDto, AuthController, AuthService, JwtService
│   │   ├── game/                  # PgnParserService, GameController, GameService
│   │   ├── analysis/              # StockfishClient, AnalysisService, PositionCache
│   │   ├── chat/                  # ChatSession, ChatMessage, BoardVariationService
│   │   ├── llm/                   # LlmService (Map<String, ChatModel>), ChessPromptBuilder
│   │   ├── config/                # SecurityConfig, JwtAuthenticationFilter, RateLimitFilter
│   │   └── exception/             # GlobalExceptionHandler
│   └── src/main/resources/
│       ├── db/migration/          # Flyway SQL migrations (V1–V4)
│       ├── application.yml
│       ├── application-dev.yml
│       └── application-prod.yml
├── frontend/
│   ├── Dockerfile                 # Multi-stage Vite build + Nginx SPA server
│   ├── nginx.conf                 # SPA history fallback & asset caching
│   ├── public/pieces/             # Custom illustrated Staunton PNG piece set
│   └── src/
│       ├── api/                   # Axios client & endpoint modules
│       ├── store/                 # Zustand stores (auth, game, analysis, chat)
│       ├── components/            # board, stockfish, coach, game, ui
│       ├── pages/                 # LoginPage, GamesPage, AnalysisPage
│       └── utils/                 # evalUtils, formatters
├── docker-compose.yaml            # db + backend + frontend one-command stack
├── .env.example
└── README.md
```

---

## Phase 2 Roadmap

- Per-user LLM provider settings in UI (bring-your-own API key / local Ollama URL with SSRF protection)
- Redis-backed distributed rate limiting for horizontal scaling
- Streaming coach responses (SSE)
- Multi-game PGN archive import & move-list game picker
- Full-game batch engine review report

---

## License

MIT License
