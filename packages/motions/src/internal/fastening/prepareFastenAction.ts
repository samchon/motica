import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFasten,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Lay the timed pinch, slider stroke and return on the displayed fastener. */
export function prepareFastenAction(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanFasten>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { fastener, direction, steady, duration } = context.params;
  const side: AutoMovieHumanSide = context.params.hand ?? "right";
  const pinched: IAutoMovieMotionFrameTargetSite =
    fastener.type === "zip" ? fastener.pull[0] : fastener.button;
  const reach: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareDistance>> = AutoMovieMotionHumanFrame.prepareDistance(context, {
    from: { type: "link", link: `${side}Hand` },
    to: pinched,
  })(0);
  if (!reach.success) return reach;
  type Clock = IAutoMovieMotionHumanPhases<
    "start" | "approach" | "stroke" | "relax" | "end"
  >;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"approach" | "stroke" | "relax">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      {
        name: "approach",
        length: { type: "aimed", reach: reach.value, target: 0 },
        event: false,
      },
      { name: "stroke", length: duration },
      { name: "relax", length: { type: "transport", reach: reach.value } },
    ],
  });
  if (!timed.success) return withContactWarnings(timed, reach);
  const phases: Clock = timed.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    family: "fasten",
    interrupts: {
      any: [
        { window: { start: "relax", end: 1 }, kind: "inertialize", entry: 0 },
      ],
    },
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanHand.fasten(context, {
        phases,
        side,
        fastener,
        ...(direction === undefined ? {} : { direction }),
        ...(steady === undefined ? {} : { steady }),
        start: "start",
        time: "stroke",
        holdEnd: "relax",
        end: "end",
      }),
    ],
    decisive: "fastened",
  }), reach, timed);
}
