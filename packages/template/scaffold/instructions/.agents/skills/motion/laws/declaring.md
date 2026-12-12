# Authoring an action

Compose a production template when public commands can express a needed interval that installed templates leave open. Keep a scene-specific playing in its composition. Put reusable templates under [source layout](../../development/source-layout.md#laws-interactions-and-consequences).

## Preparing with commands

<!-- @reference `IAutoMovieMotionHumanTemplate`, `AutoMovieMotionHumanAuthoring.prepare` and `AutoMovieMotionHumanCarrier.push` show the public human template contract and prepared commands. -->

For people, prepare the phases, base and parts through their public owners in `@automovie/motions`. Return `AutoMovieMotionHumanAuthoring.prepare` of those parts and use the template as an ordinary playing. Read `AutoMovieMotionHumanAuthoring` for an example and the installed JSDoc for inputs and refusals.

When a command must fit over prepared parts, give it the context from `AutoMovieMotionHumanAuthoring.over`. Pass each prepared part to `prepare` once, as the base or in the parts list. For a whole action that can play over a carrier, set `overlay`. Declare the channels a carrier `yields`.

For an animal, vehicle or fixture, use the corresponding public planning API in `@automovie/motions`, such as `AutoMovieMotionQuadruped`, `AutoMovieMotionBird`, `AutoMovieMotionFlock`, `AutoMovieMotionFish`, `AutoMovieMotionSnake`, `AutoMovieMotionVehicle`, `AutoMovieMotionAircraft` or `AutoMovieMotionRotorcraft`. A coarse form without an archetype takes the law of its kind. Report a missing primitive to its package owner. In the template, use public commands and kernels for fits, searches and other motion computation.

## Entry and transitions

<!-- @reference `IAutoMovieMotionHumanInterruptRow`, `AutoMovieMotionHumanCut` and `AutoMovieMotionHumanPhases` own cut windows, entry, and named timing. -->

Prepare the action from the displayed entry pose, velocity, support and custody. Use named phase events to coordinate timing with other actions and sound. Emit a contact or release event only when the selected outcome performs it.

For an interrupted action, specify the target, legal window, target entry and transition. Check the active support and held objects on both sides. Match phase when a periodic movement continues across the join.

## Goals and contacts

Name the acting body point, target, approach and contact window. Choose whether the target is fixed at entry or tracked. For a hold, keep the contact in the owning surface's frame until its resolved release.

Use a command whose documented reach, clearance and refusal behavior serves the beat. Take timing and pace from the observed practice when they determine the action. Check the same contacts and outcome on the production bodies.

## Parameters and variation

Use the documented defaults where they fit. Cite the production decision or observed value for an override. Vary through supported parameters and the film seed. Check that varied takes retain the required cues, contacts and outcome.

## Checking the action

Test the production's choices under [motion checks](../../development/testing.md#motion-checks). Play the action with its lead-in and consequence under [segment review](../segment-review.md#review-windows).
