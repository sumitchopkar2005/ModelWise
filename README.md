# ModelWise

ModelWise by Meterline helps developers, engineering teams, CTOs, and startup founders analyze LLM workloads, compare verified models, and identify cost savings without changing required quality.

## Product overview

ModelWise calculates baseline LLM spend, recommends eligible cheaper models, and models caching, batch, routing, and committed-use savings. Public users can run a full analysis without creating an account.

## Screenshots

- `docs/screenshots/landing.png`
- `docs/screenshots/analyzer.png`
- `docs/screenshots/report.png`

## Local setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill optional services.
3. `npm run dev`
4. Open `http://127.0.0.1:3000`

## Environment variables

See `.env.example`. Supabase, Gemini, Upstash, and Resend are optional. The manual analyzer works without them.

## Deployment

Deploy to Vercel. Add environment variables in the Vercel project settings. Run Supabase migrations from `supabase/migrations`.

## Live URL

To be added after deployment.

## Demo video

To be added after recording.

## Trade-offs

1. Server-side calculations instead of client-side: keeps pricing and rules consistent, but adds API latency.
2. Supabase optional with local fallback: simplifies local evaluation, but the fallback is not durable on serverless hosts.
3. Gemini is used only for intake, never for cost math: keeps recommendations deterministic.
4. Upstash is optional in development: avoids setup friction, but production should configure it.
5. Meterline's 20% discount is modeled as a hypothetical assumption: avoids overstating a commercial offer.
