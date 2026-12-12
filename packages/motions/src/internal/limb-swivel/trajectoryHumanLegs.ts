import type {
  AutoMovieHumanLimb,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPosture,
  IAutoMovieSwivelSeed,
} from "@automovie/interface";

import { prepareReadHumanLimbSeed } from "../body-kinematics/prepareReadHumanLimbSeed";
import type { TrajectoryHumanLegsSeeded } from "../rider-placement/mount-transfers/TrajectoryHumanLegsSeeded";
import type { ITrajectoryHumanLegsProps } from "./ITrajectoryHumanLegsProps";
import type { TrajectoryLimbSwivelsReader } from "./TrajectoryLimbSwivelsReader";
import { trajectoryLimbSwivelsSwivels } from "./trajectoryLimbSwivelsSwivels";

/**
 * A law's leg goals traced once over its action, so every reader of its
 * posture places the legs at one configuration
 * (`IAutoMovieHumanLimbGoal.seed`): the legs' swivel-and-branch trajectory on the
 * frame grid and at the law's instants (`trajectoryLimbSwivels`, on the legs
 * alone), its first knot placed at each leg as the action was entered and every
 * later knot continuing the one before (Tolani, Goswami and Badler 2000,
 * section 3.2.4: the swivel is the limb's one free coordinate on its goal). The
 * law stamps each second's seeds on its leg goals before anything reads its
 * posture's bones (a seated hand laid on the thigh its leg places), so the
 * display, the arm planner's base and the law itself read one thigh, and no
 * reader searches a leg's swivel.
 * Parameter props: The legs' posture, the span, its instants and the entry.
 * Returns: The stamp of a second's seeds on a posture's leg goals.
 */
export function trajectoryHumanLegs(
  props: ITrajectoryHumanLegsProps,
): IAutoMovieResult<TrajectoryHumanLegsSeeded, IAutoMovieMotionError, null> {
  const left: IAutoMovieSwivelSeed | null = prepareReadHumanLimbSeed(
    props.body,
    "leftLeg",
  )(props.entry);
  const right: IAutoMovieSwivelSeed | null = prepareReadHumanLimbSeed(
    props.body,
    "rightLeg",
  )(props.entry);
  const path: ReturnType<typeof trajectoryLimbSwivelsSwivels> = trajectoryLimbSwivelsSwivels({
    body: props.body,
    // The legs' goals alone, with the root and the trunk that carry them: a
    // knot fits no arm, and reads no bone an arm goal places.
    posture: (t: number): IAutoMovieMotionHumanPosture => {
      const posture: IAutoMovieMotionHumanPosture = props.posture(t);
      return { ...posture, limbs: legsOf(posture) };
    },
    limbs: LEGS,
    span: props.span,
    ...(props.instants === undefined ? {} : { instants: props.instants }),
    entry: {
      ...(left === null ? {} : { leftLeg: left }),
      ...(right === null ? {} : { rightLeg: right }),
    },
  });

  if (!path.success) return path;
  const swivels: TrajectoryLimbSwivelsReader = path.value;
  function stamp(
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): IAutoMovieMotionHumanPosture {
    const { leftLeg, rightLeg }: IAutoMovieMotionHumanPosture["limbs"] =
      posture.limbs;
    if (leftLeg === undefined && rightLeg === undefined) return posture;
    const seeds: Readonly<
      Partial<Record<AutoMovieHumanLimb, IAutoMovieSwivelSeed>>
    > = swivels(t);
    return {
      ...posture,
      limbs: {
        ...posture.limbs,
        ...(leftLeg === undefined || seeds.leftLeg === undefined
          ? {}
          : { leftLeg: { ...leftLeg, seed: seeds.leftLeg } }),
        ...(rightLeg === undefined || seeds.rightLeg === undefined
          ? {}
          : { rightLeg: { ...rightLeg, seed: seeds.rightLeg } }),
      },
    };
  }
  return { ...path, value: stamp };
}

/**
 * The legs a trajectory fits.
 */
const LEGS: readonly AutoMovieHumanLimb[] = ["leftLeg", "rightLeg"];

/**
 * A posture's leg goals alone.
 */
function legsOf(
  posture: IAutoMovieMotionHumanPosture,
): IAutoMovieMotionHumanPosture["limbs"] {
  const { leftLeg, rightLeg }: IAutoMovieMotionHumanPosture["limbs"] =
    posture.limbs;
  return {
    ...(leftLeg === undefined ? {} : { leftLeg }),
    ...(rightLeg === undefined ? {} : { rightLeg }),
  };
}
