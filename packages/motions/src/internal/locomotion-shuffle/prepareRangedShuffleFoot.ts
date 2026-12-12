import {
  AutoMovieEngineKeyframeSearch,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedRoot,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareSwingAnkle } from "../action-preparation/prepareSwingAnkle";
import {
  prepareReadPreparedLimbFrame,
} from "../prepared-track-sampling/prepareReadPreparedLimbFrame";
import type { IHumanPathKey } from "../prepared-tracks/IHumanPathKey";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import { prepareHumanPathKeys } from "../prepared-tracks/prepareHumanPathKeys";
import type { IHumanShuffleSpan } from "./IHumanShuffleSpan";

/** Limit the free ankle through its swings while leaving every plant intact. */
export function prepareRangedShuffleFoot(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  root: IAutoMovieMotionHumanPreparedRoot,
  nominal: IAutoMovieMotionHumanPreparedLimb,
  swings: readonly IHumanShuffleSpan[],
): IAutoMovieResult<IAutoMovieMotionHumanPreparedLimb, IAutoMovieMotionError, null> {
  const read: ReturnType<typeof prepareReadPreparedLimbFrame> =
    prepareReadPreparedLimbFrame(nominal);
  const swing: ReturnType<typeof prepareSwingAnkle> =
    prepareSwingAnkle(context, side, root, "forefoot");
  const active: (time: number) => IHumanShuffleSpan | undefined =
    AutoMovieEngineKeyframeSearch.prepareFirstContaining(swings);
  const stops: number[] = [
    ...new Set([
      nominal.start,
      ...swings.flatMap(({ start, end }: IHumanShuffleSpan): number[] => [start, end]),
      nominal.end,
    ]),
  ].sort((a: number, b: number): number => a - b);
  let changed: boolean = false;
  const path: ReturnType<typeof prepareHumanPathKeys> = prepareHumanPathKeys(
    (time: number): IAutoMovieRigidTransform => {
      const frame: IAutoMovieRigidTransform = read(time);
      const window: IHumanShuffleSpan | undefined = active(time);
      if (window === undefined) return frame;
      const foot: IAutoMovieMotionHumanFoot.IPlacement = {
        ankle: frame.position,
        rotation: frame.rotation,
      };
      const ranged: IAutoMovieMotionHumanFoot.IPlacement = swing(foot, time, window);
      if (ranged === foot) return frame;
      changed = true;
      return { position: ranged.ankle, rotation: ranged.rotation };
    },
    stops,
    [...new Set([...stops, ...nominal.position.times])]
      .sort((a: number, b: number): number => a - b),
  );
  if (!path.success) return { ...path, value: null };
  if (!changed) return { ...path, value: nominal };

  const position: IAutoMovieMotionHumanPreparedCurve = prepareHumanCurve({
    type: "vector",
    keys: path.value.map(
      ({ type, time, point }: IHumanPathKey): AutoMovieEngineMotionKeyCurve.IVectorKey =>
        ({ type, time, value: point }),
    ),
  });
  const rotation: IAutoMovieMotionHumanPreparedCurve = prepareHumanCurve({
    type: "rotation",
    keys: path.value.map(
      ({ type, time, rotation }: IHumanPathKey): AutoMovieEngineMotionKeyCurve.IRotationKey =>
        ({ type, time, value: rotation }),
    ),
  });
  return { ...path, value: { ...nominal, position, rotation } };
}
