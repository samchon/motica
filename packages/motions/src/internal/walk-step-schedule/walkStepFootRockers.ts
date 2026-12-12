import { walkFootStanceInstants } from "../walk-foot-contacts/walkFootStanceInstants";
import type { IWalkStepFootStep } from "./IWalkStepFootStep";

/**
 * The seconds inside a foot's stances where their rockers hand over
 * (`walkFootStance.instants`), and where a landing carried from an outgoing
 * run has eased into its new stance: the knots its stance pitch is solved at
 * besides its toe-offs and heel strikes. A step turn in place stands flat and
 * has none.
 *
 * @param own The foot's footfalls, in order.
 * @param typical The gait's cruising stance, seconds.
 * @param raised How far the gait holds the heels off the floor, degrees.
 * @param inPlace A stepping turn, whose stances stand flat.
 * @param landing A raised gait's closing stance, seconds.
 * @param forefoot Whether this gait keeps the forefoot through turns and arrival.
 * @returns The seconds, in order.
 */
export function walkStepFootRockers(
  own: readonly IWalkStepFootStep[],
  typical: number,
  raised: number,
  inPlace: boolean,
  landing: number = typical,
  forefoot: boolean = false,
): number[] {
  if (inPlace && !forefoot) return [];
  const out: number[] = [];
  for (let i: number = 0; i <= own.length; i++) {
    const previous: IWalkStepFootStep | undefined = own[i - 1];
    const next: IWalkStepFootStep | undefined = own[i];
    if (previous?.inPlace === true && !forefoot) continue;
    const strike: number = previous?.heelStrike ?? -Infinity;
    const toeOff: number = next?.toeOff ?? Infinity;
    out.push(
      ...walkFootStanceInstants(
        strike,
        toeOff,
        typical,
        raised,
        (previous ?? next)?.backward === true,
        landing,
        forefoot,
      ),
    );
    if (previous?.inherited !== undefined)
      out.push(strike + Math.min(typical, toeOff - strike) / 3);
  }
  return out.sort((a: number, b: number): number => a - b);
}
