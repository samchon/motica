import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createLaptopArchetype } from "../internal/handheld-electronics/createLaptopArchetype";

/** A laptop from the measured Air models and their input contacts. */
export namespace AutoMovieArchetypeLaptop {
  /**
   * Build a laptop with a fixed keyboard and a moving display.
   *
   * The base is centred with its typing edge toward +Z. The display starts open
   * at 110 degrees to the deck. The hinge turns up to 110 degrees about the
   * rear pivot to close. The screen and lid grasp follow it.
   *
   * @param params The manufacturer's model and optional model identifier.
   * @param seed The seed used to select a model when omitted.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeLaptop.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeLaptop.Affordance,
    AutoMovieArchetypeLaptop.Dimension
  > {
    return createLaptopArchetype(params, seed);
  }

  /**
   * Apple's MacBook Air models read:
   *
   * - `air13`: the 13-inch, 30.41 by 21.5 cm and 1.24 kg; the default.
   * - `air15`: the 15-inch, 34.04 by 23.76 cm and 1.51 kg.
   */
  export type Model = "air13" | "air15";

  /** The model's lengths in metres and mass in kilograms. */
  export type Dimension = "depth" | "height" | "mass" | "width";

  /**
   * The affordance ids. The deck lies flat with its typing edge toward `+Z`:
   *
   * - `keys`: the key field on the deck's top, five 19.05 mm key rows deep from 1
   *   cm behind the front edge and the deck's width less 1 cm a side across, an
   *   unrotated surface frame at its centre with `+Y` up.
   * - `homeRow`: the home row, the third row from the front, ten keys wide and
   *   one key deep, framed like `keys`, where the fingers rest to type.
   * - `hinge`: the display's hinge along the deck's rear top edge, its `+Y` axis
   *   along `X`. The display stands open at 110 degrees to the deck, and a
   *   travel of up to 110 degrees closes it onto the keys.
   * - `screen`, `lid`: the display's sites, which ride `hinge` (see `Display`).
   */
  export type Affordance = "homeRow" | "keys" | "hinge" | Display;

  /**
   * The display's affordance ids, both riding `hinge`:
   *
   * - `screen`: the display's face at its centre, a surface whose `+Y` points out
   *   of the screen toward the user, the deck's width across and the deck's
   *   depth tall, read with its `+X` along the model's `+X`.
   * - `lid`: the display's top edge, a handle the fingers pinch in a precision
   *   grip across the lid's thickness to open or close it, a third of the width
   *   long; the grasp exists at one turn only.
   */
  export type Display = "screen" | "lid";

  /** The scene identity and hardware selector. */
  export interface IParams {
    /** Optional model identifier used by the scene. */
    id?: string;

    /** The manufacturer model, selected with the seed when omitted. */
    model?: Model;
  }
}
