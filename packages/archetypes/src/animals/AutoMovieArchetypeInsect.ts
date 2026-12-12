import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { INSECT_BANDS } from "../internal/insect-geometry/INSECT_BANDS";
import { INSECT_UNITS } from "../internal/insect-geometry/INSECT_UNITS";
import { createInsect } from "../internal/insect-geometry/createInsect";

/** Constructs a honey bee that the flock law's swarm carries. */
export namespace AutoMovieArchetypeInsect {
  /**
   * A worker honey bee (Apis mellifera) standing on its six legs, head toward
   * `+Z`, the floor at `Y = 0` under its thorax, its wings spread level at
   * mid-stroke.
   *
   * The body is a head and thorax ball and an eight-sided abdomen tapering to
   * the sting, over the drawn length. Each side's forewing and hindwing, which
   * hook together in flight, ride one hinge at the wing's root about the
   * vertical: positive travel sweeps the wings back, to 90 degrees folded over
   * the abdomen, and negative travel sweeps them forward to the stroke's front
   * end, 45 degrees. `AutoMovieMotionFlock.swarm` plans one world frame per
   * insect; each insect's entity, `AutoMovieEngineEntity.fromModel(insect)`,
   * takes that frame as its root.
   *
   * @param params The model id and any fixed dimensions.
   * @param seed A number that draws the dimensions. With no seed, they take
   *   the middle of their bands.
   * @returns The articulated honey bee or independent dimensional findings.
   */
  export function create(
    params: AutoMovieArchetypeInsect.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeInsect.Affordance,
    AutoMovieArchetypeInsect.Dimension
  > {
    return createInsect(params ?? {}, seed);
  }

  /**
   * Each side's wing hinge at the forewing's root, its `+Y` up on the left
   * and down on the right so that positive travel sweeps either wing back,
   * carrying that side's forewing and hindwing.
   */
  export type Affordance = "leftWing" | "rightWing";

  /** Head to sting, metres, and the mass, kilograms. */
  export type Dimension = "length" | "mass";

  /** The model id and any fixed dimensions. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The scene model id, which defaults to insect. */
    id?: string;
  }

  /** Units of the dimensions. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = INSECT_UNITS;

  /** The worker honey bee's bands, with their sources. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    INSECT_BANDS;
}
