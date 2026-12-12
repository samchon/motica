import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanDressPartner,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The act of dressing a partner (`dressPartner`), with a slack tie from the
 * worn item when it binds (`bindPartner`): the reach aimed at the partner's
 * region, the item laid and worn there (`AutoMovieMotionHumanCustody.place`),
 * the hand staying the named pause, and the arm's return.
 */
export function planDressPartner(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanDressPartner>,
  bond?: IAutoMovieMotionHumanCustody.IBond,
): IAutoMovieResult<IAutoMovieMotionHumanAuthoring.IPrepareResult, IAutoMovieMotionError, null> {
  const params: IAutoMovieMotionHumanDressPartner = context.params;
  if (params.partner === context.subject)
    return refuseHumanMotion({
      kind: "participant",
      axis: "partner",
      value: params.partner,
      reason: "a performer dresses itself with dress or wardrobe",
      fix: "name another performer as the partner",
    });
  const side: AutoMovieHumanSide = params.side ?? "right";
  const region: IAutoMovieMotionFrameTargetSite = {
    type: "site",
    entity: params.partner,
    site: params.region,
  };
  const measured: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> = AutoMovieMotionHumanReach.prepareMeasure(context, {
    limb: side === "left" ? "leftArm" : "rightArm",
    side,
    target: region,
    effector: {
      type: "held",
      prop: params.prop,
      ...(params.point === undefined ? {} : { site: params.point }),
    },
  })(0);
  if (!measured.success) return measured;
  const reach: number = measured.value.travel;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string, string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "approach",
          length: { type: "aimed", reach, target: 0 },
          event: false,
        },
        {
          name: "stroke",
          length: AutoMovieMotionHumanPhases.pause(params.hold ?? "beat"),
        },
        { name: "relax", length: { type: "transport", reach } },
      ],
    });
  if (!timed.success) return withContactWarnings(timed, measured);
  const phases: IAutoMovieMotionHumanPhases<string> = timed.value;
  return withContactWarnings({ success: true, value: {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.place(context, {
        phases,
        prop: params.prop,
        side,
        target: { type: "wear", on: region },
        // An unkeyed item has no insertion axis. Keep the contact point and
        // let the arm plan the return without a forced pull along the normal.
        ...(params.point === undefined
          ? { freedom: "preferred" as const, setback: 0 }
          : { via: params.point }),
        ...(bond === undefined ? {} : { bond }),
        start: "start",
        time: "stroke",
        end: "end",
      }),
    ],
    decisive: "stroke",
  } }, measured, timed);
}
