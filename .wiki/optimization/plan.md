# Motion solver optimization plan

Ranked by effect per risk. Items 1-4 cannot change any converged answer's feasibility: exact evaluation and feasibility tests live outside the QP. Every item re-baselines on this branch first: the CI baseline predates the #5004 tolerance fix, and the sprint start no longer plans its arms since 6ee83dbbd5 ([solve-structure.md](solve-structure.md)).

## 0. Re-baseline and profile (prerequisite, not ranked)

- Post-#5004 test-level re-baseline measured on `f461907fdd` (2026-12-10, local single-worker Vitest, [rebaseline.md](rebaseline.md)): `prepareSprintStart` cost 3,574 ms/prep net of body build across 16 calls while it still planned both arms, `everydayBrace` roughly 1.4 to 1.5 s/prep, `everydayGesture` `palmsUp` roughly 1.7 to 1.8 s/prep, standalone feasible `fitAuthoredHumanPose` 66 to 83 ms/fit, and infeasible `fitAuthoredHumanPose` 477 ms/fit (5.7x to 7.3x feasible; `prepareHumanBodyFitFit` 4-DOF infeasible 55 ms vs 13 ms feasible).
- Since 6ee83dbbd5 the sprint start keys its arms (`AutoMovieMotionHumanReach.arm`), so its preparation is one body fit plus keyed work; the arm planner's weight now shows in `AutoMovieMotionHumanTouch.touch` (about 20 s per preparation), gesture and brace. Item 3 targets those.
- Still unmeasured (requires opt-in in-process instrumentation and post-#5004 CI comparison): HEAD's sprint preparation, per-fit counts and wall times (convexifications, trust-box solves per convexification, IP iterations per solve, exact evaluations), violation escalation sequences for Item 1's stagnation ratio, arm-solver sparsity pattern coincidence rate across convexifications for Item 3, and the three pre-#5004 slowest failed CI cases.
- Effort: small. Risk: none. No production file changes required if the harness lives behind an opt-in diagnostic.

## 1. Fail-fast stagnation detection

- Files: [prepareHumanSequentialConvexMinimise.ts](../../packages/motions/src/internal/sequential-convex/prepareHumanSequentialConvexMinimise.ts) (escalation test, lines 47-53) and [IAutoMovieMotionHumanSequentialConvex.ts:174](../../packages/interface/src/motion/IAutoMovieMotionHumanSequentialConvex.ts) (add `"stagnated"`).
- Data flow and gate: [fail-fast.md](fail-fast.md).
- Effect: converts the worst-case 5×50×retries burn into 1-2 rounds on infeasible solves; the three slowest measured cases are exactly those. Basis: structural (escalation replay), corroborated by IPOPT/dm_control practice.
- Risk: minimal on successes — the rule fires only on converged rounds whose violation ignores a 10× price increase. Effort: small. Interface addition needs Evidence.

## 2. Cross-convexification structural reuse in the body fit

- File: [prepareHumanBodyFitFit.ts:246-332](../../packages/motions/src/internal/body-fit/prepareHumanBodyFitFit.ts) — hoist `session` out of `convexify` and pass it as `previous` to [prepareHumanQuadraticInteriorBox](../../packages/motions/src/internal/quadratic/prepareHumanQuadraticInteriorBox.ts) (its parameter exists; no caller passes it today). Clear `session.point` per convexification, as the session contract requires for programs of other rows; keep `scaling`/`prepared`.
- Data flow: first convexification equilibrates fully and records scaling in the session ([solveScaledHumanQuadraticInterior.ts:31](../../packages/motions/src/internal/quadratic/solveScaledHumanQuadraticInterior.ts)); later convexifications run one Ruiz pass instead of ten through the `fixed` path ([equilibrateHumanQuadraticProgram.ts:132](../../packages/motions/src/internal/quadratic/equilibrateHumanQuadraticProgram.ts)), and admission reuse of topology/curvature arrays activates whenever rows coincide.
- Correction to the dossier: consecutive convexifications do not keep identical rows — floor rows, pair rows and exterior rows enter and leave with activation bands. The reuse that survives row changes is the cheap equilibration and array reuse, not whole-preparation reuse (`admitted.same` rarely fires across convexifications).
- Gate: termination criteria untouched; exact evaluate/holds unchanged; the warm-solve cold re-solve gate already exists. Caveat the dossier omitted: scaling fixed at the first convexification changes rounding versus re-equilibrating each time, so converged postures may move within tolerance — bitwise-stable tests need re-baselining; determinism tests stay valid.
- Effect: removes per-convexification re-equilibration and re-preparation; the mechanism is certain, its share of a preparation unknown until item 0. Basis: qpOASES hot-start / OSQP vector updates ([solver-speed.md](../oss/solver-speed.md)). Effort: small-moderate; plumbing exists. Risk: low.

## 3. Arm solver: q-only penalty updates, then cross-convexification pattern reuse

- Files: [prepareSparseQuadratic.ts](../../packages/engine/src/internal/quadratic-program/prepareSparseQuadratic.ts) and [prepareSparseQuadraticNumeric.ts](../../packages/engine/src/internal/quadratic-program/sparseQuadratic/prepareSparseQuadraticNumeric.ts), consumed by [prepareHumanArmTrajectoryQuadratic.ts](../../packages/motions/src/internal/arm-trajectory/solver/prepareHumanArmTrajectoryQuadratic.ts).
- Finding: a merit-round penalty change rewrites only epigraph entries of q ([prepareHumanArmTrajectoryQuadratic.ts:164](../../packages/motions/src/internal/arm-trajectory/solver/prepareHumanArmTrajectoryQuadratic.ts)) yet forces full numeric re-preparation including refactorization, because no q-only path exists. The dossier's "without rebuild" is wrong at the numeric level: structure is reused, factorization is not.
- Change: when P/A values match the previous numeric, hold the row scales and cost scale fixed, rescale q by them, and reuse the factor — the KKT factor never depends on q. Gate: solver termination unchanged; rounding-only path difference.
- Second half: reuse the prepared pattern across convexifications when the row keys/count/order coincide — rebuild CSC values, skip the conic and symbolic factor. The engine already throws on pattern mismatch; catch and re-prepare, so the fallback is correct by construction. Frequency of pattern coincidence across convexifications is unmeasured — item 0 must count it.
- Effect: removes one factorization per merit round plus per-convexification symbolic setup. Effort: moderate. Risk: low-medium (equilibration skipped under fixed scales; validate residual quality on the profiled set).

## 4. Convert or retire the finite-difference paths

- Correction to the dossier: `createHumanSequentialConvexProblem` has exactly one production caller, [prepareHumanArmReachAttitude.ts:176](../../packages/motions/src/internal/arm-joint-range/prepareHumanArmReachAttitude.ts) — not two. [prepareReadHumanCarriedCouplingFit.ts:245](../../packages/motions/src/internal/assisted-transitions/placement/prepareReadHumanCarriedCouplingFit.ts) hand-rolls its own central differences and solves by operator splitting.
- Both are small-n (2 and 6). The dossier's O(n³) Jacobi eigenprojection applies only to reach-attitude at n = 2 — negligible. The real FD bill is repeated evaluation of expensive functions: the carried fit pays 2n stance-resolve-plus-FK evaluations per convexification for slopes alone.
- Change: analytic slopes for the carried coupling (its gap functions are kinematic chains), then retire or shrink the generic FD path. Effort: moderate-high. Effect: confined to motions using those callers; measure hotness first.

## 5. Batch independent solves (latency play, not accuracy)

- [fitAuthoredHumanPose.ts:155-165](../../packages/motions/src/internal/body-fit/fitAuthoredHumanPose.ts) runs its steady and varied fits serially; Halton restarts run serially. Both are embarrassingly parallel on workers (cuRobo's transferable lesson). Touches scheduling; outside solver accuracy scope. Effort: moderate. Rank below the algorithmic items.

## 6. Closed-form limb seeds — deprioritized against the dossier

- The dossier claimed the fit starts from the authored posture. Firsthand: the sprint caller seeds with a closed-form chain solve plus analytic leg goals before the fit ([sprintStartSet.ts:314-345](../../packages/motions/src/internal/sprint-start/sprintStartSet.ts)), and [fitAuthoredHumanPose.ts:51](../../packages/motions/src/internal/body-fit/fitAuthoredHumanPose.ts) resolves the seed posture first. The marginal effect of more closed form is unproven. Revisit only if the profile shows outer iterations dominating fits that start far from feasibility.

## 7. Smaller initial trust box — measurement only

- tesseract's online example uses 0.01 against sco's 0.1. One constant; could trade more outer iterations for fewer retries. Measure on the profiled set; never adopt blind.

## Verification gates, shared

- Exact-residual gate: every accepted iterate is exactly evaluated and feasibility is computed outside the QP; no QP-internal change can silently degrade constraint accuracy.
- Warm-start gate: a warm solve ending short of ACCURACY is re-solved cold — already implemented.
- Regression method per item: replay the profiled cases under both versions, diff statuses, postures and refusal text; statuses identical except intended `stagnated` endings; postures identical or within existing tolerances; determinism suites unchanged. Template tests assert no solver property; primitive-owner unit suites cover the quadratic internals (admission, equilibration, interior run already have suites).

## Interaction with correctness work in flight

- `8e799e6ca2` (this branch, verifying #4971/#5004 and refs) touched exactly one optimization-relevant file: prepareHumanBodyFitFit.ts — the tolerance wiring, not the convexify closure item 2 edits. Regions do not intersect textually; re-baselining (item 0) must still precede item 2 so the worker's verification compares like with like.
- The commit also moved arm-planner files (`readHumanArmFrameGrid.ts`, `planHumanArmTrajectory.ts`, timing closures). Item 3 edits the solver layer below them — no textual overlap, but the same suites guard both.
- The engine quadratic-program folder shows no branch activity (`git log origin/master..HEAD` empty there): item 3's engine half is uncontended.
