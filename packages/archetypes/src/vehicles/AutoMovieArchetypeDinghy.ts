import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { DINGHY_BANDS } from "../internal/watercraft-geometry/DINGHY_BANDS";
import { DINGHY_EXTENSION } from "../internal/watercraft-geometry/DINGHY_EXTENSION";
import { DINGHY_UNITS } from "../internal/watercraft-geometry/DINGHY_UNITS";
import { createDinghyArchetype } from "../internal/watercraft-geometry/createDinghyArchetype";

/** The canonical producer and authoring contract for a sailing dinghy. */
export namespace AutoMovieArchetypeDinghy {
  /**
   * Build a two-person sailing dinghy with an open footwell.
   *
   * The bow points along local `+Z` and the waterline is `Y = 0`. `helmDeck`
   * lies aft of `crewDeck`. `boom` moves the sail and its `clew`. The sheet
   * runs via `sheetBlock` to the `mainSheet` hand site, which rides the sheet
   * swing and lift. `rudder` moves the blade and tiller, and the `tiller` hand
   * site rides the extension's swing and lift.
   *
   * The hull envelope and mainsail area use Feva Mk2 figures. The sections,
   * spars, and rig mass include staging estimates.
   *
   * @param params Optional scene ID and fixed figures in metres or kilograms.
   * @param seed Optional seed for the factory. The dimension bands are fixed.
   * @returns The dinghy and its authored contacts, or the independent findings.
   */
  export function create(
    params: AutoMovieArchetypeDinghy.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeDinghy.Affordance,
    AutoMovieArchetypeDinghy.Dimension
  > {
    return createDinghyArchetype(params, seed);
  }

  /* Reference dimensions and the model's named crew and rig contacts. */
  /**
   * The affordance ids. The bow points along `+Z` and the waterline is `Y = 0`:
   *
   * - `helmDeck`, `crewDeck`: the cockpit floor's two stands, the helm's 0.3 m
   *   aft of the middle and the crew's 0.34 m forward, so the crew's ends at the
   *   cockpit's fore edge, 0.18 m aft of the mast, each an unrotated surface
   *   frame with `+Y` up, 0.76 m long along `Z` and most of the beam wide. The
   *   boom crosses both 1.16 m above the floor.
   * - `boom`: the boom's gooseneck at the mast, a hinge with a vertical `+Y` axis
   *   that swings the boom and the sail up to 65 degrees to either side.
   * - `clew`: the boom's aft end, where the sheet attaches, an unrotated socket
   *   riding `boom`.
   * - `sheetBlock`: the mainsheet's block on the cockpit floor near the middle,
   *   an unrotated socket the sheet runs through from the clew.
   * - `sheetSwing`: the sheet tail's swing about the block's vertical, up to 180
   *   degrees to either side, so it leaves the block toward the helm's hand.
   * - `sheetLift`: the tail's lift about a level axis at the block, up to 40
   *   degrees one way and 60 the other, riding `sheetSwing`.
   * - `mainSheet`: the sheet's free tail, a 0.6 m rope the helm's forward hand
   *   holds anywhere along it in a power grip round its 18 mm, riding
   *   `sheetLift`; any turn about it is the same grasp.
   * - `rudder`: the rudder's pivot at the stern, a hinge with a vertical `+Y`
   *   axis that turns the blade and tiller up to 40 degrees to either side.
   * - `tillerEnd`: the tiller's forward end, an unrotated socket riding `rudder`,
   *   where the extension's joint sits.
   * - `extensionSwing`: the extension's swing about the tiller end's vertical, up
   *   to 120 degrees to either side, riding `rudder`.
   * - `extensionLift`: the extension's lift about a level axis at the tiller's
   *   end, up to 90 degrees up and 20 down, riding `extensionSwing`.
   * - `tiller`: the extension's grip, 60% of the way to its tip, a 0.5 m handle
   *   the helm's aft hand holds in a power grip round its 25 mm, riding
   *   `extensionLift`.
   */
  export type Affordance =
    | "helmDeck"
    | "crewDeck"
    | "boom"
    | "rudder"
    | "tillerEnd"
    | "extensionSwing"
    | "extensionLift"
    | "tiller"
    | "mainSheet"
    | "clew"
    | "sheetBlock"
    | "sheetSwing"
    | "sheetLift";
  /**
   * The tiller extension's length from its joint to its tip, metres: a staged
   * estimate.
   */
  export const EXTENSION: number = DINGHY_EXTENSION;

  /** Overall length and beam in metres, hull and rig mass in kilograms. */
  export type Dimension = "length" | "beam" | "mass";
  /** Optional scene ID and values equal to the figures in {@link BANDS}. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene subject ID. Defaults to `dinghy`. */
    id?: string;
  }
  /** Units of fixed reference dimensions. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = DINGHY_UNITS;
  /**
   * Fixed reference hull envelope and estimated complete mass.
   *
   * The 82 kg includes the published 73 kg hull and a staged 9 kg rig.
   */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    DINGHY_BANDS;
}
