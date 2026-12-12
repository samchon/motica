# Motion baseline (motion-core)

Baselines measured before any `motion-core` optimization. Source: CI `test-run.yml` run 48296022789 (master `fea66c7d4a`, 2026-12-09), the last full unit run before the campaign opened.

## Package totals

| Package | Files | Tests | Duration | Split |
| --- | --- | --- | --- | --- |
| motions | 2438 (26 failed, 3 skipped) | 6604 (36 failed, 24 skipped) | 1468.97 s | tests 77 %, transform 17 %, import 6 % |
| engine | 3358 | 10371 | 285.12 s | tests 66 %, transform 30 %, import 5 % |

`motions` is the CI critical path: its tests alone cost about 1130 s of worker time.

## Slowest motions files (CI wall time per file)

| File | Time |
| --- | --- |
| `src/handling/AutoMovieMotionHumanHandling.test.ts` (11) | 132.4 s |
| `src/everyday/AutoMovieMotionHumanFace.test.ts` (5) | 115.2 s |
| `src/internal/sprint-start/prepareSprintStart.test.ts` (3) | 100.0 s |
| `src/dressing/AutoMovieMotionHumanWardrobe.test.ts` (8) | 91.5 s |
| `src/internal/everyday/everydayBrace.test.ts` (6) | 70.2 s |
| `src/internal/collider-placement/prepareHumanColliderPlacement.test.ts` (1) | 67.9 s |
| `src/internal/rider-placement/mount-transfers/HumanMountOnPlan.test.ts` (1) | 65.8 s |
| `src/everyday/AutoMovieMotionHumanExpression.test.ts` (1) | 64.4 s |
| `src/internal/everyday/everydayGesture.test.ts` (4) | 61.5 s |
| `src/internal/racket-stroke/courtStroke.test.ts` (2) | 43.5 s |
| `src/internal/human-expression/planHumanCry.test.ts` (3) | 43.4 s |
| `src/floor/AutoMovieMotionHumanFloor.test.ts` (5) | 39.9 s |

Slowest single cases: "Exercise hand and held-prop reaches" 172.9 s (failed), "a catch's give replays its seed" 136.2 s (failed), "A shoulder pat between two standing partners" 113.9 s (failed), sprint "crouches in the runner's own seconds" 94.2 s (16 sprint-set preparations, about 5.9 s each; [rebaseline.md](../optimization/rebaseline.md)).

Engine: `src/geometry/AutoMovieEngineConstruction.test.ts` 96.3 s, `AutoMovieEngineConstructionSplitCompose.test.ts` 60.5 s, `src/sound/AutoMovieEngineSound.test.ts` 58.7 s.

## Local measurement caveat

A local `vitest run` of `prepareSprintStart.test.ts` (2026-12-09 22:07, machine shared with a capture batch) took 894.7 s, split transform 54 %, import 30 %, tests 16 %. On a cold vite cache the module transform of the motions graph dominates a single-file run, so local single-file wall times say nothing about motion cost. Profile motion work in-process (forks pool, `singleFork`, `--testTimeout=0`) and read the worker's profile, not the vite server's.
