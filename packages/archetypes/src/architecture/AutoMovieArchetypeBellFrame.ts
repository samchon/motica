import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { BELL_FRAME_BANDS } from "../internal/mounted-fixtures/BELL_FRAME_BANDS";
import { BELL_FRAME_UNITS } from "../internal/mounted-fixtures/BELL_FRAME_UNITS";
import { createBellFrameArchetype } from "../internal/mounted-fixtures/createBellFrameArchetype";

/**
 * Creates a deterministic bell frame fixture and exposes its construction
 * parameters.
 */
export namespace AutoMovieArchetypeBellFrame {
  /**
   * A fixed civic bell in an open timber frame on a low plinth.
   *
   * The floor origin is centred under the bell, with the open front along `+Z`.
   * The `step` contact marks the part of the plinth ahead of the front posts.
   *
   * @param params Dimensions the author fixes, and an optional scene id.
   * @param seed Seed for dimensions left free, or the band midpoints when
   *   absent.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeBellFrame.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<"step", AutoMovieArchetypeBellFrame.Dimension> {
    return createBellFrameArchetype(params, seed);
  }

  /* Dimensions of {@link AutoMovieArchetypeBellFrame}. */
  /**
   * Width between outer post faces, depth between outer post faces, roof ridge
   * height and scenic mass.
   */
  export type Dimension = "width" | "depth" | "height" | "mass";

  /** Author-fixed dimensions within the scene bands and an optional model id. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene-unique model id, defaulting to the producer's name. */
    id?: string;
  }

  /** Model lengths are metres and mass is kilograms. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = BELL_FRAME_UNITS;

  /** Scene blockout bands for fictional freestanding scenery. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    BELL_FRAME_BANDS;
}
