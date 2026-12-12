# Scene recipes

Use the [carton exchange](ordinary-prop-exchange.md) to stage and verify a handoff across a counter.

Compile and play a recipe with the project's installed package versions. Check their public JSDoc for argument names, available roles and defaults. Keep the choices that serve the beat and qualify changes in the delivery view.

## Move a bottle

Place a bottle with a named grip on a support within the performer's reach. Give the same prop subject to the pickup and placement.

In the performer's chain, play `AutoMovieMotionHumanHandling.pickUp` with the prop, grip and hand. Play the walk if the destination requires travel. Append `AutoMovieMotionHumanHandling.putDownPlaying` with the same prop and hand and the destination. Its grasp demand lets the earlier pickup check the placement goal.

In the played intervals, check `gripClosed`, `placed` and `release`. Verify that the hand carries the bottle between grip and placement. Confirm the bottle stays at its destination after release.

Recheck reach, custody and visibility when the performer, support, prop or camera changes.

## Press a bell and leave

<!-- @reference `AutoMovieMotionHumanAuthoring` documents a doorbell reach using an entered base and a timed index-tip goal. `AutoMovieMotionHumanHand.press` documents button travel and the `pressed` event. -->

Use a gait template to approach a reachable mark. If the installed templates lack the index-tip press the beat needs, [author that interval](../laws/declaring.md#preparing-with-commands). Play it between approach and departure. Use the `AutoMovieMotionHumanAuthoring` doorbell example to find the phase, base and reach commands.

Play both joins. Check that the entering support holds through contact and release, and that the departing gait continues from the displayed posture. If the button must visibly move, check the `drive` and `pressed` contracts on `AutoMovieMotionHumanHand.press`. Time the bell cue from the action that actually triggers it.

## Layer a head tilt

Play `AutoMovieMotionHumanGait.walk`. Use `over` to play `AutoMovieMotionHumanEveryday.headTilt` on its yielded head channel. Inspect the gait and head movement together and check that the head movement reads in the delivery camera. If the beat depends on a visible eyeline, use a supported gaze action or layer.

For a seated or kneeling reaction, play the head tilt over the settled hold of `AutoMovieMotionHumanEveryday.sit` or `AutoMovieMotionHumanEveryday.kneel`. Check that the seat or knee support and any authored hand contact persist through the gesture.

## Follow a cue with the eyes

<!-- @reference `AutoMovieRenderHumanCartoon.prepareDriver` and `AutoMovieRenderHumanPolygon.createFigure` in `@automovie/render`. -->

For a Polygon Man close-up, call `AutoMovieRenderHumanCartoon.prepareDriver` once per actor. Choose `blink` for the performed activity and give `gazeAt` the world position of the focus at each film second. Use `cues` to time expression changes. Sample the driver with the film second and the posed head's world transform, then pass its `head` and `expression` to the figure's `place` call. Inspect whether the target is readable in the delivery camera.

## Cue a group response

<!-- @reference `AutoMovieMotionHumanScene.respond`, `AutoMovieMotionHumanGroup.applause`, `AutoMovieMotionHumanGroup.reactToCue`, `AutoMovieMotionHumanGroup.crowd` and `AutoMovieMotionHumanGait.approach` in `@automovie/motions`. -->

Use `AutoMovieMotionHumanScene.respond` for a listener's look or nod at a played cue. To distribute applause, time the group's claps with `AutoMovieMotionHumanGroup.applause`. Use `AutoMovieMotionHumanGroup.crowd` when the performers travel toward goals around one another or around fixed obstacles. Check the reaction timing and clearance in the played passage.

Play `AutoMovieMotionHumanGroup.reactToCue` for each person who should keep watching a shared moving target through a brief reaction. Sync the actions to the same cue and choose each person's response. Check the reaction onset, return to rest and eyelines in the delivery camera.

For one performer approaching a person or a mark, use `AutoMovieMotionHumanGait.approach` with `avoid` subject IDs for already placed people along the route. Use `track: "pace"` to match a moving person's pace before closing to the final stop. Review the clearance and pace in the delivery camera.

## Guard a moving opponent

<!-- @reference `AutoMovieMotionHumanCourt.guard` in `@automovie/motions`. -->

Compose the attacker first and play `AutoMovieMotionHumanCourt.guard` for the defender. Set `opponent`, `protect` and the required `gap` along the line toward the defended point. Use `contest` when the beat requires a free hand raised. Check the defender's spacing, steps and gaze through the played interval and both joins in the delivery camera.
