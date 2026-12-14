---
paths:
    - 'app/Models/*.php'
---

# Models

## Mandatory Tenant Isolation and Atomic Mutations

Every business model must include team_id isolation. All inventory stock mutations must be wrapped in DB::transaction() and utilize lockForUpdate() on the target model to prevent race conditions.
