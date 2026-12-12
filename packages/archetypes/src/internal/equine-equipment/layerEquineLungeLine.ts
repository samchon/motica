import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeEquineLunge } from "../../animals/AutoMovieArchetypeEquineLunge";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import type { IEquineLungeLineChange } from "./IEquineLungeLineChange";
import type { IEquineLungeLineHand } from "./IEquineLungeLineHand";
import { layerEquineLine } from "./layerEquineLine";

/**
 * Lay the equid's lead out as the lunge line to the handler's line hand at
 * the centre.
 *
 * @param ride The lunge, after any layer that moves the head's contacts.
 * @param lead The lead's held-run contact.
 * @param centre Where the handler stands.
 * @param side The side of the handler the line hand is on at the start.
 * @param hand Where the line leaves the hand.
 * @param length The line's whole length, metres.
 * @param change When the line passes to the other hand at a change of rein;
 *   kept in the one hand when absent.
 * @returns The ride with its admitted line and measured sample findings.
 */
export function layerEquineLungeLine<Id extends string, D extends string>(
  ride: AutoMovieArchetypeRide.IRide<Id, D>,
  lead: Id,
  centre: AutoMovieArchetypeEquineLunge.IPoint,
  side: AutoMovieArchetypeEquineLunge.Side,
  hand: IEquineLungeLineHand,
  length: number,
  change?: IEquineLungeLineChange,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeRide.IRide<Id, D>> {
  const sign: number = side === "left" ? 1 : -1;
  const { share: eased }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  function aside(t: number): number {
    if (change === undefined) return sign;
    const local: number = (t - change.from) / change.phase;
    if (local <= 0) return sign;
    if (local < 1)
      return (
        sign * (1 - eased(local))
      );
    if (local < 2) return 0;
    return (
      -sign *
      eased(Math.min(1, local - 2))
    );
  }
  return layerEquineLine(
    ride,
    lead,
    (
      t: number,
      sample: AutoMovieArchetypeRide.ISample<Id, D>,
    ): IAutoMovieVector3 => {
      const root: IAutoMovieVector3 = sample.placement.translation;
      const out: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
        x: root.x - centre.x,
        y: 0,
        z: root.z - centre.z,
      });
      const across: number = hand.spread * aside(t);
      return {
        x: centre.x + out.x * hand.reach + out.z * across,
        y: hand.height,
        z: centre.z + out.z * hand.reach - out.x * across,
      };
    },
    length,
  );
}
