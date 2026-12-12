import { WALK_FOOT_STANCE_HEEL_SHARE } from "./WALK_FOOT_STANCE_HEEL_SHARE";
import { WALK_FOOT_STANCE_PUSH_SHARE } from "./WALK_FOOT_STANCE_PUSH_SHARE";
import { WALK_FOOT_STANCE_RISE } from "./WALK_FOOT_STANCE_RISE";
import { walkFootStanceSpan } from "./walkFootStanceSpan";

/**
 * The seconds inside a stance where its rockers hand over, the knots its
 * pitch is solved at (`walkLocomoteLowering.prepareStances`): the heel
 * rocker's end, where the foot turns about its ball instead of its heel; the
 * forefoot rocker's start; and where an opening raised stance has risen onto
 * its ball. At each the scheduled pitch comes to rest or sets off, so a
 * trajectory through the stance's two ends alone would carry the pitch across a
 * pivot it no longer turns about. A raised stance whose push is shallower
 * than its held heel keeps its pitch from the forefoot rocker's start; that
 * knot then only breaks a constant stretch, so the instants do not depend on
 * the push.
 * Parameter strike: Its strike, seconds, or `-Infinity` for the opening stance.
 * Parameter toeOff: Its toe-off, seconds, or `Infinity` for the closing stance.
 * Parameter typical: The gait's cruising stance, seconds.
 * Parameter raised: How far the heel is held up, degrees; 0 for a flat foot.
 * Parameter backward: Whether the stance is a backward step's.
 * Parameter landing: A raised gait's closing stance, seconds.
 * Parameter forefoot: Whether to retain the forefoot at the arrival.
 * Returns: The hand-overs strictly inside the stance, in order.
 */
export function walkFootStanceInstants(
  strike: number,
  toeOff: number,
  typical: number,
  raised: number,
  backward: boolean,
  landing: number,
  forefoot: boolean = false,
): number[] {
  const struck: boolean = strike > -Infinity;
  const leaves: boolean = toeOff < Infinity;
  const length: number = walkFootStanceSpan(
    strike,
    toeOff,
    typical,
    raised,
    landing,
  );
  const begun: number = struck ? strike : 0;
  const out: number[] = [];
  if (backward && raised <= 0) {
    if (struck) out.push(strike + WALK_FOOT_STANCE_PUSH_SHARE * length);
    if (leaves) out.push(Math.max(begun, toeOff - WALK_FOOT_STANCE_HEEL_SHARE * length));
  } else if (raised > 0 && (forefoot || !(struck && !leaves))) {
    if (!struck) out.push(WALK_FOOT_STANCE_RISE);
    if (leaves) out.push(Math.max(begun, toeOff - WALK_FOOT_STANCE_PUSH_SHARE * length));
  } else {
    if (struck) out.push(strike + WALK_FOOT_STANCE_HEEL_SHARE * length);
    if (leaves) out.push(Math.max(begun, toeOff - WALK_FOOT_STANCE_PUSH_SHARE * length));
  }
  return out
    // An open toe-off is Infinity, so every instant falls before it.
    .filter((time: number): boolean => time > begun && time < toeOff)
    .sort((a: number, b: number): number => a - b);
}
