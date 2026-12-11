import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrip,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { prepareSelectiveSetDownPinch } from "../grasp/prepareSelectiveSetDownPinch";
import { mapHumanGripGeometryFinding } from "../grasp/mapHumanGripGeometryFinding";
import type { IGrasp } from "./IGrasp";
import { acquiredGrip } from "./acquiredGrip";
import { prepareHandBackTurn } from "./prepareHandBackTurn";
import { readGripSocket } from "./readGripSocket";

/** A rigid box offers opposed faces at the material grip's declared aperture. */
export function prepareBoxAcquisitions<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGrip.IOn<Instant>,
  subject: string,
  grasp: IGrasp,
  closed: number,
): IAutoMovieResult<readonly IGrasp[], IAutoMovieMotionError, null> {
  const [collider, extra] = grasp.colliders ?? [];
  if (
    grasp.kind !== "precision" ||
    collider?.shape.kind !== "box" ||
    extra !== undefined ||
    grasp.aperture === undefined ||
    Math.abs(2 * collider.shape.halfExtents.x - grasp.aperture) >
      AutoMovieEngineFilmTolerance.REFINEMENT
  )
    return { success: true, value: [] };
  const shape = collider.shape;
  const fitted: ReturnType<typeof prepareSelectiveSetDownPinch> = prepareSelectiveSetDownPinch(context.body, props.side, shape);
  function finding(source: NonNullable<typeof fitted.warnings>[number]): IAutoMovieMotionError {
    return source.domain === "motion" ? source : mapHumanGripGeometryFinding(source, context.offset + closed, context.subject);
  }
  const warnings: readonly IAutoMovieMotionError[] | undefined = fitted.warnings?.map(finding);
  const findings: Pick<IAutoMovieResult.ISuccess<readonly IGrasp[], IAutoMovieMotionError>, "warnings"> =
    warnings === undefined ? {} : { warnings };
  if (!fitted.success) {
    if (fitted.errors.every((error) => error.domain === "motion" && error.kind === "affordance" && error.axis === "item"))
      return { success: true, value: [], ...findings };
    return { success: false, value: null, errors: fitted.errors.map(finding), ...findings };
  }
  const pinch: typeof fitted.value = fitted.value;
  if (pinch?.item === undefined) return { success: true, value: [], ...findings };
  const wristAt = AutoMovieEngineRigidTransform.prepareParent(pinch.item);
  const target: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: props.target })(closed);
  if (!target.success) return withContactWarnings(target, findings);
  const local: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> =
    AutoMovieEngineRigidTransform.prepareRelative(target.value);
  const rest = readGripSocket(context.body, props.side);
  const symmetry = context.prop(subject).prop.affordances?.find(
    ({ id }) => id === props.target.site,
  )?.symmetry;
  const frames = [collider.frame];
  if (symmetry === "round" || symmetry === "half") {
    const world = AutoMovieEngineRigidTransform.prepareCompose(collider.frame)(
      shape.transform,
    );
    frames.push(
      AutoMovieEngineRigidTransform.prepareParent(shape.transform)({
        position: world.position,
        rotation: AutoMovieEngineQuaternion.multiply(
          world.rotation,
          prepareHandBackTurn(180),
        ),
      }),
    );
  }
  const value: readonly IGrasp[] = frames.map((frame: IAutoMovieRigidTransform): IGrasp => {
    const wrist: IAutoMovieRigidTransform = wristAt(frame);
    return acquiredGrip(
      { ...grasp, opposedPads: true },
      props.target,
      local,
      rest,
      { point: wrist.position, rotation: wrist.rotation },
      pinch.joints,
    );
  });
  return withContactWarnings({ ...target, value }, findings);
}
