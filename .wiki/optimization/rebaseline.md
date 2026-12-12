# Post-#5004 motion re-baseline and open research threads

Measured on `campaign/performance` head `f461907fdd` (post-#5004 `8e799e6ca2`) on 2026-12-10 01:54 to 01:58 +09:00 (`machine-lock.md` slot closed at 01:58). Environment: Windows desktop, Node `v22.21.0`, Vitest `5.1.2`, 17.94 GB free RAM of 31.2 GB, no active `ttsc` watch or concurrent heavy processes.

## Command

Run from `packages/motions` in one single-worker sequential pass to amortize Vite transform/import and avoid cross-file contention:

```powershell
pnpm exec vitest run --reporter=verbose --maxWorkers=1 --no-file-parallelism --testTimeout=60000 --hookTimeout=60000 src/internal/sprint-start/prepareSprintStart.test.ts src/internal/body-fit/prepareHumanBodyFitFit.test.ts src/internal/body-fit/fitAuthoredHumanPose.test.ts src/internal/everyday/everydayBrace.test.ts src/internal/arm-trajectory/solver/prepareHumanArmTrajectoryQuadratic.test.ts src/internal/everyday/everydayGesture.test.ts
```

Summary: 6 test files passed, 28 tests passed, total duration 222.63 s (tests 64 %, 141.73 s sum; transform 27 %; import 10 %).

## Measured results vs pre-#5004 CI baseline

CI numbers come from [motion-baseline.md](../performance/motion-baseline.md) (run 48296022789, master `fea66c7d4a`, Ubuntu runner, includes file-level overhead). Local numbers are pure per-test worker execution times from Vitest verbose output; hardware differs, so treat cross-environment ratios as directional rather than controlled deltas.

| File / case | Pre-#5004 CI | Post-#5004 local | Call structure and per-call cost |
| --- | ---: | ---: | --- |
| `prepareSprintStart.test.ts` (3 tests) | 100.0 s | 70.29 s | Sum of 3 tests below |
| `prepareSprintStart` > `prepares the sprint set...` | n/a | 12,481 ms | 1 cold `humanFixtureBody` + 1 `prepareSprintStart` (includes cold rig/JIT warm-up) |
| `prepareSprintStart` > `refuses invalid set...` | n/a | 315 ms | 1 warm `humanFixtureBody` + 2 immediate parameter refusals |
| `prepareSprintStart` > `crouches in the runner's own seconds...` | 94.2 s | 57,492 ms | 1 body + 16 `prepareSprintStart` calls: 3,593 ms raw (3,574 ms net of 315 ms body) |
| `everydayBrace.test.ts` (6 tests) | 70.2 s | 37.25 s | `holds` 4,629 ms (1b+2), `set` 1,770 ms (1b+1), `replay` 3,548 ms (2b+2), `seed` 3,346 ms (2b+2), `char` 3,059 ms (1b+2), `scatter` 20,899 ms (12b+12, 1,742 ms/call incl. body) |
| `everydayGesture.test.ts` (4 tests) | 61.5 s | 31.51 s | `nod` 214 ms (1b+1 head-only), `replay` 3,726 ms (2b+2 `palmsUp`), `seed` 3,394 ms (2b+2), `scatter` 24,172 ms (12b+12, 2,014 ms/call incl. body) |
| `fitAuthoredHumanPose.test.ts` (4 tests) | n/a | 2.45 s | `soles/knee` 2 ms (fit ran in `describe` setup), `centre` 83 ms (1 feasible fit), `scatter/replay` 459 ms (7 feasible fits, ~66 ms/fit), `refuses` 1,908 ms (4 infeasible fits, ~477 ms/fit) |
| `prepareHumanBodyFitFit.test.ts` (9 tests) | n/a | 224 ms | No-target 3 ms, reachable 4-DOF 13 ms, infeasible 2 m 55 ms (4.2x), balance forms 124 ms (2 fits), 5 exterior/contact cases 5 to 8 ms |
| `prepareHumanArmTrajectoryQuadratic.test.ts` (2 tests) | n/a | 4 ms | Synthetic `n = 1` QP unit tests: 3 ms and 1 ms |

## Key findings and corrections to prior analysis

- Call-count correction: [prepareSprintStart.test.ts:77-81](../../packages/motions/src/internal/sprint-start/prepareSprintStart.test.ts) invokes `prepareSprintStart` 16 times (2 in `assert.equal`, 2 in `assert.notEqual`, 6 novice, 6 elite). Pre-#5004 CI mean was 5.89 s/prep; post-#5004 local mean is 3.57 s/prep net of body build.
- At `f461907fdd` `planSprintStart` also pushed both arms through `humanPlacedArm` with `humanArmPlannedTogether`, which `planHumanAction` routes through the two-arm trajectory solver (`planHumanArmTrajectory`). Since 6ee83dbbd5 the sprint start keys its arms with `AutoMovieMotionHumanReach.arm` instead, so the figures above no longer describe HEAD's sprint start.
- Arm-trajectory solver weight: standalone feasible body-fits measured tens of milliseconds (`prepareHumanBodyFitFit` 13 ms at 4 DOF; `fitAuthoredHumanPose` 66 to 83 ms whole-body), whereas two-arm planned actions without body-fit measured seconds per preparation (`everydayGesture` `palmsUp` roughly 1.7 to 1.8 s/prep net of `humanFixtureBody`, against 214 ms for head-only `nod` including body; `everydayBrace`, which plans both arms via `prepareBraceArms` in [prepareBrace.ts:69-72](../../packages/motions/src/internal/floor-support/bracing/prepareBrace.ts), roughly 1.4 to 1.5 s/prep net of body). The arm planner's weight still governs the actions that plan arms: `AutoMovieMotionHumanTouch.touch` takes about 20 s per preparation (motion-combat, the grappling rows after 9e9668fa00), and gesture and brace plan both arms.
- Infeasible-solve burn confirmed post-#5004: `fitAuthoredHumanPose` infeasible fits averaged 477 ms vs 66 to 83 ms feasible (5.7x to 7.3x), and `prepareHumanBodyFitFit` infeasible 4-DOF fit took 55 ms vs 13 ms feasible (4.2x). This directly supports Item 1 (fail-fast stagnation detection).
- Uncached fixture noise: [humanFixtureBody.ts:18-23](../../packages/motions/src/internal/test/motions/humanFixtureBody.ts) rebuilds the body and solves quiet stance on every call (roughly 214 to 315 ms warm). `everydayBrace` and `everydayGesture` variation tests call `humanFixtureBody` inside every loop iteration, adding roughly 2.6 to 3.8 s of fixture overhead to their 12-call scatter tests.

## Measurement caveats and what still needs in-process instrumentation

- Hardware mismatch: local Windows desktop vs CI Ubuntu runner prevents isolating the exact #5004 percentage delta without a post-#5004 CI `test-run.yml` comparison.
- No stage or iteration counts yet: running unmodified tracked files gives only test-level wall times. An opt-in in-process profiler (Item 0) is still required to split `prepareSprintStart` across `sprintStartSetFit`, `planHumanArmTrajectory` and `prepareHumanPlan`, and per solver to record convexifications, trust-box solves per convexification, IP iterations per solve, exact evaluations, violation escalation sequences (to calibrate Item 1's 1-round vs 2-round stagnation gate and 0.98 ratio), and arm-solver sparsity pattern coincidence rate across convexifications (needed for Item 3's second half).
- Three pre-#5004 slowest failed CI cases (172.9 s, 136.2 s, 113.9 s in `motion-baseline.md`) were not run in this compact pass and still need post-#5004 measurement before claiming Item 1's wall-time impact.

## Remaining open optimization research threads (handover audit)

Compiled from [render-gpu-inventory.md](../performance/render-gpu-inventory.md), [render-findings.md](../performance/render-findings.md), [scaffold-cli-startup.md](../performance/scaffold-cli-startup.md), [motion-core.md](../architecture/motion-core.md), [motion-everyday-round1.md](../performance/motion-everyday-round1.md), and `.wiki/oss/*.md`:

- Arm solver pattern coincidence rate (Item 3, `plan.md`): frequency at which consecutive convexifications keep identical active-side sparsity in `prepareHumanArmTrajectoryQuadratic` is unmeasured; determines whether cross-convexification symbolic reuse pays off beyond q-only penalty updates.
- Body-fit trust box vs `NEAR` contact window ([motion-core.md:23](../architecture/motion-core.md)): scaling the box to radians-in-degrees (5.7) let a step jump past the 4 cm `NEAR` band (`HumanMountOnPlan` stirrup 6.6 mm inside arch); open question is per-variable box sizing from `NEAR` and lever arm, or widening `NEAR` with the box, alongside Item 7's 0.01 vs 0.1 box measurement.
- Lazy kernel preparation (`??=`) payoff ([motion-core.md:29-31](../architecture/motion-core.md), [precompute-sampling.md](../oss/precompute-sampling.md)): 40 remaining `motion-core` sites plus archetype producers violate prepare-then-sample, with no in-process microbenchmark yet isolating hoisted vs lazy cost.
- Finite-difference caller hotness (Item 4, `plan.md`): `prepareHumanArmReachAttitude` (`n = 2`) and `prepareReadHumanCarriedCouplingFit` (`n = 6`, hand-rolled central differences) have unmeasured share of real production prep time.
- Stance planner per-stance cost ([motion-everyday-round1.md:25-27](../performance/motion-everyday-round1.md)): `Mat.pushUp` (3.4 s/set) and `Mat.sidePlank` (8 s/side) are dominated by `Terrain.support` fitting `2N + 4` to `2N + 6` stances per set; per-stance fit cost has not been profiled in isolation.
- Render collision per-proxy cost ([render-findings.md](../performance/render-findings.md) F2): the duplicated proxy placement is one function, an existing pair is found by an integer key (0358d282ff), and the per-frame topology records, repeated witness proofs and per-call closures are gone. The broadphase tree is not the cost. At 20 actors observe costs about three times sync (render-perf's 12:16 profile). A paired benchmark on one machine at 20 actors measured sync p50 35.2 to 27.6 ms, observe p50 117.9 to 89.5 ms and CPU 18.2 to 15.6 s (#4981, commit 5da6fb72dd; [render-findings.md](../performance/render-findings.md) F2 holds the run); #4981's `bench-basketball` lives outside this checkout (#4850, #4985).
- Render clone exclusions ([render-findings.md](../performance/render-findings.md) F1): a clone resolves its recorded parts through `userData[RECORDED_PART]`. The in-repo `collision-sync` workload already includes the fix and has no measurement from before it, so the delta on #4981's `motion=82.71 ms/f` stays unmeasured. F5 is closed: exact contact is clear by render's contract, and `mountInspectorScene.test.ts` runs again.
- GPU offload ([render-gpu-inventory.md](../performance/render-gpu-inventory.md) rows 3 and 12) is closed. Cross-frame readback overlap is applied (#4982, F3): `campaign-cli-startup` drew 450 frames in 83.6 s (48447809859) against 121.4 s without it (48434399042), one run each. Contact-sheet assembly stays on the CPU: the capture host reads every still back to write it as a PNG, so a GPU reduction would add a draw and a readback per cell.
- CLI and packaging deltas pending green CI ([scaffold-cli-startup.md](../performance/scaffold-cli-startup.md)): lazy command imports and compile cache (`71b264b2fd`), Vite dev-server draw page (`bf0af0b92f`, #5039), ES-build dedup (`74670dcd0a`, `53be09d1be`, `c39a0df988`, #5026/#5040) all await a green `campaign-cli-startup` CI run (plus fixing the base-side `ERR_UNSUPPORTED_DIR_IMPORT` harness error); `interface`'s `default` flip and CommonJS-only SDK ES builds remain open under #5026.
