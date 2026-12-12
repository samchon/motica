# Test gaps after the result migration

Finish the [result migration](../result-refactor-handoff.md) and confirm a completed test watch with zero errors before starting these repairs. This is a static inventory of `eb42b712d1ea3ab3abf1ce3f9221c3fe79904920` on 2026-12-12 KST. No new tests ran for this inventory. Earlier local observations and remote checks have separate revisions below.

## P0. Reproduce failures on one revision

Collect all failures in each affected group before changing code. Preserve the existing tolerances and diagnostics. Compare the first failed operation with downstream symptoms, then verify the complete affected group. Record the revision, scenario names, executed counts and first failing time. Use targeted Vitest locally and reserve full suites for CI.

| Observation | Where to start | Acceptance check |
| --- | --- | --- |
| Two earlier local selections failed the same two touch cases. At 23:11:50 the run spanned `7feb5c381a` to `efe7b3d446` with 279 of 281 passing in 105 files. At 23:16:56 it spanned `efe7b3d446` to `7a878839dd` with 280 of 282 passing in 106 files. Concurrent edits prevent attribution to one commit. | [Arm wrestle, line 81](../../packages/motions/src/touch/AutoMovieMotionHumanArmWrestle.test.ts) and [tabletop preparation, line 277](../../packages/motions/src/internal/coupled-choreography/prepareTabletopArmWrestle.ts) | Reproduce the refusal to share a palm and elbow key. Check both constraints on the valid fixture, then check the diagnostic and lack of scheduled effects on an infeasible one. |
| The second failure in both selections was an absent shoulder pat entry after 31.3 mm chest and right lower arm overlap at 1.674 s. | [Shoulder pat, lines 441–455](../../packages/motions/src/touch/AutoMovieMotionHumanTouch.test.ts) and [arm trajectory, line 302](../../packages/motions/src/internal/arm-trajectory/solver/planHumanArmTrajectory.ts) | Check the original placement result before reading the entry. Verify the displayed gap around the failing instant and the ready and relax order on the successful take. |
| A riding selection reported 114 of 119 passing at 23:36:12 through `a8cfec8aa7`. Three saddle or stirrup collisions, seated retention and leg range need reproduction. | [Seated ride](../../packages/motions/src/authoring/AutoMovieMotionHumanBaseSeatedRide.test.ts), [vehicle riding](../../packages/motions/src/carrier/AutoMovieMotionHumanVehicleRiding.test.ts) and [rider placement](../../packages/motions/src/internal/rider-placement) | Recover the five exact failing titles from the run. Check contact pairs, seat continuity, support and joint ranges at transitions and within each hold. |
| Seven earlier animal foot contact failures were reported through the same handoff. Exact tests and revision remain unknown. | [Animal tests](../../packages/archetypes/src/internal) and [legged commands](../../packages/motions/src/legged) | Identify the species, limb and stance interval before assigning a cause. Check the material contact point against its support through plant, lift and landing. Keep this count separate from riding. |
| A Gallery Snapshot check at `914cae193b` reportedly found the photograph head 31.8 mm inside the right hand at 2.193 s, followed by absent `sn-shot1` and an early walk. | [Gesture scenes](../../gallery/src/scenes/data/SCENES_GESTURES.ts) | Check the first failed result and its collision pair, then the scheduled shot and the walk start independently. |
| The catalogue check reportedly expected 374 visible entries, 408 roots and 602 entries, then saw 376, 410 and 604 after the registry change at `eb42b712d1`. Both had 34 aliases. | [Alias check, line 124](../../website/build/catalogue/checkArchetypeAliases.ts) and additions at `7d7401cce10` | Diff the actual names for the ice patch and lace-up shoe, root identities, alias targets and visibility before deciding whether counts should change. |

The riding, animal, Gallery and catalogue reports came from other workers. Their paths are investigation starting points. None of these reports establishes a failure at the inventory revision.

### CI blockers

At 23:33 KST the [PR](https://github.com/samchon/automovie/pull/5016) ran on `3097fbf4db793dd19a92612e1e2acfe292a97a6f`. [build](https://github.com/samchon/automovie/actions/runs/48983385677/job/150661198069), [cli-startup](https://github.com/samchon/automovie/actions/runs/48983385656/job/150661197017) and [Install and build a production](https://github.com/samchon/automovie/actions/runs/48983385728/job/150661196605) stopped on Motion type errors including `prepareHumanGripBodyGoal.ts:131` and `reach/recourse.ts:572`. [website](https://github.com/samchon/automovie/actions/runs/48983385651/job/150661196598) also reported `prepareFitHumanLimbKey.ts:173`. [test-build](https://github.com/samchon/automovie/actions/runs/48983385603/job/150661196186) reported 178 errors in 31 files. [test](https://github.com/samchon/automovie/actions/runs/48983385690/job/150661196782) was pending. The two successful Socket checks give no runtime verdict. Recheck the jobs on the migrated head and distinguish collection failures, skipped steps and failed assertions.

## P1. Verify behavior at each boundary

Use the [assertion review](test-gaps-assertions.md) to locate 215 broad exception checks, 91 files with a success flag to trace and 94 members used indirectly. For example, [the contact frame test at line 62](../../packages/archetypes/src/internal/articulated-placement/makeFacingContactFrameRigidContactFrames.test.ts) accepts any throw for invalid axes. Verify that the intended geometric precondition fails, since an unrelated exception could also pass. A review can close an item by pointing to an existing assertion. Add a case only when a change in the behavior could escape detection.

| Scope | What to verify next |
| --- | --- |
| [Motion primitives](test-gaps-motion.md) | In authoring, legged and entity, 325 of 533 members have a unit reference and 322 an immediate call. For each of the remaining 208, trace the template to its primitive. Check entry state, phase boundaries, support or attachment continuity, refusal before mutation and repeat reads in different orders. [Base tests](../../packages/motions/src/authoring/AutoMovieMotionHumanBase.test.ts) already check holds and incompatible entry, so inspect their tables first. |
| [Motion templates](test-gaps-motion.md) | In the 23 template folders from the [capture inventory](../visual/inventory.md), 365 of 426 members have a unit reference, 293 an immediate call and 135 a capture reference. Resolve the 61 without a unit reference against registries and scenarios. Check each fixed variant selects the intended parameters, reaches a valid outcome and preserves the specific refusal for invalid input. |
| [Template rows](../../packages/motions/src/striking/AutoMovieMotionHumanStrikeRows.test.ts) | Lines 115–131 compare an outline to the base result and check family only on success. The same refusal on both sides can satisfy the comparison. Keep this mapping test and require an independently successful fixture per family. A generic [touch](../../packages/motions/src/touch/AutoMovieMotionHumanTouch.test.ts) with kind `pat` also leaves the named [social wrapper](../../packages/motions/src/touch/AutoMovieMotionHumanSocial.ts) mapping to verify. |
| [Engine](test-gaps-engine.md) | For geometric queries, check symmetric inputs, tangency and just-separated cases against an independent calculation. For solvers and snapshots, compare uninterrupted and restored state, repeated seeds and reordered reads. For scheduling, exercise endpoints, adjacent intervals and failed preparation without publication. Check work counters on fixed inputs before accepting a speed change. |
| [Archetypes and Human](test-gaps-bodies.md) | Trace factories through catalogues and shared surface helpers. Check variant-specific dimensions, named frames, transformed contact points and supported ranges. Exercise the smallest and largest applicable fixtures through the consumer. Avoid duplicating one assembly test per wrapper. |
| [Recovery](test-gaps-packages.md) | The scan finds 214 unit files yet no qualified unit reference to its 225 selected members. Match the internal tests to the facade before counting gaps. Check the exact cause, chosen remedy, bounded work, unchanged inputs and result when no remedy is valid. |
| [Render and Viewer](test-gaps-packages.md) | Verify publication rollback after partial output and the actual rejection reason. [Publication tests](../../packages/cli/src/internal/render/publishRenderAttempt.test.ts) already check the former film. Verify frame identity across seeks, inspection cleanup, missing media, cancellation and the first useful diagnostic. |
| [CLI, Template, Ingest and Evidence](test-gaps-packages.md) | Check argument and path errors, installed output and exit status, repeat scaffolding, malformed records, schema identity, stable ordering and empty selection. Compare packaged resources with what the generated project can import. |
| [Interface](../../packages/interface/vitest.config.ts), [config](../../config/vitest.config.ts) and [Gallery types](../../gallery/src/scenes/data/SceneBuildTypes.test.ts) | Interface explicitly allows no tests. Verify contract acceptance and rejection through typed consumers and schema validation where applicable. The [test configuration](../../test/tsconfig.json) includes Gallery type assertions. A transpile-only run cannot validate them. Check that the shared configuration collects a known test and excludes compiled output. |
| [Gallery](implementation-gaps.md) and [website](../../.github/workflows/website.yml) | The seven planned compositions require real takes before playback checks can judge them. Verify intended roles, nonempty windows, retained results keyed to the scene inputs, catalogue aliases and scene verdicts. Track preflight, bake, export, software browser smoke, scenes and the final website unit step separately. |

### Installed SDK and integration

The [unit and integration workflow](../../.github/workflows/test-run.yml) runs the integration step even after a unit failure unless cancelled. The [integration runner](../../test/src/index.ts) rejects empty selections and missing expected names. It derives the list from the files present, so a removed file can disappear from both sides. Compare its report with these four scenarios. The separate [installed project runner](../../experimental/e2e-template.ts) must exercise all five SDK files from the generated project.

| Scenario | Check to retain or add |
| --- | --- |
| [Save, open and branch](../../test/src/integration/motion-take/test_integration_motion_take_save_open_branch.ts) | Check equality before the branch, divergence afterwards and unchanged source state. |
| [Native modules](../../test/src/integration/production-check/test_integration_production_check_native_module_verification.ts) | Compare an installed module with an unavailable module and retain the actionable diagnostic. |
| [Prop exchange](../../test/src/integration/prop-exchange/test_integration_prop_exchange_ordinary_prop_exchange.ts) | Check ownership and pose on both sides of transfer and after an invalid exchange. |
| [Template instructions](../../test/src/integration/template-instructions/test_integration_template_instructions_cite_public_names.ts) | Resolve cited names against the installed entry points and reject stale examples. |
| [Camera precheck](../../test/src/fixtures/e2e-template-sdk/test_sdk_camera_precheck.ts) | Distinguish the intended blocked case from unrelated setup failures. Verify the complementary valid path. |
| [Module identity](../../test/src/fixtures/e2e-template-sdk/test_sdk_module_identity.ts) | Compare runtime identities across package entry points in the generated project. |
| [Author](../../test/src/fixtures/e2e-template-sdk/test_sdk_motion_author.ts) | Preserve existing collision and bounds refusals. Check diagnostic location, retained value and published events. |
| [Compose](../../test/src/fixtures/e2e-template-sdk/test_sdk_motion_compose.ts) | Check adjacent seams, constituent failures and propagation of warnings without dropping earlier valid work. |
| [Run](../../test/src/fixtures/e2e-template-sdk/test_sdk_motion_run.ts) | Verify the existing refusal and accepted performance through public reads, including the exact end. |

[The shared take assertion](../../test/src/fixtures/e2e-template-sdk/internal/sdkAssertTake.ts) compares poses in forward, reverse and shuffled order on a 30 Hz grid, then checks a 24 Hz verdict. A take ending between grid points omits the exact end from the order comparison. Include the endpoint, off-grid events and a positive sample count. The printed preparation and sampling ratio has no assertion. Profile it separately and use deterministic work bounds in tests.

## P2. Reconcile discovery with actual assertions

The [root command](../../package.json) selects config, packages and Gallery, totalling 8,044 candidate files. Website runs 12 separately. Each row counts source files, source files with a same-stem unit file, source files imported directly by a relative unit import, unit files, test declaration sites and assertion call sites. These are static counts. A file may exercise many owners or contain no runtime assertion.

| Workspace | Source | Same stem | Imported | Units | Test sites | Assertion calls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| config | 7 | 2 | 2 | 2 | 2 | 5 |
| gallery | 128 | 11 | 29 | 11 | 60 | 332 |
| archetypes | 4884 | 1048 | 1353 | 1052 | 3417 | 9069 |
| cli | 252 | 108 | 120 | 108 | 405 | 1122 |
| engine | 8717 | 3231 | 3458 | 3358 | 10323 | 28541 |
| evidence | 124 | 21 | 21 | 21 | 49 | 144 |
| human | 2860 | 113 | 261 | 137 | 477 | 1926 |
| ingest | 74 | 35 | 36 | 35 | 139 | 336 |
| interface | 4457 | 0 | 0 | 0 | 0 | 0 |
| motions | 11815 | 2433 | 2935 | 2529 | 7024 | 24121 |
| recovery | 294 | 214 | 218 | 214 | 632 | 2385 |
| render | 2000 | 515 | 594 | 521 | 1723 | 5527 |
| template | 12 | 8 | 7 | 8 | 21 | 45 |
| viewer | 117 | 48 | 59 | 48 | 160 | 708 |
| website | 118 | 12 | 14 | 12 | 41 | 164 |
| Total | 35859 | 7799 | 9107 | 8056 | 24473 | 74425 |

Every candidate unit file has a test declaration. No explicit `skip`, `skipIf`, `runIf`, `only`, `todo` or `fails` modifier appeared on the scanned test and suite calls. No conventional spec or test file fell outside the pattern in the five roots. Imported aliases, environment conditions, dynamic selection, missing fixtures and failures during collection still need runtime confirmation. The five Mat skips in the [old CI inventory](../ci/inventory.md) need a fresh execution count before reuse.

Seven files lack a direct assertion call in the narrow count. The [Gallery file](../../gallery/src/scenes/data/SceneBuildTypes.test.ts) uses `expectTypeOf`. [createClipboardArchetype](../../packages/archetypes/src/internal/handheld-accessories/createClipboardArchetype.test.ts), [createCameraArchetype](../../packages/archetypes/src/internal/handheld-electronics/createCameraArchetype.test.ts), [createTabletArchetype](../../packages/archetypes/src/internal/handheld-electronics/createTabletArchetype.test.ts), [createRockArchetype](../../packages/archetypes/src/internal/rock-geometry/createRockArchetype.test.ts), [createWatchArchetype](../../packages/archetypes/src/internal/wearable-geometry/createWatchArchetype.test.ts) use shared surface checks. [Capture props](../../packages/motions/src/executable/internal/planMotionCaptureProps.test.ts) uses `assertDeepClose`. Trace the helpers before treating any such case as empty.

The scan found `.success` in 1,285 unit files, `.value` in 1,456, `.errors` in 945, `.warnings` in 100, `.severity` in 22, `.feasible` in 238, `.filmTime` in 182, `.contacts` in 200, `.seed` in 24 and `.work` in 8. These sets overlap and may include unrelated records. For each migrated producer, trace a success, a refusal and any supported warning or partial result to an assertion in its reader. Check that a missing or empty outcome cannot bypass that assertion.

Three explicit numeric timeout properties exceed two minutes. [readRenderOptions.test.ts:45](../../packages/cli/src/internal/render/readRenderOptions.test.ts) allows 600 seconds, [humanCoupledSupportWalk.test.ts:152](../../packages/motions/src/internal/coupled-choreography/humanCoupledSupportWalk.test.ts) allows 600 seconds and [AutoMovieMotionHumanTouch.test.ts:441](../../packages/motions/src/touch/AutoMovieMotionHumanTouch.test.ts) allows 300 seconds. Compare preparation, sampling and setup separately before changing time budgets. Positional and computed timeouts remain uncounted.

### Reproduce the static counts

1. Read `git ls-tree -r eb42b712d1 -- packages gallery config website test` and load blobs by object ID with `git cat-file --batch`. Use TypeScript 5.9.3 `createSourceFile` with parent pointers and skip type nodes during traversal. This uses no type checker. The combined parser selection contains 15,281 files.
2. Select `src/**/*.test.{ts,tsx}` under config, Gallery, website and each immediate package, excluding lib. Count other TS and TSX source files except declaration files, `index.ts`, internal/test, executable and lib. Match adjacent test stems and resolve relative imports except clauses marked type-only. Strip a trailing `.js` and try `.ts`, `.tsx` and `/index.ts`.
3. Count call expressions rooted at `test` or `it`, including dotted and curried forms, skipping calls immediately inside another call. Inspect modifiers on these roots plus `describe` and `suite`. Count all calls rooted at `assert`, `expect` or `throwsError`, including nested calls in chains and helpers. Parameterized cases count once at declaration. Record each selected dotted field once per unit file.
4. Select non-test package source files matching `AutoMovie*.ts` or `.tsx` outside top-level internal and executable. For exported AutoMovie namespaces, collect directly exported function declarations and variables initialized with an arrow or function expression. Include public static class methods on exported AutoMovie classes. Deduplicate by owner and member. This excludes instance methods, constants, re-exported aliases and factory-generated functions. It does not check package re-exports.
5. Look for identifier-based property access on each owner in unit files, `test/src/{integration,fixtures}` TS and TSX, `src/internal/test` TS and Motion `src/executable/cases` TS. Resolve named imports and simple identifier aliases within a file. Mark an immediate call only when the access itself is the callee. Bracket dispatch, indirect wrappers, scope shadowing and matching names across packages can change the interpretation.

Of 5,962 selected members, 2,280 have a qualified unit reference, including 2,186 immediate calls. The four source lists cover the remaining 3,682 members. Their counts differ from the [implementation inventory](implementation-gaps.md) because a declaration count also includes constants and aliases. The [historical capture inventory](../visual/inventory.md) counted 99 of 262 template declarations at `ccfb9d6cc1`. Its later 1,088 failure lines at `983fa57fc1` can repeat across views, samples and bodies. Reconcile by case, body, time, diagnostic and revision before reopening a visual issue. Runtime branch coverage, all generated row counts and visual quality remain unknown.
