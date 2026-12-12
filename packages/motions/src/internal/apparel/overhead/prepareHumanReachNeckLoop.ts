import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPlaceOverHead,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanCustody } from "../../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import { joinHumanParts } from "../../part-composition/joinHumanParts";
import { prepareHumanOverHeadBrace } from "../../prepared-track-sampling/prepareHumanOverHeadBrace";
import { HUMAN_NECK_LOOP_IDENTITY as IDENTITY } from "./HUMAN_NECK_LOOP_IDENTITY";
import { prepareHumanNeckLoopCourse as course } from "./prepareHumanNeckLoopCourse";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Carry the ring on a fixed, certified course and transfer it to the wearer. */
export function prepareHumanReachNeckLoop<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanPlaceOverHead.IReach<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const lifted: number = props.phases.time(props.times.lifted);
  const placed: number = props.phases.time(props.times.placed);
  const release: number = props.phases.time(props.times.release);
  if (
    lifted <= 0 || placed <= lifted || release < placed || release > props.phases.end
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: "times",
      value: [lifted, placed, release],
      reason: "the loop must lift, descend, then release within the action",
      fix: "give separate times for the lift and descent and a release after placement",
    });
  const staged = course(context, props);
  if (!staged.success) return staged;
  const route = staged.value;
  const releasedEarly: boolean = route.path.released;
  const duration: number = placed - lifted;
  const clearSeconds: number = (duration * route.path.lengths[1]!) / route.lowering;
  const rest: number = duration - clearSeconds;
  const slide: number = releasedEarly
    ? 0
    : (duration * route.path.lengths[2]!) / route.lowering;
  const timing: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"lift" | "lifted" | "cleared" | "nape" | "placed" | "release">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "lift", length: lifted, fixed: true, event: false },
      { name: "lifted", length: clearSeconds, fixed: true, event: false },
      {
        name: "cleared",
        length: releasedEarly ? rest : slide,
        fixed: true,
        event: false,
      },
      {
        name: "nape",
        length: releasedEarly ? 0 : rest - slide,
        fixed: true,
        event: false,
      },
      { name: "placed", length: release - placed, fixed: true, event: false },
      {
        name: "release",
        length: props.phases.end - release,
        fixed: true,
        event: false,
      },
    ],
  });
  if (!timing.success) return withContactWarnings(timing, staged);
  const phases: typeof timing.value = timing.value;
  const poses: readonly IAutoMovieRigidTransform[] = route.path.frames;
  const bearing: ReturnType<typeof AutoMovieMotionHumanCustody.share> = AutoMovieMotionHumanCustody.share(
    context,
    {
      phases,
      prop: props.prop,
      frame: { type: "world", transform: IDENTITY },
      recourse: [],
      holders: [
        { side: route.side, site: route.hold.id, end: "release" },
        {
          side: route.other,
          site: route.brace.id,
          ...(route.bothHeld ? {} : { start: "lifted" }),
          end: releasedEarly ? "cleared" : "release",
        },
      ],
      path: [
        { time: "start", pose: poses[0]! },
        { time: "lifted", pose: poses[1]! },
        { time: "cleared", pose: poses[2]! },
        ...(releasedEarly ? [] : [{ time: "nape" as const, pose: poses[3]! }]),
        { time: "placed", pose: poses.at(-1)! },
      ],
    },
  );
  const warnings: IAutoMovieMotionError[] = [...(staged.warnings ?? []), ...(timing.warnings ?? []), ...(bearing.warnings ?? [])];
  if (!bearing.success) return { ...bearing, warnings };
  const braced: ReturnType<typeof prepareHumanOverHeadBrace> | undefined = route.bothHeld
    ? undefined
    : prepareHumanOverHeadBrace(context, route.other, poses[1]!, lifted, bearing.value);
  warnings.push(...(braced?.warnings ?? []));
  if (braced?.success === false) return { ...braced, warnings };
  const value: IAutoMovieMotionHumanPreparedPart = joinHumanParts([
    ...(braced === undefined ? [] : [braced.value]),
    bearing.value,
    prepareHumanPart({
      events: [
        { name: "lifted", time: lifted },
        ...(releasedEarly
          ? [{ name: "assistRelease", time: phases.time("cleared") }]
          : []),
        { name: "placed", time: placed },
        { name: "release", time: release },
      ],
      wears: [{
        prop: props.prop,
        bone: route.seat,
        start: release / props.phases.end,
        wearer: props.partner,
      }],
    }),
  ]);
  return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };
}
