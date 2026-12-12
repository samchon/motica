import type {
  IAutoMovieAffordance,
  IAutoMovieMovablePanel,
  IAutoMovieOpeningOperation,
  IAutoMovieOperationState,
  IAutoMoviePanelValue,
} from "@automovie/interface";

import type { AutoMovieArchetypeElevator } from "../../architecture/AutoMovieArchetypeElevator";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { LIFT_LEAVES } from "./LIFT_LEAVES";
import { liftBoxPart } from "./liftBoxPart";

/**
 * The two landing leaves of one stop as prismatic panels, each sliding out
 * along its slider's own run by the slider's travel, with `closed` and `open`
 * states and the stop's state at film second zero.
 */
export function liftLandingOperation(
  car: NonNullable<ReturnType<typeof AutoMovieArchetypeElevator.create>["value"]>,
  doors: string,
  opened: boolean,
): IAutoMovieOpeningOperation {
  const states: readonly ("closed" | "open")[] = ["closed", "open"];
  return {
    panels: LIFT_LEAVES.map(
      (leaf: "leftDoor" | "rightDoor"): IAutoMovieMovablePanel => {
        const slider: IAutoMovieAffordance = car.affordance(leaf);
        const { width, height } = liftBoxPart(car, `${leaf}-leaf`).geometry.shape;
        return {
          id: leaf,
          element: `${doors}/${leaf}`,
          width,
          height,
          motion: {
            kind: "prismatic",
            axis: AutoMovieArchetypeFrame.axis(slider.frame, "x"),
            min: 0,
            max: slider.travel!,
          },
        };
      },
    ),
    states: states.map(
      (state: "closed" | "open"): IAutoMovieOperationState => ({
        id: state,
        panels: LIFT_LEAVES.map(
          (leaf: "leftDoor" | "rightDoor"): IAutoMoviePanelValue => ({
            panel: leaf,
            value: state === "open" ? car.affordance(leaf).travel! : 0,
          }),
        ),
      }),
    ),
    state: opened ? "open" : "closed",
    hardware: [],
  };
}
