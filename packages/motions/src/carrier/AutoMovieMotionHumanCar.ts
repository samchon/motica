import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanTravelCar,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../authoring/AutoMovieMotionHumanBase";

/** Action templates that move a standing performer into a car seat. */
export namespace AutoMovieMotionHumanCar {
  /**
   * Get into a car seat through its open door, leg first.
   *
   * Enter standing beside the door, facing about the seat's way. The trailing
   * foot steps beside the sill at `pivot`, the leg nearer the car goes in
   * (`leadIn`), the pelvis lands on the seat at the decisive `seated`, and the
   * trailing leg swings in at the end (`swung`). The hand away from the door
   * takes the seat's declared handhold, such as a driver's steering rim, and
   * the head ducks under the opening's top throughout. The other hand and
   * both arms stay free for an overlay. A ride can follow from `swung`.
   *
   * @param context The standing performer, the seat and the door's opening.
   * @returns The prepared entry, decisive at `seated`, ending seated.
   * @throws {Error} As `AutoMovieMotionHumanBase.carEntry`.
   * @see AutoMovieMotionHumanBase.carEntry
   * @mechanics delegated
   */
  export function getIn(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTravelCar.IParams>,
  ): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
    const entry = AutoMovieMotionHumanBase.carEntry(
      context,
      context.params,
    );
    if (!entry.success) return entry.value === null
      ? { ...entry, value: null }
      : AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases: { end: entry.value.end, events: () => [] },
          base: { ...entry, value: entry.value.base },
          parts: [],
        });
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: entry.value.phases,
      base: { ...entry, value: entry.value.base },
      parts: [],
      decisive: "seated",
      interrupts: {},
      yields: ["leftHand", "rightHand", "leftArm", "rightArm"],
    });
  }
}
