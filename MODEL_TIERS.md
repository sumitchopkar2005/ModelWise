# Model tiers

Quality tiers are task-specific: frontier, mid, economy. A model can be frontier for one task and mid for another.

Eligibility:
- The model must support the task.
- Its task-specific tier must meet the requirement: frontier requires frontier; good enough requires mid or higher; cheapest allows economy.
- Context and output limits must fit the workload.

Placements use provider documentation and public benchmark references. See `qualitySourceUrl` for each model in `lib/catalog/models.ts`.

Limitations: public benchmarks do not measure latency, tool use, or domain-specific accuracy. Validate on representative traffic before switching.
```