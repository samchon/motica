import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBody,
  IAutoMoviePose,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import type { CarryAdmission } from "./CarryAdmission";
import { HAND } from "./HAND";
import type { ISided } from "./ISided";
import { admitCarry } from "./admitCarry";

/**
 * The carry admission of a body for the holds it can carry: each hand's bones
 * with every frame bone a hold of that hand carries its prop on, resolved once
 * per hand and frame before any second is read.
 */
export function prepareCarryAdmission(
  body: IAutoMovieMotionHumanBody,
  holds: readonly {
    side: IAutoMovieMotionHumanSegment.IHeld["side"];
    carry?: Pick<IAutoMovieMotionHumanSegment.ICarry, "frame">;
  }[],
): CarryAdmission {
  if (holds.length === 0) return (): ReturnType<CarryAdmission> => ({ success: true, value: null });
  // The distinct frames each hand carries on, then one reader per frame.
  function demanded(
    side: AutoMovieHumanSide,
  ): Partial<Record<AutoMovieHumanoidBone, ReturnType<typeof preparePoseBones>>> {
    const frames: readonly AutoMovieHumanoidBone[] = holds.flatMap(
      (hold): AutoMovieHumanoidBone[] =>
        hold.side === side && hold.carry !== undefined
          ? [hold.carry.frame]
          : [],
    );
    return Object.fromEntries(
      frames
        .filter(
          (frame: AutoMovieHumanoidBone, i: number): boolean =>
            frames.indexOf(frame) === i,
        )
        .map(
          (
            frame: AutoMovieHumanoidBone,
          ): readonly [AutoMovieHumanoidBone, ReturnType<typeof preparePoseBones>] => [
            frame,
            preparePoseBones(body, [frame, HAND[side]]),
          ],
        ),
    );
  }
  const demands: ISided<
    Partial<Record<AutoMovieHumanoidBone, ReturnType<typeof preparePoseBones>>>
  > = { left: demanded("left"), right: demanded("right") };
  return (
    side: AutoMovieHumanSide,
    carry: Parameters<CarryAdmission>[1],
    pose: IAutoMoviePose,
    filmTime?: number,
  ): ReturnType<CarryAdmission> =>
    admitCarry(side, carry, demands[side][carry.frame]!(pose), filmTime);
}
