import { AutoMovieEngineVector3 } from "@automovie/engine";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanHostageHold,
  IAutoMovieMotionHumanPhases,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanMeeting } from "../../authoring/AutoMovieMotionHumanMeeting";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanStep } from "../../authoring/AutoMovieMotionHumanStep";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { walkOrigin } from "../step-authoring/prepare-step-locomotion/walkOrigin";

/**
 * Be the hostage of a hold: keep the posture and step with the holder until
 * let go.
 */
export function hostageHeld(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHostageHold.IHeld>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const { partner, of } = context.params;
  const hold: ReturnType<typeof AutoMovieMotionHumanMeeting.wait> = AutoMovieMotionHumanMeeting.wait(context, { partner: of, event: "held", delay: 0 });
  if (!hold.success) return hold;
  const release: ReturnType<typeof AutoMovieMotionHumanMeeting.wait> = AutoMovieMotionHumanMeeting.wait(context, { partner: of, event: "loosed", delay: 0 });
  if (!release.success) return release;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"waiting" | "held" | "loosed">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      {
        name: "waiting",
        length: {
          type: "at",
          time: hold.value,
        },
        still: true,
        event: false,
      },
      {
        name: "held",
        length: {
          type: "at",
          time: release.value,
        },
      },
      { name: "loosed", length: 0.5 },
    ],
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<"start" | "waiting" | "held" | "loosed" | "end"> = clock.value;
  const readLeft: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: { type: "link", entity: partner, link: "leftFoot" },
  });
  const readRight: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: { type: "link", entity: partner, link: "rightFoot" },
  });
  const held: number = phases.time("held");
  const loosed: number = phases.time("loosed");
  const left: ReturnType<typeof readLeft> = readLeft(held);
  const right: ReturnType<typeof readRight> = readRight(held);
  const lastLeft: ReturnType<typeof readLeft> = readLeft(loosed);
  const lastRight: ReturnType<typeof readRight> = readRight(loosed);
  if (!left.success || !right.success || !lastLeft.success || !lastRight.success)
    return withContactWarnings({
      success: false, value: null,
      errors: [
        ...(left.success ? [] : left.errors), ...(right.success ? [] : right.errors),
        ...(lastLeft.success ? [] : lastLeft.errors), ...(lastRight.success ? [] : lastRight.errors),
      ],
    }, clock, left, right, lastLeft, lastRight);
  const displacement: IAutoMovieVector3 = AutoMovieEngineVector3.horizontal(
    AutoMovieEngineVector3.scale(AutoMovieEngineVector3.subtract(
      AutoMovieEngineVector3.add(lastLeft.value.position, lastRight.value.position),
      AutoMovieEngineVector3.add(left.value.position, right.value.position),
    ), 0.5),
  );
  const travel: number = AutoMovieEngineVector3.length(displacement);
  const support: Parameters<typeof prepareHumanSupportedAction>[2] =
      travel <= 1e-6
        ? { success: true as const, value: AutoMovieMotionHumanBase.entered(context, { phases }) }
        : AutoMovieMotionHumanStep.locomote(context, {
            phases,
            mode:
              AutoMovieEngineVector3.dot(
                displacement,
                AutoMovieEngineVector3.fromHeading(context.entry.posture.yaw),
              ) < 0
                ? "backpedal"
                : "walk",
            path: [
              AutoMovieEngineVector3.add(
                walkOrigin(context.entry),
                displacement,
              ),
            ],
            start: "held",
            end: "loosed",
          });
  return prepareHumanSupportedAction(context, phases, withContactWarnings(support, clock, left, right, lastLeft, lastRight), (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: {},
    phases,
    base,
    parts: [],
    decisive: "held",
  }));
}
