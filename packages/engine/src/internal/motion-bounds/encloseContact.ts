import type { IAutoMovieMotionInterval } from "@automovie/interface";

import type { AutoMovieEngineMotionBound } from "../../geometry/AutoMovieEngineMotionBound";
import {
  addMotionKeyFractions,
  compareMotionKeyFractions,
  subtractMotionKeyFractions,
  toMotionKeyFraction,
} from "../exact-polynomials/motionKeyFraction";
import { ENCLOSURE_READS } from "./ENCLOSURE_READS";
import type { Hit } from "./Hit";
import type { IContactCell } from "./IContactCell";
import type { IContactProbe } from "./IContactProbe";
import type { IRoundState } from "./IRoundState";
import type { Result } from "./Result";
import type { Scalar } from "./Scalar";
import { gap } from "./gap";
import { unresolved } from "./unresolved";

/**
 * Bisect in chronological order at each level, as in Wang et al. (2021),
 * Algorithm 1. The inclusion test here uses the admitted material travel
 * instead of triangle-coordinate intervals. A surviving cell is only a
 * possibility. A sampled contact is required in addition to the enclosure.
 * https://cims.nyu.edu/gcl/papers/2021-CCD.pdf
 */
export function encloseContact(
  travel: AutoMovieEngineMotionBound.IPrepared | undefined,
  read: (t: number) => IRoundState | undefined,
  hit: (
    t: number,
    state: IRoundState,
    contact: Hit["contact"],
    bracket: IAutoMovieMotionInterval,
  ) => Result,
  initial: IRoundState,
  radius: Scalar,
  radiusSquare: Scalar,
  interval: IAutoMovieMotionInterval,
  maximumBracket: number,
): Result {
  const { start, end }: IAutoMovieMotionInterval = interval;
  if (start === end) return { success: true, value: { type: "clear" } };
  if (travel === undefined) return unresolved(interval, "resolution");
  const window = travel.prepareWindow(interval);
  if (!window.success) return unresolved(interval, "coverage");
  const bound: AutoMovieEngineMotionBound.IWindow = window.value;
  if (bound.speed === 0) return { success: true, value: { type: "clear" } };
  const width: Scalar = toMotionKeyFraction(maximumBracket);
  let evaluations: number = 1;
  let atomic: number = Infinity;
  let witness: IContactProbe | undefined;
  let cells: IContactCell[] = [
    { first: probe(start, initial), end, last: undefined },
  ];

  while (cells.length !== 0) {
    const next: IContactCell[] = [];
    for (const cell of cells) {
      const from: number = cell.first.time;
      if (witness !== undefined && from >= witness.time) break;
      if (clear(cell)) continue;
      const middle: number = from + (cell.end - from) / 2;
      if (middle <= from || middle >= cell.end) {
        atomic = Math.min(atomic, from);
        continue;
      }
      const pending: number = Math.min(atomic, next[0]?.first.time ?? from);
      if (evaluations === ENCLOSURE_READS)
        return (
          enclosed(pending) ??
          unresolved({ start: pending, end: witness?.time ?? end }, "budget")
        );
      const state: IRoundState | undefined = read(middle);
      ++evaluations;
      if (state === undefined)
        return unresolved(
          { start: pending, end: witness?.time ?? end },
          "resolution",
        );
      const sample: IContactProbe = probe(middle, state);
      if (state.sign <= 0 && (witness === undefined || middle < witness.time))
        witness = sample;
      next.push({ first: cell.first, end: middle, last: sample });
      if (witness === undefined || middle < witness.time)
        next.push({ first: sample, end: cell.end, last: cell.last });
    }
    const result: Result | undefined = enclosed(
      next[0]?.first.time ?? Infinity,
    );
    if (result !== undefined) return result;
    cells = next;
  }
  return atomic === Infinity
    ? { success: true, value: { type: "clear" } }
    : unresolved({ start: atomic, end: witness?.time ?? end }, "resolution");

  function probe(time: number, state: IRoundState): IContactProbe {
    return {
      time,
      state,
      lower: state.sign > 0 ? gap(state, radius, radiusSquare)[0] : 0,
    };
  }

  function clear(cell: IContactCell): boolean {
    const left: number = cell.first.lower;
    const right: number = cell.last?.lower ?? 0;
    const limit: number = bound.travel(cell.first.time, cell.end)!;
    if (left > limit || right > limit) return true;
    // An interior contact would require spending both endpoint gaps, one on
    // each side of that second. Compare their exact sum to the upper travel.
    if (
      left > 0 &&
      right > 0 &&
      limit !== Infinity &&
      compareMotionKeyFractions(
        addMotionKeyFractions(toMotionKeyFraction(left), toMotionKeyFraction(right)),
        toMotionKeyFraction(limit),
      ) > 0
    )
      return true;
    // A positive gap exhausted for the first time at the closing endpoint
    // proves clearance on the open span. `advance` handles a zero-speed tail.
    return (
      left > 0 &&
      left === limit &&
      (bound.advance(cell.first.time, left) ?? -Infinity) >= cell.end
    );
  }

  function enclosed(pending: number): Result | undefined {
    if (witness === undefined) return undefined;
    const first: number = Math.min(atomic, pending, witness.time);
    const span: Scalar = subtractMotionKeyFractions(
      toMotionKeyFraction(witness.time),
      toMotionKeyFraction(first),
    );
    return compareMotionKeyFractions(span, width) <= 0
      ? hit(
          witness.time,
          witness.state,
          witness.state.sign === 0 ? "touch" : "crossing",
          { start: first, end: witness.time },
        )
      : undefined;
  }
}
