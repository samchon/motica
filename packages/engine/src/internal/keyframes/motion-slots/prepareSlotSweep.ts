import type { IAutoMovieMotionSlot } from "@automovie/interface";

import type { IIndexedSlotClaim } from "./IIndexedSlotClaim";
import type { ISlotSweepEvent } from "./ISlotSweepEvent";

/**
 * One slot's sweep. Events sort by second, then closings before openings,
 * then claim order, so the open set at every instant is a function of the
 * input alone.
 */
export function prepareSlotSweep(
  slot: IAutoMovieMotionSlot.ISlot,
): (
  claims: readonly IIndexedSlotClaim[],
  errors: IAutoMovieMotionSlot.IError[],
) => void {
  const { capacity, load, site }: IAutoMovieMotionSlot.ISlot = slot;
  return (
    claims: readonly IIndexedSlotClaim[],
    errors: IAutoMovieMotionSlot.IError[],
  ): void => {
    const events: ISlotSweepEvent[] = claims
      .flatMap(
        (
          { claim }: IIndexedSlotClaim,
          index: number,
        ): ISlotSweepEvent[] => [
          { time: claim.start, opens: 1, index },
          { time: claim.end, opens: 0, index },
        ],
      )
      .sort(
        (a: ISlotSweepEvent, b: ISlotSweepEvent): number =>
          a.time - b.time || a.opens - b.opens || a.index - b.index,
      );
    const open: Map<number, IAutoMovieMotionSlot.IClaim> = new Map();
    for (const event of events) {
      if (event.opens === 0) {
        open.delete(event.index);
        continue;
      }
      const { claim, index }: IIndexedSlotClaim = claims[event.index]!;
      open.set(event.index, claim);
      let weight: number = 0;
      if (load !== Infinity)
        for (const active of open.values()) weight += active.weight ?? 0;
      const exceedsCapacity: boolean = open.size > capacity;
      const exceedsLoad: boolean = weight > load;
      if (!exceedsCapacity && !exceedsLoad) continue;
      const conflicts: IAutoMovieMotionSlot.IClaim[] = [...open.values()];
      const location = { subject: claim.holder.entity, filmTime: event.time };
      if (exceedsCapacity)
        errors.push({
          domain: "constraint",
          kind: "range",
          severity: "error",
          cause: "capacity",
          path: `$input.claims[${index}].start`,
          value: open.size,
          expected: `At most ${capacity} simultaneous claims at ${site}.`,
          reason: `${open.size} claims are open when this claim starts.`,
          fix: "Move the claim outside an overlapping window or use another slot.",
          claim,
          conflicts,
          location,
        });
      if (exceedsLoad)
        errors.push({
          domain: "constraint",
          kind: "physics",
          severity: "error",
          cause: "load",
          path: `$input.claims[${index}].weight`,
          value: weight,
          expected: `At most ${load} N of simultaneous load at ${site}.`,
          reason: `The open claims bear ${weight} N when this claim starts.`,
          fix: "Reduce the combined load, separate the claims in time or use another slot.",
          claim,
          conflicts,
          location,
        });
    }
  };
}
