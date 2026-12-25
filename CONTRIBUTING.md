# Contributing to Chess Coach

Thanks for your interest in contributing to **Chess Coach**. This guide covers local setup, repository conventions, security expectations, and the PR workflow.

---

## Branching & Pull Request Workflow

- **`main`** — release branch (tagged versions such as `v1.0.0`). Do not open feature PRs directly against `main`.
- **`dev`** — active integration branch. Create feature branches off `dev` and open pull requests targeting `dev`.
- **Branch naming**:
  - `feat/<short-topic>` (e.g., `feat/chesscom-sync`)
  - `fix/<short-topic>` (e.g., `fix/eval-bar-flip`)
  - `docs/<short-topic>`
  - `test/<short-topic>`
  - `chore/<short-topic>`
- **Commit style**: use concise [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`).
- Keep PRs focused on one logical change. If a PR changes UI behavior, include a short before/after screenshot (both desktop `1440×900` and laptop `1280×720` when changing layouts).

---

## Local Development Setup

### Prerequisites
- **Java 21** (Maven Wrapper `./mvnw` is included in `backend/`)
- **Node.js 24+** and `npm`
- **Docker & Docker Compose** (for PostgreSQL or full-stack testing)
- **Stockfish** binary (only required when running the backend outside Docker)

### Environment
1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   *(PowerShell: `Copy-Item .env.example .env`)*
2. Generate a random 256-bit Base64 `JWT_SECRET` and set it in `.env`:
   ```bash
   openssl rand -base64 32
   ```
3. Never commit `.env`, API keys, JWT secrets, or personal PGN dumps.

### Running Services
```bash
# Option 1: Full stack via Docker Compose
docker compose up --build

# Option 2: DB in Docker, backend + frontend locally
docker compose up -d db
cd backend && ./mvnw spring-boot:run
cd frontend && npm install && npm run dev
```

*(Note: running `chess-coach-backend` in Docker executes the packaged JAR — rebuild with `docker compose up -d --build backend` after Java changes.)*

---

## Checks Required Before Opening a PR

Run all relevant checks and confirm they pass:

```bash
# Backend unit tests (no database required)
cd backend
./mvnw test "-Dtest=AuthServiceTest,PgnParserServiceTest,RateLimitFilterTest,ChatServiceTest,CoachServiceTest"

# Full backend test suite (requires Postgres running)
./mvnw test
```

```bash
# Frontend typecheck, lint, and build
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```

---

## Repository Conventions

### Backend (Spring Boot / Java 21)
- **Package layout**: group by feature (`auth`, `game`, `analysis`, `chat`, `llm`, `config`). Keep controllers thin, business logic in services, and request/response shapes in DTO records/classes (never return JPA entities directly).
- **Database migrations**: Flyway owns schema evolution (`backend/src/main/resources/db/migration/`).
  - Never modify already-committed migrations (`V1`–`V4`).
  - Add a new numbered migration (`V5__<description>.sql`) for any schema change.
- **Rate limiting**: `RateLimitFilter` uses `request.getServletPath()` (excluding the `/api` context path). Update `RateLimitFilterTest` when changing path rules.
- **Testing**: add Mockito unit tests for new service logic and `MockMvc` tests for filter/security/controller changes.

### Security & LLM Guardrails
- **Never allow arbitrary user-supplied LLM base URLs** (SSRF risk). Keep external BYOK providers strictly inside the HTTPS allowlist in `LlmService.java`.
- **Never log `X-LLM-Api-Key`**, authorization headers, or raw user API keys.
- **Never persist user BYOK keys** in PostgreSQL; browser-side keys must remain isolated per session and cleared on logout / HTTP `401`.
- **External API integrations** (e.g., future Chess.com sync): validate usernames strictly, enforce outbound HTTP connect/read timeouts, handle upstream `429`/`404` gracefully, and avoid unbounded archive fetches.

### Frontend (React 19 / TypeScript / Tailwind v4)
- Reuse the design tokens defined in `frontend/src/index.css` (warm graphite surfaces, antique brass accent, `Newsreader` display, `Schibsted Grotesk` UI sans, `DM Mono` with `tabular-nums` for coordinates, evals, and moves).
- Ensure layout changes fit cleanly at `1280×720` with no clipped controls or horizontal overflow.
- Keep LLM responses rendered via the XSS-safe JSX renderer in `MessageBubble.tsx` (do not use `dangerouslySetInnerHTML`).

---

## Good Areas to Contribute

See the [Roadmap in README.md](README.md#roadmap) for prioritized work:
- **Chess.com public API sync** (username lookup, monthly archive picker, duplicate-game detection)
- **Game statistics & analytics** (per-player accuracy %, estimated rating, ACPL, phase breakdowns)
- **Queued batch game review** (decoupled from interactive `/api/analysis` rate limits)
- **Multi-game PGN archive import**
- **Streaming LLM responses (SSE)**
- **Redis-backed rate limiting**

If you plan to take on a larger feature, open an issue first to align on API shape and database schema before investing heavily in implementation.
