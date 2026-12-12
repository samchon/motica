import { readHumanPerformerBinding } from "../human-performance-reading/readHumanPerformerBinding";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPosture,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanMeeting } from "../../authoring/AutoMovieMotionHumanMeeting";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import type { AutoMovieMotionHumanExchange } from "../../handling/AutoMovieMotionHumanExchange";
import { HANDSHAKE_FREQUENCY } from "./HANDSHAKE_FREQUENCY";
import { HANDSHAKE_INTERRUPTS } from "./HANDSHAKE_INTERRUPTS";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Prepare one partner's shake: the palm reaches the shared clasp, the digits
 * open on the way and close around the partner's hand, the joined hands pump
 * `count` cycles at the studied frequency, hold still for the rest of the
 * meeting's dwell, and part.
 *
 * Both partners name the same roles (the subject that sorts first initiates)
 * and the same hand side, so each plans its own part from the one meeting and
 * reads only the partner's entry posture, never the partner's plan.
 */
export function prepareShakenHandshake(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExchange.IHandshakeParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { partner }: AutoMovieMotionHumanExchange.IHandshakeParams = context.params;
  const count: number = context.params.count ?? 2;
  if (!Number.isInteger(count) || count < 1)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "count",
      value: count,
      feasible: { kind: "range", minimum: 1, maximum: null, unit: "cycles" },
      reason: "a shake pumps a whole number of cycles, at least one",
      fix: "give a whole number of pump cycles of 1 or more",
    }, context.offset);
  const pump: number = count / HANDSHAKE_FREQUENCY;
  const [initiator, responder]: readonly [string, string] =
    context.subject < partner
      ? [context.subject, partner]
      : [partner, context.subject];
  // Both partners shake one hand: the named one, else the initiator's
  // dominant hand, which both read alike.
  const initiating: ReturnType<typeof readHumanPerformerBinding> | undefined =
    initiator === context.subject ? undefined : readHumanPerformerBinding(context, initiator);
  if (initiating?.success === false) return initiating;
  const side: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    initiating?.value ?? context, context.params.hand,
  );
  const roles: IAutoMovieMotionHumanMeeting.IShareRole[] = [
    { name: "initiator", subject: initiator, side },
    { name: "responder", subject: responder, side },
  ];
  const natural: ReturnType<typeof AutoMovieMotionHumanMeeting.share> =
    AutoMovieMotionHumanMeeting.share(context, { kind: "handshake", roles });
  if (!natural.success) return natural;
  // The studied clasp lasts at least as long as the asked pumps.
  const result: ReturnType<typeof AutoMovieMotionHumanMeeting.share> =
    AutoMovieMotionHumanMeeting.dwell(natural.value) >= pump
      ? natural
      : withContactWarnings(AutoMovieMotionHumanMeeting.share(context, {
          kind: "handshake",
          roles,
          hold: pump,
        }), natural);
  if (!result.success) return result;
  const meeting: IAutoMovieMotionHumanMeeting.IShared = result.value;
  const dwell: number = AutoMovieMotionHumanMeeting.dwell(meeting);
  const peak: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "grip.preshapePeak" });
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<
    "approach" | "preshape" | "ready" | "clasp" | "shakeEnd" | "relax",
    "gripClosed" | "release"
  >> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      {
        name: "approach",
        length: peak.value * meeting.time,
        fixed: true,
        event: false,
      },
      {
        name: "preshape",
        length: (1 - peak.value) * meeting.time,
        fixed: true,
        event: false,
      },
      { name: "ready", length: 0, fixed: true },
      { name: "clasp", length: pump, fixed: true },
      { name: "shakeEnd", length: dwell - pump, fixed: true },
      { name: "relax", length: meeting.time, fixed: true },
    ],
    names: { clasp: "gripClosed", relax: "release" },
  });
  if (!clock.success) return withContactWarnings(clock, result);
  const phases: typeof clock.value = clock.value;
  const own: string = context.subject === initiator ? "initiator" : "responder";
  const other: string = own === "initiator" ? "responder" : "initiator";
  const frame: IAutoMovieRigidTransform = meeting.frames[own]!;
  const observed: ReturnType<typeof readHumanPerformerBinding> =
    initiating ?? readHumanPerformerBinding(context, partner);
  if (!observed.success) return withContactWarnings(observed, result, clock);
  const reader: IAutoMovieMotionHumanPerformerReader = observed.value;
  const enteredPartner: ReturnType<typeof readHumanValidation<IAutoMovieMotionHumanPosture | undefined>> =
    readHumanValidation(context, (): IAutoMovieMotionHumanPosture | undefined => reader.posture?.(context.offset));
  if (!enteredPartner.success) return withContactWarnings(enteredPartner, result, clock);
  const posture: IAutoMovieMotionHumanPosture | undefined = enteredPartner.value;
  if (posture === undefined)
    return withContactWarnings(refuseHumanMotion({
      kind: "participant",
      axis: "partner",
      value: partner,
      reason: `the posture ${partner} enters the handshake on is not placed yet`,
      fix: "place the partner's earlier actions first, as AutoMovieMotionHumanChain.pair does",
    }, context.offset), result, clock);
  const clasped: IAutoMovieMotionHumanMeeting.IClasped =
    AutoMovieMotionHumanMeeting.clasp({
      side,
      point: frame.position,
      amplitude: meeting.amplitude ?? 0,
      close: true,
      fixedAttitude: true,
      hands: [
        claspHand(context.subject, context.body, context.entry.posture, frame),
        claspHand(partner, reader.body, posture, meeting.frames[other]!),
      ],
    });
  const entered: IAutoMovieMotionHumanPosture = context.entry.posture;
  function digits(
    joints: IAutoMovieMotionHumanPosture["joints"],
  ): IAutoMovieMotionHumanPosture {
    return { ...entered, joints: { ...entered.joints, ...joints } };
  }
  const arm: ReturnType<typeof AutoMovieMotionHumanReach.arm> =
    AutoMovieMotionHumanReach.arm(context, {
      phases,
      side,
      // The pump strokes the clasp frame from the meeting: the palm meets
      // it at `ready`, pumps until `shakeEnd`, and holds it to `relax`.
      stages: [
        {
          type: "stroke",
          effector: { type: "hand", side, surface: "palm" },
          stroke: {
            type: "meeting",
            meeting,
            amplitude: meeting.amplitude ?? 0,
          },
          count,
          start: "clasp",
          end: "shakeEnd",
        },
        {
          type: "goal",
          goal: {
            effector: { type: "hand", side, surface: "palm" },
            target: { type: "world", transform: frame },
            align: "frame",
            track: "frozen",
          },
          start: "relax",
        },
      ],
      back: "end",
    });
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    family: "handshake",
    phases,
    base: AutoMovieMotionHumanBase.entered(context, {
      phases,
      ...(arm.success ? { releaseArm: side } : {}),
    }),
    parts: [
      arm,
      ...(arm.success ? [AutoMovieMotionHumanPose.keys(context, {
        phases,
        channels: [side === "left" ? "leftHand" : "rightHand"],
        keys: [
          { time: "start", posture: entered },
          // Each key stops, so no digit passes its range between keys.
          { time: "preshape", posture: digits(clasped.offered), stop: true },
          { time: "ready", posture: digits(clasped.fingers), stop: true },
          { time: "relax", posture: digits(clasped.fingers), stop: true },
          { time: "end", posture: entered },
        ],
      })] : []),
    ],
    interrupts: HANDSHAKE_INTERRUPTS,
  });
  return withContactWarnings(prepared, result, clock);
}

/*
 * One hand of the clasp: its palm's outward normal is the contact frame's +Y
 * and its fingers run along the frame's +Z.
 */
function claspHand(
  subject: string,
  body: IAutoMovieMotionHumanMeeting.IClaspHand["body"],
  posture: IAutoMovieMotionHumanPosture,
  frame: IAutoMovieRigidTransform,
): IAutoMovieMotionHumanMeeting.IClaspHand {
  return {
    subject,
    body,
    posture,
    palm: AutoMovieEngineQuaternion.rotateVector(frame.rotation, UP),
    fingers: AutoMovieEngineQuaternion.rotateVector(frame.rotation, AHEAD),
  };
}

const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
const AHEAD: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
