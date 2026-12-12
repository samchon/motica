import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { CRAFT_TOOL_KINDS } from "../internal/hand-tool-geometry/CRAFT_TOOL_KINDS";
import { createCraftTool } from "../internal/hand-tool-geometry/createCraftTool";

/** Public operations for Auto Movie Archetype Craft Tool. */
export namespace AutoMovieArchetypeCraftTool {
  /**
   * A slender hand tool worked by its tip: an artist's paintbrush, a
   * conductor's baton, a sewing needle or a knitting needle.
   *
   * The tool runs along `+Z` from its butt at the origin to its tip at its
   * length. `grip` is where the hand holds it, a power grip round a baton's
   * bulb at the butt, a precision grip elsewhere; `tip` is its working point, a
   * brush's bristles, a baton's point, a needle's point, touching over the
   * rod's end of the shaft's radius (`radius`); `stitch` is the flat just
   * behind a knitting needle's tip where a stitch sits, the surface the other
   * needle's tip enters, facing `+Y`.
   *
   * @param params The kind and the optional scene id.
   * @returns The tool and its contacts in metres, or a finding for an unknown kind.
   */
  export function create(
    params: AutoMovieArchetypeCraftTool.IParams,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCraftTool.Affordance,
    AutoMovieArchetypeCraftTool.Dimension
  > {
    return createCraftTool(params);
  }

  /**
   * The four tools:
   *
   * - `paintbrush`: an artist's long-handled paintbrush.
   * - `baton`: a conductor's baton.
   * - `needle`: a hand-sewing needle.
   * - `knittingNeedle`: a straight knitting needle.
   */
  export type Kind = "paintbrush" | "baton" | "needle" | "knittingNeedle";

  /** Every kind. */
  export const KINDS: readonly Kind[] = CRAFT_TOOL_KINDS;

  /**
   * The affordance ids. The tool runs along `+Z` from its butt at the origin to
   * its tip at its `length`:
   *
   * - `grip`: the held run from the butt, framed at its middle with `+Y` down and
   *   `+X` along `+Z`: a power grip round a baton's bulb, 4 cm long, or a
   *   precision grip on a paintbrush (12 cm), a needle (1 cm) or a knitting
   *   needle (10 cm). The hand closes round the shaft's diameter.
   * - `tip`: the working point at the shaft's end, an unrotated socket that
   *   touches over a disc of the shaft's `radius`: a brush's bristles, a
   *   baton's point or a needle's point.
   * - `stitch`: a knitting needle's flat 2 cm behind its tip, on the shaft's `+Y`
   *   side, where a stitch sits and the other needle's tip enters, an unrotated
   *   surface 1 cm along `X` by 3 cm along `Z`. Only a knitting needle has it.
   */
  export type Affordance = "grip" | "tip" | "stitch";

  /** The length, the radius and the mass. */
  export type Dimension = "length" | "radius" | "mass";

  /** The kind and the scene id. */
  export interface IParams {
    /** Which tool. */
    kind: Kind;

    /** The model's id, unique in a scene; the kind when absent. */
    id?: string;
  }

  /** A tool's size, metres and kilograms. */
  export interface ISize {
    /** The tool's length from butt to tip along `Z`, metres. */
    length: number;

    /** The shaft's radius, metres, which also sizes the tip's contact disc. */
    radius: number;

    /** The length of the held run from the butt, metres. */
    grip: number;

    /** The tool's mass, kilograms. */
    mass: number;
  }
}
