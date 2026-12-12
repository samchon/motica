# Segment review

As film author, inspect each segment as soon as it plays. Clear its windows before widening and watch the assembled draft continuously at 1× where available before handoff.

## Review windows

Inspect the exact cut in order under the [capture timing rules](../visual-debugging/capture.md#times). Check both sides of each join.

Keep the render and captures. Record the revision, hash, scene, frame range, actor and prop entry and exit states, findings and decisions in the [acceptance record](../review/delivery-review.md#acceptance-record).

Resume from the saved render or the same registered subject. Use `pnpm run motion:take save` and `open` to recover a supported take's entry recipe and bindings.

## What to look at

Judge every actor in the [delivery camera](cameras-and-lights.md) against the beat and its study under [motion judgment](judgment.md). At intended speed, check the cues, responses and results assigned to the segment. At joins, check support, direction, speed and possession.

For a generation hint, name any required cue it leaves to generation or finishing. Keep delivery of that cue pending until it is observed in the cut.

## Review rounds

Verify coarse structural legality fast, then check framing, occlusion and staged movement on bounded captures of the decisive passage and affected windows before running a full-duration delivery render. Running a full render before those checks wastes an entire render pass on framing, occlusion or pose errors that bounded captures expose early. Do not repeat test-only loops over isolated margin thresholds before viewing bounded captures, because uninspected blocking, stance, action choice or framing can be the real cause and supersede those edits.

Collect visual and diagnostic findings from the round and repair their causes together rather than adjusting isolated numbers. Recheck repaired windows and adjacent joins. Isolate module defects in a catalog case. Finish with [whole-cut review](../review/delivery-review.md#video).
