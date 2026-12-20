# Tests

## Execution command

`npm run test`

## Results

16 tests passed.

## Test list

- tests/cost-engine.test.ts: baseline and annual totals
- tests/cost-engine.test.ts: multiple workload aggregation
- tests/cost-engine.test.ts: cheaper eligible model recommendation
- tests/cost-engine.test.ts: quality tier eligibility
- tests/cost-engine.test.ts: context window compatibility
- tests/cost-engine.test.ts: prompt caching
- tests/cost-engine.test.ts: batch processing
- tests/cost-engine.test.ts: telescoping incremental savings
- tests/cost-engine.test.ts: no negative or excessive savings
- tests/cost-engine.test.ts: invalid numeric input
- tests/intake-validation.test.ts: valid structured output
- tests/intake-validation.test.ts: invalid JSON shape
- tests/intake-validation.test.ts: schema validation failure
- tests/intake-validation.test.ts: missing and inferred values
- tests/budget.test.ts: daily cap rejection
- tests/budget.test.ts: reconciliation

CI runs lint, TypeScript, tests, and build.
```