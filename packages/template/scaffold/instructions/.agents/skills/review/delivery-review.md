# Delivery review

Inspect the complete current output against the [commission](../production/project-context.md). Assign [independent review](../story/workflow/routes.md#separate-contexts) when required. Label self-review and unavailable checks.

## Output reviews

### Narrative

For [direct writing or fixed text](../story/workflow/routes.md#who-writes-the-screenplay), check completeness and compare fixed text verbatim with the supplied revision. Record the handoff without a narrative verdict.

Where narrative passes apply, check setups, consequences, ending, promises, duration, narrative records and commissioned references.

### Video

As the independent viewer, start with only the commission, the screenplay, the delivered cut and its decoded frames. Do not read film source code, test logs, repair notes or passage observations until you record initial findings, because code and repair claims bias viewing and hide visible defects. Watch the exact complete cut continuously at 1× where available, and record audience cues and losses. For a disputed beat, identify what conveyed its cause and whether the picture made the action readable.

For a narrative, record what the opening promises, what the audience knows at each choice or reveal, and what the ending delivers. Check each payoff against its setup.

A video reader that downsamples video, such as to 1 fps, or a sparse contact sheet is not continuous 1× playback, because downsampled frames hide movement cadence, acceleration discontinuities and brief freezes. When continuous 1× playback is unavailable, inspect decoded frames under [decoded frame review](#decoded-frame-review) and ask the user or their delegate for 1× playback rather than claiming 1× acceptance. Use [listening](../audio/listening.md#listening-and-acceptance) for sound. Keep the cut pending until required observations and repairs are complete.

Check the commissioned [hint channels](../motion/control-channels.md), [direct render](../video/rendering/preview.md#beauty-checks) or generated takes. On routes with narrative passes, check their records after the independent viewing.

#### Decoded frame review

Decode the exact candidate under the [capture timing rules](../visual-debugging/capture.md#times). Follow every visible actor in presentation order on frames or labeled sheets. Open full-size frames for unclear details.

Record frame indices, times, observations and every defect in each window, including slight unnatural motion or reactions. Acceptance requires these findings and separate continuous 1× viewing.

### Measurement and comparison

Compare source and delivery across scenes and joins. For an AutoMovie render, use the check command's diagnostics and captures. Label sheets in film time.

Open cited studies after first viewing. Check the exported beats, actors, props and contacts in the [delivery camera](../motion/cameras-and-lights.md). For pace findings, time cue to outcome in source and delivery.

After recording the first viewing, compare a suspected pace or attention defect with the [acting rhythm findings](../production/checks.md#acting-rhythm-checks). Use a [slow-motion draft](../video/rendering/preview.md#preview-the-cut) to locate the movement causing the defect and record its time in the delivered cut.

Compare each release unit and the assembled running time with the commission. Trace a shortfall to the performed action, recorded speech or edit. Locate any promised event missing from the cut.

Verify the assembled file's [delivery profile](../production/project-context.md#the-delivery-profile), including raster, frame count, presentation times and commissioned audio levels. Measure picture on output frames and sound on decoded audio. Compare revisions at [matching times](../visual-debugging/comparison.md). Keep accepted sheets and measurements under [media records](../production/media-records.md#files). Repair regressions or obtain the owner's acceptance.

#### Generated cue verification

Trace required cues and state changes from the request and selected take through trim and conform to the decoded cut. Include cues added in finishing. Record their decoded locations or omissions.

Check reveal, continuity and commissioned sound on both sides of affected joins.

### Assets

Open each commissioned [appearance reference](../image/canon-references.md) from its subject record, compare it with the description and record which views the user accepted.

Test visual assets in the commissioned use, including promised views and controls. Inspect shape, contact, deformation and movement under [form inspection](../3d-modeling/inspection.md) where applicable. For audio, follow [listening](../audio/listening.md).

## Narrative records

Use the recorded Evidence revision and narrative verdict under [route completion](../story/workflow/routes.md#completion). For later repairs, follow [closed passes](../story/correction/repair.md#closed-passes). Limit a pilot verdict to its inspected slice.

## Acceptance record

Keep one `docs/acceptance/<output>.md` across revisions. For text or a standalone asset, record the revision, checks, observations and remaining limits. For a film or whole motion hint, include the following.

- Candidate revision, scenes, beats, actors, views, contacts and joins reviewed
- Frame reviewer, cadence, sheets and findings
- 1× viewer or listener and observations
- Technical results and judgment of depicted practice
- Disputed findings, times, resolutions and open repairs or approved exclusions
- The director's decision on that cut

At handoff, run and record any [required executable checks](../production/checks.md).

Limit retake verdicts to the interval checked. Promote only a cut with current whole-film approval. Retain withdrawn decisions as history. Keep observations [outside the contract graph](../contracts/items.md#outside-the-graph).

### Passage observations

Open the acceptance record when the director assigns the first passage. Name the subject or candidate, intended interval and view. After capture or playback, add the source or file, observed frames or seconds, viewing mode, observer and open questions. Record the extent of planned and observed coverage.

Record what the diagnostic view establishes and what the delivery view shows separately. Withhold passage observations until the independent viewer records the first [viewing](#video).

### First-candidate record

For first-candidate measurement, open `docs/acceptance/<output>.candidate.json` at intake with `pnpm run candidate`, which prints its usage when run alone. Mark the production `independent` for an observational benchmark that keeps its own decisions. Mark it `assisted` when anyone besides the commissioning user and the production's agents helped.

Run `present` when the director first presents the output to the user. Give the delivered file or render report, your observation mode, the observed scope, your decision, each unresolved question and any recorded cost.

For a screenplay split into scene files, give `--file` the complete reading copy or a fixed manifest of the presented revision. List each scene's path and SHA-256 in reading order in the manifest.

Record each user request against that candidate, with its review mark when one exists. Use `correction` for an actionable defect within the [commissioned scope](../production/project-context.md#commissioned-scope) and `revision` for any other change. Run `complete` when the user's review of the first candidate ends. Keep later candidates in the acceptance record and its marks.

## Repairs

<!-- @reference `readPublishedReview` in `packages/cli/src/internal/review/reviewPublishedFile.ts` and the `automovie review` command help. -->

Send the repair owner the exact passage, time or frame, failed criterion and observed loss. For a staged retake, rerun the affected [production checks](../production/checks.md) and inspect the passage and its joins with a [draft preview](../video/rendering/preview.md#preview-the-cut) before rendering the revised cut.

With a [verified render report](../production/media-records.md#render-reports) beside the video, confirm the report names that video. Mark it with `automovie review --file <video> --at <seconds> --note <text>`. Preserve the marked artifact and reopen with `automovie review --mark <review.json>`. Rebind only to a known time in the current file.

For a cut without that report, record the video's SHA-256 and decoded frame or timestamp in the acceptance record.

Send faults in blocking, performance, camera, editing or sound to the film owner. If faithful staging exposes a missing or faulty story decision, follow [concretization](../story/correction/repair.md#concretization).

Replay the repair and its joins against the screenplay. Inspect the rebuilt cut before approval.
