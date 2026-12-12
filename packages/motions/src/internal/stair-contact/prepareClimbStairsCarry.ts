import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEvaluation,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSupportCarry,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { mapPreparedHumanPlan } from "../action-preparation/mapPreparedHumanPlan";
import { blend as humanSupportCarryBlend } from "../carrier-support/human-support-carry/blend";
import { prepareOf as humanSupportCarryPrepareOf } from "../carrier-support/human-support-carry/prepareOf";
import type { FootCarry } from "./prepare-climb-stairs-carry/FootCarry";
import type { IBorne } from "./prepare-climb-stairs-carry/IBorne";
import { carriedGoal } from "./prepare-climb-stairs-carry/carriedGoal";
import { footPlants } from "./prepare-climb-stairs-carry/footPlants";
import { prepareFootCarry } from "./prepare-climb-stairs-carry/prepareFootCarry";
import { preparePassed } from "./prepare-climb-stairs-carry/preparePassed";
import { prepareTurning } from "./prepare-climb-stairs-carry/prepareTurning";
import { prepareStillStairsCarry } from "./prepareStillStairsCarry";

/**
 * A flight climbed onto a moving prop, carried footprint by footprint: the
 * climb is planned in the world as the prop stood at its start, a foot on a
 * floor print stays where it stands in the world, and a foot on a tread aims at
 * where the tread will be at its touchdown and is carried by the prop from then
 * on, a swing passing from the one carry to the other on a minimum-jerk weight.
 * The root and the heading pass from the floor's stillness to the prop's carry
 * as the weight passes onto it, from the first tread touchdown to the last
 * floor print's lift.
 * @param offset The action's film start, seconds.
 * @param plan The climb planned in the world at the start.
 * @param prop The moving prop the flight belongs to.
 * @param reader The moving prop's world frame.
 * @returns The carried plan.
 */
export function prepareClimbStairsCarry(
  offset: number,
  plan: IAutoMovieMotionHumanActionPlan,
  prop: string,
  reader: Pick<IAutoMovieMotionHumanPropReader, "frame">,
): IAutoMovieMotionHumanActionPlan {
  const duration: number = plan.end;
  const still: IAutoMovieMotionHumanSupportCarry.ICarry =
    prepareStillStairsCarry();
  const carry: ReturnType<typeof humanSupportCarryPrepareOf> =
    humanSupportCarryPrepareOf(
      reader.frame(offset),
      (t: number): IAutoMovieRigidTransform => reader.frame(t),
    );
  function prepareBorne(
    part: IAutoMovieMotionHumanContactWindow["part"],
  ): IBorne[] {
    return footPlants(plan.contacts, part).map(
      ({ support, start: from, end: to }: IAutoMovieMotionHumanContactWindow): IBorne => {
        const onProp: boolean =
          support.kind === "prop" && support.subject === prop;
        const touchdown: IAutoMovieMotionHumanSupportCarry.ICarry =
          onProp && from > 0 ? carry(offset + from * duration) : still;
        return {
          start: from,
          end: to,
          onProp,
          carry: onProp
            ? (ratio, now) => ratio >= from ? now : touchdown
            : () => still,
        };
      },
    );
  }
  const left: IBorne[] = prepareBorne("leftFoot");
  const right: IBorne[] = prepareBorne("rightFoot");
  const leftFoot: FootCarry = prepareFootCarry(left, still);
  const rightFoot: FootCarry = prepareFootCarry(right, still);
  // The weight passes onto the prop from the first tread touchdown to the
  // last floor print's lift.
  const all: IBorne[] = [...left, ...right];
  const first: number = Math.min(
    1,
    ...all.map(({ onProp, start }: IBorne): number => (onProp ? start : 1)),
  );
  const last: number = Math.max(
    first,
    ...all.map(({ onProp, end }: IBorne): number => (onProp ? first : end)),
  );
  const passed: (ratio: number) => number = preparePassed(first, last);
  const turning: (ratio: number) => number = prepareTurning(last);
  function prepareRead(
    read: IAutoMovieMotionHumanActionPlan.Read,
  ): IAutoMovieMotionHumanActionPlan.Read {
    return (
      t: number,
      projection?: IAutoMovieMotionHumanPosture.Projection,
      evaluation?: IAutoMovieMotionHumanEvaluation,
    ): IAutoMovieMotionHumanPosture => {
      const clamped: number = Math.max(0, Math.min(duration, t));
      const made: IAutoMovieMotionHumanPosture = read(
        t,
        projection,
        evaluation,
      );
      const ratio: number = clamped / duration;
      const now: IAutoMovieMotionHumanSupportCarry.ICarry =
        carry(offset + clamped);
      const moved: IAutoMovieMotionHumanSupportCarry.ICarry =
        humanSupportCarryBlend(still, now, made.root, passed(ratio));
      // The root moves with the weight onto the prop; the trunk turns with it
      // only once the floor foot has lifted, so a planted floor leg is not
      // twisted under a trunk the disc turns.
      const turned: IAutoMovieMotionHumanSupportCarry.ICarry =
        humanSupportCarryBlend(still, now, made.root, turning(ratio));
      const anchor: IAutoMovieVector3 = moved.point(made.root);
      const body: IAutoMovieMotionHumanSupportCarry.ICarry = {
        point: (p: IAutoMovieVector3): IAutoMovieVector3 =>
          AutoMovieEngineVector3.add(
            anchor,
            AutoMovieEngineQuaternion.rotateVector(
              turned.turn,
              AutoMovieEngineVector3.subtract(p, made.root),
            ),
          ),
        turn: turned.turn,
        yaw: turned.yaw,
      };
      const { leftArm, rightArm, leftLeg, rightLeg } = made.limbs;
      return {
        ...made,
        root: anchor,
        yaw: made.yaw + body.yaw,
        limbs: {
          ...(leftArm === undefined
            ? {}
            : { leftArm: carriedGoal(leftArm, body) }),
          ...(rightArm === undefined
            ? {}
            : { rightArm: carriedGoal(rightArm, body) }),
          ...(leftLeg === undefined
            ? {}
            : { leftLeg: carriedGoal(leftLeg, leftFoot(ratio, leftLeg.point, now)) }),
          ...(rightLeg === undefined
            ? {}
            : {
                rightLeg: carriedGoal(rightLeg, rightFoot(ratio, rightLeg.point, now)),
              }),
        },
      };
    };
  }
  function preparePlan(
    source: IAutoMovieMotionHumanActionPlan,
  ): IAutoMovieMotionHumanActionPlan {
    const {
      still: _still,
      legsStill: _legsStill,
      prepare,
      preparePosture,
      ...moving
    } = source;
    return {
      ...moving,
      posture: prepareRead(source.posture),
      ...(preparePosture === undefined
        ? {}
        : {
            preparePosture: (
              channels: readonly AutoMovieMotionHumanChannel[],
            ): IAutoMovieMotionHumanActionPlan.Read =>
              prepareRead(preparePosture.call(source, channels)),
          }),
      ...(prepare === undefined
        ? {}
        : {
            prepare: (): ReturnType<typeof mapPreparedHumanPlan> =>
              mapPreparedHumanPlan(source, preparePlan),
          }),
    };
  }
  return preparePlan(plan);
}
