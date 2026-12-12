import { AutoMovieEngineHingedArmSwivel } from "@automovie/engine";

import type { ISeatedAnkleCrossLegPose } from "../ISeatedAnkleCrossLegPose";

export function* liftedAbove(
  end: ISeatedAnkleCrossLegPose,
  contactY: number,
  height: number,
  admits: (leg: ISeatedAnkleCrossLegPose) => boolean,
  ankleY: (leg: ISeatedAnkleCrossLegPose) => number,
): Generator<ISeatedAnkleCrossLegPose> {
  // The knee keeps its landing flexion. Explore the hip's three clinical
  // axes and paired changes: the landing may sit against its flexion limit
  // while abduction or external rotation still raises the foot. The same
  // swept clearance test admits every resulting path.
  const directions: readonly (readonly [number, number, number])[] = [
    [1, 0, 0], [-1, 0, 0],
    [0, 1, 0], [0, -1, 0],
    [0, 0, 1], [0, 0, -1],
    [1, 1, 0], [1, -1, 0], [-1, 1, 0], [-1, -1, 0],
    [1, 0, 1], [1, 0, -1], [-1, 0, 1], [-1, 0, -1],
    [0, 1, 1], [0, 1, -1], [0, -1, 1], [0, -1, -1],
  ];
  for (const [flexion, abduction, twist] of directions) {
    let highest = contactY;
    let highestPose: ISeatedAnkleCrossLegPose | undefined;
    let yielded: ISeatedAnkleCrossLegPose | undefined;
    let cleared = false;
    for (
      let amount = AutoMovieEngineHingedArmSwivel.STEP;
      amount <= 180;
      amount += AutoMovieEngineHingedArmSwivel.STEP
    ) {
      const over: ISeatedAnkleCrossLegPose = {
        ...end,
        hip: {
          ...end.hip,
          flexion: (end.hip.flexion ?? 0) + flexion * amount,
          abduction: (end.hip.abduction ?? 0) + abduction * amount,
          twist: (end.hip.twist ?? 0) + twist * amount,
        },
      };
      if (!admits(over)) break;
      const y = ankleY(over);
      if (y <= highest) break;
      highest = y;
      highestPose = over;
      if (
        !cleared &&
        y >= contactY + (yielded === undefined ? height / 2 : height)
      ) {
        yielded = over;
        cleared = y >= contactY + height;
        yield over;
      }
    }
    if (yielded !== undefined && highestPose !== undefined && highestPose !== yielded)
      yield highestPose;
  }
}
