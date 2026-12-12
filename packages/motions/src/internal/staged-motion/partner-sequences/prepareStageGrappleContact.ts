import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrapple,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanMeeting } from "../../../authoring/AutoMovieMotionHumanMeeting";
import { AutoMovieMotionHumanReach } from "../../../authoring/AutoMovieMotionHumanReach";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

type ContactInstant = "firstReach" | "contact" | "contactRelease";

interface IStageGrappleContact {
  phases: readonly IAutoMovieMotionHumanPhases.IPhase<ContactInstant>[];
  prepare(
    phases: IAutoMovieMotionHumanPhases<ContactInstant | "prepare">,
    base: IAutoMovieMotionHumanPreparedPart,
  ): ReturnType<typeof AutoMovieMotionHumanReach.arm<ContactInstant | "prepare">>;
}

/** Lay the two flat palms on the shared picture mark and return them to rest. */
export function prepareStageGrappleContact(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGrapple.IParams>,
  contact: IAutoMovieMotionHumanGrapple.IStageContact,
): IAutoMovieResult<IStageGrappleContact, IAutoMovieMotionError, null> {
  const { partner, role }: IAutoMovieMotionHumanGrapple.IParams = context.params;
  const leads: boolean = role === "initiator";
  const side: AutoMovieHumanSide = contact.hands[role];
  const held: string | undefined = context.entry.holds[side];
  if (held !== undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: `contact.hands.${role}`,
      value: side,
      reason: `the selected palm is holding "${held}"`,
      fix: "choose a free hand for the open-palm cue",
    }, context.offset);
  const bounds: readonly (readonly [string, number | undefined])[] = [
    ["contact.recover", contact.recover],
    ["contact.approach", contact.approach],
    ["contact.hold", contact.hold],
  ];
  for (const [axis, seconds] of bounds) {
    if (seconds === undefined) continue;
    const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, seconds, {
      kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
    });
    if (!admitted.success) return humanValidationFailure(context, admitted.errors);
  }
  const met: ReturnType<typeof AutoMovieMotionHumanMeeting.share> =
    AutoMovieMotionHumanMeeting.share(context, {
      kind: "highFive",
      roles: [
        {
          name: "initiator",
          subject: leads ? context.subject : partner,
          side: contact.hands.initiator,
        },
        {
          name: "responder",
          subject: leads ? partner : context.subject,
          side: contact.hands.receiver,
        },
      ],
      ...(contact.approach === undefined ? {} : {
        time: context.offset + contact.approach,
      }),
      ...(contact.hold === undefined ? {} : {
        hold: contact.hold,
      }),
    });
  if (!met.success) return met;
  const shared: IAutoMovieMotionHumanMeeting.IShared = met.value;
  const placed: IAutoMovieRigidTransform = shared.frames[leads ? "initiator" : "responder"]!;
  const frame: IAutoMovieRigidTransform =
    contact.at === undefined ? placed : { ...placed, position: contact.at };
  const clearance: number = AutoMovieMotionHumanFrame.distance(context, "hand", 0.5);
  return { ...met, value: {
    phases: [
      { name: "firstReach", length: shared.time, fixed: true, event: false },
      { name: "contact", length: AutoMovieMotionHumanMeeting.dwell(shared), fixed: true },
      { name: "contactRelease", length: contact.recover, fixed: true },
    ],
    prepare: (
      phases: IAutoMovieMotionHumanPhases<ContactInstant | "prepare">,
      base: IAutoMovieMotionHumanPreparedPart,
    ): ReturnType<IStageGrappleContact["prepare"]> =>
      AutoMovieMotionHumanReach.arm(context, {
        phases,
        side,
        beneath: base,
        recourse: [],
        stages: [{
          type: "goal",
          start: "contact",
          end: "contactRelease",
          touch: true,
          goal: {
            effector: { type: "hand", side, surface: "palm" },
            target: {
              type: "world",
              transform: frame,
            },
            align: "frame",
            approach: { x: 0, y: 1, z: 0 },
            track: "frozen",
            setback: clearance,
            retreat: clearance,
          },
        }],
        back: "prepare",
        shape: "flat",
      }),
  } };
}
