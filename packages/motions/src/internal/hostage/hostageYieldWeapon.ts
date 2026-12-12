import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDisarm,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanMeeting } from "../../authoring/AutoMovieMotionHumanMeeting";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";

/**
 * Be disarmed: the armed forearm turns with the defender's lever, and the
 * hand opens as the defender takes the weapon.
 */
export function hostageYieldWeapon(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanDisarm.IYield>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { partner, of, prop, armed } = context.params;
  const grip: ReturnType<typeof AutoMovieMotionHumanMeeting.wait> = AutoMovieMotionHumanMeeting.wait(context, { partner: of, event: "gripped", delay: 0 });
  if (!grip.success) return grip;
  const taken: ReturnType<typeof AutoMovieMotionHumanMeeting.wait> = AutoMovieMotionHumanMeeting.wait(context, { partner: of, event: "taken", delay: 0 });
  if (!taken.success) return taken;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"waiting" | "gripped" | "opening">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      {
        name: "waiting",
        length: {
          type: "at",
          time: grip.value,
        },
        still: true,
        event: false,
      },
      {
        name: "gripped",
        length: {
          type: "at",
          time: taken.value,
        },
      },
      { name: "opening", length: 0.4, event: false },
    ],
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<"start" | "waiting" | "gripped" | "opening" | "end"> = clock.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: {},
    phases,
    base: { ...clock, value: AutoMovieMotionHumanBase.entered(context, { phases }) },
    parts: [
      AutoMovieMotionHumanPose.add(context, {
        phases,
        start: "gripped",
        end: "end",
        angles:
          armed === "left"
            ? { leftLowerArm: [0, 0, 70] }
            : { rightLowerArm: [0, 0, -70] },
      }),
      AutoMovieMotionHumanCustody.cede(context, {
        phases,
        prop,
        to: partner,
        time: "opening",
      }),
    ],
    decisive: "released",
  }), clock);
}
