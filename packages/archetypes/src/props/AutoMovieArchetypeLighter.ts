import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { SmokingPropDrawModel } from "../internal/handheld-accessories/SmokingPropDrawModel";
import { createLighterArchetype } from "../internal/handheld-accessories/createLighterArchetype";

/** Constructs the digital pocket lighter from its recipe. */
export namespace AutoMovieArchetypeLighter {
  /**
   * Digital pocket lighter with a grip, wheel, button and effect locator.
   *
   * @param params The optional scene ID and BIC model.
   * @param seed The seed for the recorded recipe. Without a seed, the draw uses
   *   the original defaults.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeLighter.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeLighter.Affordance,
    AutoMovieArchetypeLighter.Dimension
  > {
    return createLighterArchetype(params, seed);
  }

  /* The authorable settings, contacts and dimensions of {@link AutoMovieArchetypeLighter}. */
  /**
   * The affordance ids. The lighter stands upright on its base, its height up
   * `+Y`, its width along `X` and its thickness along `Z`:
   *
   * - `grip`: the body below the spark wheel, a handle the hand closes round in a
   *   power grip across the body's thickness, the body's height long. Its frame
   *   sits at the body's centre with `+X` up and `+Y` toward `-Z`; the grasp
   *   exists at one turn only.
   * - `wheel`: the spark wheel across the top, a knob the thumb rolls a quarter
   *   turn (90 degrees, an estimate) about its `+Y` axis along `X`.
   * - `valve`: the gas lever on top of the body toward `-Z`, behind the wheel, an
   *   unrotated button the thumb presses 3 mm (an estimate).
   * - `flame`: the point 15 mm above the top, toward `+Z`, where the flame
   *   stands, an unrotated socket whose `+Y` runs up out of the lighter.
   */
  export type Affordance = "flame" | "grip" | "valve" | "wheel";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "diameter" | "length" | "mass" | "width";

  /** Parameters accepted by the BIC lighter producer. */
  export interface IParams {
    /** The model's id, unique in a scene; `smoking` when absent. */
    id?: string;
    /** BIC lighter model; drawn from the seed when omitted. */
    model?: SmokingPropDrawModel;
  }
}
