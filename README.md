# Devlopers Library

**Tagline:** *One Platform. Every Tool. Unlimited Possibilities.*

Devlopers Library is a unified, security-hardened developer workspace combining an isolated sandboxed code compiler, Machine Learning & Data Science lab, Deep Learning architecture & CPU training studio, Web Development sandbox, API testing client, SQLite database workbench, DevOps config generators & GitHub explorer, server-side Gemini AI toolkit, 15-track Learning Hub, project repository manager, and RBAC Admin Console.

---

## Architecture

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Monaco Editor, Recharts, JSZip, Lucide Icons (`src/`)
- **Backend:** Express (`server.ts`) with Vite dev middleware, Helmet security headers, rate limiting, CSRF origin verification, SSRF-safe external HTTP proxy, and ephemeral isolated process sandboxing
- **Database:** Built-in Node 22 `node:sqlite` (`server/db.ts`) with idempotent schema migrations and isolated workspace playground database (`workspace_playground.db`)
- **Authentication:** Argon2id password hashing (`@noble/hashes/argon2`), HMAC-SHA256 session tokens stored in `HttpOnly` cookies, RBAC (`user`, `admin`), and full account data export/deletion
- **AI Integration:** Server-side `@google/genai` SDK (`server/ai.ts`) using `gemini-4-hydrogen` and `gemini-embedding-2`

---

## API Reference

- `GET /api/health` — System capabilities, compiler availability, and feature flags
- `POST /api/auth/register` / `POST /api/auth/login` / `POST /api/auth/logout` — Argon2id authentication & session management
- `POST /api/auth/claim-admin` — First-run admin claim or `ADMIN_PASSCODE` elevation
- `GET /api/account/export` / `DELETE /api/account` — User data export and account deletion
- `POST /api/compile` / `GET /api/compile/history` — Isolated sandboxed code execution (`c`, `cpp`, `python`, `javascript`, `typescript`, `bash`, `sql`, plus optional Judge0)
- `POST /api/ml/parse-csv` / `POST /api/ml/train` / `GET /api/ml/experiments` — CSV profiling, statistical correlation, and real ML training
- `POST /api/proxy-request` / `GET /api/api-history` / `POST /api/api-collections` — SSRF-protected API client
- `GET /api/db-tools/schema` / `POST /api/db-tools/query` — Live SQLite query runner & ER schema inspection
- `GET /api/devops/github-repo` — Public GitHub repository inspector
- `POST /api/ai/generate` / `POST /api/ai/count-tokens` / `POST /api/ai/embed` — Live Gemini AI developer tools
- `GET|POST /api/projects` / `PUT|DELETE /api/projects/:id` — Multi-file project workspace and version snapshots
- `GET /api/admin/overview` / `PATCH /api/admin/users/:id` / `PATCH /api/admin/feature-flags/:key` — RBAC Admin Console

---

## Feature Status Matrix

| Module / Capability | Status | Notes |
| --- | --- | --- |
| Auth (Argon2id, Sessions, RBAC, Export/Delete) | **Fully implemented** | Uses `@noble/hashes/argon2`, `HttpOnly` cookies, and audit logging |
| Universal Compiler (C, C++, Python, JS, TS, Bash, SQL) | **Fully implemented** | Executes in ephemeral `/tmp` sandbox with stripped env & 5s timeout |
| Universal Compiler (Java, Go, Rust, C#, Ruby, etc.) | **Requires external integration** | Routed to Judge0 when `JUDGE0_API_URL` is set; explicitly marked unavailable otherwise |
| Machine Learning Lab & Data Science Studio | **Fully implemented** | Real CSV parser, Pearson correlation, OLS/Logistic/KNN/NB/DT/K-Means/PCA, Scikit-learn export |
| Deep Learning Studio | **Partially implemented** | Interactive layer builder, PyTorch/Keras/JAX export, real CPU XOR MLP trainer; GPU execution requires external compute |
| Web Development Studio | **Fully implemented** | Isolated `iframe` preview, console capture, responsive toggles, CSS/SVG/JSON tools, ZIP export |
| API Development Toolkit | **Fully implemented** | SSRF-guarded server proxy, env vars, collections, cURL & OpenAPI 3.0 generator |
| Database Toolkit (SQLite Sandbox) | **Fully implemented** | Live SQLite schema/ER/query execution; PostgreSQL/MySQL/MongoDB/Redis provide query builders |
| DevOps Toolkit & GitHub Explorer | **Fully implemented** | Dockerfile/K8s/GHA/Nginx generators, virtual Linux shell, live public GitHub repo API |
| AI Developer Toolkit | **Fully implemented** | Server-side Gemini (`gemini-4-hydrogen` & `gemini-embedding-2`) requiring `GEMINI_API_KEY` |
| Learning Hub (15 Roadmaps) | **Fully implemented** | Roadmaps, quizzes, SVG certificates, and live sandbox challenge verification |
| Project Workspace & Admin Panel | **Fully implemented** | Multi-file Monaco repositories, version snapshots, ZIP export, RBAC admin dashboard |
| Subscription Payments | **Not implemented** | Tier matrix displayed; no fake payment processing (Stripe/gateway required for billing) |

---

## Running Locally & Deployment

1. Copy `.env.example` to `.env` and configure `GEMINI_API_KEY`.
2. Install dependencies: `npm install`
3. Run automated tests: `npm test`
4. Start development server on port 3000: `npm run dev`
5. Production build & start: `npm run build && npm start`
