import type { IAutoMovieMotionHumanPreparedRoot } from "@automovie/interface";

import type { IHumanRootTrackKeys } from "./IHumanRootTrackKeys";
import { prepareHumanCurve } from "./prepareHumanCurve";
import { prepareHumanTrackBase } from "./prepareHumanTrackBase";

/** Prepare the body's keyed place and rotation as a world or live-frame root track. */
export function prepareHumanRootTrack(
  keys: IHumanRootTrackKeys,
  position?: (t: number) => readonly number[],
  rotation?: (t: number) => readonly number[],
): IAutoMovieMotionHumanPreparedRoot {
  return {
    type: "root",
    ...prepareHumanTrackBase(keys),
    ...(keys.input === undefined ? {} : { input: keys.input }),
    ...(keys.blend === undefined ? {} : { blend: keys.blend }),
    position: prepareHumanCurve(
      { type: "vector", keys: keys.position },
      keys.input === undefined && keys.blend !== "add",
      position,
    ),
    rotation: prepareHumanCurve({ type: "rotation", keys: keys.rotation }, false, rotation),
  };
}
