import type {
  IAutoMovieFluidDomain,
  IAutoMovieFluidState,
} from "@automovie/interface";

import type { IFluidReplay } from "./IFluidReplay";
import { advanceFluidReplay } from "./advanceFluidReplay";

/**
 * Prepare a replay of a caller-admitted fluid domain from its authored depths
 * and still faces to absolute steps of its fixed clock.
 *
 * The replay keeps the state of its last read. A read at or after that step
 * advances from it; an earlier step, or a read after a failed one, replays
 * from step zero. Each step runs the same operations in the same order as a
 * replay from zero, so a state depends only on its step.
 */
export function prepareFluidDomainReplay(
  domain: IAutoMovieFluidDomain,
): (step: number) => IAutoMovieFluidState {
  const columns: number = domain.grid.columns;
  const rows: number = domain.grid.rows;
  const cells: number = columns * rows;
  const area: number = domain.grid.cellX * domain.grid.cellZ;
  const faceX: number = (columns + 1) * rows;
  const faceZ: number = columns * (rows + 1);
  const replay: IFluidReplay = {
    step: 0,
    depth: Float64Array.from(domain.depth),
    velocityX: new Float64Array(faceX),
    velocityZ: new Float64Array(faceZ),
    fluxX: new Float64Array(faceX),
    fluxZ: new Float64Array(faceZ),
    donorX: new Int32Array(faceX),
    donorZ: new Int32Array(faceZ),
    sourceCell: new Float64Array(cells),
    drainCell: new Float64Array(cells),
    scale: new Float64Array(cells),
    sourceVolume: 0,
    drainVolume: 0,
    outflowVolume: 0,
  };

  return (step: number): IAutoMovieFluidState => {
    const ticks: number = Math.floor(step);
    if (ticks < 0 || ticks !== step)
      throw new Error(
        `fluid domain "${domain.id}" cannot be seeked to step ${step}: an absolute step must be a non-negative integer`,
      );
    if (ticks > domain.solver.maxSteps)
      throw new Error(
        `fluid domain "${domain.id}" cannot be seeked to step ${step}: the declared budget stops at ${domain.solver.maxSteps}`,
      );
    if (ticks < replay.step) {
      replay.depth.set(domain.depth);
      replay.velocityX.fill(0);
      replay.velocityZ.fill(0);
      replay.sourceVolume = 0;
      replay.drainVolume = 0;
      replay.outflowVolume = 0;
      replay.step = 0;
    }
    advanceFluidReplay(domain, replay, ticks);

    let volume: number = 0;
    for (let cell: number = 0; cell < cells; ++cell)
      volume += replay.depth[cell] * area;
    return {
      domain: domain.id,
      step: ticks,
      time: ticks * domain.solver.fixedStepDuration,
      depth: Array.from(replay.depth),
      velocityX: Array.from(replay.velocityX),
      velocityZ: Array.from(replay.velocityZ),
      volume,
      sourceVolume: replay.sourceVolume,
      drainVolume: replay.drainVolume,
      outflowVolume: replay.outflowVolume,
    };
  };
}
