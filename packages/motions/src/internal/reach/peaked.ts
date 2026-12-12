import type { IStrikeProfile } from "./IStrikeProfile";
import { risen } from "./risen";

/**
 * A strike whose speed peaks at the contact: a minimum-jerk speed rise from
 * rest over `rise` seconds, which covers half the speed times the rise, and the
 * same fall to rest over the follow-through.
 */
export function peaked(speed: number, rise: number, follow: number): IStrikeProfile {
  const fall: number = (2 * follow) / speed;
  const back: number = -(speed * rise) / 2;
  const risingLength: number = speed * rise;
  const fallingLength: number = speed * fall;
  return {
    before: rise,
    after: fall,
    degree: 6,
    acceleration: 0,
    along: (t: number): number => {
      if (t <= -rise) return back;
      if (t <= 0) return back + risingLength * risen((t + rise) / rise);
      if (t <= fall) return fallingLength * (t / fall - risen(t / fall));
      return follow;
    },
  };
}
