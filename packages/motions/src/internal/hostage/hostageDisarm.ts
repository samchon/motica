import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDisarm,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";

/**
 * Take a knife or a handgun from a resisting partner.
 */
export function hostageDisarm(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanDisarm.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { partner, prop, kind, armed, hand, lever } = context.params;
  const side: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    context,
    hand,
  );
  const wrist: IAutoMovieMotionFrameTargetSite = {
    type: "site",
    entity: partner,
    site: armed === "left" ? "wristLeft" : "wristRight",
  };
  const other: IAutoMovieMotionFrameTargetSite =
    kind === "handgun"
      ? { type: "site", entity: prop, site: "slide" }
      : {
          type: "site",
          entity: partner,
          site: armed === "left" ? "forearmLeft" : "forearmRight",
        };
  const distance: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareDistance>> =
    AutoMovieMotionHumanFrame.prepareDistance(context, {
      from: { type: "link", link: `${side}Hand` },
      to: wrist,
    })(0);
  if (!distance.success) return distance;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"approach" | "gripped" | "taken">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      {
        name: "approach",
        length: {
          type: "transport",
          reach: distance.value,
        },
        event: false,
      },
      { name: "gripped", length: lever ?? 0.5, fixed: true },
      { name: "taken", length: 0.4 },
    ],
  });
  if (!clock.success) return withContactWarnings(clock, distance);
  const phases: IAutoMovieMotionHumanPhases<"start" | "approach" | "gripped" | "taken" | "end"> = clock.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    // Once the weapon is taken, the defender may leave for anything.
    interrupts: {
      any: [
        { window: { start: "taken", end: 1 }, kind: "inertialize", entry: 0 },
      ],
    },
    phases,
    base: { ...clock, value: AutoMovieMotionHumanBase.entered(context, { phases }) },
    parts: [
      AutoMovieMotionHumanGrip.on(context, {
        phases,
        side,
        target: wrist,
        time: "gripped",
        release: "taken",
      }),
      AutoMovieMotionHumanGrip.on(context, {
        phases,
        side: side === "left" ? "right" : "left",
        target: other,
        time: "gripped",
        release: "taken",
        back: "end",
      }),
      AutoMovieMotionHumanCustody.seize(context, {
        phases,
        prop,
        from: partner,
        hand: side,
        time: "taken",
      }),
    ],
    decisive: "taken",
  }), distance, clock);
}
