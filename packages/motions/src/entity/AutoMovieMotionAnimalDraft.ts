import type { IAutoMovieMotionAnimalDraft } from "@automovie/interface";

import { prepareAnimalDraft } from "../internal/animal-leading/prepareAnimalDraft";

/** Draft animal and cart action on the same film clock. */
export namespace AutoMovieMotionAnimalDraft {
  /**
   * Move a draft animal and keep a cart on its displayed hitch.
   *
   * The legged command owns the path and footfalls. The vehicle command
   * reads the posed hitch from that exact plan and applies its tow geometry
   * on the same start and end. An author can stage a driver independently
   * ahead of the pair.
   *
   * @param props The animal's legged motion, vehicle sheet and hitch site.
   * @returns The two plans, or the motion owners' findings and any independently
   *   prepared animal plan.
   * @mechanics delegated
   */
  export function prepare<
    Gait extends string,
    Effector extends string,
    Animal extends string,
    Cart extends string,
  >(
    props: IAutoMovieMotionAnimalDraft.IProps<Gait, Effector, Animal, Cart>,
  ): IAutoMovieMotionAnimalDraft.IResult<Gait, Effector, Animal, Cart> {
    return prepareAnimalDraft(props);
  }
}
