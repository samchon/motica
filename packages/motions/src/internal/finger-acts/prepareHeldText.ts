import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieErrorRange,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetHeld,
  IAutoMovieMotionFrameTargetOffset,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import type { AutoMovieMotionHumanFingerActs } from "../../handling/AutoMovieMotionHumanFingerActs";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { prepareHumanHandSequence } from "../gesture-vocabulary/phrases/prepareHumanHandSequence";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { UP } from "../reference-frames/UP";
import type { IStroke } from "./IStroke";
import { prepareHeldTextWrist } from "./prepareHeldTextWrist";
import { thumbKeys } from "./thumbKeys";

/** Read the screen's material frame once and compose the two hands over it. */
export function prepareHeldText(
  context: IAutoMovieMotionHumanActionContext,
  { prop, screen, wrist, move }: AutoMovieMotionHumanFingerActs.IHeldText,
  phases: IAutoMovieMotionHumanPhases<string>,
  strokes: readonly IStroke[],
): IAutoMovieMotionHumanAuthoring.IPrepareResult["parts"] {
  const holding: AutoMovieHumanSide = context.entry.holds.left === prop
    ? "left"
    : "right";
  if (context.entry.holds[holding] !== prop)
    return [refuseHumanMotion({
      kind: "affordance",
      axis: "held.prop",
      value: prop,
      reason: "the touchscreen does not enter in the actor's custody",
      fix: "take the phone in the other hand before texting",
    }, context.offset)];
  const typing: AutoMovieHumanSide = holding === "left" ? "right" : "left";
  const free: ReturnType<typeof admitHumanEntryFreeHand> =
    admitHumanEntryFreeHand(context, { side: typing, axis: "taps" });
  if (!free.success) return [free];
  const found: ReturnType<typeof readHumanPropBinding> =
    readHumanPropBinding(context, prop);
  if (!found.success) return [found];
  const site: IAutoMovieAffordance | undefined = found.value.prop.affordances?.find(
    (affordance: IAutoMovieAffordance): boolean => affordance.id === screen,
  );
  if (site?.kind !== "surface" || site.width === undefined || site.depth === undefined)
    return [refuseHumanMotion({
      kind: "affordance",
      axis: "held.screen",
      value: screen,
      reason: "the held device must declare a touchscreen with finite width and depth",
      fix: "name the modeled screen surface on the held device",
    }, context.offset)];
  const width: number = site.width;
  const depth: number = site.depth;
  const screenFrame: IAutoMovieMotionFrameTargetOffset<IAutoMovieMotionFrameTargetHeld> = {
    type: "offset",
    of: { type: "held", prop },
    transform: { position: site.frame.translation, rotation: site.frame.rotation },
  };
  function bind(target: IAutoMovieMotionFrameTarget, axis: string, hover: boolean, time: number): IAutoMovieResult<IAutoMovieMotionFrameTarget, IAutoMovieMotionError, null> {
    const base: IAutoMovieMotionFrameTarget = target.type === "offset" ? target.of : target;
    if (base.type !== "site" || base.entity !== prop || base.site !== screen ||
        (target.type === "offset" && target.axes === "world"))
      return refuseHumanMotion({
        kind: "affordance", axis, value: target,
        reason: "this frame must be in the held screen's material axes",
        fix: "use the screen site or a site-relative offset",
      }, context.offset + time);
    const local: IAutoMovieRigidTransform | undefined = target.type === "offset"
      ? target.transform
      : undefined;
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
    if ((hover && (local?.position.y ?? 0) <= 0) ||
        (!hover && local !== undefined &&
          (Math.abs(local.position.y) > tolerance ||
            Math.abs(local.position.x) > width / 2 ||
            Math.abs(local.position.z) > depth / 2 ||
            AutoMovieEngineVector3.distance(AutoMovieEngineQuaternion.rotateVector(local.rotation, UP), UP) > tolerance)))
      return refuseHumanMotion({
        kind: "affordance", axis, value: target,
        reason: hover ? "the lifted pad must clear the screen face" : "the tap must lie on the finite screen face and use its outward normal",
        fix: hover ? "raise the hover along the screen's +Y" : "place the tap inside the screen's width and depth, on its XZ plane",
      }, context.offset + time);
    return { success: true, value: local === undefined ? screenFrame : { type: "offset", of: screenFrame, transform: local } };
  }
  const positive: IAutoMovieErrorRange = {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  };
  const bound: IStroke[] = [];
  for (const [index, tap] of strokes.entries()) {
    const prefix: string = `taps[${index}]`;
    for (const name of ["approach", "dwell", "lift"] as const) {
      const duration: ReturnType<typeof admitHumanNumericRange> =
        admitHumanNumericRange(`${prefix}.${name}`, tap[name], positive);
      if (!duration.success) return [duration];
    }
    const time: number = phases.time(tap.landed);
    if (tap.side !== typing)
      return [refuseHumanMotion({
        kind: "affordance", axis: `${prefix}.side`, value: tap.side,
        reason: "the phone's holder must keep its grip through the typing sequence",
        fix: `tap with the free ${typing} thumb`,
      }, context.offset + time)];
    const key: ReturnType<typeof bind> = bind(tap.key, `${prefix}.key`, false, time);
    if (!key.success) return [key];
    const hover: ReturnType<typeof bind> = bind(tap.hover, `${prefix}.hover`, true, phases.time(tap.lifted));
    if (!hover.success) return [hover];
    bound.push({ ...tap, key: key.value, hover: hover.value });
  }
  const last: IStroke = bound.at(-1)!;
  const heldTimes: readonly number[] = [
    ...bound.flatMap(({ landed, released }): readonly number[] => [phases.time(landed), phases.time(released)]),
    phases.time(last.lifted),
  ];
  const start: number = heldTimes[0]!;
  const end: number = heldTimes.at(-1)!;
  const settle: ReturnType<typeof admitHumanNumericRange> =
    admitHumanNumericRange("settle", phases.end - end, positive);
  if (!settle.success) return [settle];
  const carry: ReturnType<typeof AutoMovieMotionHumanCustody.move> | undefined = move === undefined
    ? undefined
    : AutoMovieMotionHumanCustody.move(context, {
        phases, prop, lead: holding, frame: move.frame, path: [{ time: last.landed, pose: move.pose }],
        recourse: [],
      });
  if (carry?.success === false) return [carry];
  const under: IAutoMovieMotionHumanActionContext = carry === undefined
    ? context
    : AutoMovieMotionHumanAuthoring.over(context, [carry.value]);
  const arm: ReturnType<typeof prepareHeldTextWrist> = prepareHeldTextWrist(under, {
    holding, typing, prop, phases, screen: screenFrame.transform, wrist,
    heldTimes,
  });
  if (!arm.success) return carry === undefined ? [arm] : [carry, arm];
  const keys: ReturnType<typeof prepareHumanHandSequence> = prepareHumanHandSequence(
    AutoMovieMotionHumanAuthoring.over(under, [arm.value]),
    { phases, side: typing, keys: thumbKeys(bound, typing), back: "end" },
    { prop, start, end },
  );
  return carry === undefined ? [arm, keys] : [carry, arm, keys];
}
