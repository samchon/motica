import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { HINGED_CABINET_KINDS } from "../internal/storage-mechanisms/HINGED_CABINET_KINDS";
import { createHingedCabinetArchetype } from "../internal/storage-mechanisms/createHingedCabinetArchetype";
import { type AutoMovieArchetypeStorage } from "./AutoMovieArchetypeStorage";

/** Constructs wardrobes with movable leaves and lockers with resting hinges. */
export namespace AutoMovieArchetypeHingedCabinet {
  /**
   * Build a wardrobe or a single-tier locker.
   *
   * A wardrobe carries a grip on each hinged leaf. A locker exposes a resting
   * hinge and an interior hat shelf. Its door has no authored opening range.
   *
   * @example
   *   const wardrobe = AutoMovieArchetypeHingedCabinet.create({
   *     kind: "wardrobe",
   *     model: "CLIP top 110",
   *   });
   *   const open = wardrobe.articulate({ leftDoor: 90 }).value;
   *
   * @param params Cabinet kind, optional scene ID, fixed dimensions and
   *   optional hinge or body-size choice. Defaults to ID `storage`.
   * @param seed Numeric seed for free dimensions and the model choice. Omit it
   *   for band midpoints, a 95 degree wardrobe hinge or a 12 by 12 inch locker
   *   body.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeHingedCabinet.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeHingedCabinet.Affordance,
    AutoMovieArchetypeHingedCabinet.Dimension
  > {
    return createHingedCabinetArchetype(params, seed);
  }

  /**
   * Cabinet size, locker leg length and wardrobe pull height in metres, empty
   * mass in kilograms and wardrobe swing in degrees.
   */
  export type Dimension =
    | "depth"
    | "height"
    | "legs"
    | "mass"
    | "pullHeight"
    | "swing"
    | "width";

  /**
   * The affordance ids. The cabinet faces `+Z`:
   *
   * - `push`: both kinds' `+X` side face at its middle, where the cabinet is
   *   pushed to move it, a surface whose `+Y` points out along `+X`, the
   *   cabinet's `depth` across and its full height tall.
   * - `top`: both kinds' top face at its centre, an unrotated surface frame with
   *   `+Y` up, the `width` by the `depth`.
   * - `leftDoor`, `rightDoor`: a wardrobe's two doors' hinges on the `+X` and
   *   `-X` outer edges of the front, at `pullHeight`. Each hinge's `+Y` is the
   *   vertical axis and its `+X` runs along the leaf toward the middle; each
   *   door swings out toward `+Z` up to the drawn `swing` and carries its
   *   pull.
   * - `leftPull`, `rightPull`: a wardrobe's two pulls, 4 cm either side of the
   *   middle where the doors meet, at `pullHeight` and standing 12 mm off the
   *   doors. Each is a 0.12 m upright handle a hand pulls in a power grip, with
   *   `+X` up and `+Y` along `+Z`, and rides its door; the grasp exists at one
   *   turn only.
   * - `door`: a locker's door hinge on the front's `-X` edge, halfway up the
   *   body, its `+Y` the vertical axis and its `+X` along the door toward `+X`.
   *   It states no travel, since no source gives a locker door's opening, so
   *   the door stays shut.
   * - `shelf1`: a locker's hat shelf, 48 in above the locker's bottom, an
   *   unrotated stack-top with `+Y` up whose footprint is the inside width by
   *   the inside depth, where things are set.
   */
  export type Affordance =
    | "door"
    | "leftDoor"
    | "leftPull"
    | "push"
    | "rightDoor"
    | "rightPull"
    | `shelf${number}`
    | "top";

  /** Selects wardrobe hinge geometry or locker body size. */
  export type IParams = IWardrobeParams | ILockerParams;

  /** Blum CLIP top models with 95 or 110 degrees of wardrobe door travel. */
  export type Hinge = "CLIP top 95" | "CLIP top 110";

  /** Paired width and depth of a Lyon single-tier locker body in inches. */
  export type LockerSize =
    | "12x12"
    | "12x15"
    | "12x18"
    | "15x18"
    | "18x18"
    | "18x21";

  /** Optional scene ID, body height in metres and empty mass in kilograms. */
  export type IBaseParams = Pick<
    AutoMovieArchetypeStorage.IParams,
    "id" | "height" | "mass"
  >;

  /**
   * Wardrobe options including dimensions and a catalogue hinge controlling
   * both door travels.
   */
  export interface IWardrobeParams
    extends
      IBaseParams,
      Pick<
        AutoMovieArchetypeStorage.IParams,
        "width" | "depth" | "pullHeight"
      > {
    /** Selects the two-leaf wardrobe. */
    kind: "wardrobe";

    /**
     * Selects the two doors' shared travel. Defaults to the 95 degree hinge
     * without a seed.
     */
    model?: Hinge;
  }

  /**
   * Single-tier steel locker options. Body width and depth come together from
   * the catalogue size.
   */
  export interface ILockerParams
    extends IBaseParams, Pick<AutoMovieArchetypeStorage.IParams, "legs"> {
    /** Selects the single-tier locker. */
    kind: "locker";

    /**
     * Selects body width by depth in inches. Defaults to the 12 by 12 inch body
     * without a seed.
     */
    model?: LockerSize;
  }

  /** Lists the two kind values accepted by `create`. */
  export const KINDS: readonly IParams["kind"][] = HINGED_CABINET_KINDS;
}
