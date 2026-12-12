import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { SNAKE_BANDS } from "../internal/snake-geometry/SNAKE_BANDS";
import { SNAKE_SEGMENTS } from "../internal/snake-geometry/SNAKE_SEGMENTS";
import { SNAKE_UNITS } from "../internal/snake-geometry/SNAKE_UNITS";
import { createSnake } from "../internal/snake-geometry/createSnake";

/** Constructs a corn-snake-sized snake whose body the serpentine law bends. */
export namespace AutoMovieArchetypeSnake {
  /**
   * A corn snake (Pantherophis guttatus) lying straight on the floor, its
   * snout at the origin and its body along `-Z`, as the chain wave laws read
   * a body: head at the origin, `+Z` ahead.
   *
   * The body is `SEGMENTS` links of equal length. The head's link rides the
   * model's root; each later link hangs on a hinge, `segment1` to
   * `segment11`, at its joint with the link ahead, about `+Y`, riding the
   * hinge ahead of it. `AutoMovieEngineEntity.fromModel(snake)` lowers them
   * to the rig's chain in that order, and `AutoMovieMotionSnake.serpentine`
   * prepares its wave on `SEGMENTS` links of `length / SEGMENTS`. A ball
   * closes each joint, so a bent body reads continuous. The mass is the
   * drawn volume at soft tissue's density.
   *
   * @param params The model id and any fixed length.
   * @param seed A number that draws the length. With no seed, the length
   *   takes the middle of its band.
   * @returns The articulated snake or independent dimensional findings.
   */
  export function create(
    params: AutoMovieArchetypeSnake.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSnake.Affordance,
    AutoMovieArchetypeSnake.Dimension
  > {
    return createSnake(params ?? {}, seed);
  }

  /** The links of the body, head to tail. */
  export const SEGMENTS: number = SNAKE_SEGMENTS;

  /**
   * The hinge ahead of each link but the head's, `segment1` behind the head
   * to `segment11` at the tail's link; each bends the body behind it 90
   * degrees either way.
   */
  export type Affordance = `segment${number}`;

  /** Snout to tail tip, metres. */
  export type DrawnDimension = "length";

  /** The drawn length and the derived mass, kilograms. */
  export type Dimension = DrawnDimension | "mass";

  /** The model id and any fixed length. */
  export interface IParams extends Partial<Record<DrawnDimension, number>> {
    /** The scene model id, which defaults to snake. */
    id?: string;
  }

  /** Units of the dimensions. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SNAKE_UNITS;

  /** The corn snake's length band, with its source. */
  export const BANDS: Readonly<
    Record<DrawnDimension, IAutoMovieArchetypeBand>
  > = SNAKE_BANDS;
}
