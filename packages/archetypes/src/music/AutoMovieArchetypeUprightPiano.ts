import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createUprightPianoArchetype } from "../internal/instrument-construction/createUprightPianoArchetype";
import { type AutoMovieArchetypeInstrument } from "./AutoMovieArchetypeInstrument";

/** Public operations for Auto Movie Archetype Upright Piano. */
export namespace AutoMovieArchetypeUprightPiano {
  /**
   * An upright piano with articulating keys, fallboard and damper pedal.
   *
   * The piano stands with its back at the origin's Z, its keyboard toward +Z
   * and the bass keys at -X. A foot presses damperPedal and each key has its
   * own travel.
   *
   * @param params The optional identifier and dimensions fixed within their
   *   recorded bands.
   * @param seed The seed for free dimensions. The band midpoints apply without
   *   a seed.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeUprightPiano.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeUprightPiano.Affordance,
    AutoMovieArchetypeUprightPiano.Dimension
  > {
    return createUprightPianoArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension =
    | "blackLength"
    | "blackRise"
    | "depth"
    | "dip"
    | "height"
    | "keyHeight"
    | "keyLength"
    | "mass"
    | "octave"
    | "width";

  /**
   * The affordance ids. The keyboard faces `+Z`, and a player facing it along
   * `-Z` has the bass at the left, on `-X`:
   *
   * - `key1` to `key88`: each key, numbered from the bottom A, a button framed
   *   unrotated at the middle of its top with `+Y` up. A press moves the key's
   *   part down by the drawn `dip`. A black key's site sits higher, on its
   *   raised top, and nearer the case, at the middle of its shorter run.
   * - `keybed`: the plane of the white keys' tops at the keys' middle, an
   *   unrotated surface frame with `+Y` up, the 52 white keys wide along `X`
   *   and the key length deep along `Z`, where the player's hands rest.
   * - `lid`: the fallboard's hinge on the case's front just above the keys' back
   *   ends, its `+Y` axis along `X`. The fallboard stands upright at rest, and
   *   a travel of up to 90 degrees lays it flat over the keys.
   * - `damperPedalHinge`: the damper pedal's hinge at the case's front, 0.09 m to
   *   `+X` (the player's right) and 67 mm above the floor, its `+Y` axis along
   *   `X`. Its travel of about 7 degrees lowers the pedal's front by 12 mm.
   * - `damperPedal`: the pedal's plate, 95 mm in front of the case, where the
   *   player's right foot presses, an unrotated frame with `+Y` up that rides
   *   `damperPedalHinge`. The plate is 47 mm wide along `X` and 115 mm deep
   *   along `Z`.
   */
  export type Affordance =
    | "damperPedal"
    | "damperPedalHinge"
    | "keybed"
    | "lid"
    | `key${number}`;

  /** The identifier and dimension overrides for this instrument. */
  export type IParams = Pick<
    AutoMovieArchetypeInstrument.IParams,
    | "id"
    | "height"
    | "width"
    | "depth"
    | "keyHeight"
    | "octave"
    | "keyLength"
    | "blackLength"
    | "dip"
    | "blackRise"
    | "mass"
  >;
}
