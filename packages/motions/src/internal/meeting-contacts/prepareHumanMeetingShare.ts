import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionMeeting,
  IAutoMovieMotionMeetingKind,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  prepareHumanMeetingTabletop,
} from "../material-contact/geometry/prepareHumanMeetingTabletop";
import { prepareHumanFramePoint } from "../reference-frames/prepareHumanFramePoint";
import { HUMAN_MEETING_KINDS } from "./HUMAN_MEETING_KINDS";
import { motionHumanMeetingKind } from "./motionHumanMeetingKind";
import { prepareHumanMeetingClaspRotation } from "./prepareHumanMeetingClaspRotation";
import { prepareHumanMeetingUpRotation } from "./prepareHumanMeetingUpRotation";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Resolve the shared meeting geometry independently of the asking role. */
export function prepareHumanMeetingShare(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanMeeting.IShare,
): IAutoMovieResult<IAutoMovieMotionHumanMeeting.IShared, IAutoMovieMotionError, null> {
  const own: number = props.roles.findIndex(
    (role: IAutoMovieMotionHumanMeeting.IShareRole): boolean =>
      role.subject === context.subject,
  );
  if (own === -1)
    return refuseHumanMotion({
      kind: "participant",
      axis: "roles",
      value: props.roles,
      reason: `no role of the meeting is played by ${context.subject}`,
      fix: "give the acting performer one of the meeting's roles",
    }, context.offset);
  const names: Set<string> = new Set();
  const subjects: Set<string> = new Set();
  for (const [index, role] of props.roles.entries()) {
      if (names.has(role.name))
        return refuseHumanMotion({
          kind: "parameter",
          axis: `roles[${index}].name`,
          value: role.name,
          reason: `the meeting already has a role named "${role.name}"`,
          fix: "give each meeting role once",
        }, context.offset);
      if (subjects.has(role.subject))
        return refuseHumanMotion({
          kind: "participant",
          axis: `roles[${index}].subject`,
          value: role.subject,
          reason: `${role.subject} already plays a role in the meeting`,
          fix: "name a different performer for each role",
        }, context.offset);
      names.add(role.name);
      subjects.add(role.subject);
  }
  const partners: IAutoMovieMotionHumanActionContext.IPartner[] = props.roles
    .filter(
      (_: IAutoMovieMotionHumanMeeting.IShareRole, i: number): boolean =>
        i !== own,
    )
    .map(
      (
        role: IAutoMovieMotionHumanMeeting.IShareRole,
      ): IAutoMovieMotionHumanActionContext.IPartner => ({
        role: role.name,
        subject: role.subject,
      }),
    );
  const entry: IAutoMovieMotionHumanMeeting.IKind = HUMAN_MEETING_KINDS[props.kind];
  const window: IAutoMovieMotionMeeting.IWindow | undefined =
    props.kind === "armWrestle" ? undefined : props.window;
  const time: number | undefined = window?.start ?? props.time;
  const hold: number | undefined =
    window?.start !== undefined && window.end !== undefined
      ? window.end - window.start
      : props.hold;
  const declared: ReturnType<typeof motionHumanMeetingKind> = motionHumanMeetingKind(
    context,
    entry,
    hold === undefined ? props : { ...props, hold },
  );
  if (!declared.success) return declared;
  const kind: IAutoMovieResult<IAutoMovieMotionMeetingKind, IAutoMovieMotionError, null> =
    props.kind === "armWrestle"
      ? withContactWarnings(prepareHumanMeetingTabletop(context, props, declared.value), declared)
      : declared;
  if (!kind.success) return kind;
  // A given second only starts the meeting. Its kind still chooses the dwell.
  const met: IAutoMovieMotionMeeting.IResult = withContactWarnings(context.meeting(
    kind.value,
    props.roles[own]!.name,
    partners,
    time === undefined ? undefined : { start: time },
  ), kind);
  if (!met.success)
    return {
      ...met,
      value: null,
      errors: met.errors.map((finding): IAutoMovieMotionError => {
        if (finding.kind !== "participant" || finding.axis !== "performer") return finding;
        const index: number = props.roles.findIndex(({ subject }) => subject === finding.value);
        if (index === -1) return finding;
        const role: IAutoMovieMotionHumanMeeting.IShareRole = props.roles[index]!;
        return toHumanMotionError({
          ...finding,
          axis: `roles[${index}].subject`,
          reason: `the meeting's role "${role.name}" names ${role.subject}, and ${finding.reason}`,
          fix: "name a performer of this performance in each of the meeting's roles",
        }, finding.location?.filmTime ?? context.offset, finding.location?.point, finding.severity);
      }),
    };
  const meeting: IAutoMovieMotionMeeting = met.value;
  // A role reads the meeting its partner planned at the partner's own
  // start; a contact that falls before this action starts cannot be met by
  // it.
  if (meeting.instants.stroke < context.offset)
    return withContactWarnings(refuseHumanMotion({
      kind: "participant",
      axis: "roles",
      value: meeting.instants.stroke,
      feasible: {
        kind: "range",
        minimum: context.offset,
        maximum: null,
        unit: "s",
      },
      reason: `the ${props.kind}'s contact falls at ${meeting.instants.stroke.toFixed(3)} s, as its partner planned it, ${(context.offset - meeting.instants.stroke).toFixed(3)} s before ${context.subject}'s action starts at ${context.offset.toFixed(3)} s`,
      fix: "start this action earlier, or have the partner's action wait for it (sync it on this performer's preceding action)",
    }, meeting.instants.stroke), met);
  if (props.kind === "armWrestle") {
    if (meeting.tabletop === undefined)
      return withContactWarnings(refuseHumanMotion({
        kind: "participant",
        axis: "roles",
        value: props.roles,
        reason: "both seated performers must be included in the tabletop fit",
        fix: "play both roles in the same meeting",
      }, meeting.instants.stroke), met);
    return {
      ...met,
      value: {
        meeting,
        frames: meeting.tabletop.frames,
        elbows: meeting.tabletop.elbows,
        time: meeting.instants.stroke - context.offset,
      },
    };
  }
  const heading: IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
      meeting.frame.yaw,
    );
  // The meeting keeps its contacts and normals in its own frame; each
  // role's frame is in the world.
  const place: (local: IAutoMovieVector3) => IAutoMovieVector3 =
    prepareHumanFramePoint(meeting.frame);
  const arc: (normal: IAutoMovieVector3) => IAutoMovieQuaternion =
    prepareHumanMeetingUpRotation();
  const frames: Record<string, IAutoMovieRigidTransform> = {};
  for (const [name, local] of Object.entries(meeting.contacts)) {
    const normal: IAutoMovieVector3 | undefined = meeting.normals?.[name];
    const world: IAutoMovieVector3 | undefined =
      normal === undefined
        ? undefined
        : AutoMovieEngineQuaternion.rotateVector(heading, normal);
    const turn: number | undefined = meeting.turns?.[name];
    frames[name] = {
      position: place(local),
      rotation:
        world === undefined
          ? heading
          : props.kind === "handshake" && turn !== undefined
            ? prepareHumanMeetingClaspRotation(
                world,
                props.roles.find((role) => role.name === name)!.side,
                turn,
              )
            : AutoMovieEngineQuaternion.multiply(arc(world), heading),
    };
  }
  return {
    ...met,
    value: {
      meeting,
      frames,
      time: meeting.instants.stroke - context.offset,
      ...(meeting.turns === undefined ? {} : { turns: meeting.turns }),
      ...(entry.amplitude === undefined ? {} : { amplitude: entry.amplitude }),
    },
  };
}
