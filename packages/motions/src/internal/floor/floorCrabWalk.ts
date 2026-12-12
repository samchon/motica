import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanCrabWalk,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCut } from "../../authoring/AutoMovieMotionHumanCut";

/**
 * Walk chest-up on the hands and feet to a place on the floor.
 */
export function floorCrabWalk(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCrabWalk.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const crawl: ReturnType<typeof AutoMovieMotionHumanBase.prepareCrabWalk> =
    AutoMovieMotionHumanBase.prepareCrabWalk(context, context.params, {
      settle: {
        type: "range",
        range: {
          key: "crabWalk.settle",
          novice: AutoMovieMotionHumanBase.CRAB.SETTLE,
          elite: AutoMovieMotionHumanBase.CRAB.SETTLE,
          unit: "s",
          source: {
            type: "provisional",
            missing: "timing of the shift onto the four support points",
          },
          axis: "timing",
          scatter: [0.12, 0.05],
        },
      },
      cycle: {
        key: "crabWalk.cycle",
        novice: AutoMovieMotionHumanBase.CRAB.CYCLE,
        elite: AutoMovieMotionHumanBase.CRAB.CYCLE,
        unit: "s",
        source: {
          type: "provisional",
          missing: "stride periods during chest-up crawling",
        },
        axis: "timing",
        scatter: [0.12, 0.05],
      },
    });
  if (!crawl.success) return crawl;
  const { phases, base }: IAutoMovieMotionHumanBase.IPreparedCrabWalk = crawl.value;
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: {
      getUp: [
        {
          window: { start: "settled", end: 1 },
          kind: "inertialize",
          entry: 0,
          blend: AutoMovieMotionHumanCut.blend("deliberate"),
        },
      ],
    },
    phases,
    base: { ...crawl, value: base },
    parts: [],
  });
}
