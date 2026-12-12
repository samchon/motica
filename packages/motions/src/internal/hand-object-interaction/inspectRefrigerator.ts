import type { IAutoMovieMotionHumanDining } from "@automovie/interface";

import { AutoMovieMotionHumanAffordance } from "../../affordance/AutoMovieMotionHumanAffordance";
import type { AutoMovieMotionHumanChainCore } from "../../chain/AutoMovieMotionHumanChainCore";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import { HumanMotionBound } from "../human-refusal-diagnostics/HumanMotionBound";

/**
 * Open a refrigerator's fresh-food door by its handle, let go and look at one
 * of its shelves. Stage a standing performer with the handle in reach and a
 * sightline to the chosen shelf after opening. The fixed prop uses the
 * refrigerator affordances `fridgeHandle` and `shelf1` through `shelf4`. The
 * door stays at the resulting opening while the performer looks.
 * Parameter chain: The performer's entry chain.
 * Parameter scene: The prop subject, shelf number from bottom to top, additional
 * opening in degrees and optional operating hand (right by default).
 * Returns: The chain with the handle operation followed by the shelf look.
 * If the requested additional opening is nonpositive or
 * nonfinite.
 */
export function inspectRefrigerator<
  Chain extends AutoMovieMotionHumanChainCore,
>(
  chain: Chain,
  scene: IAutoMovieMotionHumanDining.IInspectRefrigerator,
): Chain {
  const swing: number = HumanMotionBound.above(
    "swing",
    scene.swing,
    0,
    "deg",
  );
  return chain
    .play({
      name: "operate",
      template: AutoMovieMotionHumanAffordance.operate,
      params: {
        ...(scene.hand === undefined ? {} : { hand: scene.hand }),
        kind: {
          kind: "hinge",
          at: {
            kind: "prop",
            subject: scene.refrigerator,
            point: "fridgeHandle",
          },
          swing,
        },
      },
    })
    .play({
      name: "look",
      template: AutoMovieMotionHumanEveryday.look,
      params: {
        target: {
          kind: "prop",
          subject: scene.refrigerator,
          point: `shelf${scene.shelf}`,
        },
      },
    });
}
