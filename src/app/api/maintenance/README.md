# Maintenance API Routes

## Overview
Groups scheduled and administrative maintenance endpoints under `/api/maintenance/*`.

## Subdirectories & Boundaries
- `archive-expired-warranties`: [./archive-expired-warranties/README.md](./archive-expired-warranties/README.md) - Bearer-token (`env.CRON_SECRET`) `GET` endpoint that archives expired warranties via `warrantyMaintenanceService`.
