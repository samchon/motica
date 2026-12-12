# Performance work after the result migration

Use `eb42b712d1` as the source inventory on 2026-12-12 KST. All timings below predate that snapshot. This inventory ran no benchmarks. Start the comparisons on the stabilized revision after [result migration](../result-refactor-handoff.md), a clean test watch and the relevant [regression checks](../issues/test-gaps.md).

## Measurement order

1. Measure preparation, sampling and host overhead separately. Record the commit, workload, seed, bodies, worker count, runtime, hardware, concurrent load and cold or warm state. For each candidate, compare repeated runs of the same input on the same host. Report the sample count, median, range and outliers.
2. Keep successful preparations, refusals and partial results separate. Record the admitted interval, diagnostics in order, contact and event times, and output at fixed sample times. A shorter playable prefix can make a broken preparation look faster.
3. Use the measured contribution to whole scenes to choose the next change. Repeat the reference workload after each cause-based batch. Preserve the original tolerances, deterministic replay, out-of-order reads and installed SDK behavior.

## First comparisons

| Workload | Historical observation | Next decision |
| --- | --- | --- |
| Engine and Motion | [CI 48296022789](../performance/motion-baseline.md) on `fea66c7d4a` took 1,468.97 s for Motion and 285.12 s for Engine. Motion had 36 failed and 24 skipped tests. | On a single green revision, separate suite startup from test execution. Identify the slowest primitive called by several templates. Keep full suites in CI. |
| Body fit, especially refusals | [Windows run on f461907fdd](rebaseline.md) averaged 477 ms for an infeasible whole-body fit and 66 to 83 ms for feasible fits. | Count evaluations, linearizations, merit increases and trust retries in [sequential convex minimization](../../packages/motions/src/internal/sequential-convex/prepareHumanSequentialConvexMinimise.ts). Compare the final exact residuals on borderline feasible cases before considering [early termination](fail-fast.md). |
| Arm paths and paired contact | [The same run](rebaseline.md) measured 57,492 ms across a test with 16 sprint preparations. [The preparation changed](plan.md) in `6ee83dbbd5`. | Remeasure [sprint](../../packages/motions/src/internal/sprint-start/prepareSprintStart.ts), paired touch, brace and gesture independently. Time [fixture construction](../../packages/motions/src/internal/test/motions/humanFixtureBody.ts) separately. Count actual calls to the [arm program](../../packages/motions/src/internal/arm-trajectory/solver/prepareHumanArmTrajectoryQuadratic.ts). |
| Stance-heavy templates | [December 9 local run](../performance/motion-everyday-round1.md) measured 13.5 s for four push-up sets and 16.4 s for two side planks under load. The push-up variants reached 16.2 s after two more stance fits. | Count distinct supports and fitted poses per repetition, including entry and exit. Compare equal contact schedules before attributing the difference to [body fitting](../../packages/motions/src/internal/body-fit/prepareHumanBodyFitFit.ts). |
| Shared primitives and combinations | [Action rows](../performance/motion-combat-rows.md) delegate work to underlying commands. No current per-row costs are available. | Compare a primitive, its public template and the same action in a multi-actor composition. Separate [performance preparation](../../packages/motions/src/internal/human-performance-reading/prepareHumanPerformance.ts) from repeated reads and vary body, prop, target, skill and seed. |

## Solver and sampling decisions

The [original plan](plan.md) predates several implementations. Check the conditions below before reviving a proposal.

| Source at the snapshot | Open question and acceptance check |
| --- | --- |
| [Body fit](../../packages/motions/src/internal/body-fit/prepareHumanBodyFitFit.ts) shares a session across trust retries within one linearization. | Count how often the next linearization keeps the same active rows, order, sparsity and scales. Compare cold and reused solves at contact transitions. Reject reuse that changes feasibility or misses a nearby surface. |
| [Sparse quadratic solver](../../packages/engine/src/internal/quadratic-program/prepareSparseQuadratic.ts) already reuses symbolic structure and scales changes to the linear cost. [Arm preparation](../../packages/motions/src/internal/arm-trajectory/solver/prepareHumanArmTrajectoryQuadratic.ts) separates zero and positive penalties and screens inactive rows. | Measure symbolic rebuilds, numeric factorizations and changes to bounds or cost alone. Check a changing pattern and a constant pattern against cold solves. A change to matrix values can require a new numeric factor even with identical sparsity. |
| [Arm attitude](../../packages/motions/src/internal/arm-joint-range/prepareHumanArmReachAttitude.ts) uses the generic convex problem. [Carried coupling](../../packages/motions/src/internal/assisted-transitions/placement/prepareReadHumanCarriedCouplingFit.ts) uses central differences. | Measure repeated evaluations at the actual callers. If they dominate, compare analytic derivatives against independent finite differences at interior and joint-limit inputs before changing the solver. |
| [Keyframe sampling](../../packages/engine/src/internal/keyframes/motion-sampling/prepareSampleMotion.ts) already accepts a caller-owned segment cursor. | Measure sequential playback, seeking, looping and repeated timestamps. Trace repeated rig, frame and track preparation to its first common owner. Check exact endpoints and interleaved reads from independent callers. |
| [Archetype handover](../visual/motion-visual-handover.md) and [GPU inventory](../performance/render-gpu-inventory.md) describe part skinning and rig work. | Measure rest geometry construction, per-pose transforms, skin updates and collision reads separately on a rider and a quadruped. Verify #5055 rest-geometry reuse, posture changes and independent instances before proposing a new path. |

Defer independent-solve batching, new limb seeds and trust-box changes until the profile explains their expected gain. [Prior measurements](rebaseline.md) already identify closed-form seeds and contact-band risks. Retain the same tie-breaking order if trying parallel solves.

## Delivery and developer workloads

| Workload | Already present or measured | Remaining decision |
| --- | --- | --- |
| Collision inspection #4981 | [Persistent proxy placement](../../packages/render/src/internal/collision-inspection/placePersistentProxyGeometry.ts) and [swept pairs](../../packages/render/src/internal/inspection-identity/findMotionCandidatePairs.ts) use different paths. [Earlier analysis](../performance/render-findings.md) estimated under 1 ms per layer per frame for tree work at 880 parts. | Time proxy placement, deforming envelopes and pair queries independently. The old `collision-sync` probe omitted the sweep. Compare moving and static sets with a brute-force reference and verify clone exclusions. Revisit bulk construction only if tree work dominates. |
| GPU readback #4982 | [Submission](../../packages/render/src/internal/draw-session/queueDrawSubmission.ts) and [readback](../../packages/render/src/internal/draw-session/readDrawTargetPixels.ts) already overlap work. [Two historical runs](../performance/render-gpu-inventory.md) took 121.4 s and 83.6 s for 450 frames, one sample each. | Repeat the same Chromium workload with the backend identified. Separate draw, fence, transfer and encode times. Check frame order, exact bytes, failure cleanup and peak outstanding buffers. Require a measured end-to-end gain before moving more work to GPU. |
| CLI, scaffold and bundling #5019, #5026, #5039, #5040, #5058, #5063, #5069 | [Run 48455450336](../performance/scaffold-cli-startup.md) on `ae1f44c458` measured 71.5 ms cold help and 6,643 ms starter capture, including 4,084 ms in Vite. | Compare fresh install and warm reuse for help, create, build and first capture. Check module counts, engine identity, bundle size and page startup before changing preload or chunk boundaries. |
| Test transformation | [Run 48485366953](../performance/scaffold-cli-startup.md) reported 91% transform time for Ingest and 84% for CLI. [Vitest configuration](../../config/vitest.config.ts) inlines workspace packages. | Compare transform and import cost with test execution on matched workers. Preserve discovery, source resolution, runtime identity and all assertions. Report test savings separately from product performance. |
| Audio #5034, #5042 | [Resampling](../../packages/ingest/src/internal/wave/resampleProductionAudio.ts) already reduces the rate ratio and reuses recurring phases. | Profile short clips, long mixes and uncommon rate pairs before adding tables. Check impulses, passband, alias rejection, duration, channel alignment and memory. |

## Upstream comparisons

Reviewed these revisions in the local contributions checkout. Each link points to the implementation used for comparison.

| Source | Decision it informs |
| --- | --- |
| [TrajOpt trust-region SQP](https://github.com/tesseract-robotics/trajopt/blob/23335de0a6828163cebdd165dd440403a96d2dd7/trajopt_sco/src/optimizers.cpp) | Distinguish trust-box retries from penalty increases and new linearizations. |
| [Clarabel data updates](https://github.com/oxfordcontrol/Clarabel.rs/blob/b6aa0421ec818a31c7f26ada8f6cef2558c768bf/src/solver/implementations/default/data_updating.rs) | Check sparsity agreement and cost-vector scaling before reusing prepared data. |
| [Ozz sampling](https://github.com/guillaumeblanc/ozz-animation/blob/744eb9d99f606eda849acb0b1204f7a3dc20bca1/src/animation/runtime/sampling_job.cc) | Separate cursor updates, decompression and interpolation in the sample profile. |
| [FCL dynamic tree](https://github.com/flexible-collision-library/fcl/blob/ae86ecde788086110f8a4cea54ae1949df8a21d3/include/fcl/broadphase/broadphase_dynamic_AABB_tree-inl.h) and [Box2D bulk build](https://github.com/erincatto/box2d/blob/8c661469c9507d3ad6fbd2fea3f1aa71669c2fe3/src/dynamic_tree.c) | Compare a persistent refit with building a fresh tree. Box2D's partitioning is two-dimensional. |
| [Three.js asynchronous readback](https://github.com/mrdoob/three.js/blob/7817146e973c0c02deb8f854665f920e9d36a277/src/renderers/WebGLRenderer.js) | Trace pixel-pack buffers and fence completion through transfer and release. |
| [SciPy polyphase resampling](https://github.com/scipy/scipy/blob/e29dcb65a2040f04819b426a04b60d44a8f69c04/scipy/signal/_signaltools.py) | Compare reduced ratios, filter support and boundary alignment under the same signal contract. |
