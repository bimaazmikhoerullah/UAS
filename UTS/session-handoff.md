# Session Handoff

## Current Objective

- Goal: Establish a trustworthy, restartable workflow for agent-assisted changes in this Laravel/React repository.
- Status: Harness added; project verification baseline remains unmeasured.
- Branch / commit: Inspect `git status` and recent history at session start; this checkout had extensive pre-existing changes when the harness was created.

## Completed

- Added concise repository startup/scope/definition-of-done instructions.
- Added a small state tracker based on project docs and existing test areas.
- Added an executable baseline verification entry point.
- 2026-12-13: Root `progress.md` Level 1 verified at runtime (API/HTTP, no code changes) — evidence in root
  `progress.md` Level 1 + Level 12 + Level 14 log. Live stack was already up (Laravel :8000, Keycloak :8180);
  frontend dev server started on :3000 for the smoke. Smoke left labeled data in team `bima` (id 3): product
  `SMK-L1-222104`, customer `Smoke Level1`, 2 POS transactions, and a configured cashier PIN for that team
  (change it in the app). `/app-data` restored to empty.
- 2026-12-14 (login fix): website login spinner fixed. Root cause was twofold: the demo account shown in
  the login UI (`admin` / `admin123`) did not exist in the Keycloak realm the site's Vite proxy uses, and
  `LoginPage` waited for `/auth/pin` + `/auth/me` after the token exchange. Created `admin`
  (`admin@warungpos.id`, role `admin`) in the browser-facing realm via the :8180 admin API, added it to
  `docker/keycloak/realm-warung.json`, made `docker/keycloak/init-permanent-admin.sh` seed it on start
  (`awk` replaced with `grep`/`cut`), removed the blocking awaits in
  `../frontend/src/pages/auth/LoginPage.tsx`, and added 15s/30s fetch timeouts in
  `../frontend/src/lib/api.ts`. `PHP_CLI_SERVER_WORKERS=8` added to `compose.yaml` + `.env*`.
  Verified through the same :3000 proxy the browser uses: `admin/admin123` and `bima/bima` return HTTP 200
  and `/api/v1/auth/me` returns the admin owner.

## Verification Evidence

| Check            | Command           | Result  | Notes                                                      |
| ---------------- | ----------------- | ------- | ---------------------------------------------------------- |
| Harness syntax   | `bash -n init.sh` | Pending |                                                            |
| Project baseline | `./init.sh`       | **Not green / partially run** | 2026-12-13: Pest suite ran via sail (216 passed, 2 failed — see `progress.md`). `pint --dirty` skipped (dirty tree, no PHP edited); `types:check` + UTS npm checks not run. |
| Runtime smoke    | API calls via frontend :3000 proxy (root `progress.md` Level 12) | Done at API level | Browser-only items (12.1, 12.14-Back, 12.15) open — no browser on this machine. Google IdP not configured in live realm (12.4 fails on configuration, not code). |

## Blockers / Risks

- Do not treat pre-existing working-tree changes as part of the harness or overwrite them.
- Confirm the active feature with the actual task before implementation.
- 2026-12-14: the WSL Docker engine lost its API socket (`/run/docker.sock` missing while
  `docker.service`/`docker.socket` stayed active; containers and published ports kept working).
  `docker`/`docker exec` therefore fail from the shell until the engine is restarted
  (`sudo systemctl restart docker` with the user's password, or restart the WSL distro). The running
  stack was still reachable over HTTP and was used for verification.

## Next Session Startup

1. Read `AGENTS.md`, `feature_list.json`, `progress.md`, and this handoff.
2. Inspect `git status --short` and recent commits.
3. Run `./init.sh`; record failures and separate environment limitations from regressions.
4. Confirm scope, then work on one feature only.

## Recommended Next Step

Run the remaining baseline checks (`types:check`, UTS npm checks; `pint --dirty` only once PHP is edited),
triage the 2 pre-existing Pest failures, and use the next concrete task to validate/update the inferred
active feature. Root `progress.md` Level 2 is now 100% (2.4/2.5 closed via 3.6/3.7 etc.; shift domain
stays in /app-data by owner decision, 4.5 open as optional). Root Level 3 is also 100% now (3.4/3.5
done), and Level 4 too (4.5 shift domain was built later at owner request, superseding the deferral).
Remaining in root roadmap: Level 5 is now complete too (all orphans revived); next are Level 9 production, Level 12 browser
smoke items. Also resolve the dual-stack situation: two Docker stacks with
separate MySQL volumes both mount this folder (browser traffic is served by the Windows/Docker Desktop
stack, unreachable from WSL docker CLIs; `sail` from WSL targets the other stack). Pick one stack.
