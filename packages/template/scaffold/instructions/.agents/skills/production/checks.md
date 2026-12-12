# Production checks

Define acceptance criteria for the commissioned outputs. For executable checks, create `src/executable/check.ts` with a default export of typed `IAutoMovieProductionCheck` targets from `@automovie/interface`. State each check's expectation, scope and evidence. List required IDs under `required[stage]`.

## First witness

Run the first relevant check with `pnpm run check --subject <id> --only <check> --run` as soon as the first staged passage provides its witness.

Import the measuring code statically from the check module and name that module as the check's `source`. The CLI binds the loaded source graph before the callback runs, so it refuses a `source` that the check module did not load. List every file the result depends on in `inputs`, including data outside the loaded graph. A directory input is refused.

Name the participant, effector, prop and interval in the check's `scope`. When the witness is missing, throw an error that names it instead of returning a number. Keep that criterion pending until the witness exists. When several conditions form one criterion, require them on the same effector at the same played occurrence. Locate an interrupted action from what played, not from its planned time. Use a [bounded capture](../visual-debugging/capture.md#times) for a picture question.

## Headless camera checks

<!-- @reference `IAutoMovieProductionCheckValidation` and `IAutoMovieResult` in `@automovie/interface`; `AutoMovieRenderInspectionCamera.precheckFilm` and `IAutoMovieRenderFilmProduction.inspectionCamera` in `@automovie/render`. -->

Use a `kind: "validate"` check to sample the delivery camera before opening the renderer. In the check module, import the film from `src/composition/films`, choose a named subject and call `AutoMovieRenderInspectionCamera.precheckFilm(name, film)` from `validate`. Declare the inputs outside the loaded source graph as for a measurement. The receipt keeps the `value` from either branch, `null` when no report is available, and all errors from a failed check.

Declare the subjects the delivery camera must show in the film's `inspectionCamera` reader. If the film and renderer load separate copies of Three.js, pass the film's namespace as `{ three: THREE }` to `precheckFilm` and include the lockfile that resolves it in the check's `inputs`. Inspect unmeasured subjects and confirm their visibility in the rendered view before accepting that criterion.

Give the check an ID such as `camera` and run `pnpm run check --subject <id> --only camera --run`. Add `--json` to inspect the whole report, including warnings and each sampled finding. Add the ID to a required stage only when that stage requires the sampled criterion to pass. Inspect the named problem interval in a draft preview, then verify the final view on the delivery pixels.

## Acting rhythm checks

<!-- @reference `AutoMovieMotionHumanVerdicts.readActingRhythm` in `@automovie/motions`. -->

Use another `kind: "validate"` check to call `AutoMovieMotionHumanVerdicts.readActingRhythm` on the prepared performance. Supply `holds` for stationary beats the scene calls for and `focus` for the partner or prop and interval each interaction requires. Inspect each warning's performer and film span in a draft preview. Check the intended pace and attention at 1× where playback is available, and keep that review pending otherwise.

## Handoff

At handoff, run `pnpm run check --subject <id> --require <stage>`. Add `--run` to execute a needed measurement or validation, or refresh a configured capture. Record the result and keep the stage open until all required checks pass.

Run the check again when a change to its loaded source or inputs makes the stored result stale.

Headless validation receipts also track the resolved AutoMovie SDK. Rerun the validation after changing or upgrading that SDK.

Use `kind: "delivery"` for an AutoMovie render with its published report. For an externally assembled cut, bind the executable check to the delivered file and measure its decoded streams against the profile. Record observed cue times in the film's acceptance record.

Use independent visual judgment where the stage requires it.
