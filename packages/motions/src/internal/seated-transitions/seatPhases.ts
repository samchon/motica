import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/index";
import type { SeatCue } from "./SeatCue";

/** Pin the release, arrival and end on the same authored clock. */
export function seatPhases<Arrive extends "standing" | "seatContact">(
  context: IAutoMovieMotionHumanActionContext,
  seatOff: number,
  arrive: Arrive,
  at: number,
  seconds: number,
): IAutoMovieResult<IAutoMovieMotionHumanPhases<SeatCue<Arrive>>, IAutoMovieMotionError, null> {
  return AutoMovieMotionHumanPhases.sequenceResult<"prepare" | "seatOff" | Arrive>(
    context,
    {
      phases: [
        { name: "prepare", length: seatOff, fixed: true, event: false },
        { name: "seatOff", length: { type: "at", time: at }, event: false },
        { name: arrive, length: { type: "at", time: seconds }, event: false },
      ],
    },
  );
}
