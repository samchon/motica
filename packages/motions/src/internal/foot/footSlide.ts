import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { IFootCommandFrame } from "./IFootCommandFrame";
import { fitFootCommand } from "./fitFootCommand";
import { footCommandContact } from "./footCommandContact";
import { forward } from "./forward";
import { prepareFootCommandFrame } from "./prepareFootCommandFrame";

/**
 * Slide a planted foot on its support and hold it at the stop.
 */
export function footSlide<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFoot.ISlide<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { phases, side }: IAutoMovieMotionHumanFoot.ISlide<Instant> = props;
  const start: number = phases.time(props.start);
  const end: number = phases.time(props.end);
  const window: ReturnType<typeof forward> = forward(context, props.end, start, end);
  if (!window.success) return window;
  const foot: IAutoMovieMotionHumanEntryState.IFoot = context.entry.feet[side];
  if (!foot.planted)
    return humanValidationFailure(context, [{
      kind: "base",
      axis: "side",
      value: side,
      reason: "a slide needs a foot that already bears on its support",
      fix: "plant the sliding foot before starting the slide",
    }], start, foot.ankle);
  const bound: ReturnType<typeof prepareFootCommandFrame> = prepareFootCommandFrame(
    context,
    side,
    "slide",
    start,
  );
  if (!bound.success) return bound;
  const frame: IFootCommandFrame = bound.value;
  const opening: IAutoMovieRigidTransform | undefined = frame.opening;
  const inverse: IAutoMovieQuaternion | undefined = opening === undefined
    ? undefined
    : AutoMovieEngineQuaternion.inverse(opening.rotation);
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> | undefined =
    context.beneath?.length ? prepareHumanBeneathObservation(context) : undefined;
  const entered: ReturnType<NonNullable<typeof beneath>> | undefined = beneath?.(start);
  if (entered?.success === false) return withContactWarnings(entered, bound);
  const posture: IAutoMovieMotionHumanPosture = entered?.value ?? context.entry.posture;
  const assemble = beneath === undefined
    ? undefined
    : prepareAssembleHumanPosture(context.body);
  const first: IAutoMoviePose = assemble?.(posture).pose ?? context.entry.pose;
  const readBones: ReturnType<typeof preparePoseBones> = preparePoseBones(
    context.body,
    [`${side}Foot`, `${side}LowerLeg`],
  );
  const bones: IAutoMovieResolvedBones = readBones(first);
  const displayed = bones[AutoMovieEngineBoneIndex[`${side}Foot`]]!;
  const bearing: "sole" | "ball" | "heel" = props.part ?? "sole";
  const offset: IAutoMovieVector3 = prepareHumanFootOffset(context.body, side, bearing)();
  if (frame.support.kind === "ground") {
    const elevation: number = frame.support.height ?? 0;
    const height: number =
      displayed.worldPosition.y +
      AutoMovieEngineQuaternion.rotateVector(displayed.worldRotation, offset).y;
    if (Math.abs(height - elevation) > AutoMovieEngineFilmTolerance.RIGID)
      return withContactWarnings(humanValidationFailure(context, [{
        kind: "base",
        axis: "side",
        value: side,
        reason: `the ${side} ${bearing} is ${(height - elevation).toFixed(3)} m from its support plane`,
        fix: "start with the selected sole part on the support",
      }], start, displayed.worldPosition), bound, entered);
  }
  const bend: IAutoMovieVector3 =
    bones[AutoMovieEngineBoneIndex[`${side}LowerLeg`]]!.worldPosition;
  const world: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    humanPostureHeading(posture),
    props.along,
  );
  const along: IAutoMovieVector3 = inverse === undefined
    ? world
    : AutoMovieEngineQuaternion.rotateVector(inverse, world);
  if (Math.abs(along.y) > AutoMovieEngineFilmTolerance.RIGID)
    return withContactWarnings(humanValidationFailure(context, [{
      kind: "parameter",
      axis: "along",
      value: along.y,
      reason: "the travel has a component normal to the support",
      fix: "give a travel vector along the support plane",
    }], start, displayed.worldPosition), bound, entered);
  const local: ((point: IAutoMovieVector3) => IAutoMovieVector3) | undefined =
    opening === undefined
      ? undefined
      : AutoMovieEngineRigidTransform.prepareLocalPoint(opening);
  const origin: IAutoMovieVector3 = local?.(displayed.worldPosition) ?? displayed.worldPosition;
  const target: IAutoMovieVector3 = AutoMovieEngineVector3.add(origin, {
    ...along,
    y: 0,
  });
  const goal: IHumanLimbKey["goal"] = {
    point: origin,
    bend: local?.(bend) ?? bend,
    rotation: inverse === undefined
      ? displayed.worldRotation
      : AutoMovieEngineQuaternion.multiply(inverse, displayed.worldRotation),
    reach: "exact",
  };
  const closed: IAutoMovieResult<IAutoMovieRigidTransform | undefined, IAutoMovieMotionError, null> =
    frame.at?.(end) ?? { success: true, value: undefined };
  if (!closed.success) return withContactWarnings(closed, bound, entered);
  const closing: IAutoMovieRigidTransform | undefined = closed.value;
  const exited: ReturnType<NonNullable<typeof beneath>> | undefined = beneath?.(end);
  if (exited?.success === false) return withContactWarnings(exited, bound, entered, closed);
  const last: IAutoMoviePose =
    assemble === undefined || exited === undefined
      ? first
      : assemble(exited.value).pose;
  const fitted: ReturnType<typeof fitFootCommand> = fitFootCommand(
    context,
    side,
    "slide",
    start,
    phases.end,
    [
      {
        type: "stop",
        time: start,
        pose: first,
        goal,
        ...(opening === undefined ? {} : { frame: opening }),
      },
      {
        type: "stop",
        time: end,
        pose: last,
        goal: { ...goal, point: target },
        ...(closing === undefined ? {} : { frame: closing }),
      },
    ],
    frame.input,
    AutoMovieEngineVector3.length(along),
  );
  if (!fitted.success) return withContactWarnings(fitted, bound, entered, closed, exited);
  const track: IAutoMovieMotionHumanPreparedLimb = fitted.value;
  const point: IAutoMovieMotionHumanContactWindow.Socket =
    bearing === "sole" ? { type: "point", point: offset } : bearing;
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [track],
    inputs: frame.input === undefined ? [] : [frame.input],
    contacts: [
      footCommandContact(
        side,
        frame.support,
        "bear",
        point,
        start,
        end,
        phases.end,
      ),
      footCommandContact(
        side,
        frame.support,
        "plant",
        point,
        end,
        phases.end,
        phases.end,
      ),
    ],
  });
  return withContactWarnings({ ...fitted, value }, bound, entered, closed, exited);
}
