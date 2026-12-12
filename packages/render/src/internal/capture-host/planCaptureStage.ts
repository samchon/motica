import { AutoMovieEngineBuildup } from "@automovie/engine";
import type {
  AutoMovieCaptureStages,
  IAutoMovieBuildup,
  IAutoMovieBuildupState,
  IAutoMovieCaptureAdmissionError,
  IAutoMovieCaptureSubject,
  IAutoMovieConstraintError,
  IAutoMovieInspectionColorAssignment,
  IAutoMovieInspectionDrawable,
  IAutoMovieInspectionRequest,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieRenderInspectionPalette } from "../../scene/AutoMovieRenderInspectionPalette";
import { INSPECTION_PALETTE } from "../inspection-identity/INSPECTION_PALETTE";
import { matchInspectionPath } from "../inspection-identity/matchInspectionPath";
import type { ICaptureStage } from "./ICaptureStage";
import { refuseCaptureAdmission } from "./refuseCaptureAdmission";

/**
 * Every stage of the subject's build-up as the engine resolves it.
 *
 * A part pattern must match a drawable by its path or by one of its identity
 * paths, because a staged part the scene does not draw is the "missing part"
 * this capture exists to catch, and catching it here refuses before any cell
 * is drawn instead of failing every cell. A stage colour is the palette entry
 * at the index of the stage the part enters at; the palette is never cycled,
 * since two stages sharing a colour would make a part landing in the wrong one
 * of them invisible, so `color` refuses a build-up with more stages than the
 * palette has colours.
 *
 * The legend runs from the first stage to the cell's own: every part standing
 * at a stage entered at or before it, so no later stage's colour can appear in
 * its picture, and the caption stays as short as the picture allows.
 */
export function planCaptureStage(
  stages: AutoMovieCaptureStages,
  subject: IAutoMovieCaptureSubject,
  inspection: IAutoMovieInspectionRequest,
  drawColors: boolean,
): IAutoMovieResult<ICaptureStage[], IAutoMovieCaptureAdmissionError | IAutoMovieConstraintError, null> {
  const buildup: IAutoMovieBuildup | undefined = subject.buildup;
  if (buildup === undefined)
    return refuseCaptureAdmission(
      "buildup", "request.stages", stages, "A subject with a declared build-up.",
      `Capture stages=${stages} needs a build-up, and subject ${subject.name} declares none`,
      "Supply a build-up or draw the subject without its stages.",
    );
  if (buildup.stages.length === 0)
    return refuseCaptureAdmission(
      "buildup", "subject.buildup.stages", buildup.stages, "At least one build-up stage.",
      `Subject ${subject.name}'s build-up declares no stage`,
      "Declare a stage to capture or remove the stage request.",
    );
  const palette: readonly AutoMovieRenderInspectionPalette.IStageColor[] =
    INSPECTION_PALETTE.stage;
  if (stages === "color" && buildup.stages.length > palette.length)
    return refuseCaptureAdmission(
      "buildup", "request.stages", { stages, count: buildup.stages.length },
      `At most ${palette.length} coloured stages.`,
      `Subject ${subject.name}'s build-up has ${buildup.stages.length} stages, but stages=color has ${palette.length} distinct stage colours; group stages or use stages=plain`,
      "Group stages or capture them with stages=plain.",
    );
  const missing: string[] = buildup.parts
    .map((part: IAutoMovieBuildup.IPart): string => part.pattern)
    .filter(
      (pattern: string): boolean =>
        !subject.drawables.some(
          (drawable: IAutoMovieInspectionDrawable): boolean =>
            matchInspectionPath(drawable.path, pattern) ||
            (drawable.identities ?? []).some((identity: string): boolean =>
              matchInspectionPath(identity, pattern),
            ),
        ),
    );
  if (missing.length !== 0)
    return refuseCaptureAdmission(
      "buildup", "subject.buildup.parts", missing, "Patterns matching drawn paths or identities.",
      `Build-up parts of subject ${subject.name} match no drawn object: ${missing.join(", ")}`,
      "Name drawn parts in the build-up or stage the missing parts.",
    );
  const prepared: ReturnType<typeof AutoMovieEngineBuildup.prepare> =
    AutoMovieEngineBuildup.prepare(buildup);
  if (!prepared.success) return prepared;
  const { positions, at } = prepared.value;
  const value: ICaptureStage[] = [];
  for (const entry of buildup.stages) {
    const resolved: ReturnType<typeof at> = at(entry.id);
    if (!resolved.success) return resolved;
    const state: IAutoMovieBuildupState = resolved.value;
    const hide: string[] = [
      ...inspection.hide,
      ...state.absent.map((part: IAutoMovieBuildup.IPart): string => part.pattern),
    ];
    if (stages === "plain" || !drawColors) {
      value.push({ state, hide, color: inspection.color, legend: "" });
      continue;
    }
    value.push({
      state,
      hide,
      color: [
        ...state.present
          .filter(
            (part: IAutoMovieBuildup.IPart): boolean => part.enters !== null,
          )
          .map(
            (
              part: IAutoMovieBuildup.IPart,
            ): IAutoMovieInspectionColorAssignment => ({
              pattern: part.pattern,
              color: palette[positions.get(part.enters!)!]!.color,
            }),
          ),
        ...inspection.color,
      ],
      legend: buildup.stages
        .slice(0, state.index + 1)
        .map(
          (completed: IAutoMovieBuildup.IStage, index: number): string =>
            `${completed.label} ${palette[index]!.name}`,
        )
        .join(" / "),
    });
  }
  return { ...prepared, value };
}
