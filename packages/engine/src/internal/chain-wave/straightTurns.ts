import type { IAutoMovieEngineMotionChainWave } from "../../motion/IAutoMovieEngineMotionChainWave";

/** The turns of a chain that bends nothing: zero at each of its joints. */
export function straightTurns(
  joints: number,
): IAutoMovieEngineMotionChainWave.ITurn[] {
  return Array.from(
    { length: joints },
    (): IAutoMovieEngineMotionChainWave.ITurn => ({ minimum: 0, maximum: 0 }),
  );
}
