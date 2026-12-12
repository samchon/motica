import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { PALETTE_KINDS } from "../internal/handheld-accessories/PALETTE_KINDS";
import { createPaletteArchetype } from "../internal/handheld-accessories/createPaletteArchetype";

/** Public operations for Auto Movie Archetype Palette. */
export namespace AutoMovieArchetypePalette {
  /**
   * A flat board held by one edge: a painter's palette on the thumb, a piece of
   * cloth pinched at its edge while it is sewn, or a ribbon's length stretched
   * for a ceremonial cut.
   *
   * The board lies in `XZ` centred on the origin, its upper face up. `hold` is
   * where the holding hand takes it: a palette's thumb hole near its `-X` edge,
   * a cloth's `-X` edge between thumb and fingers. `face` is its upper face,
   * the working surface, `width` along `X` and `depth` along `Z` a hand's
   * breadth in from the hold.
   *
   * @param params The kind and the optional scene id.
   * @returns The board and its contacts in metres, or a finding for an unknown kind.
   */
  export function create(
    params: AutoMovieArchetypePalette.IParams,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypePalette.Affordance,
    AutoMovieArchetypePalette.Dimension
  > {
    return createPaletteArchetype(params);
  }

  /**
   * The kinds:
   *
   * - `palette`: a painter's hand palette held on the thumb.
   * - `cloth`: a piece of cloth pinched at its edge while it is sewn.
   * - `ribbon`: a ribbon stretched for a ceremonial cut.
   */
  export type Kind = "palette" | "cloth" | "ribbon";

  /** Both kinds. */
  export const KINDS: readonly Kind[] = PALETTE_KINDS;

  /**
   * The affordance ids. The board lies flat in `XZ`, centred on the origin with
   * its upper face up:
   *
   * - `hold`: where the holding hand takes the board, on its underside 4 cm in
   *   from the `-X` edge: a palette's thumb hole, or a cloth's or ribbon's edge
   *   pinched between thumb and fingers. It is a 5 cm handle held in a
   *   precision grip across the board's thickness, framed with `+Y` down and
   *   `+X` along `+Z`; the grasp exists at one turn only.
   * - `face`: the upper face, the working surface, an unrotated frame with `+Y`
   *   up. It spans the board's `width` less 10 cm along `X`, set toward `+X`
   *   away from the hold, and its whole `depth` along `Z`.
   */
  export type Affordance = "hold" | "face";

  /** The width, the depth and the mass. */
  export type Dimension = "width" | "depth" | "mass";

  /** The kind and the scene id. */
  export interface IParams {
    /** Which board. */
    kind: Kind;

    /** The model's id, unique in a scene; the kind when absent. */
    id?: string;
  }

  /** A board's size, metres and kilograms. */
  export interface ISize {
    /** The board's extent along `X`, from the held edge across, metres. */
    width: number;

    /** The board's extent along `Z`, metres. */
    depth: number;

    /** The board's thickness along `Y`, metres, which the holding hand pinches. */
    thickness: number;

    /** The board's mass, kilograms. */
    mass: number;
  }
}
