import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanManoeuvre,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IWalk as IHumanManoeuvreWalk } from "../locomotion/human-manoeuvre/IWalk";
import type { IWheelFront } from "./IWheelFront";
import type { WheelPivotOfSide } from "./WheelPivotOfSide";
import { local as humanFormationLocal } from "./human-formation/local";

/**
 * The wheel's pivot: the front rank's left or right file, or its centre, where
 * the members stand at the word.
 */
export function wheelPivotOf(
  manoeuvre: IAutoMovieMotionHumanManoeuvre,
  walks: readonly IHumanManoeuvreWalk[],
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  // The front rank of the first block, its files in order.
  const front: IWheelFront[] = [];
  for (const walk of walks) {
    const local: ReturnType<typeof humanFormationLocal> = humanFormationLocal(manoeuvre.from, walk.member.index);
    if (!local.success) return local;
    if (local.value.rank === 0 && local.value.block === 0)
      front.push({ walk, place: local.value });
  }
  front.sort((a: IWheelFront, b: IWheelFront): number => a.place.file - b.place.file);
  if (front.length === 0) return { success: true, value: walks[0]?.start ?? { x: 0, y: 0, z: 0 } };
  const side: WheelPivotOfSide = manoeuvre.pivot ?? "left";
  if (side === "centre") {
    const n: number = front.length;
    const value: IAutoMovieVector3 = {
      x: front.reduce((s: number, e: IWheelFront): number => s + e.walk.start.x, 0) / n,
      y: 0,
      z: front.reduce((s: number, e: IWheelFront): number => s + e.walk.start.z, 0) / n,
    };
    return { success: true, value };
  }
  // The layout's files run from the frame's left (file 0) to its right.
  return { success: true, value: (side === "left" ? front[0]! : front[front.length - 1]!).walk.start };
}
