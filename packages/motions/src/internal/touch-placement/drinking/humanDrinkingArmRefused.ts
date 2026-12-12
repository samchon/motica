import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanDrinkingArm,
} from "@automovie/interface";

import { HUMAN_TOUCH_ARM_REFERENCE_MARGIN } from "../HUMAN_TOUCH_ARM_REFERENCE_MARGIN";
import { HUMAN_DRINKING_ARM_ABDUCTION } from "./HUMAN_DRINKING_ARM_ABDUCTION";
import { HUMAN_DRINKING_ARM_FLEXION } from "./HUMAN_DRINKING_ARM_FLEXION";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The refusal of a vessel no candidate lets the arm drink with.
 * Parameter side: The arm.
 * Parameter sought: What was sought, in words: the leans and turns tried.
 * Parameter closest: The arm tried that lay least past the range (`nearer`); none
 * when no candidate passed the reach-and-range screen to be fitted.
 * Returns: The refusal.
 */
export function humanDrinkingArmRefused(
  side: AutoMovieHumanSide,
  sought: string,
  closest: IAutoMovieMotionHumanDrinkingArm.INearest | undefined,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "reach",
    axis: "facing",
    value: side,
    reason: `no lean of the held vessel toward the face ${sought} lets the ${side} arm bring it to the region as a person drinks, the shoulder flexed at most ${HUMAN_DRINKING_ARM_FLEXION.toFixed(1)} and abducted at most ${HUMAN_DRINKING_ARM_ABDUCTION.toFixed(1)} degrees and the forearm's twist ${HUMAN_TOUCH_ARM_REFERENCE_MARGIN} degrees inside its range ${closest === undefined ? "(no candidate's wrist leaves a reaching elbow in that range)" : `(the arm nearest, ${closest.at}, has the shoulder flexed ${closest.arm.flexion.toFixed(2)} and abducted ${closest.arm.abduction.toFixed(2)} degrees, the forearm's twist at ${closest.arm.twist.toFixed(1)} degrees (pronation positive), ${closest.arm.room.toFixed(1)} inside its range, and the vessel's axis ${closest.arm.tilt.toFixed(1)} degrees off the asked one)`}`,
    fix: "bring the vessel to a region nearer the chin, or take it by a grip the arm can drink from: picked up for its use (`pickUp` with `use`), by its side, or with the other hand",
  });
}
