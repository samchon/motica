import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanGrapple,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionError,
  IAutoMovieMotionPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanTrunk,
} from "../../../authoring/index";
import { isPerformer } from "../../bearing/isPerformer";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareStageGrappleContact } from "./prepareStageGrappleContact";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";

type Instant =
  | "start"
  | "firstReach"
  | "contact"
  | "contactRelease"
  | "prepare"
  | "accent"
  | "seat"
  | "back"
  | "settled"
  | "end";

/** Play one actor's independent posture cue on the scene clock. */
export function stageGrapple(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGrapple.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const params: IAutoMovieMotionHumanGrapple.IParams = context.params;
  if (params.partner === context.subject || !isPerformer(context, params.partner))
    return humanValidationFailure(context, [{
      kind: "participant",
      axis: "partner",
      value: params.partner,
      reason: "the paired cue requires two performers",
      fix: "cast a distinct performer as the other role",
    }]);
  const blocking: IAutoMovieMotionHumanGrapple.IStageBlocking | undefined =
    params.blocking ?? rehearsedBlocking(params);
  if (blocking === undefined)
    return humanValidationFailure(context, [{
      kind: "parameter", axis: "blocking", value: params.kind,
      reason: "this story beat needs a posture cue for each actor",
      fix: "author the initiator and receiver cues with blocking",
    }]);
  const cue: IAutoMovieMotionHumanGrapple.Blocking = blocking[params.role];
  const timed: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("duration", params.duration ?? SECONDS[params.kind], {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!timed.success) return humanValidationFailure(context, timed.errors);
  const duration: number = timed.value;
  // Provisional screen timing: the two roles share the quarter-point accent
  // and the final eighth of the scene displays the settled pose.
  const quarter: number = duration / 4;
  const eighth: number = quarter / 2;
  const met: ReturnType<typeof prepareStageGrappleContact> | undefined =
    params.contact === undefined ? undefined : prepareStageGrappleContact(context, params.contact);
  if (met?.success === false) return met;
  const contact: NonNullable<typeof met>["value"] | undefined = met?.value;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Instant>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        ...(contact?.phases ?? []),
        { name: "prepare", length: quarter, fixed: true, event: false },
        { name: "accent", length: quarter, fixed: true },
        { name: "seat", length: quarter, fixed: true, event: false },
        { name: "back", length: eighth, fixed: true, event: false },
        { name: "settled", length: eighth, fixed: true },
      ],
    });
  const warnings: IAutoMovieMotionError[] = [...(met?.warnings ?? []), ...(clock.warnings ?? [])];
  if (!clock.success) return { ...clock, ...notices() };
  const phases: IAutoMovieMotionHumanPhases<Instant> = clock.value;
  const route: IAutoMovieMotionHumanBase.IFloorStage<Instant>[] = [];
  if (cue === "sit" || cue === "back" || cue === "side") {
    route.push({ posture: "sit", time: "seat" });
    if (cue === "side")
      route.push(
        { posture: "supine", time: "back" },
        {
          posture: params.side === "left" ? "lateralLeft" : "lateralRight",
          time: "settled",
        },
      );
    else
      route.push({
        posture: cue === "sit" ? "sitLong" : "supine",
        time: "settled",
      });
  }
  const prepared: ReturnType<typeof AutoMovieMotionHumanBase.lieDown<Instant>> =
    route.length === 0
      ? { success: true, value: AutoMovieMotionHumanBase.entered(context, { phases }) }
      : AutoMovieMotionHumanBase.lieDown(context, { phases, start: "accent", route });
  if (!prepared.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: withContactWarnings(prepared, met, clock),
      parts: [],
    });
  const base: IAutoMovieMotionHumanPreparedPart = prepared.value;
  const parts: Array<Parameters<typeof AutoMovieMotionHumanAuthoring.prepareResult>[1]["parts"][number]> = [];
  if (contact !== undefined) parts.push(contact.prepare(phases, base));
  if (cue === "turn" || cue === "crouch") {
    const posed: IAutoMovieMotionHumanActionContext =
      AutoMovieMotionHumanAuthoring.over(context, [base]);
    const window: IAutoMovieMotionPhases.IInfluence<Instant> = {
      start: "prepare",
      end: "back",
      rise: quarter,
      fall: quarter,
    };
    if (cue === "turn")
      parts.push(
        AutoMovieMotionHumanTrunk.turn(posed, {
          phases,
          ...window,
          // A small chest silhouette change toward the chosen screen side.
          by: { type: "yaw", degrees: params.side === "left" ? 20 : -20 },
        }),
      );
    else
      parts.push(
        AutoMovieMotionHumanTrunk.crouch(posed, {
          phases,
          ...window,
          // Provisional screen pose: a shallow dip, in degrees.
          depth: { type: "knee", degrees: 25 },
          pitch: 12,
        }),
      );
  }
  const displayed: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts,
    decisive: "accent",
  });
  warnings.push(...(prepared.warnings ?? []), ...(displayed.warnings ?? []));
  return { ...displayed, ...notices() };

  function notices(): Pick<ReturnType<typeof stageGrapple>, "warnings"> {
    return warnings.length === 0 ? {} : { warnings };
  }
}

/** The stock cues used by the two rehearsed screen beats. */
function rehearsedBlocking(
  params: IAutoMovieMotionHumanGrapple.IScene,
): IAutoMovieMotionHumanGrapple.IStageBlocking | undefined {
  if (params.kind === "seoiNage")
      return {
        initiator: "turn",
        receiver: params.outcome === "denied" ? "crouch" : "back",
      };
  if (params.kind === "singleLeg")
      return {
        initiator: "crouch",
        receiver: params.outcome === "denied" ? "turn" : "side",
      };
  return undefined;
}

/** Provisional seconds of screen time for the existing story beats. */
const SECONDS: Readonly<Record<IAutoMovieMotionHumanGrapple.Kind, number>> = {
  seoiNage: 3.5,
  oGoshi: 3.8,
  oSotoGari: 3.4,
  deAshiHarai: 3,
  singleLeg: 3.8,
  doubleLeg: 3.6,
  grecoRoman: 3.8,
  judoHold: 5,
  wrestlingFall: 5,
  guardPass: 6,
  mmaReset: 4.2,
  oshiDashi: 4.5,
  yoriKiri: 5,
  uwateNage: 4,
};
