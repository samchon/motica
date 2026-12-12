import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createAtmArchetype } from "../internal/cabinet-and-appliance/createAtmArchetype";

/** Public operations for Auto Movie Archetype Atm. */
export namespace AutoMovieArchetypeAtm {
  /**
   * A cash machine with a shelf, keypad button, card, cash and receipt sockets
   * and an exposed touchscreen.
   *
   * The shelf and fascia controls retain their measured NCR installation
   * locations. The cabinet rests on the floor at the origin and faces +Z. The
   * touchscreen keeps its read height and lies on the cabinet's front face,
   * read with model `+Y` up: the real screen sits recessed behind the fascia,
   * and the coarse cabinet box has no recess, so the recess is dropped.
   *
   * @param params The scene identifier and any dimensions to fix inside their
   *   bands.
   * @param seed Resolves unspecified values.
   * @returns The admitted fixture or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeAtm.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeAtm.Affordance,
    AutoMovieArchetypeAtm.Dimension
  > {
    return createAtmArchetype(params, seed);
  }

  /**
   * The affordance ids. The fascia faces `+Z`, and every contact's `+Y` points
   * out of the face it lies on:
   *
   * - `front`: the cabinet's front face at its middle, a surface the cabinet's
   *   `width` across and its `height` tall, where a person leans or pushes.
   * - `side`: the `+X` side face at its middle, on the right of someone facing
   *   the fascia, a surface the cabinet's `depth` across and its `height`
   *   tall.
   * - `key5`: the keypad's No. 5 key on the fascia's centre line, 786 mm above
   *   the floor, a button a finger presses along `-Z`.
   * - `cardReader`: the card slot 1039 mm up, to the `+X` side of the keypad, a
   *   socket a hand inserts a card into.
   * - `cash`: the cash slot 822 mm up, to the `-X` side of the keypad, a socket a
   *   hand takes notes from.
   * - `receipt`: the receipt slot 1154 mm up, to the `+X` side, a socket a hand
   *   takes the receipt from.
   * - `screen`: the 15 in touchscreen's centre on the cabinet's front face on the
   *   keypad's centre line, 1126 mm up, a surface 305 mm wide and 229 mm tall
   *   that a finger touches.
   *
   * The key and slots stand at NCR's installation heights and depths from the
   * shelf's front edge, the shelf's top 763 mm up.
   */
  export type Affordance =
    | "cardReader"
    | "cash"
    | "front"
    | "key5"
    | "receipt"
    | "screen"
    | "side";

  /** The dimensions the author may fix inside the producer's bands. */
  export type Dimension = "depth" | "height" | "mass" | "width";

  /** The numeric overrides and optional scene identifier. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** A unique scene identifier, defaulting to the saved family name. */
    id?: string;
  }
}
