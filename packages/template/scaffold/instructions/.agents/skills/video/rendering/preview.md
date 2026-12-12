# Direct film render review

## Preview the cut

<!-- @reference [Cinematic 3D Production's viewport-first guide](https://github.com/Kian-hdr/cinematic-3d-production/blob/7e378347d4f22bdb0e1bab725c377ee8ade388f8/references/viewport-first-production.md) distinguishes full timed playback from a short native-quality proof. [Blender Studio animation](https://studio.blender.org/tools/artist-guide/shot-production/animation) reviews blocked action in the edit. -->

Use inexpensive playback of the timed cut to judge pace, action and framing. Locate spatial defects with [frames](../../visual-debugging/capture.md#times) around the decisive action and joins. Use a timed export if the preview drops frames.

Use `pnpm run render --draft --subject <name> --from <s> --to <s>` for an interval preview. The clip goes to `media/automovie/<name>/previews/draft.mp4` by default. Give each retained variant its own `--out` directory. Omit `--views` to use the delivery camera. For a hidden relationship, choose an inspection view with `--views` and add `--grid`, `--trail` or `--overlay` for the needed witness. A `--slow-motion 0.2` clip advances by 0.2 source seconds per playback second. Record the observed rate and keep the source-speed review open until someone watches it.

Before a costly full render, inspect a short beauty passage at the output raster with the intended effects. Include the cut, support change or focus move that makes it representative. Use the same production source and placements. For a shorter delivery-quality render, register a subject that preserves the relevant intervals and joins.

## Beauty checks

<!-- @reference `IAutoMovieFilmOptics.samples` distinguishes delivery and plain beauty capture from single-sample diagnostics. `IAutoMovieRenderFilmProduction.inspectionCamera` documents the exact pixel audit's scope. -->

Use delivery rendering or plain beauty capture for shutter and lens sampling. Guide passes and the interactive viewer are diagnostic views. Compare consecutive frames and the played cut where an effect depends on time.

- Check that the finished silhouette serves the adopted look.
- Follow contacts and moving edges for intersections, hidden cues and flicker.
- Check the cut for lost focus, broken shadows or unintended exposure jumps.
- Follow actor and prop state through transitions and sampled shot tails.

An exact camera occlusion check can refuse drawables such as transmissive glass, cutout foliage or two-sided cloth. If a required numeric limit cannot be measured by that audit, keep it open until a supported check measures it.

## Decoded picture

<!-- @reference [Cinematic 3D Production's quality and delivery guide](https://github.com/Kian-hdr/cinematic-3d-production/blob/7e378347d4f22bdb0e1bab725c377ee8ade388f8/references/quality-and-delivery.md) verifies the decoded output. [three.js color management](https://threejs.org/manual/pages/color-management.html) distinguishes output encoding from scene lighting. -->

Compare drawn and decoded frames at matched times and delivery size on the same display path. Interpret each frame's color encoding before comparing tone. Check thin saturated edges, dark areas and small lettering where the cut uses them. Repair the export if the defect first appears in the decoded frame.

Use an external renderer only through a verified export that preserves the commissioned shots, controls and effects.
