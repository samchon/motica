import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMath,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieSwivelSeed,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareFitHumanLimb } from "../../arm-pose-planning/prepareFitHumanLimb";
import {
  prepareAssembleHumanPosture,
} from "../../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareReadHumanLimbSeed } from "../../body-kinematics/prepareReadHumanLimbSeed";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { refuseMovingGrip } from "../../grasp/refuseMovingGrip";
import { prepareHumanBeneathObservation } from "../../reference-frames/prepareHumanBeneathObservation";
import { prepareLayPreparedLimb } from "../prepareLayPreparedLimb";
import { prepareReadPreparedRotation } from "../prepareReadPreparedRotation";
import type { IGripArrivalRates } from "./IGripArrivalRates";
import { refineGripArrivalRates } from "./refineGripArrivalRates";

/** Continue the fixed wrist attitude along its velocity at the closing key. */
export function gripArrivalRates(
  context: IAutoMovieMotionHumanActionContext,
  track: IAutoMovieMotionHumanPreparedLimb,
  point: IAutoMovieVector3,
  velocity: IAutoMovieVector3,
  closed: number,
  step: number,
): IAutoMovieResult<IGripArrivalRates, IAutoMovieMotionError, null> {
  const { body } = context;
  const under: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context);
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(body);
  const joint: AutoMovieHumanoidBone =
    track.limb === "leftArm" ? "leftLowerArm" : "rightLowerArm";
  const bones: ReturnType<typeof preparePoseBones> = preparePoseBones(body, [
    joint,
  ]);
  const lay: ReturnType<typeof prepareLayPreparedLimb> =
    prepareLayPreparedLimb(body, track);
  const center: ReturnType<typeof under> = under(closed);
  if (!center.success) return center;
  const posture: IAutoMovieMotionHumanPosture = center.value;
  const shown: IAutoMoviePose = assemble(lay(closed, [], posture)).pose;
  const bend: IAutoMovieVector3 =
    bones(shown)[AutoMovieEngineBoneIndex[joint]]!.worldPosition;
  const rotation: IAutoMovieQuaternion =
    prepareReadPreparedRotation(track.rotation)(closed);
  const fit: ReturnType<typeof prepareFitHumanLimb> =
    prepareFitHumanLimb(body, track.limb);
  const goal: IAutoMovieHumanLimbGoal = { point, rotation, bend, touch: true };
  const closure: IAutoMovieSwivelSeed | null =
    prepareReadHumanLimbSeed(body, track.limb)(shown);
  if (closure === null)
    return withContactWarnings(refuseMovingGrip(context, closed, "the wrist has no hinged fit at the moving key"), center);
  function at(delta: number, near: IAutoMovieSwivelSeed, lower: ReturnType<typeof under>): IAutoMovieResult<IAutoMovieSwivelSeed, IAutoMovieMotionError, null> {
    if (!lower.success) return lower;
    context.work?.({
      kind: "fit",
      operation: "fitHumanLimb",
      command: "AutoMovieMotionHumanGrip.on",
    });
    const fitted: ReturnType<typeof fit> = fit(
      assemble(lower.value).pose,
      {
        ...goal,
        point: AutoMovieEngineVector3.addScaled(point, velocity, delta),
      },
      [],
      undefined,
      { ...near, tolerance: AutoMovieEngineRomTolerance },
      context.offset + closed + delta,
    );
    if (!fitted.success) return withContactWarnings(fitted, lower);
    const seed: IAutoMovieSwivelSeed | null = fitted.value.seed;
    return seed !== null && !seed.unreached
      ? withContactWarnings({ ...fitted, value: seed }, lower)
      : withContactWarnings(refuseMovingGrip(context, closed + delta, "the wrist cannot keep its attitude through the moving key"), lower, fitted);
  }
  const left: ReturnType<typeof at> = at(-step, closure, under(closed - step));
  const forward: ReturnType<typeof under> = under(closed + step);
  const right: ReturnType<typeof at> = at(step, closure, forward);
  if (!left.success || !right.success)
    return withContactWarnings({
      success: false, value: null,
      errors: [...(left.success ? [] : left.errors), ...(right.success ? [] : right.errors)],
    }, center, left, right);
  const before: IAutoMovieSwivelSeed = left.value;
  const after: IAutoMovieSwivelSeed = right.value;
  const scale: number = Math.PI / (360 * step);
  // The wrist has no axial twist channel. The elbow swivel and forearm
  // twist continue its fixed world attitude while the wrist translates.
  const rates: IGripArrivalRates = {
    swivel: scale * AutoMovieEngineMath.shortestDegrees(
      after.swivel - before.swivel,
    ),
    twist: scale * AutoMovieEngineMath.shortestDegrees(
      (after.twist ?? 0) - (before.twist ?? 0),
    ),
  };
  const elapsed: number = Math.min(step, Math.cbrt(Number.EPSILON));
  const sample: ReturnType<typeof under> = elapsed === step ? forward : under(closed + elapsed);
  if (!sample.success) return withContactWarnings(sample, center, left, right);
  const value: IGripArrivalRates = refineGripArrivalRates(
    context,
    track,
    posture,
    sample.value,
    point,
    rotation,
    velocity,
    closed,
    elapsed,
    rates,
  );
  return withContactWarnings({ success: true, value }, center, left, right, elapsed === step ? undefined : sample);
}
