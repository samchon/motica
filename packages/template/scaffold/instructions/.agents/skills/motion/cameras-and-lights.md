# Cameras and lights

Cameras and lights are entities whose behavior follows the action.

## Cameras

Compose [shots and cuts](shots.md) with the installed camera types. The frame action's `focalLength` records lens intent. Set geometric field of view on the scene camera's `fovY`. The framing solve uses that field of view, subject size and delivery aspect ratio. Report views the grammar cannot supply.

## Lights

Light from the set and story day's sources. Across cuts within a continuous event, keep each unchanged source consistent in world space. A change of camera can change its screen direction.

Check whether contrast or shadow hides a face, gesture or object the beat needs.

Place the sun of an exterior, or of window light, at the story's site, date and hour. Solve its position with `AutoMovieEngineEnvironment.solveSunPosition` from `@automovie/engine`, and turn it into a world direction with `AutoMovieEngineEnvironment.sunDirection` from the set's north and up. Stage the sun as a directional light from that direction as its JSDoc sets. Use the same direction for any daylight instant the scene declares for that hour. A sun below the horizon lights nothing directly.

If atmospheric visibility changes what the audience sees, record where it obscures figures, depth or light. Carry that purpose into the selected finish.

## Framing checks

Before drawing, use the [headless camera check](../production/checks.md#headless-camera-checks) for the subjects each shot must show. Inspect reported blockers and framing in the named spans before widening to the full shot.

Inspect each shot's full action at delivery aspect and scale:

- Show the space, cause, reaction and outcome when the viewer needs them.
- Keep each revealed pose and prop readable when it matters to the beat.
- Check unintended occlusion, clipping and crowding.
- Check screen direction, eyelines and light against the intended join.

Inspection warns when surfaces nearer than 1 m cover more than half a frame. Set `nearSurface` in `inspectionCamera` to apply the shot's limit, using `IAutoMovieRenderFilmProduction` from `@automovie/render`.

Use diagnostic views for hidden physical relationships, and judge audience understanding in the film camera. Repair framing in the composition within the beat's required view and space. Send lighting defects to the light entity, and gaze, contact or penetration to the performing module.
