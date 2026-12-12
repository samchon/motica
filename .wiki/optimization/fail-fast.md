# Fail-fast stagnation detection

Purpose: end infeasible solves in a fraction of their current cost without touching any converging solve.

## Why

- The three slowest measured cases are failed solves: 172.9 s, 136.2 s, 113.9 s ([motion-baseline.md](../performance/motion-baseline.md)).
- A solve that can never meet `cntTolerance` pays the full worst case: up to 5 merit rounds × 50 convexifications × trust retries ([solve-structure.md](solve-structure.md)).
- IPOPT's acceptable-tier and dm_control's `progress_thresh` are the OSS precedents for early exit at a bounded, reported degradation level ([solver-speed.md](../oss/solver-speed.md)); here the exit is a refusal, so nothing degrades — the solve only stops paying.

## Where the waste lives

The outer loop of [prepareHumanSequentialConvexMinimise.ts](../../packages/motions/src/internal/sequential-convex/prepareHumanSequentialConvexMinimise.ts) escalates the merit coefficient ×10 whenever a round ends `converged` with `current.greatest >= cntTolerance` (lines 47-53). A round ends `converged` when the model merit stagnates or the trust box collapses — never because constraints improved past tolerance. Each escalation replays the same stagnation at a higher price, up to five times, before `penaltyIterationLimit` finally reports the failure the first round already knew.

## The detector

One rule, hooking exactly one site: the escalation test in the outer loop.

- Track the exact greatest violation `G` at which each converged round ends.
- Escalate only while the violation still answers the price: if the previous round ended at `G_prev > cntTolerance` and the round just ended at `G >= 0.98 × G_prev`, the violation did not move under a 10× price increase, so further multiples of the same row weighting cannot move it either — exit at once.
- Require the plateau twice in a row if one observation proves too weak in practice: a round can end early on box collapse before exhausting what its price buys. Two consecutive converged rounds within 2 % of each other, at prices a decade apart, is structural evidence of a violation local minimiser, not a tradeoff the price can still shift. Decide after the step-0 profile records real escalation sequences; the one-round form saves more, the two-round form is safer.
- A round ending `scoIterationLimit` or `failed` already returns at once (lines 41-42); the detector changes nothing there.

What deliberately is not terminated: any round whose violation still decreases between escalations, and any within-round iteration sequence. Within a round the objective can legitimately improve while violation holds (pull toward the key posture in a nearly feasible region), so a within-round violation plateau is not evidence of futility; sco's own `minApproxImprove` exit already covers within-round merit stagnation.

The hook sits in the generic loop, so one implementation covers the body fit, the arm trajectory, the reach attitude and the carried-coupling fit at once.

## Honest reporting

- Add `"stagnated"` to `IAutoMovieMotionHumanSequentialConvex.Status` in [IAutoMovieMotionHumanSequentialConvex.ts:174](../../packages/interface/src/motion/IAutoMovieMotionHumanSequentialConvex.ts) rather than reuse `penaltyIterationLimit` — reusing an existing status would report a different ending than the one that happened. An interface addition requires the Evidence selection per the interface package's rules.
- The returned `x`/`evaluation` remain the last iterate's exact reading; callers still compute feasibility exactly (`merit.holds`, exterior clearance) and still refuse when infeasible. Nothing about output quality changes; only the time to the same refusal shrinks.
- The status already surfaces verbatim in refusal text (e.g. [sprintStartSetFit.ts:108](../../packages/motions/src/internal/sprint-start/sprintStartSetFit.ts) prints `solved.reason`), so the early exit is visible to the author, never silent.
- The test is a pure function of the violation sequence — no wall clock, no randomness — so determinism guarantees are untouched.

## Calibration status

No measured distribution of iteration counts or violation sequences exists; the 0.98 plateau ratio is a structural choice, not a fitted one. After the profiling harness lands, validate against recorded runs: every converging solve must end `converged` exactly as before the change, and every solve the detector ends early must be one the unmodified loop ended in `penaltyIterationLimit` or worse. That pair of properties is the correctness gate, checkable by replaying the profiled cases under both versions and diffing statuses and postures.

## Interaction with #5004

The branch's tolerance fix removed the largest artificial instance of escalation replay: pre-fix sprint fits escalated to the penalty limit with residuals already met. The detector remains necessary for genuinely infeasible solves — the three failed cases above are not sprint fits — but its measured effect must be re-baselined on post-fix code.
