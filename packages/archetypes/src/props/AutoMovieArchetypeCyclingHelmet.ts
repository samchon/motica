import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IWornPropDrawParams } from "../internal/wearable-geometry/IWornPropDrawParams";
import { createCyclingHelmetArchetype } from "../internal/wearable-geometry/createCyclingHelmetArchetype";

/** Constructs a cycling helmet with side holds and a crown seat. */
export namespace AutoMovieArchetypeCyclingHelmet {
  /**
   * Build a cycling helmet with its rim at model Y zero and front along `+Z`.
   *
   * The helmet is held by its sides. The `hold` faces out of the right side
   * wall (`-X`), 0.6 of the height up where the wall turns toward the crown: a
   * power grasp with the palm on the shell's outside and the fingers up the
   * wall over the dome, which lifts and carries it. The `brace` mirrors it on the left wall (`+X`), where the
   * second hand takes it to put it on with both hands. The `wear` socket faces
   * down from the inside crown, 0.02 metres below the shell top.
   *
   * @param params Optional ID and shell width, depth, height or mass admitted
   *   by the bands. The default ID is `wearable`.
   * @param seed Numeric seed for omitted values. Omit it for a 0.21 metre shell
   *   width, 0.27 metre depth and 0.15 metre height.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<Affordance, Dimension> {
    return createCyclingHelmetArchetype(params, seed);
  }

  /** The optional scene ID and any fixed shell dimension or mass. */
  export type IParams = Pick<
    IWornPropDrawParams,
    "id" | "width" | "depth" | "height" | "mass"
  >;

  /** Side `hold` and `brace`, and the downward crown `wear` socket. */
  export type Affordance = "hold" | "brace" | "wear";

  /**
   * Shell width along X, front-to-back depth along Z and height along Y in
   * metres. Mass is in kilograms.
   */
  export type Dimension = "depth" | "height" | "mass" | "width";
}
