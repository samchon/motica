import type { IAutoMovieMotionHumanContactWindow } from "@automovie/interface";

import type { IAdvance } from "./HumanAidWalk-operations/IAdvance";
import type { IHumanAidWalkGripHand } from "./IHumanAidWalkGripHand";

/** Keep the grip continuous through unloaded travel and grounded support. */
export function prepareHumanAidWalkGripContacts(
  hands: readonly IHumanAidWalkGripHand[],
  moves: readonly IAdvance[],
  prop: string,
  ready: number,
  end: number,
): IAutoMovieMotionHumanContactWindow[] {
  const windows: IAutoMovieMotionHumanContactWindow[] = [];
  const support: IAutoMovieMotionHumanContactWindow.ISupport = {
    kind: "prop",
    subject: prop,
    carries: false,
  };
  function append(from: number, to: number, load?: number): void {
    if (to <= from) return;
    for (const { side } of hands)
      windows.push({
        part: `${side}Hand`,
        kind: "grip",
        start: from / end,
        end: to / end,
        support,
        ...(load === undefined ? {} : { load: load / hands.length }),
      });
  }
  let from: number = ready;
  for (const { brace } of moves) {
    if (brace === undefined) continue;
    const stop: number = Math.min(end, brace.end);
    append(from, brace.start);
    append(brace.start, stop, brace.load);
    from = stop;
  }
  append(from, end);
  return windows;
}
