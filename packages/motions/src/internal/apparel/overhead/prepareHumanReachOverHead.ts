import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPlaceOverHead,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanCustody } from "../../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import { joinHumanParts } from "../../part-composition/joinHumanParts";
import { prepareHumanOverHeadBrace } from "../../prepared-track-sampling/prepareHumanOverHeadBrace";
import { ORIGIN } from "../../reference-frames/ORIGIN";
import { removeHelmet } from "./prepare-human-reach-over-head/removeHelmet";
import { prepareHumanOverHeadRoute as prepareRoute } from "./prepareHumanOverHeadRoute";
import { prepareHumanReachNeckLoop } from "./prepareHumanReachNeckLoop";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Prepare shell removal or the appropriate overhead placement. */
export function prepareHumanReachOverHead<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IOverHead<Instant> | IAutoMovieMotionHumanPlaceOverHead.IReach<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  if ("type" in props) return prepareHumanReachNeckLoop(context, props);
  if (props.direction === "off") return removeHelmet(context, props);
  const lifted: number = props.phases.time(props.times.lifted);
  const placed: number = props.phases.time(props.times.placed);
  const release: number = props.phases.time(props.times.release);
  if (lifted <= 0 || placed <= lifted || release < placed || release > props.phases.end)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "times",
      value: [lifted, placed, release],
      reason: "the shell must lift, descend, then release within the action",
      fix: "order lifted, placed and release, with time for the lift and descent",
    });
  const prepared: ReturnType<typeof prepareRoute> = prepareRoute(context, props);
  if (!prepared.success) return prepared;
  const route: typeof prepared.value = prepared.value;
  const timing: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"lift" | "lifted" | "placed" | "release">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "lift", length: lifted, fixed: true, event: false },
      { name: "lifted", length: placed - lifted, fixed: true, event: false },
      { name: "placed", length: release - placed, fixed: true, event: false },
      {
        name: "release",
        length: props.phases.end - release,
        fixed: true,
        event: false,
      },
    ],
  });
  if (!timing.success) return withContactWarnings(timing, prepared);
  const phases: typeof timing.value = timing.value;
  const bearing: ReturnType<typeof AutoMovieMotionHumanCustody.share> = AutoMovieMotionHumanCustody.share(
    context,
    {
      phases,
      prop: props.prop,
      frame: { type: "world", transform: ORIGIN },
      holders: [
        { side: route.side, site: route.hold.id, end: "release" },
        {
          side: route.other,
          site: route.brace.id,
          ...(route.bothHeld ? {} : { start: "lifted" }),
          end: "release",
        },
      ],
      path: [
        { time: "start", pose: route.entry },
        { time: "lifted", pose: route.lifted },
        { time: "placed", pose: route.placed },
      ],
    },
  );
  const warnings: IAutoMovieMotionError[] = [...(prepared.warnings ?? []), ...(timing.warnings ?? []), ...(bearing.warnings ?? [])];
  if (!bearing.success) return { ...bearing, warnings };
  const braced: ReturnType<typeof prepareHumanOverHeadBrace> | undefined = route.bothHeld
    ? undefined
    : prepareHumanOverHeadBrace(context, route.other, route.lifted, lifted, bearing.value);
  warnings.push(...(braced?.warnings ?? []));
  if (braced?.success === false) return { ...braced, warnings };
  const value: IAutoMovieMotionHumanPreparedPart = joinHumanParts([
    ...(braced === undefined ? [] : [braced.value]),
    bearing.value,
    prepareHumanPart({
      events: [
        { name: "lifted", time: lifted },
        { name: "placed", time: placed },
        { name: "release", time: release },
      ],
      wears: [
        {
          prop: props.prop,
          bone: "head",
          start: release / props.phases.end,
          ...(props.partner === undefined ? {} : { wearer: props.partner }),
        },
      ],
    }),
  ]);
  return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };
}
