import type { IBaseballStance } from "./IBaseballStance";
import type { IBareBaseballGrounder } from "./IBareBaseballGrounder";
import type { IGlovedBaseballGrounder } from "./IGlovedBaseballGrounder";
import type { IAutoMovieMotionHumanBaseball } from "@automovie/interface";

/** Bind the fielding hand and source launch at the crouch's ready cue. */
export function planBaseballGrounder(
  { phases, gloved, decisive }: Pick<IBaseballStance, "phases" | "gloved" | "decisive">,
  { ball, partner, glove }: IAutoMovieMotionHumanBaseball.IGrounder,
): IBareBaseballGrounder | IGlovedBaseballGrounder {
  if (glove !== undefined)
    return {
      type: "gloved",
      request: { phases, time: decisive, ball, partner, glove, side: gloved },
    };
  const ready: number = phases.time(decisive);
  return {
    type: "bare",
    solve: { prop: ball, sides: [gloved], anchor: partner, start: 0, end: ready, time: ready, reachAxis: "partner" },
    take: { phases, prop: ball, sides: [gloved], start: "start", time: decisive },
  };
}
