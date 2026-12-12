import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCymbalStrike,
  IAutoMovieMotionHumanSideDrumStrike,
} from "@automovie/interface";

import { prepareHumanCymbalStrike } from "../internal/percussion-strokes/prepareHumanCymbalStrike";
import { prepareHumanSideDrumStrike } from "../internal/percussion-strokes/prepareHumanSideDrumStrike";

/** Single strokes on staged percussion instruments. */
export namespace AutoMovieMotionHumanPercussion {
  /**
   * Strike a mounted cymbal at its near edge.
   *
   * Stage a fixed, level `edge` and hold the stick by `grip` with its `face`
   * available. The arm rests at `ready`, decisive `contact1` and `recover`.
   * The stick rebounds to entry in the same grip.
   *
   * @param context The cymbal and stick subjects and the holding hand.
   * @returns The full stroke, decisive at `contact1`, or findings.
   *   Returns `affordance` on `stick` for missing
   *   custody or stick sites, or on `cymbal` for a missing fixture or level
   *   edge. The arm reach also refuses an infeasible stroke.
   * @see https://zenodo.org/records/21360429
   * @mechanics delegated
   */
  export function cymbalStrike(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCymbalStrike>,
  ): ReturnType<typeof prepareHumanCymbalStrike> {
    return prepareHumanCymbalStrike(context);
  }

  /**
   * Strike the side drum's batter head.
   *
   * Stage a fixed, level `head` and hold the stick by `grip` with its `face`
   * available. The arm rests at decisive `contact1`, revisits `ready` at
   * `recover` and returns to entry in the same grip.
   *
   * @param context The drum and stick subjects and the holding hand.
   * @returns The prepared `ready`, `contact1` and `recover` keys, decisive at
   *   `contact1`, or findings.
   *   Returns `affordance` on `stick` for missing
   *   custody or stick sites, or on `drum` for a missing fixture or level
   *   head. The arm reach also refuses an infeasible stroke.
   * @see https://ae.vicfirth.com/wp-content/uploads/FA-Drumset-Lessons-1-2.pdf
   * @mechanics delegated
   */
  export function sideDrumStrike(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSideDrumStrike>,
  ): ReturnType<typeof prepareHumanSideDrumStrike> {
    return prepareHumanSideDrumStrike(context);
  }
}
