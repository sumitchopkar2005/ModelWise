# Metrics

North Star metric: qualified leads generated from completed reports.

Why it matters: ModelWise is a lead-generation product for Meterline.

Input metrics:
1. Reports generated.
2. AI intake success rate.
3. Consultation requests.

Instrumentation: client analytics events sent to `/api/analytics` and stored in Supabase.

Thresholds: If report-to-lead conversion stays below 2% for two weeks, simplify the lead flow. If AI intake failure exceeds 20%, improve prompt or fallback messaging.
```