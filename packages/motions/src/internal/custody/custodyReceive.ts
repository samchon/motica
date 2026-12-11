import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { handoverContact } from "../partner-exchange/handoverContact";
import { IDENTITY } from "./IDENTITY";
import { defaulted } from "./defaulted";
import { frameOf } from "./frameOf";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Takes a prop a partner hands over at a shared meeting, the receiver's half
 * of a hand-over: the hand grips the prop's free site at the receiver's
 * contact frame and takes custody as the digits close.
 */
export function custodyReceive<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IReceive<Instant>,
): ReturnType<typeof AutoMovieMotionHumanGrip.on<Instant>> {
  const outcome: IAutoMovieMotionHumanCustody.IReceive["outcome"] =
    props.outcome ?? "transfer";
  const contact: Instant = "contact" as Instant;
  const located: ReturnType<typeof frameOf> = frameOf(context, props.meeting, context.offset + props.meeting.time);
  if (!located.success) return located;
  const timing: ReturnType<typeof handoverContact> = handoverContact(props.phases, contact, props.meeting, context.offset);
  if (!timing.success) return timing;
  const frame: IAutoMovieRigidTransform = located.value;
  const at: number = timing.value;
  if (outcome === "decline") return { success: true, value: prepareHumanPart({}) };
  if (outcome === "withdraw" || props.prop === undefined) {
    const short: IAutoMovieMotionHumanDefault.INumbered | undefined =
      outcome === "withdraw" ? defaulted(context, "place.setback") : undefined;
    const reached: ReturnType<typeof AutoMovieMotionHumanReach.prepareArm> = AutoMovieMotionHumanReach.prepareArm(context, {
        phases: props.phases,
        side: props.side,
        stages: [
          {
            type: "goal",
            goal: {
              effector: { type: "hand", side: props.side, surface: "grip" },
              target: {
                type: "offset",
                of: { type: "world", transform: frame },
                transform: {
                  position: { x: 0, y: short?.value ?? 0, z: 0 },
                  rotation: IDENTITY.rotation,
                },
              },
              align: "frame",
              track: "frozen",
            },
            start: contact,
            touch: true,
          },
        ],
        back: "end" as Instant,
    });
    if (!reached.success) return reached;
    return { ...reached, value: joinHumanParts([
      ...reached.value.base,
      reached.value.part,
      prepareHumanPart({ defaults: short === undefined ? [] : [short.use] }),
    ]) };
  }
  if (
    props.site === undefined ||
    !AutoMovieMotionHumanFrame.affords(context, {
      prop: props.prop,
      sites: [props.site],
      time: at,
    })
  )
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "site",
      value: props.site ?? props.prop,
      reason: "a received prop needs a declared site for the hand to grip",
      fix: "name the prop's free site the receiving hand takes",
    }], at, frame.position);
  const occupied: string | undefined = context.entry.holds[props.side];
  if (occupied !== undefined)
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "side",
      value: props.side,
      reason: `the receiving hand already holds ${occupied}`,
      fix: "free the receiving hand before the exchange",
    }], at, frame.position);
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, props.prop, at);
  if (!binding.success) return binding;
  const offered: IAutoMovieMotionHumanProp = binding.value.prop;
  if (offered.fixed === true || offered.motion !== undefined)
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "prop",
      value: props.prop,
      reason: "the offered prop's own placement would override the receiving grip",
      fix: "offer a movable prop whose displayed frame can follow the receiving hand",
    }], at, frame.position);
  const grip: ReturnType<typeof AutoMovieMotionHumanGrip.on> = AutoMovieMotionHumanGrip.on(
    context,
    {
      phases: props.phases,
      target: { type: "site", entity: props.prop, site: props.site },
      side: props.side,
      time: contact,
      take: true,
      ...(props.stages === undefined ? {} : { stages: props.stages }),
    },
  );
  if (!grip.success) return grip;
  return { ...grip, value: joinHumanParts([
    grip.value,
    prepareHumanPart({
      events: props.phases.events().some((event) => event.name === "taken")
        ? []
        : [{ name: "taken", time: props.phases.end }],
    }),
  ]) };
}
