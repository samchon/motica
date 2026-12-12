import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { INFANT_BANDS } from "../internal/handheld-accessories/INFANT_BANDS";
import { INFANT_UNITS } from "../internal/handheld-accessories/INFANT_UNITS";
import { createInfantArchetype } from "../internal/handheld-accessories/createInfantArchetype";

/** Constructs the infant archetype from its recipe. */
export namespace AutoMovieArchetypeInfant {
  /**
   * A swaddled infant: a coarse bundle with a head, carried as a prop. Its
   * origin is the seat, the bottom of the bundle, with `+Y` along the body
   * toward the head and `+Z` out of the face. `seat` is where a hand takes the
   * bundle from below; `nape` and `back` are the support sites behind the neck
   * and the back, facing `-Z`; `mouth` is the teat's place, facing `+Z`; `head`
   * the head's centre.
   *
   * @param params Scene identity and dimensions within their bands.
   * @param seed Draws free dimensions within their bands.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeInfant.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeInfant.Affordance,
    AutoMovieArchetypeInfant.Dimension
  > {
    return createInfantArchetype(params, seed);
  }

  /* The infant's dimensions and sites. */
  /**
   * The affordance ids. The bundle's origin is its bottom, with `+Y` along the
   * body toward the head and `+Z` out of the face:
   *
   * - `seat`: the bundle's bottom at the origin, a 0.14 m handle a hand takes
   *   from below in a power grip round the bundle's 0.12 m depth, its `+Y` down
   *   and its `+X` along `X`.
   * - `nape`: the support behind the neck, at the top of the body on its `-Z`
   *   side, an 8 cm surface whose `+Y` points out along `-Z`, where a hand
   *   cradles the neck.
   * - `back`: the support behind the back, 55% of the way up the body on its `-Z`
   *   side, a 12 cm surface whose `+Y` points out along `-Z`.
   * - `mouth`: the mouth on the face, a socket whose `+Y` points out along `+Z`,
   *   where a bottle's teat goes.
   * - `head`: the head's centre, an unrotated socket.
   */
  export type Affordance = "seat" | "nape" | "back" | "mouth" | "head";

  /** The crown-to-seat length, the head's diameter and the mass. */
  export type Dimension = "length" | "head" | "mass";

  /** Scene identity and fixed dimensions. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene subject id. */
    id?: string;
  }

  /** Units of each dimension. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = INFANT_UNITS;

  /** Staged bands. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    INFANT_BANDS;
}
