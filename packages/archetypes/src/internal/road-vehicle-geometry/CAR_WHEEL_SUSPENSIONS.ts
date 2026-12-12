/**
 * Each road wheel's suspension slider.
 */
export const CAR_WHEEL_SUSPENSIONS: Readonly<
  Record<
    "front-left" | "front-right" | "rear-left" | "rear-right",
    | "frontLeftSuspension"
    | "frontRightSuspension"
    | "rearLeftSuspension"
    | "rearRightSuspension"
  >
> = {
  "front-left": "frontLeftSuspension",
  "front-right": "frontRightSuspension",
  "rear-left": "rearLeftSuspension",
  "rear-right": "rearRightSuspension",
};
