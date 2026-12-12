import type { AutoMovieMotionHumanMat } from "../../exercise/AutoMovieMotionHumanMat";
import { MAT_ROWS } from "./MAT_ROWS";

/** The mat row each push-up variant plays. */
export const MAT_PUSH_UP_ROWS = {
  standard: "pushUp",
  wide: "widePushUp",
  pike: "pikePushUp",
  incline: "inclinePushUp",
  decline: "declinePushUp",
} as const satisfies Readonly<
  Record<AutoMovieMotionHumanMat.PushUpVariant, keyof typeof MAT_ROWS>
>;
