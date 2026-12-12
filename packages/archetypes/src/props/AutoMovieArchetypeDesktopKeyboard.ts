import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createDesktopKeyboardArchetype } from "../internal/handheld-electronics/createDesktopKeyboardArchetype";

/** A desktop keyboard with measured layouts and interaction surfaces. */
export namespace AutoMovieArchetypeDesktopKeyboard {
  /**
   * A full-size desktop keyboard with a level key field and a marked home row.
   *
   * The base rests centered at the origin with its typing edge toward `+Z`.
   *
   * @param params The manufacturer's model and optional model identifier.
   * @param seed The seed used to select a model when omitted.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeDesktopKeyboard.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeDesktopKeyboard.Affordance,
    AutoMovieArchetypeDesktopKeyboard.Dimension
  > {
    return createDesktopKeyboardArchetype(params, seed);
  }

  /* The parameters and contact identifiers of {@link AutoMovieArchetypeDesktopKeyboard}. */
  /**
   * Apple's Magic Keyboards read, both 418.7 by 114.9 mm and 10.9 mm thick:
   *
   * - `numericKeypad`: the Magic Keyboard with Numeric Keypad, 0.39 kg; the
   *   default.
   * - `touchId`: the Magic Keyboard with Touch ID and Numeric Keypad, 0.369 kg.
   */
  export type Model = "numericKeypad" | "touchId";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "depth" | "height" | "mass" | "width";

  /**
   * The affordance ids. The keyboard lies flat with its front edge toward `+Z`,
   * and each frame is unrotated with `+Y` up on the keys' top:
   *
   * - `keys`: the key field, five 19.05 mm key rows deep from 1 cm behind the
   *   front edge and the board's width less 1 cm a side across, framed at its
   *   centre.
   * - `homeRow`: the home row, the third row from the front, ten keys wide and
   *   one key deep, framed at its middle, where the fingers rest to type.
   */
  export type Affordance = "homeRow" | "keys";

  /** The constructor input. */
  export interface IParams {
    /** The identifier the scene uses. */
    id?: string;

    /** The manufacturer model, selected with the seed when omitted. */
    model?: Model;
  }
}
