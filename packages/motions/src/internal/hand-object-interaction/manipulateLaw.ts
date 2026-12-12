import type { IAutoMovieMotionHumanActionLaw } from "@automovie/interface";

import { MANIPULATE_FINGERS } from "./MANIPULATE_FINGERS";
import { planManipulateAction } from "./planManipulateAction";
import { readManipulatePresses } from "./readManipulatePresses";

/**
 * The law's name, as productions register it.
 */
const MANIPULATE_ACTION_NAME: string = "manipulate";

/**
 * Cancel table: the act may stop between presses.
 */
const MANIPULATE_ACTION_INTERRUPTS: IAutoMovieMotionHumanActionLaw["interrupts"] = {};

/** The keyed contact law shared by typing, dialing and instrument rows. */
export const manipulateLaw = {
  name: MANIPULATE_ACTION_NAME,
  interrupts: MANIPULATE_ACTION_INTERRUPTS,
  FINGERS: MANIPULATE_FINGERS,
  plan: planManipulateAction,
  sequence: readManipulatePresses,
} as const;
