import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDrawFromCarrier,
  IAutoMovieMotionHumanPhases,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanPhases,
} from "../../authoring";

/**
 * Draw a gripped object out of its carrier: the held object carried from the
 * carrier's seat to its opening, in the seat's frame, so a worn or canted
 * carrier keeps it on its line.
 */
export function prepareDrawFromCarrier(
  context: IAutoMovieMotionHumanActionContext<Omit<IAutoMovieMotionHumanDrawFromCarrier, "pull">>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { prop, hand = "right", from } = context.params;
  const seat: IAutoMovieMotionFrameTargetSite = {
    type: "site",
    entity: from.prop,
    site: from.point,
  };
  const seatedFrame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(
    context,
    { target: seat },
  )(0);
  if (!seatedFrame.success) return seatedFrame;
  const seated: IAutoMovieRigidTransform = seatedFrame.value;
  const openingFrame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(
    context,
    { target: { type: "site", entity: from.prop, site: from.aperture } },
  )(0);
  if (!openingFrame.success) return withContactWarnings(openingFrame, seatedFrame);
  const opening: IAutoMovieRigidTransform = openingFrame.value;
  const drawn: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareRelative(seated)(opening);
  // The draw is one aimed movement over the line's length, as a pickup times
  // the carry of what it lifts (Fitts; `AutoMovieMotionHumanVariation.accuracy`).
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"draw", "drawn">> =
    AutoMovieMotionHumanPhases.sequenceResult<"draw", "drawn">(context, {
      phases: [
        {
          name: "draw",
          length: {
            type: "aimed",
            reach: AutoMovieEngineVector3.length(drawn.position),
            target: 0,
          },
          event: false,
        },
      ],
      names: { end: "drawn" },
    });
  if (!clock.success) return withContactWarnings(clock, seatedFrame, openingFrame);
  const phases: IAutoMovieMotionHumanPhases<"start" | "draw" | "end" | "drawn"> = clock.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.move(context, {
        phases,
        prop,
        frame: seat,
        lead: hand,
        // From the seat, where the entry grip holds it, one minimum-jerk key
        // along the seat's line to the opening.
        path: [{ time: "end", pose: drawn }],
      }),
    ],
    decisive: "drawn",
  }), seatedFrame, openingFrame, clock);
}
