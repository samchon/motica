import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import {
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanHandToFace,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanTarget,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { readMotionHumanHeld } from "../../compose/motionHumanHeld";
import { prepareOffset } from "../../hand-placement/human-hand/prepareOffset";
import { readHumanHeldPoint } from "../prepareHumanHeldPoint";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

/** Pivot a kept grasp at the face while pointing a separate prop site outward. */
export function prepareAimedFaceGrip(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  prop: string,
  pivot: IFaceGripPivot,
  aim: IAutoMovieMotionHumanHandToFace.IAim,
  grip: IAutoMovieMotionHumanGrasp.IKey,
): IAutoMovieResult<IAutoMovieMotionHumanGrasp.IKey, IAutoMovieMotionError, null> {
  const holding: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(context, side, prop);
  if (!holding.success) return holding;
  const site: ReturnType<typeof readHumanHeldPoint> = readHumanHeldPoint(holding.value);
  const heldPivot: ReturnType<typeof site> = site(pivot.site, context.offset);
  const heldRay: typeof heldPivot = pivot.site === aim.site ? heldPivot : site(aim.site, context.offset);
  const warnings: IAutoMovieMotionError[] = [...(holding.warnings ?? []), ...(heldPivot.warnings ?? []), ...(heldRay === heldPivot ? [] : heldRay.warnings ?? [])];
  if (!heldPivot.success || !heldRay.success) return {
    warnings,
    success: false,
    value: null,
    errors: [
      ...(heldPivot.success ? [] : heldPivot.errors),
      ...(heldRay.success || heldRay === heldPivot ? [] : heldRay.errors),
    ],
  };
  const anchor: IAutoMovieMotionHumanHeld.IPointResult = heldPivot.value;
  const ray: IAutoMovieMotionHumanHeld.IPointResult = heldRay.value;
  const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    ray.point,
    anchor.point,
  );
  const targetFrame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(
    context,
    { target: aim.target },
  )(0);
  if (!targetFrame.success) return withContactWarnings(targetFrame, holding, heldPivot, heldRay === heldPivot ? undefined : heldRay);
  const target: IAutoMovieVector3 = targetFrame.value.position;
  const toward: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    target,
    pivot.place.point,
  );
  // Rotating about the pivot preserves distance to it. Intersect the
  // forward lens ray with that sphere, then align its hit with the target.
  const projection: number = AutoMovieEngineVector3.dot(offset, ray.direction);
  const span: number =
    AutoMovieEngineVector3.dot(toward, toward) -
    Math.max(0, AutoMovieEngineVector3.dot(offset, offset) - projection ** 2);
  const forward: number = Math.sqrt(span) - projection;
  if (
    !(forward > 0) ||
    AutoMovieEngineVector3.dot(toward, pivot.place.normal) <= 0
  )
    return withContactWarnings(humanValidationFailure(context, [{
      kind: "reach",
      axis: "target",
      value: target,
      reason: `the ray from ${prop}.${aim.site} cannot reach that target while ${prop}.${pivot.site} stays at the face`,
      fix: "aim farther in front of the face",
    }], 0, pivot.place.point), { warnings }, targetFrame);
  const hit: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    offset,
    AutoMovieEngineVector3.scale(ray.direction, forward),
  );
  const initial: IAutoMovieQuaternion = grip.wrist.rotation;
  const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize(
    AutoMovieEngineQuaternion.multiply(
      AutoMovieEngineMath.rotationBetween(
        AutoMovieEngineQuaternion.rotateVector(initial, hit),
        toward,
      ),
      initial,
    ),
  );
  const local: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    prepareOffset(context.body, side, "grip")().point,
    anchor.point,
  );
  return {
    success: true,
    warnings: [...warnings, ...(targetFrame.warnings ?? [])],
    value: {
      posture: grip.posture,
      bend: grip.bend,
      wrist: {
        point: AutoMovieEngineVector3.subtract(
          pivot.place.point,
          AutoMovieEngineQuaternion.rotateVector(rotation, local),
        ),
        rotation,
      },
    },
  };
}

/** The held material site and its fitted world placement. */
interface IFaceGripPivot {
  site: string;
  place: Pick<IAutoMovieMotionHumanTarget.IPlace, "point" | "normal">;
}
