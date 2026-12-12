import type {
  IAutoMovieCaptureAdmissionError,
  IAutoMovieCaptureCell,
  IAutoMovieCaptureInstant,
  IAutoMovieCapturePlan,
  IAutoMovieCapturePlanProps,
  IAutoMovieCaptureSelection,
  IAutoMovieCaptureTime,
  IAutoMovieConstraintError,
  IAutoMovieInspectionViewError,
  IAutoMoviePlaybackEvent,
  IAutoMovieResult,
} from "@automovie/interface";

import { planCaptureFrames } from "../capture-layout/planCaptureFrames";
import { planCaptureLayout } from "../capture-layout/planCaptureLayout";
import { matchInspectionPath } from "../inspection-identity/matchInspectionPath";
import { readInspectionView } from "../inspection-identity/readInspectionView";
import type { ICaptureStage } from "./ICaptureStage";
import { captureFileSlug } from "./captureFileSlug";
import { passDrawsColors } from "./passDrawsColors";
import { planCaptureCaption } from "./planCaptureCaption";
import { planCaptureStage } from "./planCaptureStage";
import { planCaptureSweep } from "./planCaptureSweep";
import { refuseCaptureAdmission } from "./refuseCaptureAdmission";
import { resolveCaptureCue } from "./resolveCaptureCue";
import { stageCaptureInspection } from "./stageCaptureInspection";

/**
 * Plan a capture as data before anything is drawn: check the request against
 * what the subject offers, then list every cell, fixed by selection, time,
 * view and pass, and lay them out for the reader budget.
 *
 * Cells are ordered by stage when stages are drawn, then selection, then
 * time, then view, then pass, so the views and passes of one instant sit
 * together and every pass of a view shares its camera. A cell's name is its
 * second written to the millisecond (`t002.000`), its view and pass, and for
 * a swept selection its kind and unit, with every character other than
 * letters, digits, `_` and `-` written `_`; a cell's caption names the frame,
 * when the second lies on one, and the second to the millisecond, as the name
 * writes it, then the label of the subject's named instant written the same
 * to the millisecond, which the cell also carries as label, then whichever of
 * view, pass and selection vary in the plan, so a caption fits its cell
 * whatever the second's digits. Times come from `planCaptureFrames` and the
 * sheet layout from `planCaptureLayout`, with a row's group being the views
 * times the passes.
 *
 * Frames around cuts are planned like those around events, for a video file
 * whose cuts were detected before planning.
 *
 * With `stages`, every cell above is planned once per stage of the subject's
 * build-up, stage first, as `AutoMovieEngineBuildup.resolve` answers it: the
 * cell carries its stage, its name ends in `stage-` and the stage id, its
 * caption ends in `stage` and the stage label, and its request adds every
 * part absent at the stage to `hide`, so absent parts are neither drawn nor
 * measured. Under `color` each present part that entered at a stage also
 * takes that stage's `AutoMovieRenderInspectionPalette.stage` colour, before
 * the request's own `color` entries so those still win; a part standing
 * before the first stage keeps its shade. Stage colours apply in the beauty
 * and clay passes only, where the caption then ends with the legend of every
 * stage so far, as label and colour name: `stage frame - foundation blue /
 * frame orange`. A part's pattern matches a drawable by its path or by one of
 * its `identities`, so a model or part with a display name still matches the
 * id a lineage names it by.
 *
 * It reports, before anything is drawn and naming what it refuses: a subject
 * without a name or with a raster that is not a positive whole number of
 * pixels; a view the subject does not offer, listing those it does; a `marks`
 * pattern that matches none of the subject's mark kinds; a sweep that matches
 * no drawn object; times outside the subject; and two cells that would take
 * one name. Every view text is read by `readInspectionView`, which refuses
 * malformed text; `film` and a fixed camera need no name. With `stages` it
 * also reports a subject without a build-up or without stages,
 * build-up parts whose patterns match no drawable path, listing them, for
 * `color` with more stages than the palette has stage colours, and for the
 * build-up refusals of `AutoMovieEngineBuildup.resolve`.
 */
export function planRenderCapture(
  props: IAutoMovieCapturePlanProps,
): IAutoMovieResult<IAutoMovieCapturePlan, IAutoMovieCaptureAdmissionError | IAutoMovieConstraintError | IAutoMovieInspectionViewError, null> {
  const { request, subject } = props;
  const warnings: (IAutoMovieCaptureAdmissionError | IAutoMovieConstraintError | IAutoMovieInspectionViewError)[] = [];
  if (subject.name.trim() === "")
    return refuseCaptureAdmission(
      "source", "subject.name", subject.name, "A nonempty subject name.",
      "A capture subject has no name", "Name the subject being captured.",
    );
  if (
    ![subject.width, subject.height].every(
      (size: number): boolean => Number.isSafeInteger(size) && size > 0,
    )
  )
    return refuseCaptureAdmission(
      "source", "subject", { width: subject.width, height: subject.height },
      "Positive whole pixel dimensions.",
      `Subject ${subject.name}'s raster ${subject.width}x${subject.height} is not a positive whole number of pixels`,
      "Use the subject's actual whole-pixel raster dimensions.",
    );

  // Views: well-formed, and a named one offered by the subject.
  for (const [index, view] of request.views.entries()) {
    const read: ReturnType<typeof readInspectionView> = readInspectionView(view);
    if (!read.success)
      return { ...read, errors: read.errors.map((error) => ({ ...error, path: `request.views[${index}]` })) };
    warnings.push(...(read.warnings ?? []));
    const parsed = read.value;
    if (parsed.type === "named" && !subject.views.includes(parsed.name))
      return refuseCaptureAdmission(
        "selection", `request.views[${index}]`, view,
        "A subject view, the film camera, or a camera by coordinates.",
        `Subject ${subject.name} has no view "${parsed.name}"; it offers ${subject.views.join(", ")}, film, or a camera by coordinates`,
        "Choose an offered view or specify a camera.",
      );
  }

  // Marks: every kind pattern matches a kind the subject supplies.
  for (const [index, pattern] of request.inspection.marks.entries())
    if (
      !subject.marks.some((kind: string): boolean =>
        matchInspectionPath(kind, pattern),
      )
    )
      return refuseCaptureAdmission(
        "selection", `request.inspection.marks[${index}]`, pattern,
        "A pattern matching a mark kind the subject supplies.",
        `Mark pattern "${pattern}" matches none of subject ${subject.name}'s mark kinds: ${subject.marks.join(", ") || "none"}`,
        "Choose a mark kind the subject reports.",
      );

  // Selections: the request's own, or each swept unit alone and with its neighbours.
  const swept: ReturnType<typeof planCaptureSweep> | undefined =
    request.sweep === null
      ? undefined
      : planCaptureSweep(request, subject);
  if (swept !== undefined && !swept.success) return swept;
  warnings.push(...(swept?.warnings ?? []));
  const selections: IAutoMovieCaptureSelection[] =
    swept?.value ?? [{ kind: "whole", parts: request.inspection.parts }];

  // Stages: each completed stage of the subject's build-up, or one unstaged pass.
  const stagedPlan: ReturnType<typeof planCaptureStage> | undefined =
    request.stages === undefined
      ? undefined
      : planCaptureStage(
          request.stages,
          subject,
          request.inspection,
          request.passes.some(passDrawsColors),
        );
  if (stagedPlan !== undefined && !stagedPlan.success) return stagedPlan;
  warnings.push(...(stagedPlan?.warnings ?? []));
  const stages: (ICaptureStage | null)[] = stagedPlan?.value ?? [null];

  // Times, then every cell.
  const cue: ReturnType<typeof resolveCaptureCue> | undefined =
    request.cue === undefined
      ? undefined
      : resolveCaptureCue(subject, request.cue);
  if (cue !== undefined && !cue.success) return cue;
  warnings.push(...(cue?.warnings ?? []));
  const playedCue: Readonly<IAutoMoviePlaybackEvent> | undefined = cue?.value;
  const frames: ReturnType<typeof planCaptureFrames> = planCaptureFrames({
    durationSeconds: subject.durationSeconds,
    fps: subject.fps,
    sampling:
      playedCue === undefined ? request.sampling : { kind: "at", seconds: [] },
    events: playedCue === undefined ? request.events : [playedCue.globalTime],
    cuts: props.cuts,
    window: request.window,
  });
  if (!frames.success) return frames;
  warnings.push(...(frames.warnings ?? []));
  const { times, windows } = frames.value;
  if (
    playedCue !== undefined &&
    !times.some(
      (time: IAutoMovieCaptureTime): boolean =>
        time.seconds === playedCue.globalTime,
    )
  ) {
    // The neighboring native frame never stands in for an exact played pose.
    times.push({ seconds: playedCue.globalTime, frame: null });
    times.sort(
      (left: IAutoMovieCaptureTime, right: IAutoMovieCaptureTime): number =>
        left.seconds - right.seconds,
    );
  }
  const cells: IAutoMovieCaptureCell[] = [];
  const names: Map<string, string> = new Map();

  // Named instants by their second to the millisecond, the resolution a cell is named at.
  const labels: Map<string, string> = new Map(
    (subject.instants ?? []).map(
      (instant: IAutoMovieCaptureInstant): [string, string] => [
        instant.seconds.toFixed(3),
        instant.label,
      ],
    ),
  );
  for (const staged of stages)
    for (const selection of selections)
      for (const time of times)
        for (const view of request.views)
          for (const pass of request.passes) {
            const atCue: boolean =
              playedCue !== undefined && playedCue.globalTime === time.seconds;
            const name: string = [
              `t${time.seconds.toFixed(3).padStart(7, "0")}`,
              ...(atCue && time.frame === null ? ["pose"] : []),
              captureFileSlug(view),
              pass,
              ...(selection.kind === "whole"
                ? []
                : [selection.kind, captureFileSlug(selection.unit)]),
              ...(staged === null
                ? []
                : ["stage", captureFileSlug(staged.state.stage.id)]),
            ].join("-");
            const key: string = name.toLowerCase();
            const previous: string | undefined = names.get(key);
            if (previous !== undefined)
              return refuseCaptureAdmission(
                "layout", "request", { previous, name },
                "One portable file name per planned still.",
                `Capture cells "${previous}" and "${name}" would write the same PNG on a case-insensitive file system. Choose times, views, swept units or stage ids that give distinct file names.`,
                "Choose times, views, swept units or stages with distinct names.",
              );
            names.set(key, name);
            const label: string | null = atCue
              ? playedCue!.id
              : (labels.get(time.seconds.toFixed(3)) ?? null);
            cells.push({
              index: cells.length,
              name,
              selection,
              time,
              view,
              pass,
              ...(staged === null ? {} : { stage: staged.state.stage }),
              request: stageCaptureInspection(
                request.inspection,
                pass,
                selection,
                staged,
              ),
              label,
              caption: planCaptureCaption(
                request,
                selections.length,
                time,
                label,
                view,
                pass,
                selection,
                staged,
              ),
            });
          }

  const layout: ReturnType<typeof planCaptureLayout> = planCaptureLayout({
      width: subject.width,
      height: subject.height,
      count: cells.length,
      group: request.views.length * request.passes.length,
      budget: request.budget,
      // A cell the draw fails is captioned with " not drawn" after its caption.
      captions: cells.map(
        (cell: IAutoMovieCaptureCell): string => `${cell.caption} not drawn`,
      ),
  });
  if (!layout.success) return layout;
  warnings.push(...(layout.warnings ?? []));
  const value: IAutoMovieCapturePlan = {
    subject,
    request,
    times,
    windows,
    ...(playedCue === undefined ? {} : { playedCue }),
    cells,
    layout: layout.value,
  };
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
