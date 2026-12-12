import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMovieResult,
} from "@automovie/interface";

import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { readHumanObjectArticulation } from "../../object-articulation/readHumanObjectArticulation";
import type { IKeyboardMaterial } from "./IKeyboardMaterial";

/** Read a deck at the opening second, requesting posed geometry only for a moving cover. */
export function readKeyboardMaterial(
  read: IAutoMovieMotionHumanPropReader,
  time: number,
): IAutoMovieResult<IKeyboardMaterial, IAutoMovieMotionError, null> {
  // The fixed deck is the intended bearing surface. A moving cover can
  // obstruct the key travel below it.
  const driven: ReadonlySet<string> = new Set((read.prop.affordances ?? [])
    .flatMap((affordance: IAutoMovieAffordance): string[] =>
      affordance.kind === "hinge" ? (affordance.parts ?? []) : [],
    ));
  if (driven.size === 0)
    return { success: true, value: { frame: read.frame(time), covers: [] } };

  const snapshot: IAutoMovieMotionHumanPropReader.ISnapshot | undefined = read.snapshot?.(time);
  const prop: IAutoMovieMotionHumanProp = read.prop;
  let shapes: readonly IAutoMoviePhysicalShape[] | undefined = snapshot?.posed.shapes;
  const warnings: IAutoMovieMotionError[] = [];
  const errors: IAutoMovieMotionError[] = [];
  for (const finding of snapshot?.diagnostics ?? []) {
    const motion: IAutoMovieMotionError = report(finding);
    if (finding.severity === "error") errors.push(motion);
    else warnings.push(motion);
  }
  if (snapshot === undefined) {
    if (prop.poseAt === undefined && prop.articulate === undefined) shapes = prop.shapes;
    else {
      const state: Readonly<Record<string, number>> = read.state?.(time) ?? {};
      const posed: IAutoMovieMotionHumanProp.IPosed | undefined = prop.poseAt?.(time, state);
      if (posed !== undefined) shapes = posed.shapes;
      else if (prop.articulate !== undefined) {
        const articulation: IAutoMovieMotionHumanProp.ArticulationResult = readHumanObjectArticulation(prop, state);
        warnings.push(...(articulation.warnings ?? []).map(report));
        if (articulation.success) shapes = articulation.value.shapes;
        else errors.push(...articulation.errors.map(report));
      } else shapes = prop.shapes;
    }
  }
  const notices: Pick<ReturnType<typeof readKeyboardMaterial>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (errors.length > 0) return { success: false, value: null, errors, ...notices };
  const covers: IAutoMoviePhysicalShape[] = (shapes ?? []).filter(
    (shape: IAutoMoviePhysicalShape): boolean => driven.has(shape.id),
  );
  return { success: true, value: { frame: snapshot?.frame ?? read.frame(time), covers }, ...notices };

  function report(finding: IAutoMovieArchetypeError): IAutoMovieMotionError {
    return toHumanMotionError({
      kind: "affordance",
      axis: finding.path,
      value: finding.value,
      feasible: finding.feasible,
      reason: finding.reason,
      fix: finding.fix,
      source: finding,
    }, finding.location?.filmTime ?? time, finding.location?.point, finding.severity);
  }
}
