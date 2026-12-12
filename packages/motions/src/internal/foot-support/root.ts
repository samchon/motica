import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { STAND_SWAY_FREQUENCY } from "../locomotion/STAND_SWAY_FREQUENCY";
import { prepareHumanRootTrack } from "../prepared-tracks/prepareHumanRootTrack";
import type { IHumanStandSettle } from "./IHumanStandSettle";
import type { IWindow } from "./IWindow";
import { SHARES } from "./SHARES";
import { preparePoseStand } from "./preparePoseStand";

/**
 * The root, on its way over the feet while it settles and on its sway
 * throughout.
 */
export function root(
  context: IAutoMovieMotionHumanActionContext,
  stand: IHumanStandSettle,
  pose: ReturnType<typeof preparePoseStand>,
  end: number,
  settle: number,
  share: (u: number) => number,
  sway: (across: number, along: number) => IAutoMovieVector3,
  window: IWindow,
  frame: IAutoMovieRigidTransform | undefined,
): IAutoMovieMotionHumanPreparedTrack {
  const across: (ratio: number) => number =
    AutoMovieEngineMotionSampling.prepareSeededSmoothNoise(
      context.random("swayX"),
      end,
      STAND_SWAY_FREQUENCY,
    );
  const along: (ratio: number) => number =
    AutoMovieEngineMotionSampling.prepareSeededSmoothNoise(
      context.random("swayZ"),
      end,
      STAND_SWAY_FREQUENCY,
    );
  const quarters: number =
    stand.sway === 0
      ? 0
      : Math.ceil(4 * STAND_SWAY_FREQUENCY * (end - settle));
  const times: readonly number[] = [
    ...SHARES.map((ratio: number): number => ratio * settle),
    ...Array.from(
      { length: quarters },
      (_value: unknown, i: number): number =>
        settle + ((i + 1) / quarters) * (end - settle),
    ),
  ];
  const turn: IAutoMovieRigidTransform["rotation"] = humanPostureHeading({
    yaw: stand.feet.yaw,
    pitch: 0,
    roll: 0,
  });
  const local: ((point: IAutoMovieVector3) => IAutoMovieVector3) | undefined =
    frame === undefined
      ? undefined
      : AutoMovieEngineRigidTransform.prepareLocalPoint(frame);
  return prepareHumanRootTrack({
    ...window,
    position: times.map(
      (time: number, i: number): AutoMovieEngineMotionKeyCurve.IVectorKey => {
        const place: IAutoMovieVector3 = pose(
          share(time / settle),
          sway(across(time / end), along(time / end)),
        ).root;
        return {
          type: i === 0 || i === times.length - 1 ? "stop" : "pass",
          time,
          value: local === undefined ? place : local(place),
        };
      },
    ),
    rotation: [
      {
        type: "stop",
        time: 0,
        value:
          frame === undefined
            ? turn
            : AutoMovieEngineQuaternion.multiply(
                AutoMovieEngineQuaternion.inverse(frame.rotation),
                turn,
              ),
      },
    ],
  });
}
