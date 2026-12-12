import { AutoMovieEngineWaterSurface } from "@automovie/engine";
import type {
  IAutoMovieFluidDomain,
  IAutoMovieFluidSpraySample,
  IAutoMovieFluidState,
  IAutoMovieFluidSurface,
  IAutoMovieConstraintError,
  IAutoMovieResult,
  IAutoMovieWaterSurfaceGerstner,
  IAutoMovieWaterSurfaceSea,
} from "@automovie/interface";

import {
  ocean as oceanImplementation,
  spray as sprayImplementation,
} from "../internal/nonhuman-propulsion/wave";

/** Action templates for moving water surfaces. */
export namespace AutoMovieMotionWave {
  /**
   * Stage deep-water waves from authored Gerstner components or a seeded wind sea.
   *
   * Prepare once, then query by film second in any order. Use `at(x, z, t)`
   * for height, normal and water velocity at a world XZ point. Use
   * `particle(x, z, t)` to move a mesh point from its rest XZ coordinates.
   * Pass `ground` as a vehicle's `surface` to bind support at each film second.
   * Coordinates and heights are in metres, with +Y up. Velocity is in m/s.
   *
   * @param surface Still-water level and the authored or seeded wave inputs.
   * @returns The prepared surface or the water engine's refusal with the input
   *   at fault and guidance to correct it.
   * @see {@link AutoMovieEngineWaterSurface.prepare} for admission and read limits.
   * @see {@link https://github.com/blender/blender/blob/2cf106e232cc15a1ce7848a16ec3a9c09bcc17ed/source/blender/modifiers/intern/MOD_ocean.cc#L60-L63 | Blender Ocean modifier time input}
   * @see {@link https://github.com/blender/blender/blob/2cf106e232cc15a1ce7848a16ec3a9c09bcc17ed/source/blender/blenkernel/intern/ocean.cc#L360-L363 | Blender Ocean XZ lookup}
   */
  export function ocean(
    surface: IAutoMovieWaterSurfaceGerstner | IAutoMovieWaterSurfaceSea,
  ): ReturnType<typeof AutoMovieEngineWaterSurface.prepare> {
    return oceanImplementation(surface);
  }

  /**
   * A prepared water patch and its start on the film clock.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies the borrowed solver snapshots and their time origin.
   * @evidence contracts/development/design.md#principled-representation A domain and consecutive solved steps are checked together before the film window is bound.
   * @evidence contracts/development/design.md#minimal-and-owned-surface Reuses the Engine domain and state and adds only a film origin.
   */
  export interface ISpray {
    /** World lattice and authored emitters. Keep it unchanged during playback. */
    domain: IAutoMovieFluidDomain;

    /**
     * Consecutive solved states of this domain from step zero. Keep the
     * records unchanged during playback.
     */
    states: readonly IAutoMovieFluidState[];

    /** Film second that owns the first state and starts the emitters. */
    start: number;
  }

  /**
   * Read world-space spray and surface geometry inside a placed water window.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Defines exact window ownership, distance units and the sample clock.
   * @evidence contracts/development/design.md#principled-representation Distinguishes an inactive window from an active step with no live particles or drawable triangles.
   * @evidence contracts/development/design.md#minimal-and-owned-surface Reuses both Engine read results under one film window.
   */
  export interface IPreparedSpray {
    /** Included start on the film clock, seconds. */
    readonly start: number;

    /** Excluded end on the film clock, one fixed step after the last state. */
    readonly end: number;

    /**
     * Read by film second and optional finite camera distance in metres.
     * Returns null outside the window. A sample retains its solver clock.
     */
    readonly at: (
      filmTime: number,
      cameraDistance?: number,
    ) => IAutoMovieFluidSpraySample | null;

    /**
     * Read the Engine's world mesh at the same film second as the spray.
     * Returns null outside the window. A dry step has an empty index list.
     */
    readonly surface: (filmTime: number) => IAutoMovieFluidSurface | null;
  }

  /**
   * Stage a solved water patch and its decorative spray at a cue.
   *
   * Every state owns one half-open film step. Its water height supplies the
   * particle origin, and the Engine samples births, seeded trajectories,
   * lifetimes and distance thinning on the state's original domain clock.
   * The surface read supplies a world mesh from that same state. After the
   * last film step both reads are inactive. Seeking does not solve water or
   * retain playback state.
   *
   * @param props Admitted fluid inputs, consecutive solved states and a film cue.
   * @returns Placed spray and surface readers, or null with located domain, state or clock violations.
   * @see {@link AutoMovieEngineFluid.prepareFluidSpray}
   * @see {@link AutoMovieEngineFluid.prepareFluidSurfaceGeometry}
   * @evidence contracts/development/common.md#meaningful-documentation Specifies the cue, half-open stepping, solver clock and refusals.
   * @evidence contracts/development/implementation.md#principled-implementation Validates the domain and consecutive source steps, then selects the owner of each film second and reuses the Engine spray law.
   * @evidence contracts/development/implementation.md#efficient-algorithms Prepares film keys, spray emitters and the surface grid once. Each active read projects only the selected state.
   */
  export function spray(
    props: ISpray,
  ): IAutoMovieResult<IPreparedSpray, IAutoMovieConstraintError, null> {
    return sprayImplementation(props);
  }
}
