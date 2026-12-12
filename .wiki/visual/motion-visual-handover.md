# motion-visual handover at the wrap-up order

Owner: the `motion-visual` thread `8c2e4a6f` on PR #5016, from 16:34 KST under briefs r1 to r7 (lead `c0700abd`). Written 2026-12-10 from 19:51 KST, under the user's wrap-up order of 19:43, which the lead relayed at 19:44. The order: stop, commit everything, hand over. This page replaces the 13:16 handover of the role's first instances and keeps only the facts of theirs that still hold.

A successor resumes from this page and the pages it links:

- `archetype-findings.md` § Verification round of 18:38: the latest results, the cause table A–E and the stills read. Its earlier sections hold the dog's proportions, the #5050 skin design and the rest folds' refusal values.
- `entity-archetypes.md`: the entity-law archetypes of #5028.
- `polygon-man.md`: the polygon man's ring corrections (#5031, motion-core's).
- `inventory.md`: the capture inventory and the CI capture rounds.
- `../oss/rigging-standards.md`: the open-source standard of #5055.
- `../issues/dossier.md`: this role's cross-owner lines, the latest at 19:16 and 19:24.

## State at the stop

- The verification round of 18:38 (machine-lock line of 18:38, one background shell) was stopped at 19:45, inside `capture nature`. Its lock line is closed in `707f2bd2b4`. No capture process remained at 19:45, and nothing of this role ran after.
- Every path of this role is committed. The last commit is the one that carries this page.
- The remote head at 19:51 was `cf983df729` (pushed 18:12). Every commit under § Unpushed is local; the lead pushes.
- The shared watch (tests-ci's, node 49960) started a pass at 19:48:09 and had reported nothing by 19:51. The last archetypes report this role read was at 18:12:11: TS17113 at `tubeQuadrupedSkin.ts:95-96`, fixed at 18:17. **No type pass covers the commits from 18:40 on.**

## Commits

### Unpushed, from 18:40, all unverified on CI

The local round of 18:38 ran on the tree these commits hold. Its archetypes vitest failed 14 of 1,044 files, all of them quadruped files plus the environment's load, which failed on render's half-written `run.ts`. Every other test file of these commits passed there. A local round is not CI evidence.

| Commit | Change | Issues | Evidence |
| --- | --- | --- | --- |
| `9260c27d05` | `AutoMovieArchetypeCloth` (towel, sheet, flag on a staff), `AutoMovieArchetypeCord` (rope, lace) and `AutoMovieArchetypeHandcuffs`. `AutoMovieArchetypeBandUnit` gains `kg/m2` and `kg/m`. A `textiles` capture subject; the handcuffs join `carried-props` | Refs #4964, #3974 | `textiles` drew in the 18:38 round. `carried-props` failed on render's `run.ts` before any member was built. tests-ci registered the three producers in `c7a14d41b8` (19:46) |
| `6af73ef427` | Each `AutoMovieArchetypeLongGun` kind publishes `frontSight`, so a long gun aims like a handgun | Refs #4949, #4951 | Its test passed in the 18:38 round |
| `44b10489c0` | The van's rear doors become two hinged leaves opening to 180° (`CAR_RECIPE_CARGO_DOORS.ts`, Ford Transit), with riding handles. The bonnet, boot and tailgate gain hook grips | Refs #4959 | Its tests passed in the 18:38 round. `vehicles` drew nothing (see Recaptures) |
| `5b873d088c` | The bird's hand wing lies one thickness under its arm wing, as primaries tuck under secondaries | none (#5028's stills) | `bird` drew and reads correctly in the 18:38 round |
| `531077da59` | The quadruped commit: the #5050 part skin, the joint ranges moved to the rest and holding it, canine goniometry (Formenton et al. 2019), the limb band from the middle joint's range, the trailing swing terminal, the tail drape and curl (#5052), the rest fold refused at prepare, rest clips planned at first read, and capture layout scaled by the largest member | Refs #5050, #5045, #5051, #5052, #5055 | **Known failing**: 24 archetypes tests in 14 files and 12 motions tests in 5 files in the 18:38 round. CI's archetypes suite fails on them until causes A–E are fixed. Render's skin half `9ee032adb8` is pushed, so the skin may reach a pushed head |
| `0b1f786f12`, `707f2bd2b4`, this page | Wiki: the round's opening, its results and causes, the closed lock line, this handover | | |

### Pushed in `cf983df729`, 16:34–18:12, unverified on CI

- `a63c150528` (17:06): each caudal bar maps to its own entity link (`linkQuadrupedEntityBone.ts`). It needs motion-core's `902438c6c2`, pushed with it. Refs #5051, #5052.
- `512ae0ebec` (17:23): `emitApplyQuadrupedCarrierPose.test.ts` reads the carrier pose's laid frames as optional. Refs #5045, #5055.
- `861656ddd0` (17:25): `packages/archetypes/tsconfig.build.json` compiles against the workspace packages' built declarations (scaffold-cli's goal-2 offer).
- `264c3f5cf3` (17:50): the `animal-skeleton` capture turns the horse's neck and head 10°, inside the atlas's declared range, and takes its carriers from `ofQuadrupedCarriage`. Refs #5045, #5055.

CI on `cf983df729`:

- `test-run` 48512320228 was cancelled.
- `build` 48512320334, `test-build` 48512320221, `website` 48512320320, `e2e` 48512320421 and `campaign-cli-startup` 48512320306 failed.
- `campaign-capture` 48512320436 was pending at 19:51.

This role did not read those logs; tests-ci's `../ci/handover.md` owns reading them.

### Committed 13:17–13:19 by the first instances (W1–W4), pushed

Each commit's body and `git show --stat` list its files.

- W1 `c72441cede`: the breaching wall (#4956). `createWallArchetype.test.ts` passed in the 18:38 round. `fracture-wall-breach` has never been drawn.
- W2 `22448c90a7`: the throwing-circle test measures each angle once. It passed in the 18:38 round.
- W3 `514093b049`: the dog's joints at dm_control's skeleton sites (#5055). `buildDogBody.test.ts` passed in the 18:38 round, but the limbs are still not dm's (cause A).
- W4 `210cce67d8`: the quadruped face bones (#5045), anatomical limits (#5051), caudal chain (#5052) and capsule bars (#5055). Its failures continue as `531077da59`'s known failures.

### Committed before 13:16, verified

Pushed head `2997f68d93`: `build` 48467885931 and `test-build` 48467885814 passed. `test-run` 48455450282 on `ae1f44c458` passed the archetypes suite, 1,038 files and 3,350 tests. A `Close #N` line takes effect only when PR #5016 merges.

- `82e197974d`: the backless bench, and legged seats that break (Refs #4984, #4956).
- `c5ce96788f` and `199dbcba28`: head tack on the head (Close #5029).
- `0d7e821db4`, `591d547f5e`, `f37d527945`, `107b09f863`, `ac5ae15cd1`, `91e617f920` and `06f6e01541`: the nine entity-law archetypes (Refs #5028).
- `40d4a2b7fa`: the slack equine traces (Close #5049).
- `43d7fd2d42` and `d32d4c1691`: wheel suspension (Close #5054).
- `f1aad31e82` and `5a9aa0f102`: bow-limb hinges (Close #5053).
- `048c7d7a67`: rear harness (Close #5044).
- `efaa72db72`: equid breath (Close #5043).
- `f6adc10a9d`: fitted costume (Close #5048).
- `9158d8ac53` and `10c59b94f6`: the mail shirt (Close #5046).
- `e586e3d7f9`: the gauntlet (Close #5047).
- `6743983fec`: environment instance sets (Refs #5022).
- `2f6791705d` and `f82b3be0b1`: interface docs (Refs #5035, #5027).
- `e282a8d1f0`: ES builds (Refs #5058, #5063).
- `0c3f844381`: the hand-tool draw preparers (Refs #5009).
- `1a50d7719b` and `dc33837e39`: wiki.

## Known defects and next steps

Do them in this order, then run one round under a lock line: the archetypes vitest, the quadruped-consuming motions files, the archetypes `evidence`, and the captures.

1. **Causes A–E** (`archetype-findings.md` § Verification round of 18:38). The estimates below are hand estimates; the round decides.
   - **A. The dog's limbs are not dm's.** Build each limb from `DOG_ZERO_SEGMENTS`: stance `atan2(x, −z)`, and lengths `k·hypot/h`.
     - The fore scale is `k_f = (h(1 − shoulderDrop) − r·sin θ4f) / 0.4190`, with `shoulderDrop` 0.2574 added to `DOG_SKELETON_SITES` and its interface.
     - The hind scale is `k_h = (tailBase − hipDrop·h − r·sin θ4h) / 0.4582`, with `back = tailBase / h`.
     - Take the trunk section 0.818 from dm's torso ellipsoid, 0.2 × 0.09 × 0.11.
     - Remove the six unread tape limb fields of `IDogBodyMeasures`.
   - **B. The rest planner pins each paw to its footprint and needs a downward terminal.** Lay each limb's rest chain in closed form from three authored bar directions. Lower the root bar until the lowest bar touches the floor. In the transition, lerp the foot from its footprint to that rest by the limb's progress, and solve the two-bar IK on the way.
     - Dog, from hand estimates: rest pitch about +2°; folds fore {90, 90, 90} and hind {−55, 90, 90}.
     - The horse is infeasible at pitch 0: the shoulder rests at about 0.146 H, and the elbow's minimum is 41.7°. It needs a forehand-up rest pitch near −5°.
   - **C. The blade turns only for reach.** Turn it also to keep the humerus in its declared range: an `excess` callback in `leastQuadrupedScapula`, bisected, within the scapula's range.
   - **D. The band's distance overflows** at 2.5e306. Use `Math.hypot(a + b·cos t, b·sin t)` in `prepareQuadrupedLimb`.
   - **E. Two tests read every part as carried.** Skip skinned parts (`skinnedArchetypePart`) in `bodiesQuadrupedEntityArchetype.test.ts` and in the `places` of `prepareEquineBlend`'s test.
2. **Evidence refuses the records augmentations.** The adapter reads the four `declare module` augmentations of `IAutoMovieArchetypeRecords` as `typescript-ambient-module`: `AutoMovieArchetypeQuadruped.ts:549`, `AutoMovieArchetypeCloth.ts:142`, `AutoMovieArchetypeCord.ts:105` and `AutoMovieArchetypeArmour.ts:426`. The Cloth and Cord ones are new in `9260c27d05`. Next: declare the records as an explicit interface the adapter can read. The design is open.
3. **The capture catalog builds every subject at load** (`subjects.ts:53`), so one refusal fails every archetypes capture. The rest clips already plan at first read. Next: make the catalog a record of per-subject builders.
4. **Stills** (`archetype-findings.md` § Stills of the 18:38 round):
   - Framing hides small members. Capture `insect`, `tableware`, `furniture` and `textiles` with `--sweep 'set/*'` or a fixed `@ortho` view (`packages/render/docs/capture-requests.md`).
   - The `tableware` pendant lamp hangs about 1 m below the floor, because the layout puts each member's origin on the floor. A hanging member needs its hook height.
   - The wooden dummy floats on its leg's tip, and its upper arms sit low on the trunk. A free-standing dummy stands 62–67 in on a 23 × 23 in base; a spring-framed one stands 61.5 in (makers' listings, read from search results).
   - The horse's upper-limb skin tubes stand off the barrel. They have radius 0.055 H on planes 0.105 H from the median, against the barrel's 0.149 H half-width, so each domed top shows on the barrel's side.
5. **Recaptures.**
   - `drinkware`, `small-props` and `carried-props` failed with TS1472 on render's half-written `run.ts`, which render-perf rewrote by 18:48:48.
   - `vehicles` and `nature` hit `net::ERR_INSUFFICIENT_RESOURCES` (see Open requests).
   - 44 of the 69 subjects never started. Among them are `rest-dog`, `rest-horse`, `fracture-wall-breach` and `fracture-beer-bottle`, plus the motions `diversity` captures.
6. After cause A, **resend the dog's motions failures** to motion-core with the new values (dossier 19:16, last item).

## Open requests

To others:

- **motion-core** `ef510e83` (dossier 19:16): the horse failures in `legged-motion/move.test.ts`.
  - The tail's secondary overshoots `[-55, 55]`.
  - A flipped pastern, at 165.41.
  - The scapula runs 0.136° past its range.
  - The swing fold loses its world sole.
  - No answer had reached this thread by 19:45.
- **motion-core**: #5028's binders (#5059 propeller, the snake and fish chain binder, the `vegetationPose` axis; `entity-archetypes.md`), and the soft law's reading of the `cloth` and `cord` records (#4964, resent at 18:11). The producers are in `9260c27d05`.
- **motion-core and motion-everyday**: the goal-3 findings of 17:58 and 18:06 on motion-everyday's stills (dossier). They are theirs to act on.
- **render-perf** `0eba17f1` (dossier 19:24): the `vehicles` failure. Its 19:28 reading is that a module request of the shared `subjects.ts` page failed, and that machine load is a likely cause, though no run measured it. Its 19:29 ask was to name any recurrence with its console lines. **Recurrence, not yet sent to render-perf:**
  - `capture nature` started at 19:43:16 and printed `Draw page console: Failed to load resource: net::ERR_INSUFFICIENT_RESOURCES` twice. The stop killed it at 19:45, so whether it would have drawn is unknown.
  - `capture vehicles` (18:59:11–19:04:14) printed the same line once, then installed no draw function within 120 s.
  - Both are the same `subjects.ts` page under the same 18:38 round's load.

From others, all answered:

- tests-ci's #4959: `44b10489c0`.
- motion-combat's front sight and handcuffs: `6af73ef427` and `9260c27d05`. `c3ae0ed049` records the answer.
- scaffold-cli's goal-2 build config: `861656ddd0`. Its 19:43 wait on this role's lock ended at 19:45; the closed line is in `707f2bd2b4`.
- tests-ci's registry entries for cloth, cord and handcuffs: tests-ci's own `c7a14d41b8`.

## Issues

| Issue | State at 19:51 | Next step | Blockers |
| --- | --- | --- | --- |
| #4956 breakaway | OPEN. Seats in `82e197974d`, the wall in W1 `c72441cede` | Capture `fracture-wall-breach` | motion-combat owns the hit and the act |
| #4959 car openings | OPEN. `44b10489c0`, unpushed | Recapture `vehicles` and the car openings | None |
| #4964 cloth and cord | OPEN. `9260c27d05`, unpushed | Defect 2 (evidence) | motion-core's soft law |
| #3974 handcuffs | OPEN. `9260c27d05` | Recapture `carried-props` | None |
| #4949, #4951 long-gun sight | OPEN. `6af73ef427` | None on the archetype side | motion-combat aims with it |
| #5028 entity-law archetypes | OPEN. In the 18:38 stills, eight of the nine read correctly. The bee is a few pixels across | Capture `insect` in a fixed view (defect 4), then close | motion-core's three binders |
| #5045, #5051, #5052, #5055 | OPEN. W4 plus `531077da59`, failing | Defect 1 | motion-core's horse failures |
| #5050 skinned quadruped | OPEN. `531077da59` | Fix the horse's limb-tube seam, then read `rest-dog` and `rest-horse` | None; render's half is pushed |
| #5029, #5043, #5044, #5046–#5049, #5053, #5054 | OPEN until PR #5016 merges | None | None |
| #5031 polygon man (motion-core's) | OPEN | After it lands, recapture `gallery` and `bodies` | `polygon-man.md` |

## Warnings received and corrections

1. 11:24, auditor: Python on a scratch reader. After it, readers were TypeScript only.
2. 11:53, auditor: `sed -i`, a `cat >>` heredoc and `cat`/`sed -n` reads of repository files. After it, edits were made by Edit or Write and reads by Read, Grep or Glob.
3. 12:19, auditor: `wc -l` on the dossier, and polling the lock, the RAM and CI. After it, there was no polling.
4. 12:56, auditor: foreground diagnostic and profiling runs, a serial chain of runs, and a lock held through research. After it, heavy steps ran as one background batch.
5. 13:20, the lead's final warning: shell text tools over git and gh output, and scratch files left. After it, only git's and gh's own options were used, and the scratch was deleted at 13:21:27.
6. Self-disclosed (16:34–16:55): one `sed -n` on `prepareQuadrupedRidePose.ts`, its output discarded unread.
7. Self-disclosed (about 17:22): `ls .git/index.lock`. From then on, the lock was checked with `test ! -e`.
8. Auditor #93 (about 17:43): `tail -40` over `git diff --stat` at 17:37:20. Over git and gh output, only `grep`, `sed`, `cut` and `head` are allowed.
9. Auditor #99 (about 18:08): a message to motion-core `4e8b1d3a` at 18:04:37, after the lead had cancelled that thread. It was resent to `ef510e83` at 18:06.
10. Auditor #101 (about 18:31): single-file vitest runs between development steps (18:19:56 and 18:23:02, and a third that was stopped unread). After it, verification ran only as the one round of 18:38.

## Scratch material

- 13:21:27: the first instances deleted their scratch from their session folder: the dm_control dog source, readers, the range probe, Vitest reports, CPU profiles, a capture log and four task logs. `dog.xml` is `suite/dog.xml` of dm_control at `f71c077d23`.
- 19:52:47: this thread deleted its four background-task logs from its session's `tasks` folder (`bejaazqxy`, `b7es94h2u`, `borfjs1c5` and `bg0wu1g4b`). Every number they held is on these pages.
- No profile, log or probe of this role is in the checkout.

## Independent Codex review (2026-12-11 00:12 KST)

The starting PR revision was `ae98164673`. Its [archetypes test job](https://github.com/samchon/automovie/actions/runs/48534358018/job/149109669765) reported 24 failures. The [campaign capture](https://github.com/samchon/automovie/actions/runs/48534357956) displayed a green conclusion while its five drawing or verdict steps failed. The later [archetypes CI job](https://github.com/samchon/automovie/actions/runs/48563935252/job/149213421491) at `d68ac3ec7d` reported 3,369 passes and 24 failures before this worker's changes.

`d84b7ec8e8` isolates capture subjects at construction, uses the dm_control rest segments with the husky cohorts' external sizes, seats the limb skin collars inside the parent barrels, and fits shoulder flexion with the exact terminal orientation. It also moves the archetype refusal fields onto the shared `IAutoMovieArchetypeError`. That type adoption preserves the failure information. [#5116](https://github.com/samchon/automovie/issues/5116) still requires a separate admission pass that gathers independent errors across the creating producers. Drawing a band, selecting a catalogue entry and validating constructed sites currently fail at different operations, so a wrapper around the first thrown refusal would not collect the requested errors.

`3f5e19ddb7` accounts for sagittal floating-point errors and exercises the exact constrained shoulder on a two-link reference. The selected Vitest rounds ran 224 cases at 23:09 (188 passed), 224 at 23:19 (192 passed), and 225 at 23:44 (194 passed). The last round still had 31 failures across 9 of 37 files. The scope included the fitted armour, gauntlet, mail, bow and crossbow geometry, car suspension, equine breathing and rear harness and pack checked by their issue-specific files. The `earEquineExpressionPose` file was outside that selection. The package Evidence run traversed the registry and reached three active claims, with 8,570 general checklist omissions and no warnings. The shared local type watcher hung on Windows, so these local unit results do not establish build or type acceptance.

| Capture group | Observed result | Open check |
| --- | --- | --- |
| #5028, nine stock entity subjects | Reviewed one delivered sheet per subject. The insect fills hundreds of pixels across its wings and legs. The bird's raised wing no longer shows the previous coplanar hatch. The aircraft and helicopter show the alternate propeller and rotor angles. | Collision coverage and exact integrated rerenders, including the bird's walking effectors and the grass and shrub law bindings. |
| #4956, `fracture-wall-breach` and seats | Seven wall cells drawn. The 1.2-second cell shows the open masonry pattern. The intact backless bench is visible in the seats sheet. | The delivery wall camera hides some separated blocks behind the wall. The sequence needs a reverse view and full event frame coverage, and the production scenes need their own review. |
| #5029, #5050, resting animals | `rest-dog` refused carpus flexion −134.707° at a lower limit of −22.470°. `rest-horse` refused elbow flexion −105.009° at a lower limit of −91.800°. | Establish a supported fold under those clinical limits. The standing horse rendered, with a visible angular shoulder bulge. The coat's separate closed tubes still need a joined surface at their visible limb and neck transitions. |
| #5054, `vehicles` | The previously failing host drew one cell. The ship deck dwarfs the individual carriers in that overview. | Draw smaller vehicle groups and the deck at their own scales to read the wheels and body. |
| `tableware` | The full group rendered with the pendant elevated by its capture placement. | A side view focused on `set/light-pendant` is required to measure the floor clearance from the picture. |

The capture batch ended at 00:11:18 KST on December 11. Its software Chromium 151.0.7922.34 receipts remain in `packages/archetypes/media/capture/<subject>/record.json`. They record different `HEAD+changes` revisions as other workers contributed. The sender and receiver changed during the bird capture at 23:57:26 and 23:57:49 KST. These pictures support visual diagnosis on the recorded run. Final revision acceptance requires coherent recapture.

The remaining ordinary gait failures include the canine fore pastern at −43.285° against −15°, and walking or running quadruped shoulders selected outside their declared bounds after the root reach solve. The horse model's 45° scapular axis and −46.5° humerus yield 88.5° caudal included angle at rest. Equine anatomy describes 120–130° standing, and the sound trot group measured roughly 119–140° during stance. The measured skin landmarks and the coarse bar axes have different definitions. [Functional anatomy, p. 29](https://catalogimages.wiley.com/images/db/pdf/9781119276685.excerpt.pdf) · [Clayton et al., Fig. 7](https://doi.org/10.2460/ajvr.2000.61.191)

#5049 still has a distinct overlong trace failure. The live trace measures 1.2402549031 m at 0.5 s and 1.2467286703 m just before brake. The team currently declares its fixed length from nine pre-brake samples. An unsampled longer chord can bypass the catenary, and neither that sampling nor the single-horse recipe's one reference frame bounds its moving endpoints.

## Follow-up source review (2026-12-11 00:42 KST)

`f1d6e4f879` puts the stock bird's knee, hock and toe carrier poses on its own model, and `AutoMovieArchetypeBird.entity` adds the two sole effectors for walking. The bars take Johnston's 58.1 and 31.7 mm measurements at the middle of the stock length band. Its standing slopes are authored. Plant mass bands use dry aboveground mass. The daisy's per-shoot band estimates a representative shoot by dividing each matching specimen's biomass by its shoot count. The grass and shrub use the published plant measurements. Flight wing bindings and the plant factories keep their existing call shapes.

The shoulder fit now checks the crossings themselves and refines the closest admitted interval to representable precision. The source test includes a narrow closed interval. Spatial footholds outside the sagittal chart still need an anatomically feasible shoulder solve. The coat changes keep the collar's outer ring normal to its limb so the buried attachment does not flare. The torso and limb surfaces still meet as separate tubes.

The polygon ring resolver feeds both the draw surface and Human's canonical collision hulls. The vault uses the nominal FaceBase ratio at an authored brow section. The resolver currently receives one girth per bone, so the lower-thigh, knee and elbow tapes remain unavailable at this boundary. PR handover section 6 reserves F4 and F6 for the user's decision. Commit `f1d6e4f879` preserves the trapezius and bevel proposals. The candidate defers both. The narrow-bridge slow-motion benchmark overlapped a resolver edit at 00:37:02 KST and cannot prove the final shape.

The pinned narrow-bridge production declares the fitted chest cavity as 78% of the wearer's breadth. `createArmourProfile` treats `measure.chestBreadth` as the inner cavity and `fittedCostumeArmour` rejects that mismatch, as #5048 requires. The production's shape choice requires an author decision before it will reach the face and grip camera checks.

## Follow-up evidence (2026-12-11 01:29 KST)

`f4ac2eda26` addresses the compiler and lint diagnostics from [test-build 48586443985](https://github.com/samchon/automovie/actions/runs/48586443985/job/149294120609). The coat lookup now selects a fore limb before reading its scapula, the refusal tags use their declared types, and the terrain reader has one interface import. The correction passed `git diff --check`. Exact-revision type verification is pending. The gallery run began before the correction.

The dog's limb proportions in `d84b7ec8e8` use joint centres from one dm_control record. The retained external dimensions bound shoulder and hip height, girth, chest track, neck, snout and tail. The replaced limb proof used the patella as the stifle centre and split each foot's tape measurement into equal bars. The measurement protocol follows the outside patella and hock, the dorsal tail base, the accessory carpal bone and the undersides of the feet. Its limb lengths capture real differences among the Husky cohorts. The new control rig leaves those external tape lengths unmatched. The pet's projected neutral centre-line from the tail-base landmark to the stifle is about 25 cm while its surface tape mean is 30.51 cm. Matching the tape markers on the coat requires corresponding skin landmarks. [Huson et al., Table 1](https://doi.org/10.3390/genes16111355), [Sutter et al., Table 1](https://pmc.ncbi.nlm.nih.gov/articles/PMC2748280/#T1).

For #5049, the pair currently terminates traces at virtual points on the rigid vehicle. A fixed-pole turnout uses a splinter bar and swingletrees with distinct widths and heights. An equalizer can move the traction anchors while preserving a trace length, whereas the currently independent horse and vehicle paths can drive a chord past the selected length. [USEF carriage driving booklet, p. 18](https://www.usef.org/forms-pubs/f-yeKN7sYS0/cpd-exhibitors-booklet#page=20), [draft equalizer, Fig. 2](https://patents.google.com/patent/US2156883A/en).

The stock gallery bird at `z = -0.12` stopped at the left-foot stride-0 admission before evaluating any joint. Its producer's local rig is the same as the package pairing at the origin. The gait owner has the route's offset and exact refusal. The three-production cohort had completed before the compiler corrections. The user approved fitting the Knight production's cuirass cavity to its actual measured wearer.

## CI observations (2026-12-11 01:45 KST)

The [unit job at `067f9bbadd`](https://github.com/samchon/automovie/actions/runs/48586444349/job/149294120605) reported 3,437 archetypes tests passed and 34 failed across 11 files. Thirteen failures came from the capture catalogue, including eleven stock gait producers and two rests. Dog trot stopped at left humerus −64.0256° against −55.0184° at the first sample. The horse team trace reached 1.246729 m near brake against its independently observed 1.240255 m chord at 0.5 s. The two shoulder fixtures reached the expected turn but failed the closed angle assertion. Their geometric angle and declared range need one comparison in radians. The [capture run](https://github.com/samchon/automovie/actions/runs/48586443932) was cancelled.

The same unit job found an incorrect F3 unit expectation. A 0.13 m girth circle on the specimen's 0.205 m hip half-span gives an ellipse depth of 0.082439 m before applying the 0.085 m thigh cap. `b91bb01ca7` checks that depth and retains the 0.085 m witness on a separate deeper input, each at the original tolerance. Its focused runtime check is pending.

The physical shape reader treats the trunk collider as rigid, dropping its scale. The barrel reader used for footing and water clearance reads its current scaled section. The breathing layer also translates the physical withers as ordinary tack. Existing tests compare geometry and mass record identity, leaving these frame differences untested. The pose path of an actual fitted saddle or harness can rebuild its declared moving span cylinders in `prepareResolveArchetypeSpanParts`. That remaining #5055 allocation reaches rendering, contact frames and related spans.

## Scoped runtime and type observations (2026-12-11 02:23 KST)

The 01:57:38 baseline ran two suites on `c6233a6484` with the new test cases applied. Six tests passed and five failed. Both sagittal checks fell across their closed bound when converting to degrees, both mirrored spatial cases refused, and breathing moved the physical withers 4 mm.

`2bb6046d92` derives the spatial flexion crossings from the same support plane as the leg solve and compares the actual angle in radians. `819251ff50` separates the display ribcage from the collision trunk and places the rigid fittings with a shared expansion transform. The 01:59:53 local scope selection loaded these commits in Archetypes. It passed 266 tests and failed 33 across 53 files. The four shoulder solver cases and the fixed physical barrel/withers check passed. The new rendered coat and rigid fitting test failed. Stock gait and rest admission still failed, including the dog's first trot humerus at −64.026° with a −55.018° lower limit and the horse's ordinary ride humerus at 28.549° with a 17.507° upper limit. A separate canter refusal landed 0.00000000000005° beyond that same upper limit.

In the same scope selection, all four Engine tests, twelve Human canonical profile tests that exercise the shared solids and eight Polygon Man rendering tests passed. The Motion test fixture was already changing when the run began. Its observed results were 25 passed and two pigeon failures. Both course origins failed before joint evaluation at the left-foot stride-0 admission. The Motion correction `959ed4f283` expresses stance as 0.25 seconds on the 0.4-second stride.

Verification's single type-watch session 21189 completed at about 02:15:51 with no Archetypes diagnostics on its initial loaded source. It loaded before `d2bb290b17`, the scoped #5116 migration of the remaining Archetypes readers. That commit consumes canonical engine results for environment layout, terrain grading, model validation and articulation. The broader multi-parameter archetype creation admission remains open. The camera renders and the refreshed type result are pending.

## Draw observations (2026-12-11 02:43 KST)

The `visual-20261211-022750` software capture attempted nine catalogued subjects and drew seven, including the standing horse and the head/neck control. Both sternal rests failed. The dog's held fold refused at `leftForeCannon.flexion` −134.706855° with a lower bound of −22.469646°. The horse refused at `leftForeRadius.flexion` −105.009215° with a lower bound of −91.800000°. The `canonical-quadrupeds` sheet shows a rear wedge on the standing dog and a raised cylindrical shoulder collar on the horse.

The wall and bottle each drew fourteen native frames in each of two views from 0.9 through 1.333 s. The rear wall view shows separated masonry blocks and the hole across the wall. The bottle's side view shows its declared falling body fragment underneath the top. The tableware scene drew three views. Its all-object side includes the floor, while the pendant's close side omits that height reference. The mounted-scene test measures 0.622 m clearance at the authentic cord and shade dimensions.

The measured 1.25 m orthographic width made the insect unreadable in the initial three-view record. Renderer commit `a154b64f23` removed the fixed half-metre bound for a nondegenerate subject. The repeated `visual-20261211-024203` record drew all three requested views at 960 pixels. The side width was 0.01759566794 m and the eye was 0.02593911986 m from the same focus. Its side cell exposes the wings and legs. The film and perspective frame digests match their earlier controls exactly. Both records are retained. The controller released the slot at 02:43:42, after the complete insect record and before the bird capture completed.

### Rig causes under review

A display-only ribcage needs no solid. The current terrain verifier requires every unskinned mesh to map to a convex cell. Reading the prepared footing path identifies a separate refusal before it reaches the displayed soles. A flared nostril retains its collision primitive. The floor query currently checks its display scale against the rigid part requirement. The existing breathing test first fails on `leather-left--1-7`, a span between two endpoints. The assertion applies the rigid tack origin to that span's reposed frame.

The ±11.65° reach setting comes from halving a 23.3° observed excursion for one Mini Shetland pony on a treadmill. The study used two walking and nine trotting strides from the same animal, so the observation supplies an equine gait reference at those speeds. The canine study identified substantial scapular contribution to stride length in healthy Beagles and observed non-sagittal shoulder movement. The next shoulder check will use the available clinical bounds for each model. [Wagner et al.](https://pubmed.ncbi.nlm.nih.gov/42448007/) [Andrada et al.](https://pubmed.ncbi.nlm.nih.gov/28650238/)

## Static controls independently reopened on 2026-12-11

The last records of the software draw round `visual-20261211-034329` were written from 03:45:13 through 03:57:50 KST. The round drew all 17 requested cells across 12 subjects. All 17 stored image digests matched. Their recorded revisions were `7bb20ce4f6` for bird, fish and snake, `efe79a4994` for aircraft, helicopter and the three plants, `cbce29de8b` for armour and seats, and `5f2c48e536` for vehicles and deck. All 12 sheets and the earlier 3-cell insect record were reopened in the successor's review.

- The raised bird's shoulder and hand plates show no coplanar hatching in either view. The bent snake's junctions and curled fish's segmented silhouette stay joined. The aircraft's prop and both of the helicopter's rotor controls show their alternate angles.
- The flower stem, five grass culms and shrub crown show the declared bent poses. The side insect cell resolves the antenna, near legs, abdomen and thin wing edges. The wider view shows both rows of legs. Its perspective focus still includes part of the second insect.
- The seats sheet shows the backless bench and its separate neighbors. The side sedan resolves the wheels and hub spokes. The deck sheet resolves the rail rows independently of the vehicle layout.
- The armour sheet shows the torso-only mail and the gauntlet cuff. Its neighboring stock pieces occlude the smaller hand segments. It establishes an unfitted stock control, while the finger and thumb articulation needs a posed wearer view.

These are static model and articulation controls. The records have no placed-scene collision coverage. The active check connects the same subjects to the renderer's standard collision observer, which recognizes rest contacts on articulated assemblies.

The Motion round started on December 11 at 04:13:07 KST also recorded `entityArchetypePairing.test.ts` passing. Its eight cases drive the actual stock forms for bird, snake, fish, plane, helicopter, bee, flower, grass and shrub through their law bindings. The checked pairings establish link compatibility. Placed clearance needs each stock collision capture's own verdict.

The equid footing regression was run on the unrepaired source at `edc318bad1` on December 11 at 04:06:26 KST. It reproduced the stock horse refusal `Footing needs transformed rigid parts with matching solids` while preparing the display ribcage as if it were a physical part. The held rest fold and moving capture limitations above remain outcome checks.

The hosted `26aeab214a` [unit job](https://github.com/samchon/automovie/actions/runs/48618304059/job/149409279555) finished with 34 archetype failures across 13 files and 3,437 passes. It reproduced the display ribcage admission, dog carpus and horse radius rest bounds, dog fore pastern and multiple species' fore humerus failures, the rigid-origin expectation on saddle span `leather-left--1-7`, and the overlong team trace. The checked trace polyline was 1.2467286703 m against its 1.2402549031 m reference at 8.3458333333 s. The integration step completed on that hosted revision.

The hosted `e0aea4a83e` [unit job](https://github.com/samchon/automovie/actions/runs/48641455040/job/149491819164) reported 3,438 Archetypes passes and 34 failures. All seven aggregate armour construction cases passed, as did the new collision coverage test for the displayed bird pair. The revision predates the footing repair and still reproduces the missing display joint in the ford, terrain and flight entry points.

The straight branch already shows the distance between the trace endpoints. An arc through those same endpoints must be at least that long. The minimum change needed to hold the reference length at 8.3458333333 s is about 6.474 mm along the line between the attachment sites.

The selected local run on December 11, 04:41:09–04:41:54 KST, measured base `fe6d4f36bc` and unchanged owned source fingerprint `612e2f567e5bfa2df76ac9037a1319203a3cea42` across 64 suites. The unit runner reported 296 pass and 34 fail. The aggregate armour construction, worker-serializable errors, Bird capture collision coverage, prepared and generic flared nostrils, and actual flexible saddle span passed. The invalid model placement control exposed the parent-scale behavior of rigid composition. Three live recumbency and blend suites also stopped at an unbound display joint. The strict asymmetric shoulder test reproduced the symmetric fore reach limit.

The next local run, December 11, 05:42:02–05:45:12 KST, measured base `b195c08233` and unchanged owned fingerprint `f31fe9bc02c554cd6e0127b3577c98662ae228f8`. The runner reported 320 pass and 32 fail across 68 suites. Foaling, nursing, equine blending and the prepared and generic footing controls passed. The published and pre-metadata forms in this footing round both carry a separate display joint. Commit `6edb1f5018` records the verified footing code. The earlier trunk-bound coat from `ae98164673` still needs its own compatibility control.

The same round's asymmetric shoulder fixture passed. Its experimental stock routing changed the ox's fore-humerus reading from −67.113267° to −74.999975° against a lower bound of −65.992755°. Dog, camel and deer gait refusals remained. The seven experimental shoulder files were restored before the next source snapshot. The standing footprint and clinical checks retain their recorded limits.

The gait literature supports separating footprint position from loaded foot attitude. Ellis, Rankin and Hutchinson recorded 149 crouch-to-stand trials in greyhounds and selected symmetric trials without steps. The hind support shifted from plantigrade toward digitigrade as pressure moved forward. The stock dog's fore-carpus refusal and the horse's resting shoulder height still require proof on their own geometry. [Ellis et al., Fig. 1 and Fig. S4](https://doi.org/10.3389/fbioe.2018.00162)

The horse clip also holds each terminal cap at its source standing footprint for the entire rest cycle. Video observations identify foreleg extension followed by an intermediate seated phase and hindleg extension. The six-frame natural sequence shows that transfer independently. The trained canine sphinx has its own described alignment and modest shoulder and elbow flexion. These references distinguish the two stock poses without changing their admitted joint limits. [Kjellberg et al.](https://doi.org/10.1016/j.applanim.2022.105715) [Table 1 in the SLU archive](https://pub.epsilon.slu.se/29563/1/kjellberg-l-20221111.pdf#page=123) [World Horse Welfare, p. 27](https://storage.googleapis.com/stateless-whwwp-screenbeetle-c/2019/09/e216fe81-world-horse-welfare-2008-dossier-1.pdf#page=27) [Farr et al., Fig. 3](https://doi.org/10.3389/fvets.2020.00470)

### Construction validation coverage

A TypeScript syntax inventory of immediate package topics found 403 public `create` owners with authored parameters and 406 declarations including overloads. The aggregate armour owner is the only one returning the shared validation type in this round. Its catalogue-owned figures, applicable bands and wearer fields enter the same independent-error result. Direct costume producers still return a model for mounted-scene callers, and attachment assembly still compares the piece's admitted measurements with the actual wearer. The Knight error at `fittedCostumeArmour` occurs at that latter boundary. These paths retain separate closure criteria for [#5116](https://github.com/samchon/automovie/issues/5116).

The hosted `e0aea4a83e` [type job](https://github.com/samchon/automovie/actions/runs/48641454902/job/149491818979) reported one missing id in a Motion fixture. It carried both seed provenance fixture corrections from `b4ad31db99` and reported no Archetypes errors.

The hosted `317c6e0cec` [type job](https://github.com/samchon/automovie/actions/runs/48656308132/job/149544943591) reported 15 diagnostics in five files, all in Gallery, Engine and Motions. This revision carries the typed tail reader. The newer trunk-bound coat and stock trace tessellation changes still need the declared type watch or their own hosted type build.

## Stock shape and support round on December 11 at 06:52:59–07:06:14 KST

Local controller 59494 began on `b0125bdce771`. Its eight Archetypes draft paths retained fingerprint `932a3be67cb8cc7283f7de8fe02bd5415a7ebeeb`. Route commit `5481dfd67f` recorded files already loaded at the start. The controller's live-HEAD fingerprint changed when that commit landed. Recomputing against the fixed starting tree at the finish reproduced the original linked source fingerprint `fa5f977ec9b06558276ffe0b3f4d3135d032f4f3`. The selected Vitest invocation reported 145 passes and 20 failures across 21 files. The previous trunk-bound coat control and the catenary tessellation controls passed, along with all five tail checks using the typed preparation at `7f67e80a90` and its reader at `bfd6091b6e`. The same-name ribcage requires a separate negative control.

An in-memory diagnostic held the original footholds and limits. The displayed dog trot, ox walk, camel walk and deer walk each admitted at least one body height within the existing geometric root interval at the first sample. The nominal choice was the upper edge in all four. The closest accepted sampled height differed from that edge by about 1.70 mm for dog, 1.63 mm for ox, 5.35 mm for camel and 2.04 mm for deer. These are onset witnesses. The fixed-footprint rest diagnostic found no admissible fore limb on its two-degree distal-angle grid for either the dog or the horse at the authored belly height and pitch. The original fixture continued to refuse their fore cannon and fore radius, respectively. A new rest route must establish its full lowering, hold and rise with the declared ranges and floor contact.

The trace tessellation preserved the specified slack lengths within its one-millimetre budget in the selected horizontal and vertical controls. The actual team still exceeded the expected length when the physical chord grew. At 10.1708333333 s, `trace-0-left` measured 1.2598400341 m against the 1.2402549031 m at 0.5 s, a 19.585 mm difference. The horse endpoint rose over the sampled straight with its longitudinal separation from the vehicle endpoint unchanged. The unchanged 2 mm team test continues to require a feasible attachment trajectory.

The software capture round `visual-20261211-065306` drew all 16 cells for aircraft, bird, fish, flower, grass, helicopter, insect, shrub and snake. All nine contact sheets were opened and all 16 recorded PNG SHA-256 digests matched. Each record contains a placed collision packet. The insect packet has eight required unsupported rows for the translucent fore and hind wings in its two displayed variants. The other eight packets report zero findings and zero unresolved required rows. Their two members each carry a rigid-assembly exclusion. The capture currently builds the posed parts before binding their collision rest transforms, which hides relative movement inside the articulated member. A witness must bind the neutral geometry, apply the same part transforms the camera displays, and check the actual assembly groups and wing collision coverage.

The sole local test type watch in controller 25495 began at 07:10:50.8528043 KST on `949139ef16`, with the same eight Archetypes files from the stock round and a wider runtime source delta `f54827a3947d13002975bb8e7d858c5e67ba29062f99ced5f9c9cb9b18db9494`. At 07:21 KST the watch reported three distinct Motion Step diagnostics and one Engine lint diagnostic. Its diagnostic list contains zero Archetypes items. Verification ended that watch after it emitted the diagnostics at 07:25:30.1106522 KST. The selected Gallery run admitted the dog sit and stand scenes. The distinct horse-cart, cavalry and street-carriage samples still refused their strict sole fits.

### Canine rump geometry

On December 11 at 07:16 KST, an independent calculation from the published cohort inputs reproduced the shape behind the standing dog's hip in `visual-20261211-022750`. The pet band's rear trunk plane is 71.662 mm ahead of its measured point of buttock. `rigQuadrupedBodyArchetype` adds the barrel's 117.406 mm transverse half-depth to that point, placing the hindquarters' centre 45.744 mm forward of the rear trunk plane. The resulting first skin run doubles back into that plane at 136.650°. Its normal mitre stretches the affected section by a factor of 2.708. The show and sled cohorts repeat the forward offsets at 37.677 and 37.433 mm. The source dog has separate pelvis contact capsules with 50 mm radii and uses a different ellipsoid for its trunk. The croup requires its own longitudinal reach, with the cover and its collision shape checked together against the measured rear landmark. [Reference dog's geometry](https://github.com/google-deepmind/dm_control/blob/f71c077d23c3072c484cd6f6077834841d91fac8/dm_control/suite/dog.xml)


## Independent review on 2026-12-11 11:23:13 KST

The selected Archetypes baseline at local base `d6edf9b51f` passed 136 tests and failed 32 across 19 files. The hosted job on `317c6e0cec` also failed 32 Archetypes tests. The two results contain the same clinical forelimb and recumbency refusals. [Hosted unit job](https://github.com/samchon/automovie/actions/runs/48656307974/job/149544940375)

The bird regression at 10:57:24 KST reproduced the rigid grouping error before `d47532c89a`. The raised bird had only one rest assembly, so no group detected parts that moved relative to each other. The one-file result establishes the defect. The command overlapped a human-motion run, so its elapsed time supplies no performance evidence.

The front shrub in `visual-20261211-065306` has a dark serrated join between its independently hinged convex sectors. Its prior packet grouped both complete specimens as rigid assemblies. The image shows a discontinuity at the sector boundary. A fresh capture must distinguish a gap from face exposure and measure relative collisions. The standing canine image in `visual-20261211-022750` independently shows the rear skin doubling back into the wedge described above.

The carry and carry-sweep refusals in capture `48656308023` came from all three carton dimensions in one test fixture. `c10f5c73f1` replaces the earlier search-result citation with the two manufacturer specifications. The minimum dimensions remain 0.415925 m wide and 0.320675 m high and deep. The fixture and its captures belong to the human-motion owner. [Capture job](https://github.com/samchon/automovie/actions/runs/48656308023) · [Small carton](https://www.uhaul.com/MovingSupplies/Boxes/Standard-Sized-Moving-Boxes/Small-Moving-Box/?id=3245) · [Large carton](https://www.uhaul.com/MovingSupplies/Boxes/Standard-Sized-Moving-Boxes/Large-Moving-Box/?id=2753)

The exact checks for neutral collision binding `d47532c89a`, catenary tessellation `ad39147acb`, shoulder-limit selection `f13ea521c9` and remaining legged result test readers `dc6c3d451d` are pending. Feasible trace tessellation still leaves the team endpoint-placement problem open. Fixed-footprint recumbency still requires a pose or support sequence that admits the clinical bounds. The common result contract covers the armour constructor and the three legged entry points. Other archetype producers and worn-piece assembly retain fail-fast errors.
