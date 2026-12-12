# Archetype findings

Owner: `motion-visual`. Findings in `packages/archetypes/**`, each with what was inspected, what was wrong, what changed and how it was verified.

## Quadruped head tack rode the neck (fixed, `c5ce96788f`, pushed 2026-12-09)

- Issue: #5029, retro-filed 2026-12-09 after audit round 5 found the commit untraced.
- Type-check follow-up: `c5ce96788f` was committed before the type watch completed and carried TS17113 at `prepareEquineExpressionPose.ts:61` (`own ?? carriage.parts[place]!`). The carriage leaves exactly the bone parts without a carrier, and `own` is found for exactly those parts. The fix states that invariant as a `RangeError` refusal instead of a non-null assertion. The two pose suites pass (7 tests, 2026-12-09 22:57). Committed as `199dbcba28` with `Close #5029` at 23:12, on the vitest evidence: the supervisor ordered it (audit round 7) because the restarted type watch had not completed a pass and test-build was red on every head. CI confirmed it: test-build run 48325030266 passed on `0db8043b51`, which contains it. The type watch had not completed a pass since its 23:08 restart.

- Inspected: `src/executable/internal/archetypeCaptureRest.ts`, the dog and horse rest capture subject, during the hardcoding audit the user ordered.
- Wrong: the subject overrode the carriers `ofQuadrupedCarriage` returned, binding the parts whose id was `leftEar` or `rightEar` to `head` by name. The cause was in the owner: `ofQuadrupedCarriage` bound every nodding accessory to `neck`, so wherever the head turns on the neck (the rest's fold, an expression, canine attention) ears, horns, antlers and a bridle stayed on the neck. The expression pose (`prepareEquineExpressionPose`) carried the opposite rule, every nodding part on `head`, so a dog's collar and lead turned with its head under attention.
- Changed: `AutoMovieArchetypeQuadruped.ISpecies.headed` names the nodding parts the head carries (equids: `EquineHeaded`, all of `EquineNodding` but the neck; dog and cat: ears; ox: ears and horns; deer: antlers; camel: none). The carriage binds them to `head`, other nodding parts to `neck`, and refuses a headed id that is not nodding. The expression pose reads the carriage; the entity builder keeps both head- and neck-carried tack on the head link; the capture subject's ear patch is gone.
- Verified: unit suites `ofQuadrupedCarriage`, `prepareEquineExpressionPose`, `preparePoseEquineExpressionPose`, `bodiesQuadrupedEntityArchetype`, `layerCanineAttentionArchetype`, `layerEquineExpressionArchetype` pass locally (one run, 2026-12-09 22:41). `campaign-capture` 48370042192 (`983fa57fc1`) drew the `rest-dog` and `rest-horse` stills (§ Rest stills below); no capture subject draws a canine-attention take.

## No backless bench (added, `82e197974d`, pushed 2026-12-09)

- Inspected: `AutoMovieArchetypeSeat` on request for #4984 (motion-everyday).
- Wrong: the bench kind always carried ADA 903.4's 455 mm back, so a production needing a backless bench hand-built a model.
- Changed: the `backlessBench` kind, sharing one band table with `bench` minus the back; one to four places; `seat` and `lie`, no `back` or `grip`.
- Verified: `createSeat.test.ts` passes locally (same run). Stills: the `archetypes` capture subject `seats` draws every kind; `campaign-capture` 48434399085 (`1a50d7719b`, started 2026-12-10 08:51 KST) drew it (its "Draw the rest animals, seats and entity archetypes" step passed), and its artifacts upload after the verdicts. Round 3's `campaign-capture` 48370042192 had already drawn it: its one fitted three-quarter view spans all eight kinds laid on a diagonal, so each seat is about 50 px tall and no part can be judged (the office chair's dark bars read as neither arms nor base). The CI workflow passes no views; motion-visual recaptures it locally with `--views "three-quarter@focus=set/seat-<kind>;right@ortho@focus=set/seat-<kind>"` per kind.

## Seats did not break (added, `82e197974d`)

- Inspected: #4956 breakaway's prop side. Doors (hinged), windows (`fractureEnergy`) and beer bottles already declared fracture sets; the chair broken over a back did not.
- Changed: a legged seat takes an optional `fractureEnergy`, in joules; each leg, the back, each arm and a bar stool's footrest break off as fragments with their contacts, the seat stays. Office chair and sofa refuse it; a non-finite or non-positive value refuses.
- Verified: `createSeat.test.ts` asserts no break below the energy, the fragment ids and the remaining seat at it, and every refusal.

## Van and pickup bonnet (already present, no change)

- #4959 asked for a bonnet affordance on the van and pickup. `shellCarBody` emits the `bonnet` hinge and `bonnet-lid` for every car class through the shared `bonnetSwing` band; `shellCarBody.test.ts` covers the pickup.

## Rest stills from `campaign-capture` 48370042192 (`983fa57fc1`)

- `rest-horse`: the tail is one rigid bar held level behind the lying horse (#5052), and the limb bars are flat-ended with steps at the joints.
- `rest-dog`: the rump rises as a ball above the back with the tail leaving its top, the hind legs stand mid-body, and the head sits on the barrel's front with no neck showing. These need side views before a cause is named.

## Dog proportions from a measured skeleton (#5055, committed unverified as W3 of `motion-visual-handover.md`)

- Inspected: the `rest-dog` still of 48370042192 and `buildDogBody.ts`, which turns Sutter et al. 2008's tape measures (Mamm Genome 19:713, PMC2748280) into the shared quadruped bars.
- Wrong, by cause: (1) the rump domed above the back with the tail leaving its top, because the hip joint sat at the tail-base height measured on the coat, and the quarters' sphere is centred on the hip; (2) no neck showed, because the neck root sat at the withers (0) and the poll rose only by the neck's radius; (3) the head was thin, its radius half the eye spacing; (4) the stifle and hock came from limb lengths read as joint-to-joint, while Sutter's hind tapes run from the patella to the dorsal tail base and from the hock to the patella.
- Source: the dm_control dog (Apache-2.0, commit `f71c077d23`): its skeleton `suite/dog.xml` and its world-placed skin `dog_assets/SKINbody.stl` (the `dog_skin.msh` skin is in another frame and is unused). Landmarks were measured on them with a TypeScript reader outside the checkout, scaled by the withers height (0.5726 m): hip 0.1304 below and 0.046 behind the tail base, buttock 0.1259 behind the hip, shoulder 0.131 ahead of the withers, neck root 0.0809 below the back, poll 0.258 above it and 0.1453 ahead of the shoulder, stop 0.1493 ahead of the poll, nose 0.0456 below the stop, head radius 0.0789.
- Changed: `DOG_SKELETON_SITES` carries those shares; `buildDogBody` places the patella from the tape triangle, the femur from the hip to it, the tibia to the hock, the trunk and buttock from the sites, the neck root, poll, nose and head radius from them, and the tail's dock at the hip's drop.
- Kept as known proxies, to recheck on the recapture: the round barrel uses the chest girth, so the croup rises about 3.3 cm; the fore stack keeps the shoulder near the withers' height.
- Verified: `buildDogBody.test.ts` passed in the 12:18 round (§ Verification round of 12:18). No recapture yet.

## Horse limb steps (#5055, committed unverified in W4)

- Wrong: the `rest-horse` limb bars were flat-ended cylinders of different radii, so each joint showed a step.
- Changed: `layQuadrupedBodyArchetype` lays every limb bar above the digit as a capsule (`round`). The pastern keeps its flat sole on the ground.
- Open: a capsule's cap reaches one radius past the bar's end, and the rest's support height does not count it. The lying horse's tibia sinks 17–19 mm into the floor (§ Verification round of 12:18).

## Tail as a caudal chain (#5052, committed unverified in W4)

- Wrong: the `rest-horse` tail was one rigid bar, and a tail turn was applied whole at the dock, past the 55° per-joint caudal limit (`QUADRUPED_CAUDAL_LIMIT`).
- Changed: the tail is three caudal bars (`tail`, `tailMiddle`, `tailTip`), each a capsule so a curled joint stays closed (flat cylinders would open a wedge at each joint, as the polygon man's F6 does); `curlQuadrupedTail` shares a whole turn equally among them (each bar's rotation a third of it along the turn's own axis, so the last bar takes the whole turn), and the body pose, the expression channel and the pose planner all curl it that way; the follow-through (`followQuadrupedTail`) and the carried tail (`prepareCarryQuadrupedTail`) already read the chain.

## Breaching wall (#4956, committed unverified as W1)

- Inspected: #4956's breakaway, prop side; doors, windows, bottles and legged seats already broke, a wall did not.
- Changed: `AutoMovieArchetypeWall` takes an optional `breach` rectangle on its face with its `fractureEnergy`. A breaking wall is laid in half-bond courses of the ASTM C90 module (16 by 8 in, joint included); every block whose centre lies inside the breach is its own fragment set, the rest of each breached course one bar on each side, and each run of whole courses one slab. A breach without its calibration, a calibration without a breach, a non-positive calibration, a breach off the face and one holding no block's centre refuse.
- Stills: the capture subject `fracture-wall-breach` draws it intact, then its remainder and blocks in free flight.
- Verified: `createWallArchetype.test.ts` passed in the 12:18 round. No still exists; the 12:57 batch was stopped before it reached this subject.

## Face bones and anatomical joint limits (#5045, #5051, committed unverified in W4)

- #5045:
  - Wrong: the ears, jaw and lip were head parts turned about world-frame pivots (`aboutEquineExpressionPose`, `startEquineExpressionPose`).
  - Changed: they are bones parented to `head`, as dm_control's mandible is a body under the skull.
  - The skeleton now has 29 bones. A face bone the species does not lay has an undefined frame.
- #5051, the rule: every bar's joint publishes anatomical bounds (`prepareQuadrupedJointLimit`).
- #5051, the axes:
  - Twist runs along the bar's local +Y.
  - Flexion turns about the model's lateral +X, made square to the bar. Positive flexion swings the far end backward.
  - Abduction is the cross product of flexion and twist.
- #5051, the sources:
  - A dm_control dog range maps to the anatomical axis nearest its own axis at rest, with that projection's sign, and its range is multiplied by the joint count.
  - An equid's six distal joints take flexion from the clinical included angles (`readEquineJointLimits`: the retained cohorts' envelope at ±2 SD).
  - The conversion goes through `back`, the included angle the rest's bars make behind the joint. A joint flexing on the caudal side gets `circle(back − extension, back − flexion)`; one flexing on the cranial side gets `circle(flexion − (360 − back), extension − (360 − back))`.
- #5051, enforcement:
  - The engine's `prepareAdmitArticulatedRotation` throws `Articulated <bone>.<axis> violates its declared range` for any pose outside them.
  - `QuadrupedPoseAngles` turns each bar by the minimal swing (`rotationBetween`) from its carried rest to its goal direction, decomposed onto those axes.

## Verification round of 12:18 (2026-12-10)

The round ran on the uncommitted tree at 12:18:41–12:23:29:

```
pnpm --filter @automovie/archetypes exec vitest run src/animals src/architecture src/executable src/internal/articulated-placement src/internal/equine- src/internal/quadruped- src/internal/mounted-fixtures src/internal/physical-properties src/internal/sport-implements/createThrowingCircle src/internal/track-apparatus/createStartingGate
```

It covered 389 files and 1,296 tests and took 287 s, 91 % of it transform. 18 files failed, with 24 failing tests; three of those files failed at load.

| File | Failing tests | Cause |
| --- | --- | --- |
| `AutoMovieArchetypeEquineFord.test.ts` | load | Ride refusal: `rightForeRadius.flexion` at 6.67 s |
| `layerEquineSpanishWalkArchetype.test.ts` | load | Ride refusal: `leftForeHumerus.flexion` at 1.136 s |
| `prepareLandingsEquineSpanishWalk.test.ts` | load | Ride refusal: `leftForeHumerus.flexion` at 1.163 s |
| `rideQuadruped.test.ts` | 2 | Ride ranges |
| `createEquineTeamArchetype.test.ts` | 1 | Ride ranges |
| `layerEquineLungeLine.test.ts` | 2 | Ride ranges |
| `planEquineFlight.test.ts` | 1 | The flight's femur and tibia flexion |
| `layerCanineAttentionArchetype.test.ts` | 2 | The dog's ranges |
| `foalingEquineFoalArchetype.test.ts`, `nursedEquineFoalArchetype.test.ts` | 1 each | Ranges |
| `planQuadrupedRestArchetype.test.ts` | 2 | Rest fold ranges |
| `afterEquineFallArchetype.test.ts`, `afterEquineLibertyArchetype.test.ts` | 1 each | Rest fold ranges, then the rest tibia 17–19 mm into the floor |
| `archetypeQuadrupedMarks.test.ts` | 4 (rest-dog and rest-horse, soles and folds) | Rest fold ranges. For rest-horse, also `bar()` at `archetypeQuadrupedMarks.ts:271` refusing a box ear plate, and the tibia in the floor |
| `archetypeCaptureCatalog.test.ts` | 1 | `head.flexion` 20.0 outside [-30, 15] in a capture subject |
| `prepareOfQuadrupedSkeletonArchetype.test.ts` | 1 | A stale expectation, "left hip [-20, 20]" |
| `betweenQuadrupedRigDelta.test.ts` | 2 | The fixture builds 23 frames with the head at index 8; the skeleton has 29 |
| `liftedEquineLibertyRows.test.ts` | 2 | A clear tail turns 48.55° where 0 is expected, and the tip-height identity fails. The cause is open: the test reads the tail as one rod, while the chain has three bars and a capsule tip |

### The diagnostic of 12:29

The diagnostic ran at 12:29:15–12:38:29 and recorded each range violation instead of throwing it. It used a Vitest config outside the checkout: `--config <file> --root packages/archetypes`, with `globals: true`. Vitest 5.1.2 has no `--setupFiles` flag. The config's setup file `vi.mock`s `packages/engine/src/internal/articulated-rig/prepareAdmitArticulatedRotation.ts` by its absolute path, appending `{file, test, bone, axis, value, min, max, count}` to a JSONL file.

Run over the 18 files without the throw, 49 tests passed and 9 failed. The 9 are the non-range causes in the table above.

The recorded violations, in degrees:

| Bone and axis | Declared range | Values seen | Where |
| --- | --- | --- | --- |
| `head.flexion` | [-30, 15] | 20.0 | Capture catalog |
| Fore cannon flexion | dog [-10, 110]; horse [-10.3, 159.2] | -168.2 to -159.7 | Lying folds: a wrap of +192 to +200, the carpus over-flexed, its palmar angle about -12 to -20 |
| Left and right fore humerus flexion | dm [-40, 60] | -92.6 to -44 | Rides |
| Fore pastern flexion | dm [-15, 100]; horse [-15.8, 107.6] | -141.9 to -34.2 | Stance hyperextension (palmar angle 246.6 against a greatest 228.4) and swing over-flexion wraps |
| Fore radius flexion | horse [-91.8, 15.1]; dog [-100, 30] | -105 to 46.5 | Rides |
| Hind cannon flexion | dog [-100, 20]; horse [-119, 24] | +74.3 to +127.5 | Lying folds: the hock hyperextended |
| Hind femur flexion | [-130, 60] | 63 to 72.2 | Rides, flight, lunge |
| Hind pastern flexion | dm [-15, 70]; horse [-8.7, 137.3] | -175 to 71.3 | Rides |
| Hind tibia flexion | horse [-44.4, 65.5] | 80.5 (flight); dog -20.9 | Flight |

For scale, the horse's rest palmar angle at the fore fetlock is 212.6°, inside its range [105.0, 228.4]. That range comes from the fetlock studies' 120.4 ± 7.7 / 218.2 ± 5.1 and 120 ± 4 / 210 ± 6.

### Causes

1. **dm_control ranges sit about the wrong zero.** They are offsets from dm's zero pose, but the rig applies them about its own rest. The dog's fore limb stands vertical at rest, and the horse's shoulder, hip and head use the dog's dm offsets. The fix converts each dm range through dm's zero-pose included angle (`dog.xml`), as the clinical ranges are converted. Each limb body's `pos` relative to its parent, in metres:

   | Body | `pos` |
   | --- | --- |
   | `upper_leg_L` | (-0.018108, 0.047237, -0.012597) |
   | `lower_leg_L` | (-0.023037, 0.0311, -0.16702) |
   | `foot_L` | (-0.17914, -0.0056423, -0.13824) |
   | `foot_anchor_L` | (-0.015043, 0.0081311, -0.11993) |
   | `scapula_L` | (0.08, 0.02, 0.14) |
   | `upper_arm_L` | (0.075, 0.033, -0.13) |
   | `lower_arm_L` | (-0.05, 0.015, -0.145) |
   | `hand_anchor_L` | (0.003, -0.015, -0.19) |
   | `finger_L` | (0.02, 0, -0.06) |

2. **The gait's limb solve leaves the stance pastern hyperextended and over-flexes it in swing.** Recheck after cause 1, since the pastern's dm range has the same zero problem.
3. **The authored fixed-footprint rest folds are anatomically wrong.** They over-flex the carpus, and the hind fold (bar angles -95° and -105° from down toward +Z) lays the cannon back and up, where a lying animal lays it forward, about +90°. The folds need re-authoring, and the planner should refuse an out-of-range fold at prepare.
4. **The femur now slopes.** With the dm sites, the dog femur slopes about 52° from vertical. dm's `up` axis now maps to abduction [-20, 20], and dm's `forward` axis to twist: left [-30, 90], right [-90, 30]. The nearest-axis mapping is right, and the test's expectation is stale.

## Verification round of 15:58 (2026-12-10)

The round ran on the uncommitted tree, which moves each dm range from the dog's zero pose to the rig's rest (cause 1 above). Its slot line is in `machine-lock.md` (15:46-16:04).

- Archetypes vitest over the affected folders, 15:58:06-16:00:09: 446 files, 14 failed with 17 of 1,567 tests.
- Motions vitest over the 10 quadruped-consuming files, 16:00:10-16:04:06: 5 failed with 12 of 34 tests.
- Archetypes evidence, 15:54:32-15:55:40, did not run. The machine was not offline: curl reaches the pinned tree-sitter parser's URL, but Node's fetch trusts only its bundled CA list, not the Windows store, so the download failed (scaffold-cli, 16:25). Evidence needs `NODE_OPTIONS=--use-system-ca` on this machine.
- CI `test-run` 48485366953 on the pushed 8f263bb624, which holds W4 with the ranges about the rest, fails the same suites. In archetypes it fails 24 tests; in motions, legged `move` (7), `sit`, `prepareShakes` (4), `prepareLeggedImprint` (load), the entity verdicts and `prepareMountHang` (2). The tree clears seven of the archetypes failures: the tail rows, both foal tests, the skeleton expectation, the rig-delta fixture and one lunge case.
- CI `test-run` 48502173603 on the pushed 746af2276d fails the same 24 archetypes tests in 18 files, the capture catalog's evaluation among them. None of the fixes below is on that head.

Every failure but `prepareMountHang`'s is a declared joint range. The engine's message names neither the value nor the range (request to motion-core, dossier line of 16:09). The values below are the 12:29 diagnostic's, which are joint angles from the rig's rest and so do not depend on where a range sits. The rest angles come from the stance pitches (`HORSE_STANCE`, `*_BODY_CONSTRUCTION`), in degrees from down toward the front, and `QUADRUPED_SCAPULA_SLOPE` (45°).

| Failure | Joint | Cause |
| --- | --- | --- |
| Capture catalog, led camel | camel `leftHindCannon` at its neutral read | 1 |
| `planQuadrupedRestArchetype` (6), marks, fall, liberty | dog and horse `leftForeRadius` in the authored fold | 2 |
| `rideQuadruped` (2), team, lunge, Spanish walk (2 at load) | horse fore humerus in the trot and walk | 3 |
| Ford | horse fore radius | 3 |
| Flight | horse `leftHindTibia` at the take-off | 3 |
| Canine attention (2), legged and quadruped `sit` | dog fore pastern | 4 |
| Legged `move` (7), entity verdicts | trot scapula, fore humerus and radius, both pasterns | 3, 4 (motion-core's planners) |

Causes:

1. **A moved range can exclude the species' own rest.** The camel's hock stands at -20° (tibia 20° back, cannon vertical). The dog's hock spans -145.3° to -25.3° in the same angle, so the moved range sits wholly on one side of the camel's rest and its neutral read throws. Every other camel, ox and deer joint holds its rest. The equid rule already opens a side its tables measure only standing; a side the reference does not reach at this species' rest is unmeasured for it in the same way.
2. **dm_control's limits are a simulation rig's, not measurements.** Against canine goniometry (Jaegger et al. 2002, Am J Vet Res 63:979, Labrador Retrievers, included angles):
   - dm's elbow flexes to 60°, where dogs reach 36°;
   - dm's carpus flexes to 87.5°, where dogs reach 32°;
   - dm's stifle flexes to 15°, where dogs reach 42°.

   The folds lie in the band dm cuts off.
3. **The limb solve has a geometric reach band, and the blade turns only for reach.**
   - `prepareQuadrupedLimb`'s band lets the middle joint open to a straight line, so the root chooser raises the body until a stance limb locks straight. The 12:29 values show elbows at +46.5° from rest against a passive maximum of +15.1°.
   - `leastQuadrupedScapula` turns the blade only when the joint is out of reach, so the shoulder joint carries the stride. At the trot the shoulder opens from its 88.5° rest to 132-181° included. Horses rotate the scapula about 23° at the trot, which `QUADRUPED_SCAPULA_RANGE` itself cites.
4. **A swinging terminal keeps its standing direction.** `prepareTargetQuadrupedHoofTrack` gives a straight gait's swing no orientation, so the pastern stays pointing forward-down while the cannon folds back. The fetlock hyperextends in the air: hind pastern down to -175°, fore down to -141.9°.

`prepareMountHang`'s two cases are not range failures. The right toes enter the right stirrup's base by 3.5 mm, and the m-average rider's seat and treads cannot carry the fitted rider. CI routes them to motion-core (`ci/inventory.md`).

## Fixes by cause (developed 16:34-17:03, uncommitted and unverified)

The successor `8c2e4a6f` developed these on the uncommitted tree. Its verification round follows when the machine slot frees.

1. **Every range holds the rest** (`prepareQuadrupedJointLimit.ts`, `holding`). A flexion, abduction or twist range lying wholly on one side of the rest opens to the half circle on the rest's side. The rest's side is unmeasured for that species, the same reasoning as the equid standing-open rule. The camel's hock reads at its rest again.
2. **Canine goniometry replaces dm_control's stops for non-equid elbows, carpi, stifles and tarsi** (`CANINE_JOINT_LIMITS.ts`). The source is Formenton et al. 2019, Front Vet Sci 6:424 (CC BY): 20 non-sedated French Bulldogs, included angles. The envelope takes both sides' means ± 2 SD:
   - elbow: flexion 25°, extension 196°;
   - carpus: flexion 18°, extension 220°;
   - stifle: flexion 39°, extension 190°;
   - tarsus: flexion 25°, extension 202°.

   Each converts through the rest's included angle on the side the flexion closes. Equids keep their own tables. dm's `dog.xml` last changed at `f71c077d23`, so the zero pose cited at `9a220fc061` (`DOG_ZERO_SEGMENTS.ts`) and the skeleton sites cited at `f71c077d23` (`DOG_SKELETON_SITES.ts`) read the same model. dm keeps only the pasterns (fore [-15, 100], hind [-15, 70]).
3. **The limb solve's band is the middle joint's declared range** (`prepareQuadrupedLimb.ts`, its `middle` argument). The ride pose passes the radius's or tibia's clinical flexion (`prepareQuadrupedRidePose.ts`, the rig now on `IPrepareQuadrupedPosePrepared`), so the root chooser can no longer lock a stance limb straight past the elbow's or stifle's range. The blade-for-stride half of cause 3 (`leastQuadrupedScapula`) is not developed: the scapula's ±11.65° range cannot absorb the shoulder's 44-92° excess. The round's values decide whether the shoulder's demand falls once the band holds.
4. **A sagittal swing trails its terminal** (`IQuadrupedRidePoseGoalsGoal.trailing`, set by `prepareQuadrupedSwingGoal.ts` when the swing names no orientation, lateral reach or surface). `ofQuadrupedRideTerminal` then solves the third bar at its neutral angle to the cannon, not pointing forward-down. The round checks that the fetlock no longer hyperextends in the air.

The rest folds of `archetypeCaptureRest.ts` (the dog's and the horse's `leftForeRadius`) are not re-authored yet. The round's refusal values place them.

### Rest folds against the declared ranges (18:19-18:23, single-file runs, no slot)

The tree, with causes 1-4 fixed, still refuses both rest folds:
- `archetypeCaptureCatalog.test.ts` (18:19-18:21): `dog folded: ... leftHindTibia.flexion 35.7448515742414 violates its declared range [-128.4921084342319, 22.50789156576809]`.
- `afterEquineFallArchetype.test.ts` (18:22-18:23): `horse folded: ... leftForeRadius.flexion -105.00921508123619 violates its declared range [-91.79999999999997, 15.100000000000051]`.

Positive flexion swings a bar's far end backward (`prepareQuadrupedJointLimit`), so both are over-flexion:
- The dog's stifle range is `back − 190 … back − 39` with `back` = 61.5°, so the fold closes it to 25.8° against the canine minimum of 39°.
- The horse's elbow closes 13.2° past the equine table.

New values cannot fix this; the causes lie deeper, and they go to the fix batch.

1. **The planner pins each paw.** `planQuadrupedRestArchetype` keeps each terminal on its standing footprint and needs a terminal bar pointing down. A lying dog's hind paws come forward under the belly, with the metatarsi flat and pointing forward from hocks on the floor. A horse's folded hoof tucks sole-up. To reach the floor with the paw held where it stood, the old dog fold needs a 175° fetlock hairpin: metatarsus back (-95°), toes forward (+80°). That hairpin brings the hock under the hip and closes the stifle.
2. **The dog's rig stands with a closed stifle.** `buildDogBody` builds the femur from the hip to the patella, the tape protocol's landmark. That gives a 27.84 cm femur, steep and forward, and a stifle of 61.5° included at stance. The canine table's 39° minimum then leaves only 22.5° of flexion. A hand model of the rest reproduces the refusal: 25.7° against the measured 25.8°. It uses these values:
   - the hip at 47.9 cm standing and 14.3 cm at rest, under the trunk's 33.6 cm drop;
   - the toe 2.62 cm ahead of the hip;
   - the tibia 24.21 cm, and the cannon and pastern 10.6 cm each.

   By the same model, any hind fold with a stifle of at least 39° puts the knee about 24-27 cm up, above the rump's top at 25 cm, even with the paws free to move. The rig's stifle angle is not the anatomical one, so mapping the clinical bounds through it (cause 2's conversion) needs a decision. Either the dog's hind rig moves to the joint centres, or the bound maps from dm's anatomical zero pose instead of the rig's rest.
3. **The horse needs its rest shoulder height.** Its refusal gives one equation for two unknowns: the shoulder's rest height and its shift under the rest pitch. If the shoulder rests near 0.16 H, no folded foreleg keeps an elbow of at least 41.7° with the elbow above the floor. Near 0.19 H, the classic fold fits: forearm flat, hoof about 0.09 H behind its standing footprint. The round's horse tests give the values that decide.

dm's ranges let all three through; the canine and equine tables refuse them.

`archetypeCaptureCatalog()` builds every subject at once (`subjects.ts:53`). So this one refusal fails every archetypes capture, as the 20° turn did in campaign-capture 48471870053. `archetypeCaptureRest` now plans each clip when its subject is first read (uncommitted, 18:45). A refused fold then fails `rest-dog` or `rest-horse` alone, and the round still captures every other subject. Rides, and the catalog's other groups, still build at load. Making the catalog a record of per-subject builders goes to the fix batch.

### Sternal support projection for the dog and horse

The later capture at `317c6e0cec` refused the Pet Husky at its left fore cannon, −134.70685° against the −22.46965° lower bound. It refused the short-stirrup Jensen horse at its left fore radius, −105.00922° against −91.80°. The first clip asks the fore cannon and pastern to point −120° and −50° from down, and the second asks them to point −110° and +5°. Those directions, the neutral paw positions and the lowered torso fix all inputs to the existing two-circle solve. The resulting limb is geometrically closed outside its clinical joint limits. [Capture run 48656308023](https://github.com/samchon/automovie/actions/runs/48656308023).

The solver's fixed frame is the current first limb link from `prepareQuadrupedPose.read(root).frames`. Use its placement in the model's sagittal plane with +Y up and +Z forward. The narrow contract is a supported four-bar chain with its five original joint points and rigid lengths. The prepared rig owns the neutral joint angles, local lateral joint axes and closed clinical limits. Each posed local joint rotation must stay in its own interval. Longitudinal terminal position and distal carriage may be solved together with that pose where the author admits a foot transfer. While planted, an active support point retains its world position. The hoof tip and the active support point differ when the terminal rests on its ankle or turned edge.

For endpoints with heights `a.y` and `b.y`, a capsule's floor clearance is `min(a.y,b.y) - radius - floorY`. A cylinder's is `min(a.y,b.y) - radius * sqrt(1 - axis.y²) - floorY`, using its unit axis. All four bars require nonnegative clearance. An active supporting solid reaches equality within the existing coordinate-scaled arithmetic allowance. Keep the trunk on its actual floor support during the hold and use the existing whole-pose checks for tack, tail, spans and other limbs. The pose must connect the admitted standing, lifted-transfer and hold states through one prepared time law. A sample that finds an isolated feasible branch does not establish that transition.

The engine already has rigid FK, clinical joint-limit decomposition and support geometry. `solveQuadrupedRestLimb` covers the exact two-circle case where the distal carriage and target are known. Its endpoint check and the prepared rig can verify a more general solution. The missing operation chooses a feasible carriage and floor contact together under the same bounds.

Drake exposes position, joint-limit and signed-distance constraints and is the closest reviewed open-source reference for the combined problem. Its collision API needs a multibody plant connected to a SceneGraph and a native optimization solve. Those facilities could evaluate an independent reference pose. The TypeScript runtime still needs a deterministic prepared continuation and the same exact floor and joint witness. [Drake inverse kinematics](https://github.com/RobotLocomotion/drake/blob/master/multibody/inverse_kinematics/inverse_kinematics.h), [Drake license](https://github.com/RobotLocomotion/drake/blob/master/LICENSE.TXT).

Klamp't exposes joint-limited pose objectives and numerical search with seed and bias configurations. Its ordinary IK interface gives no exact bar-floor inequality, and its global search can use randomized restarts. TRAC-IK similarly bounds joint angles and Cartesian end pose but takes a supplied terminal pose. The constrained support operation has a free surface locus selected jointly with the chain. [Klamp't IK solver](https://motion.cs.illinois.edu/software/klampt/latest/pyklampt_docs/Manual-IK/), [TRAC-IK ROS package](https://index.ros.org/p/trac_ik_lib/).

## Verification round of 18:38 (2026-12-10)

The round ran on the uncommitted tree with the fixes above, under the `machine-lock.md` line of 18:38 (background shell `bejaazqxy`).

- Archetypes vitest, 18:39:25-18:41:34: 14 of 1,044 files failed, 24 of 3,386 tests.
- Motions vitest over the quadruped-consuming files, 18:41:34-18:45:18: 5 of 15 files failed, 12 of 55 tests.
- Archetypes evidence, 18:45:18-18:45:42, ran with `NODE_OPTIONS=--use-system-ca` and stopped at its inventory: the adapter refuses the four `declare module` augmentations of `IAutoMovieArchetypeRecords` (`AutoMovieArchetypeQuadruped.ts:549`, `AutoMovieArchetypeCloth.ts:142`, `AutoMovieArchetypeCord.ts:105`, `AutoMovieArchetypeArmour.ts:426`) as `typescript-ambient-module`.
- Captures, one subject at a time from 18:45:42:
  - `drinkware`, `small-props` and `carried-props` (18:45-18:48) failed with TS1472 in `packages/render/src/internal/capture-host/run.ts`, which render-perf's predecessor left half-written at its 18:39 cancel. render-perf rewrote it by 18:48:48.
  - `vehicles` (18:59-19:04) failed before any cell: the draw page installed no draw function within 120 s after `net::ERR_INSUFFICIENT_RESOURCES`. render-perf reads it as a failed module request of the shared `subjects.ts` graph, not specific to `vehicles` (dossier, 19:24 and 19:29).
  - Every other subject through `insect` drew.

Archetypes failures by cause:

| Failure | Value | Cause |
| --- | --- | --- |
| `planQuadrupedRestArchetype` (6), marks (2 of 4) | dog `leftHindTibia.flexion` 35.74 against [-128.49, 22.51] | A, B |
| Marks (2 of 4), fall, liberty | horse `leftForeRadius.flexion` -105.01 against [-91.8, 15.1] | B |
| `rideQuadruped` (2), team, lunge | horse fore humerus 19.08-27.04 against [-82.49, 17.51] | C |
| Flight | horse `rightForeHumerus` -83.87 at 4.15 s | C |
| Capture catalog | dog walk at 0 s: no common root height, fore reach 0.479 m against a goal 0.55 m away | A |
| Canine attention (2) | dog `leftForePastern` 8.06 mm into the floor at 1.75 s | A |
| `prepareQuadrupedLimb` | the large-scale band reads Infinity | D |
| `prepareEquineBlend` (2), `bodiesQuadrupedEntityArchetype` | part 32 and the skin, which no link carries | E |
| `AutoMovieArchetypeEnvironment` (load) | the half-written `run.ts` | render-perf's, rewritten |

Causes:

- **A. The dog's limbs are not dm's.** `buildDogBody` stacks the fore vertically and takes the femur from the hip to the patella, so the stifle stands at 61.5° included, the fore stands straight, and the fore paw sits where dm's flexed carpus would not put it. The fix builds each limb from dm's zero pose: stance angles `atan2(x, -z)` of `DOG_ZERO_SEGMENTS`, lengths scaled so the fore reaches the floor from the shoulder joint (0.2574 of the withers below it, from dm's sites) and the hind from the hip.
- **B. The rest planner pins each paw to its standing footprint and needs a downward terminal.** A lying dog brings its hind paws forward under the belly; a horse tucks its hooves. The fix lays each limb's rest chain in closed form from three authored bar directions, lowering the root bar until the lowest bar touches the floor, and moves the foot from its footprint to that rest by the limb's progress.
- **C. The blade turns only for reach**, so the humerus carries the stride past its range. The fix turns the blade also for the humerus's declared range, within the scapula's range.
- **D. The band's distance overflows**: `a² + b² + 2ab·cos` exceeds the double range at 2.5e306. `Math.hypot` keeps it.
- **E. The tests read every part as a carried solid**, and the #5050 skin is carried by none.

Motions failures (12): the horse's are in motion-core's planners and went to motion-core at 19:16 (dossier). The dog's sit, trot and planted-sole failures wait for cause A, then go to motion-core with new values. `prepareMountHang` (2) is motion-core's.

Stills, by subject sheet (`packages/archetypes/media/capture/<subject>/`):

- **Framing hides small members.** Each named view frames its subject's half-diagonal sphere, floored at 0.5 m (`frameViewerSubject`), so a 3 cm insect fills a few pixels, and the many members of `tableware`, `furniture` and `textiles` are too small to judge. Small and many-member stills need `--sweep 'set/*'` or a fixed `@ortho` view (`packages/render/docs/capture-requests.md`).
- **A hanging member hangs below the floor.** The `tableware` pendant lamp hangs from its hook at the origin, as `pendantPracticalLightConstruction` documents, and the subject layout places every member's origin on the floor, so the lamp shows about 1 m under it.
- **The wooden dummy floats.** Its trunk starts at the leg's height, so the leg's tip on the floor is its only support, and its upper arms sit low on the trunk (`top = max(upper + 0.15, knee + height)`). A free-standing dummy stands 62 to 67 in overall on a 23 by 23 in base, its height set by 1.5 in blocks under a 55 in trunk; a spring-framed one stands 61.5 in on a spring base (makers' listings, from search results).
- **The horse's limb skin stands off the barrel.** The upper arm's and thigh's skin tubes, 0.055 of the withers height in radius on planes 0.105 from the median, reach past the barrel's 0.149 half-width. Each shows its domed top on the barrel's side, so the upper limbs read as stubs stuck on the body.
- Read correctly: `seats`, `bird`, `snake`, `fish`, `flower`, `grass`, `shrub`, `aircraft`, `helicopter`, `balance-beam`, `still-rings`, `still-rings-posed`, `uneven-bars` and `rhythmic-ball`.

## Long gun front sight (#4949, #4951; developed 17:00, uncommitted)

Each `AutoMovieArchetypeLongGun` kind publishes `frontSight`: an upright frame at the muzzle's z, `sightHeight` over the bore, on the centre line. With `sight` over the breech, it lays the sight line parallel to the bore, so `AutoMovieMotionHumanFirearm` aims a long gun as it aims a handgun. The test checks every kind.

## Handcuffs (#3974; developed 17:03, uncommitted)

`AutoMovieArchetypeHandcuffs` is a Peerless chain pair lying flat, with models `700C` (the default) and `700C-6X`.
- Each cuff is a 12-piece ring of round rods: a double strand on -Z and a single strand on +Z, swinging on a pivot into a lock box at the chain's end.
- Sources, all retailer listings, so the perimeter band is provisional:
  - the 700C: 10 oz, at most 9.3 in overall, inside perimeter 5.9-8.3 in;
  - the 700C-6X: 10.5 oz, 12.5 in overall, 5.5 in between the cuffs.
- From these, each cuff is 3.5 in at its widest, the 700C's chain is 2.3 in, and the lock box fills what the widest ring leaves.
- A listing of an unnamed Peerless chain cuff gives 8.9 in, the 730C Superlite's figure. The 700C-named listing, which the Model 750 on the same cuffs repeats, is taken.
- Estimates, not read at a source: the strand (7 mm), the box (12 × 28 mm) and the chain (6 mm).
- Affordances: `wear` and `linkedWear` (+Y into the bore), `swing` and `linkedSwing` (rest closed, positive opens to 180), and `hold` on the chain's middle.
- The pair is one rigid body. Carrying the linked cuff to the other wrist is the law side of motion-combat's gap 27 to motion-core.

## #5050 skin (developed under brief r2, uncommitted and unverified)

The quadruped's barrel, neck, scapulae and limbs were separate rigid capsules. Each one showed its own seam at a joint. One part-skinned mesh now covers them (`layQuadrupedSkin.ts`). It uses the part-skin contract of motion-core's `f80ae2ab84`.
- **Builder.** `AutoMovieArchetypeBuilder.partSkin(id, mesh, skin, options)` lays the skin at the model origin, coat-coloured. Each joint's bind is that part's rest transform, since builder parts sit on the root. A joint that is missing, unplaced or attached to a bone is refused (`appendArchetypePartSkin.ts`).
- **Tubes.** Six closed tubes of 16 sides, or the barrel's side count for the torso:
  - the torso runs from the quarters through the rear to the front, as a barrel ellipse with domes of half its depth;
  - the neck runs from the neck to the poll, before the trunk and after the head;
  - each limb runs along its four bones at the body's radii, with a domed top and a flat sole.
- **Blends.** Each joint has five stations at -reach, -reach/2, 0, +reach/2 and +reach, weighted 1, 0.75, 0.5, 0.25 and 0. The reach is the smaller of the two sections' semi-axes and 0.4 of the shorter adjacent bar. The section widens toward the larger bar at the joint. At a bend, the ring is stretched by 1/cos(α/2) along the bend.
- **Covered parts.** The trunk, hindquarters, neck, both scapulae and the 16 limb bones keep their solids and links but are drawn at opacity 0. The head, face, withers and tail stay visible.
- **What reads the skin.** It has no carrier and no link body, as the engine requires. Emitters leave it at rest, and footing, the floor, blends and lifts skip it. The floor reader treats it like a plane.
- **Tests.**
  - `appendArchetypePartSkin.test.ts`: binds equal the transforms, and an unlaid joint is refused.
  - `layQuadrupedBodyArchetype.test.ts`:
    - influences are normalized, unique and at most four;
    - the enclosed volume exceeds 0.8 of the barrel cylinder's;
    - every joint has a half-and-half vertex;
    - the opacities and the colour are as listed above.
  - The carriage, emitter, entity and expression tests check that the skin stays out of each path.

## Build configuration (`861656ddd0`, unverified)

`packages/archetypes/tsconfig.build.json` maps `@automovie/engine`, `ingest`, `interface` and `render` to their `lib/index.d.ts`. The package's build runs `ttsc -p tsconfig.build.json`, as scaffold-cli's `dd76f64010` does for cli and ingest. The watch and the tests still read the sources.

## Test cost (2026-12-10 12:53–12:57)

- No profile came from a Vitest worker:
  - `--cpu-prof` through `--execArgv` wrote none, because threads and forks workers are killed before Node writes it;
  - `NODE_OPTIONS=--cpu-prof` wrote profiles for pnpm and the main process only.

  The next approach is an inspector `Session` opened in a setup file that writes its profile in `afterAll`.
- Per-test durations of five producer suites, from Vitest's JSON report:

  | Suite | Time | Creates | Per create |
  | --- | --- | --- | --- |
  | PourVessel band sweep | 5,975 ms | 1,200 | about 5 ms |
  | ThrowingCircle | 4,948 ms | | about 8 ms (a 128-point hull) |
  | Light | 3,922 ms | | about 0.8 ms |
  | StillRings | 3,715 ms | 800 | about 4.6 ms |
  | layEquineTack | about 1.9 s | about 33 horses | about 58 ms |

  The runs spent 82–91 % in transform.
- An option not taken: `archetypeBandSweep` creates the archetype once per row per seed (200 seeds × rows). Creating it once per seed and reading every row from that one would divide the creates by the row count. It is test-only and has more than 55 callers.
- The ride's cost per sample, on the production path, cannot be measured until the limits pass.
