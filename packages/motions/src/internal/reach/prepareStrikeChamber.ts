import type { IAutoMovieVector3 } from "@automovie/interface";

import { humanQuinticSegmentPrepare } from "../posture-curves/quintic/humanQuinticSegmentPrepare";
import { prepareHumanQuinticSegmentPosition } from "../posture-curves/quintic/prepareHumanQuinticSegmentPosition";
import { ZERO } from "../reference-frames/ZERO";

/** Reach an impact state from rest at an authored chamber offset. */
export function prepareStrikeChamber(
  from: IAutoMovieVector3,
  direction: IAutoMovieVector3,
  speed: number,
  acceleration: number,
  windup: number,
  impact: number,
): (time: number) => IAutoMovieVector3 {
  const axes: readonly number[] = [direction.x, direction.y, direction.z];
  const zero: readonly number[] = [0, 0, 0];
  const read: (t: number) => number[] = prepareHumanQuinticSegmentPosition(
    humanQuinticSegmentPrepare(
      { position: [from.x, from.y, from.z], velocity: zero, acceleration: zero },
      {
        position: zero,
        velocity: axes.map((axis) => axis * speed),
        acceleration: axes.map((axis) => axis * acceleration),
      },
      impact - windup,
    ),
  );
  return (time: number): IAutoMovieVector3 => {
    if (time <= windup) return from;
    if (time >= impact) return ZERO;
    const [x, y, z] = read(time - windup);
    return { x: x!, y: y!, z: z! };
  };
}
