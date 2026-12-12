import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanFoot } from "../../authoring/index";

/** Fit both feet to their own live material sites for the full action. */
export function plants<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  phases: IAutoMovieMotionHumanPhases<Instant | "start" | "end">,
  feet: IAutoMovieMotionHumanBase.IFeet,
  point: "sole" | "ball",
): readonly ReturnType<typeof AutoMovieMotionHumanFoot.plant<Instant | "start" | "end">>[] {
  return [
    AutoMovieMotionHumanFoot.plant(context, {
      phases,
      side: "left",
      target: feet.left,
      point,
      start: "start",
      end: "end",
      track: "live",
    }),
    AutoMovieMotionHumanFoot.plant(context, {
      phases,
      side: "right",
      target: feet.right,
      point,
      start: "start",
      end: "end",
      track: "live",
    }),
  ];
}
