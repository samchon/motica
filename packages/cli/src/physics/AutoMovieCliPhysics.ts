import type {
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalPlaybackError,
  IAutoMoviePhysicalSimulation,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
} from "@automovie/interface";

import { runProductionPhysics } from "../internal/physics/runProductionPhysics";

/** Node host for precomputing physical playback for a production. */
export namespace AutoMovieCliPhysics {
  /**
   * Load a production's `createPhysicalInput` export and write a playback
   * archive.
   *
   * Resolve the paths from the production root. The byte limit defaults to 256
   * MiB.
   *
   * @param root The production directory.
   * @param args The arguments after `automovie physics`.
   * @returns The written JSON manifest, or available completed frames and findings.
   * @throws If the arguments, module loading or file writes fail.
   */
  export async function run(
    root: string,
    args: readonly string[],
  ): Promise<IAutoMovieResult<
    string,
    IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalPlaybackError | IAutoMoviePhysicalSimulationError,
    IAutoMoviePhysicalSimulation.IPrefix | null
  >> {
    return runProductionPhysics(root, args);
  }
}
