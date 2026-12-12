# motion-everyday performance notes, round 1

Owner: `motion-everyday`. Updated 2026-12-10 19:49. The one pass's verification round never ran before the user's wrap-up order (19:44), so the last measurement is the 16:34 round's below. The pass's commits are listed on the [handover page](../visual/everyday-exercise-round1.md#wrap-up-state-2026-12-10-1949).

Work stopped at 13:00 on user order 11, and the unfinished groups were committed unverified at 13:09 to 13:19. The handover, with every WIP commit, issue state and open request, is [Everyday exercise vocabulary, round 1, and the motion-everyday handover](../visual/everyday-exercise-round1.md). No measurement was taken after 09:13. The 11:11 to 11:56 per-file loop recorded pass and fail counts only, not times, and it ran without a lock line.

## Measurements

Wall times of single plan preparations, read from the local Vitest run of 2026-12-09 (one worker, `--no-file-parallelism`, a loaded machine, so read them as orders of magnitude):

| Plan | Cost | What dominates |
| --- | --- | --- |
| `Mat.pushUp` variants, 4 sets of one or two repetitions | 13.5 s together, about 3.4 s a set | `Terrain.support`'s stance fits, one per stance (palms, plank, each repetition's bottom and top, the rise) |
| `Mat.sidePlank`, both sides, hold 2 s | 16.4 s together, about 8 s a side | the turned stances `sided` and `held` |
| `Mat.pushUp` stay, one repetition | 5.5 s | as above |
| `Mat.mountainClimber`, one repetition | 6.7 s | as above |
| `Workout.exercise` squat, three repetitions | 0.3 to 1.1 s | `Base.support`'s key fits |
| `Mat.pushUp` variants after b1e417c0d2 (both feet set down in the plank; the decline adds `floorPlank` and `footUp`) | 16.2 s together, against 13.5 s before | two more stance fits in the decline; the plank's two-foot step fits once |
| `Mat.test.ts`, 11 cases run, 2026-12-10 00:15 | 82 s, 63 % in the tests | the stance planner, as above |
| The verification round's 36 files, 2026-12-10 16:34:11 to 16:38:57, three workers, the shared watch running beside it | 286 s: tests 60 %, transform 25 %, import 16 % | the default reporter printed times only for the failing files: Touch 110.0 s (the shoulder pat alone 91.6 s), SeatedTransitions 31.3 s, `prepareStandingExercise` 28.1 s, Ritual 15.2 s (the genuflection 14.8 s), `seatedTransitionsCrossAnkleOverKnee` 6.3 s, `rest` 3.0 s, and the support walk 0.6 s, which refused at its first reach, so its 600 s budget is still unmeasured. The next round runs with the verbose reporter for every test's time |

## Staging

- Exercise rows compute their footprints, keys and support windows once per occurrence, before `Base.support`. Nothing is recomputed per sample.
- The empty-support filter reads two phase instants per contact, once.
- Touch variation draws three quantities once per occurrence.
- The 2026-12-10 exercise batch keeps that shape. `standingExerciseStride` reads the lead footprint (`Foot.pattern`) and the trailing ankle's dorsiflexion range once per set, and the lunge, the twist and the split squat share it. `standingExerciseLegDrill` builds the high knees' and butt kicks' two keys once. The split squat's single step in and out are the row's `enter` and `release` bookends of `Phases.repeat`, not extra stances.
- The step-up is one `Terrain.support` stance per foot move, four a repetition, each solved once at preparation (the Mat's cost model, about 2N x 4 fits for N repetitions).
- The wall sit resolves the wall's face, the lower back's site and the seat's surface patch once (`Frame.prepareAt` at 0, `Frame.surfacePatch`), then plays three `Base.support` keys.
- The calf stretch's split stance is closed form from the thigh and shank lengths and the share of the dorsiflexion range: no fit beyond `Base.support`'s keys.
- The jumping jack's dips are keys whose posture is a function of the timed phases. `prepareStandingExercise` calls each once, when it builds `Base.support`'s keys, reading two phase spans per bounce half; the knee bend is closed form. The flights add no fit: motion-core's reader lays the root's arc in closed form between the keyed take-off and landing.
- `Mat.sunSalutation` reads the performer's ranges once per occurrence (`AutoMovieMotionHumanLimits.of`) and builds its three postures from them before `Terrain.support`.
- `Carrying.carryHang` measures each hand's reach once (`Reach.prepareMeasure` at 0) to bound the settle, then plays one `Reach.arm` per hand and one `Custody.carry`.
- (3e11053fba, 534d709eee and cca8e0bbdf, unverified) The dance turns read the four defaults `turn.headLead` and `dance.carriage*` once per occurrence and add two `Pose.add` parts, one for the head and one for the free arms. The evaluator samples them in closed form, so they add no fit. `presented.ts` reads the presented palm point once per occurrence (`readHumanPresentedPalm`), as the touch's offset target. The salutation's `folded` posture is built with the other three, from the same ranges read.

## Open

- The Mat's cost is the stance planner's, one fit per stance. A floor set of N repetitions fits 2N + 4 stances, a decline set 2N + 6. Profile before changing anything there: the planner is motion-core's, and the per-stance cost has not been measured in isolation.
- No CI benchmark covers these templates. Request one only once a regression is suspected.
- The unverified WIP commits add cost of the same kind, all staged at preparation:
  - `Mat.sunSalutation` (642547b224) fits one `Terrain.support` stance per pose of the flow;
  - the yoga stretches (a73d25fbc4) fit one split stance each;
  - `FingerActs.regrasp` (eb928ab4c8) makes one `Custody.regrip` call.
  None is measured; time them in the first verification round.
