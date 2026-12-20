# Architecture

## System diagram

```mermaid
flowchart LR
  User[Browser] --> Next[Next.js App Router]
  Next --> API[API Routes]
  API --> Engine[Deterministic Cost Engine]
  API --> Catalog[Model Catalog]
  API --> DB[(Supabase/Local Store)]
  API --> Redis[(Upstash Redis)]
  API --> Gemini[Gemini Intake]
  API --> Resend[Resend Email]
```

## Workload-to-report flow

1. User enters workloads manually or via AI intake.
2. Client validates with Zod.
3. `/api/analyze` validates, applies model overrides, runs `analyzeWorkloads`.
4. Report is saved with pricing snapshot.
5. Client renders dashboard and sharing actions.

## Technology selection

Next.js App Router, TypeScript strict mode, Tailwind, Supabase, Upstash, Resend, Vitest.

## AI failure handling

Gemini is optional. Failures return a clear message and the manual analyzer remains functional.

## Cost and latency controls

Daily $5 LLM cap, per-IP rate limits, timeouts, concurrency limits, and token caps.

## Database architecture

Normalized tables for providers, models, prices, reports, leads, consultations, alerts, logs, and audit records. RLS is enabled.

## Security architecture

Server-side validation, no client API keys, admin cookie sessions, sanitized errors.

## Scaling to 10,000 reports/day

Stateless API routes, indexed database queries, externalized Redis budget counters, and Vercel autoscaling.
```