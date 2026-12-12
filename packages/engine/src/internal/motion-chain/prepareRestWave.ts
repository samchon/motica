import type {
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IAutoMovieEngineMotionChainWave } from "../../motion/IAutoMovieEngineMotionChainWave";
import { straightTurns } from "../chain-wave/straightTurns";
import { IDENTITY } from "./IDENTITY";

export function prepareRestWave(
  distances: readonly number[],
  speed: number,
): IAutoMovieEngineMotionChainWave.IPrepared {
  const starts: readonly number[] = distances
    .slice(0, -1)
    .map((distance): number => -distance);
  return {
    speed,
    advance: 0,
    at: (): IAutoMovieRigidTransform[] =>
      starts.map(
        (z): IAutoMovieRigidTransform => ({
          position: { x: 0, y: 0, z },
          rotation: { ...IDENTITY },
        }),
      ),
    stretch: (): number[] => starts.map((): number => 1),
    rate: (): IAutoMovieVector3[] =>
      starts.map((): IAutoMovieVector3 => ({ x: 0, y: 0, z: 0 })),
    turns: (): IAutoMovieEngineMotionChainWave.ITurn[] =>
      straightTurns(starts.length - 1),
  };
}
