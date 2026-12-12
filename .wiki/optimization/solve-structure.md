# Anatomy of the body-fit solve

Every number below is read from code in this checkout unless marked measured (CI) or inferred.

## Measured

- CI run 48296022789 on master `fea66c7d4a` (2026-12-09): sprint test "crouches in the runner's own seconds" 94.2 s over 16 `prepareSprintStart` calls, about 5.9 s each; post-#5004 locally 3.57 s each ([rebaseline.md](rebaseline.md)). Both figures include both arms planned through `planHumanArmTrajectory`.
- Since 6ee83dbbd5 the sprint start keys each arm with `AutoMovieMotionHumanReach.arm` ([prepareSprintStart.ts](../../packages/motions/src/internal/sprint-start/prepareSprintStart.ts)), so one preparation runs one whole-body fit ([sprintStartSetFit.ts](../../packages/motions/src/internal/sprint-start/sprintStartSetFit.ts), one `fit(...)` call) plus closed-form and keyed work. Its cost per preparation is not yet re-measured.
- The pre-#5004 baseline includes the penalty pathology `8e799e6ca2` fixed: the fit's rows are millimetres but `cntTolerance` was read raw (1e-4 against mm-scaled rows), so every fit escalated to its penalty limit with residuals already met, five merit rounds where one suffices.

## The loop nest (per fit)

- Merit escalation: at most `maxMeritCoeffIncreases` 5 rounds, coefficient ×10 from 10 ([HUMAN_SEQUENTIAL_CONVEX_DEFAULTS.ts](../../packages/motions/src/internal/sequential-convex/HUMAN_SEQUENTIAL_CONVEX_DEFAULTS.ts)).
- Per round, the SQP loop convexifies at most `maxIter` 50 times ([prepareHumanSequentialConvexMinimise.ts](../../packages/motions/src/internal/sequential-convex/prepareHumanSequentialConvexMinimise.ts)).
- Per convexification, the trust loop solves the QP, shrinking the box ×0.1 per rejected step from 0.1 toward `minTrustBoxSize` 1e-4: at most about 4 solves per convexification; an accepted or expanded step ends the loop after one.
- Per QP solve, the Mehrotra interior-point run iterates at most 100 times ([prepareHumanQuadraticInteriorRun.ts](../../packages/motions/src/internal/quadratic/prepareHumanQuadraticInteriorRun.ts), `ITERATIONS`, ECOS-cited).
- Worst case per fit: 5 × 50 × ~4 = about 1000 QP solves. The sco loop exits "converged" on model-merit stagnation (`minApproxImprove` 1e-4) or box collapse, so converging fits end far earlier; the worst case is reached only by solves whose constraints never meet tolerance.

## Dimensions (sprint fit)

- n = 28 variables: [SPRINT_SET_VARIABLES.ts](../../packages/motions/src/internal/sprint-start/SPRINT_SET_VARIABLES.ts) filters [HUMAN_FIT_VARIABLES_BODY](../../packages/motions/src/internal/body-fit/variables/HUMAN_FIT_VARIABLES_BODY.ts) (39) down to sagittal angles plus root x/y/z and pitch.
- The QP declares `band: n - 1` — full band — so the reduced-system Cholesky is dense-order, O(n·band²) ≈ 10⁴ multiply-adds at n = 28.
- The Hessian is constant and diagonal across the whole solve ([prepareHumanBodyFitFit.ts:114](../../packages/motions/src/internal/body-fit/prepareHumanBodyFitFit.ts)); only q and the rows change per convexification.
- Constraint rows m vary per convexification: touching-contact rows, target and angle rows, balance half-planes, floor clearance rows gated by `NEAR` 0.04 m, the 14 self-collision capsule pairs ([HumanFitPairs.ts](../../packages/motions/src/internal/body-fit/pairs/HumanFitPairs.ts)) gated by miss ≤ NEAR, plus n trust rows. Rows enter and leave as contacts and pairs cross their bands, so consecutive convexifications generally differ in row count and order.

## One convexification

1. `jacobian.read(at.written, at.bones)`: quaternion prefix chains per joint, analytic.
2. `stepRows(step)` + `floorRows` + pair/exterior rows: analytic linearised rows from kinematic Jacobians; no finite differences.
3. `prepareHumanQuadraticInteriorBox(qp, bounds(x, Infinity))`: admission scan O(nnz), then equilibration — ten modified Ruiz passes when no scaling is handed in, one pass when a `fixed` scaling is ([equilibrateHumanQuadraticProgram.ts:181](../../packages/motions/src/internal/quadratic/equilibrateHumanQuadraticProgram.ts)).
4. The session starts empty per convexification (`let session = {}`), so the first solve of each convexification is cold and the preparation pays full price; the `previous` parameter of `prepareHumanQuadraticInteriorBox` is passed by no caller.

## One QP solve (one trust box)

1. Bound update: only trust-row endpoints change (`prepareHumanQuadraticInteriorBox` comment, lines 18-21).
2. `solveScaled`: fixed-variable detection, end liveness scan, then `prepareHumanQuadraticInteriorRun` allocates its workspace (about 20 typed arrays) per solve.
3. Warm start from the session's last converged point on the same rows, Mehrotra-shifted into the interior ([humanQuadraticInteriorSessionWarm.ts](../../packages/motions/src/internal/quadratic/humanQuadraticInteriorSessionWarm.ts)); a warm solve ending short of `ACCURACY` is re-solved cold ([solveScaledHumanQuadraticInterior.ts:72](../../packages/motions/src/internal/quadratic/solveScaledHumanQuadraticInterior.ts)) — the existing accuracy gate.
4. Each IP iteration: residual pass O(nnz), assembly of stiffness-weighted row outer products into the band, in-place banded Cholesky with Wright's dependent-pivot skip, predictor and corrector substitutions.

## One exact evaluation

`merit.evaluate(x)` per accepted trial: posture write, full-body forward kinematics and floor reading, target/angle/centre goals, balance half-plane read, 14 capsule-capsule distances, and — only when `exterior` is set — collider placement and gap reads against obstacles ([prepareHumanBodyFitMerit.ts:236](../../packages/motions/src/internal/body-fit/prepareHumanBodyFitMerit.ts), [prepareHumanBodyFitFit.ts:216](../../packages/motions/src/internal/body-fit/prepareHumanBodyFitFit.ts)). The sprint fit sets no exterior.

## Cost distribution: inference, not measurement

No in-process profile exists; the split below is inferred from structure and must be measured before optimization effort is committed.

- Linear algebra per factorization is 10⁴-scale multiply-adds at n = 28 — tens of microseconds worst case. Even 100 IP iterations stay single-digit milliseconds per QP solve. QP time dominates only when solve counts approach the worst case (1000) or IP iteration counts run high; a converging fit of ~20 convexifications × 1-2 solves × 10-30 iterations is tens of milliseconds total.
- The pre-#5004 sprint figure (5.9 s per preparation) is therefore explained by the arm planning it held and the penalty pathology (five full merit rounds against an unattainable tolerance), not by QP linear algebra. Inferred, not yet measured in-process.
- Secondary inferred costs: exact evaluations (FK plus collision reads) once per convexification and per accepted step; row assembly with heavy closure/array allocation per convexification; workspace reallocation per QP solve. Their share is unknown.
- The profile must record per fit: convexification count, solves per convexification, IP iterations per solve, exact-evaluation count, and the wall time of each stage. CI wall time cannot provide this ([motion-baseline.md](../performance/motion-baseline.md), local measurement caveat).

## The arm trajectory solve, for contrast

Same sco loop at `maxIter` 40 ([TRAJECTORY.ts](../../packages/motions/src/internal/arm-trajectory/timing/human-arm-optimiser/TRAJECTORY.ts)), but each linearisation is cached per iterate across merit rounds (`linearisation.point !== x`, [prepareOptimise.ts:222](../../packages/motions/src/internal/arm-trajectory/timing/human-arm-optimiser/prepareOptimise.ts)), rows inactive across the whole box are screened out with outward-rounded activity bounds (HiGHS-cited), and the engine's sparse QP reuses its conic structure and elimination tree across solves while the active-side pattern agrees, redoing numeric equilibration and factorization whenever P, A or q values change ([prepareSparseQuadratic.ts:139](../../packages/engine/src/internal/quadratic-program/prepareSparseQuadratic.ts)). A merit-round penalty change rewrites only epigraph costs in q — yet still forces a full numeric re-prepare, because no q-only update path exists. Its IP caps at 200 iterations.
