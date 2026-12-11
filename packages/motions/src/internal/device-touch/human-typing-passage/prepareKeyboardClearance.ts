import { AutoMovieEnginePhysics } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanTypeText,
  IAutoMoviePhysicalShape,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { readHumanObjectArticulation } from "../../object-articulation/readHumanObjectArticulation";
import type { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import { HOVER as HUMAN_TYPING_PASSAGE_HOVER } from "./HOVER";
import type { IKeyboardStroke } from "./IKeyboardStroke";
import { TRAVEL as HUMAN_TYPING_PASSAGE_TRAVEL } from "./TRAVEL";

/** Admit the measured cover pose against the selected fingertips' paths. */
export function prepareKeyboardClearance(
  read: IAutoMovieMotionHumanPropReader,
  framePoint: ReturnType<typeof prepareHumanFramePoint>,
  keys: readonly IAutoMovieMotionHumanTypeText.IKeyResult[],
  home: readonly IAutoMovieVector3[],
  time: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  // The fixed deck is the intended bearing surface. A moving cover can
  // obstruct the key travel below it.
  const driven: ReadonlySet<string> = new Set((read.prop.affordances ?? [])
    .flatMap((affordance: IAutoMovieAffordance): string[] =>
      affordance.kind === "hinge" ? (affordance.parts ?? []) : [],
    ));
  if (driven.size === 0) return { success: true, value: undefined };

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
  const notices: Pick<ReturnType<typeof prepareKeyboardClearance>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (errors.length > 0) return { success: false, value: null, errors, ...notices };
  const covers: IAutoMoviePhysicalShape[] = (shapes ?? []).filter(
    (shape: IAutoMoviePhysicalShape): boolean => driven.has(shape.id),
  );
  if (covers.length === 0) return { success: true, value: undefined, ...notices };

  const strokes: IKeyboardStroke[] = keys.map(
    (key: IAutoMovieMotionHumanTypeText.IKeyResult): IKeyboardStroke => ({
      from: framePoint({ ...key.at, y: HUMAN_TYPING_PASSAGE_HOVER }),
      to: framePoint({ ...key.at, y: -HUMAN_TYPING_PASSAGE_TRAVEL }),
    }),
  );
  const resting: IAutoMovieVector3[] = home.map(
    (position: IAutoMovieVector3): IAutoMovieVector3 =>
      framePoint({ ...position, y: HUMAN_TYPING_PASSAGE_HOVER }),
  );
  const propFrame: IAutoMovieRigidTransform = snapshot?.frame ?? read.frame(time);
  const roundoff: number = 1e-9;
  for (const shape of covers) {
    const distance: AutoMovieEnginePhysics.SegmentDistance =
      AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape)(propFrame);
    if (
      resting.some((point: IAutoMovieVector3): boolean => distance(point, point) < -roundoff) ||
      strokes.some((stroke: IKeyboardStroke): boolean => distance(stroke.from, stroke.to) < -roundoff)
    )
      return {
        ...refuseHumanMotion({
          kind: "affordance",
          axis: "keyboard",
          value: prop.subject,
          reason: `${shape.id} crosses the fingertip path over ${prop.subject}'s keys`,
          fix: "open the cover clear of the keys before typing",
        }, time),
        ...notices,
      };
  }
  return { success: true, value: undefined, ...notices };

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
