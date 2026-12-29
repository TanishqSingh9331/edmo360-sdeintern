# EDMO 360 Campaign Planner — Connected University

A full-stack Next.js (App Router + TypeScript) campaign planner for **Connected University** (fictional institution, `@connected.example.edu`). Marketing teams turn event briefs into multi-channel plans, compliant ad copy, landing pages, and registration forms—while human approvals, compliance gates, role-based access control, and audit logging are strictly enforced on the **server**.

---

## Quick Start (4 Commands)

```bash
git clone <your-repo-url>
cd edmo360-campaign-planner
npm install
npm run dev
```

Open `http://localhost:3000`. Sign in using one of the two fictional Demo SSO accounts:

| User | Email | Role | Access |
| :--- | :--- | :--- | :--- |
| Maya Chen | `maya.chen@connected.example.edu` | `MARKETING` | Full access to planner, drafts, approvals, launches, chat, and audit log |
| Jordan Patel | `jordan.patel@connected.example.edu` | `ADMISSIONS_ADVISOR` | Blocked (`403 Forbidden`) in both the UI and every planner API route |

Run tests and typechecks:

```bash
npm test
npm run typecheck
npm run build
```

---

## Features Implemented

1. **Brief** — Structured form for event type, program, title, date/time, target audience, registration goal, and paid budget, plus quick Connected University presets.
2. **Recommendations** — Generates **6 channel options** (Google Search, Meta, LinkedIn, Retargeting, Email, Organic Social). Each displays its audience, rationale, editable budget, and transparent estimated registrations (`floor(budget ÷ CPR)`). Tracks selected paid budget and projected registrations against the goal before plan approval.
3. **Drafts** — Upon plan approval, generates ad copy per selected channel, one landing page, and one registration form. Every asset can be **edited**, **regenerated** (producing fresh variants), or **approved** with live previews.
4. **Compliance Checks (UI + Server)** — Blocks approval (`HTTP 422`) when:
   - Copy exceeds channel character limits (Google Search headline **30**, description **90**, plus limits for Meta, LinkedIn, Retargeting, Email, Organic, and Landing Page).
   - Copy promises guaranteed admission, scholarships, job placement, or salary outcomes.
   - Registration form lacks an `email_consent` checkbox field.
5. **Launch Gate (UI + Server)** — Simulated launch is locked (`HTTP 409`) until **every** asset is approved and passes a fresh compliance check, and requires explicit confirmation. Lists all simulated live items with IDs, budgets, estimated registrations, and `connected.example.edu` URLs.
6. **Roles & Audit Log** — HMAC-signed HTTP-only cookie sessions verified on every request. Admissions Advisors receive `403 Forbidden` across all planner APIs (with live verification buttons on the Access Restricted screen). Every brief creation, edit, regeneration, approval, blocked approval attempt, and launch is recorded with user, timestamp, action, and summary.
7. **Swappable Content Generator Interface** — Both implementations satisfy [`ContentGenerator`](src/lib/generator/types.ts):
   - `TemplateGenerator` (required, works 100% offline, multi-variant regeneration)
   - `LLMGenerator` (optional, reads `OPENAI_API_KEY` from env vars only; never commits keys)
8. **Stretch: Agentic Chat Panel** — Natural-language drawer (e.g., *"Plan a webinar for the Online MBA on Jan 14 with $4,000"*) backed by the same server services, always rendering an explicit **Confirm** button before every approval or launch.

---

## Architecture Sketch

```mermaid
flowchart LR
    UI["Next.js Client UI\n(Brief · Plan · Drafts · Launch · Audit · Chat)"]
    API["App Router API Routes\n(/api/campaigns, /api/audit, /api/chat)"]
    AUTH["Auth & RBAC Guard\n(HMAC Cookie · Marketing-Only)"]
    SVC["CampaignService\n(Workflow Gates & Orchestration)"]
    CHK["Compliance Engine\n(Limits · Claims · Email Consent)"]
    GEN["ContentGenerator Interface"]
    TPL["TemplateGenerator\n(Offline)"]
    LLM["LLMGenerator\n(OPENAI_API_KEY)"]
    STORE["CampaignStore Adapter\n(JSON File · Upstash Redis · /tmp)"]

    UI --> API
    UI --> CHK
    API --> AUTH
    AUTH --> SVC
    SVC --> CHK
    SVC --> GEN
    GEN --> TPL
    GEN --> LLM
    SVC --> STORE
```

---

## Data Model

Defined in [`src/types/domain.ts`](src/types/domain.ts):

- **`User`** — `{ id, name, email, title, role: 'MARKETING' | 'ADMISSIONS_ADVISOR', department }`
- **`Campaign`** — `{ id, institution, status: 'BRIEF' | 'RECOMMENDATIONS' | 'PLAN_APPROVED' | 'LAUNCHED', brief, recommendations[], assets[], launch?, provider, planApprovedAt?, planApprovedBy?, createdAt, createdBy, updatedAt }`
- **`CampaignBrief`** — `{ eventType, program, title, dateTime, audience, registrationGoal, paidBudget }`
- **`CampaignRecommendation`** — `{ id, channel, channelLabel, isPaid, audience, reason, costPerRegistration, budget, estimatedRegistrations, selected }`
- **`CampaignAsset`** — `{ id, type: 'ad_copy' | 'landing_page' | 'registration_form', channel?, title, status: 'DRAFT' | 'APPROVED', provider, variant, content, checkIssues[], updatedAt, updatedBy, approvedAt?, approvedBy? }`
- **`CheckIssue`** — `{ code, severity: 'error', field, message, match? }`
- **`CampaignLaunchRecord`** — `{ launchedAt, launchedBy, totalBudget, totalEstimatedRegistrations, items[] }`
- **`AuditEntry`** — `{ id, timestamp, userId, userName, userEmail, userRole, action, campaignId, campaignTitle, entityType, entityId?, summary, metadata? }`

---

## Key Decisions

1. **Single source of truth for compliance (`src/lib/checks.ts`)** — Shared identically between client live previews and server `CampaignService` / API route handlers, eliminating drift between UI warnings and server blocking.
2. **Edit invalidates approval** — Editing or regenerating any previously approved asset resets its status back to `DRAFT`, ensuring unreviewed changes can never slip into a launch.
3. **Layered RBAC defense** — Every planner API endpoint invokes `requireMarketingUser(req)` (`401` unauthenticated, `403` Admissions Advisor), and `CampaignService` enforces the role check again as defense-in-depth.
4. **Atomic file persistence + optional serverless KV (`src/lib/store.ts`)** — Uses atomic temp-file-and-rename JSON persistence locally (`data/store.json`, survives reloads and restarts). Automatically activates **Upstash Redis REST** if `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set in Vercel, or falls back to `/tmp/edmo360-store.json` for zero-config demos.
5. **Explicit human-in-the-loop chat** — The stretch chat agent never auto-approves plans/assets or auto-launches; it always returns a structured `pendingConfirmation` card requiring a button click.
6. **Pre-seeded compliance example** — Seeded with a live `MS Data Science Info Session` campaign and an in-review `Online MBA Executive Webinar` campaign whose Google Search ad is intentionally flagged so reviewers immediately see Step 4 blocking in action.

---

## Environment Variables (Optional)

Copy `.env.example` to `.env.local` if you want to enable optional integrations:

- `SESSION_SECRET` — Strong random secret for signing session cookies in production.
- `OPENAI_API_KEY` — Enables the `LLMGenerator` implementation (keys are never committed).
- `OPENAI_MODEL` — Optional model override (defaults to `gpt-4o-mini`).
- `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` — Durable KV persistence on Vercel across cold starts.
- `STORE_PATH` — Custom path for local JSON file store.

---



## AI Tool Usage Disclosure

AI coding assistance (Antigravity / Gemini) was used to scaffold the Next.js project structure, accelerate implementation of UI components, draft unit/integration test cases, and polish documentation. Architecture, data model design, server-side RBAC/compliance enforcement, test verification, and code review were directed and validated step-by-step against the assignment rubric.

---

*All university names, users, emails (`@connected.example.edu`), URLs, and campaign metrics are entirely fictional.*
