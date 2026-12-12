# Combat rows: cost

The stage-fight rows of round 1 (`AutoMovieMotionHumanStageFight`, the `AutoMovieMotionHumanGrappling` holds, the `AutoMovieMotionHumanReaction` reactions and evasions) add no sample-time work: each returns its base command's prepared motion unchanged.

Preparation adds at most one `AutoMovieMotionHumanVariation.strike` draw and one region-radius read per open-hand strike, and only under a manner variation. Every other row only spreads fixed parameters into its base command's context.

The rows added on 2026-12-10 follow the same rule:

- `Reaction.shoved` (8df1eeb04b) is `Reaction.stagger` at the lexicon's 0.8 m/s.
- `Melee.stabOverhand` (491fdcbad9) is the staged cut from `above` with the knife's `point`.

So a row costs what its base command costs (`Touch.touch`, `Grappling.clinch`, the internal `give`, `flinch`, `Strike.step`, `prepareStagger`, `Weapon.stageBlade`). Profile those at their owners; no row-specific measurement is needed.

## The held-strike landing chooser

8c8ca72104 (2026-12-10 19:02) makes `prepareStrikingChosenRoll` read each candidate frame's wrist distance once before its fit miss, through the reader that the admission also uses (`prepareStrikingWristReach`). A frame beyond the straight arm scores `Infinity` without its fit, so the change adds one subtraction, one rotation and one distance per candidate and removes the fit of every refused one.

longsword-duel is the one take whose cost the chooser moved. In tests-ci's 18:09 bake, with the chooser change in the tree, the take computed for the whole 120 s take budget and the pool killed it there. The log's 165.8 s before that was the worker's start-up, with 30 workers starting at once, and no overrun profile printed (a defect tests-ci owns in `bakeTakeProfile.ts`). Before the change the take refused `red.lunge#1` at once, so the cost now reached lies past the landing choice. Where it goes is not yet read. tests-ci's next round bakes the take again, and the first run that prints its profile names the cause.
