import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeUnits } from "../core/AutoMovieArchetypeUnits";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { DECK_BANDS } from "../internal/vehicle-structures/DECK_BANDS";
import { DECK_UNITS } from "../internal/vehicle-structures/DECK_UNITS";
import { createDeckArchetype } from "../internal/vehicle-structures/createDeckArchetype";

/** Constructs the deck archetype from its recipe. */
export namespace AutoMovieArchetypeDeck {
  /**
   * A stretch of a ship's flush weather deck between its two sides, with a
   * guardrail along each side: a steel tube toprail and round-bar lower rails
   * on flat-bar stanchions.
   *
   * The length and the beam are the ship's, site dimensions as a wall's run is,
   * so the author gives them; `REFERENCE` is a Liberty ship's whole deck. The
   * guardrails are ISO 5480's: the toprail's top at the drawn height, the
   * stanchions as many as keep every bay inside the drawn spacing, evenly set
   * from end to end, and the lower rails the fewest that keep every opening
   * inside its drawn bound, the lowest at its greatest opening above the deck
   * and the others evenly spaced up to the toprail. The deck is drawn as the
   * rectangle the length and the beam bound: a ship's taper toward its ends,
   * its sheer and its camber are not modelled.
   *
   * The walking surface is the `XZ` plane at the origin, the bow toward `+Z`
   * and the left side toward `+X`. `deck` is the walking surface between the
   * stanchions, where people stand and a gun or cargo is set; `leftRail` and
   * `rightRail` are the toprails along the sides, each a bar a hand grips. A
   * deck floats on a seeded sea by riding a trajectory
   * (`AutoMovieArchetypeRide.along`) floated with
   * `AutoMovieArchetypeSea.float`, and carries guns or cargo as an
   * `AutoMovieArchetypeAssembly`.
   *
   * @param params The deck's length and beam and any dimension the author
   *   fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeDeck.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeDeck.Affordance,
    AutoMovieArchetypeDeck.Dimension
  > {
    return createDeckArchetype(params, seed);
  }

  /* The deck's companion types, reference and bands. */
  /**
   * The affordance ids: `deck`, the walking surface between the stanchions;
   * `leftRail`, `rightRail`, the toprails along the `+X` and `-X` sides.
   */
  export type Affordance = "deck" | "leftRail" | "rightRail";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the toprail's top above the deck.
   * - `toprail`: the toprail tube's outside diameter.
   * - `wall`: the toprail tube's wall thickness.
   * - `rail`: a lower rail's round-bar diameter.
   * - `lowest`: the opening below the lowest rail, from the deck to the rail's
   *   underside, at most.
   * - `opening`: the clear opening between two trajectories above it, at most.
   * - `spacing`: between two stanchions, at most.
   * - `breadth`, `thickness`: a stanchion's flat bar, across the ship and along
   *   it.
   * - `mass`: the stretch's steel, kilograms, derived from its volume.
   */
  export type Dimension =
    | "height"
    | "toprail"
    | "wall"
    | "rail"
    | "lowest"
    | "opening"
    | "spacing"
    | "breadth"
    | "thickness"
    | "mass";

  /** Each dimension's unit, which its band shares. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = DECK_UNITS;

  /**
   * The parameters: the deck's length and beam, and any free dimension fixed to
   * a value inside its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /**
     * The stretch of deck's length fore and aft, metres, a site dimension: the
     * ship's.
     */
    length: number;

    /**
     * The deck's breadth between the ship's sides, metres, a site dimension:
     * the ship's.
     */
    beam: number;

    /** The model's id, unique in a scene; `deck` when absent. */
    id?: string;
  }

  /**
   * A Liberty ship's whole deck, for a caller that needs one without a ship:
   * 441 ft 6 in long with an extreme beam of 57 ft, a flush deck (ASME, Liberty
   * Ship, U.S. Maritime Commission Emergency Cargo Vessel EC2-S-C1, a National
   * Historic Mechanical Engineering Landmark, 18 September 1984, p. 3,
   * https://www.asme.org/wwwasmeorg/media/ResourceFiles/AboutASME/Who%20We%20Are/Engineering%20History/Landmarks/98-SS-Jeremiah-O-Brien-1943.pdf).
   */
  export const REFERENCE: Readonly<IParams> = {
    length:
      441 * AutoMovieArchetypeUnits.FOOT + 6 * AutoMovieArchetypeUnits.INCH,
    beam: 57 * AutoMovieArchetypeUnits.FOOT,
  };

  /**
   * The band of each drawn dimension, each the standard's single figure at its
   * limit.
   */
  export const BANDS: Readonly<
    Record<Exclude<Dimension, "mass">, IAutoMovieArchetypeBand>
  > = DECK_BANDS;
}
