import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanPerformerBinding } from "../human-performance-reading/readHumanPerformerBinding";

import type { IAnchor as IHumanHoldMeshAnchor } from "../interaction-mesh/human-hold-mesh/IAnchor";
import type { IContact as IHumanHoldMeshContact } from "../interaction-mesh/human-hold-mesh/IContact";
import type { IJoint as IHumanHoldMeshJoint } from "../interaction-mesh/human-hold-mesh/IJoint";
import { prepareAdapt as humanHoldMeshPrepareAdapt } from "../interaction-mesh/human-hold-mesh/prepareAdapt";
import { prepareHumanMeetingMeshAnchors } from "./prepareHumanMeetingMeshAnchors";
import { preparePlaceHumanMeetingMeshRole } from "./preparePlaceHumanMeetingMeshRole";
import { requireHumanMeetingMeshBone } from "./requireHumanMeetingMeshBone";
import { requireHumanMeetingMeshJoint } from "./requireHumanMeetingMeshJoint";
import { requireHumanMeetingMeshKey } from "./requireHumanMeetingMeshKey";
import { requireHumanMeetingMeshSubject } from "./requireHumanMeetingMeshSubject";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Adapt the bodies to the meeting's contacts and place every role. */
export function prepareHumanMeetingMesh(
  context: IAutoMovieMotionHumanActionContext,
  props:
    | IAutoMovieMotionHumanMeeting.IMesh
    | IAutoMovieMotionHumanMeeting.IGroupMesh,
): IAutoMovieResult<IAutoMovieMotionHumanMeeting.IMeshed, IAutoMovieMotionError, null> {
  const roles: readonly string[] = props.roles;
  const index: ReadonlyMap<string, number> = new Map(
    roles.map((role: string, i: number): [string, number] => [role, i]),
  );
  if (index.size !== roles.length)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "roles",
      value: roles,
      reason: "a role occurs more than once",
      fix: "name each role once",
    });
  const keys: IAutoMovieMotionHumanMeeting.IMeshKey[] = [];
  for (const role of roles) {
    const key: ReturnType<typeof requireHumanMeetingMeshKey> = requireHumanMeetingMeshKey(props, role);
    if (!key.success) return key;
    keys.push(key.value);
  }
  const seen: Set<string> = new Set();
  const bodies: IAutoMovieMotionHumanBody[] = [];
  for (const [i, role] of roles.entries()) {
    const member: ReturnType<typeof requireHumanMeetingMeshSubject> =
      requireHumanMeetingMeshSubject(props.meeting, role, i);
    if (!member.success) return member;
    const subject: string = member.value;
    if ("type" in props) {
      if (seen.has(subject))
        return refuseHumanMotion({
          kind: "participant",
          axis: `roles[${i}]`,
          value: subject,
          reason: "the performer already takes another role in the group",
          fix: "assign distinct performers to the group's roles",
        });
      seen.add(subject);
    }
    if (subject === context.subject) bodies.push(context.body);
    else {
      const body: ReturnType<typeof readHumanPerformerBinding> = readHumanPerformerBinding(context, subject);
      if (!body.success) return body;
      bodies.push(body.value.body);
    }
  }
  const contacts: IHumanHoldMeshContact[] = [];
  let anchors: readonly IHumanHoldMeshAnchor[] | undefined;
  if ("type" in props) {
    for (const [i, edge] of props.contacts.entries()) {
      const path: string = `contacts[${i}]`;
      const a: IAutoMovieResult<IHumanHoldMeshJoint, IAutoMovieMotionError, null> =
        requireHumanMeetingMeshJoint(edge.a, `${path}.a`, index, keys);
      if (!a.success) return a;
      const b: ReturnType<typeof requireHumanMeetingMeshJoint> =
        requireHumanMeetingMeshJoint(edge.b, `${path}.b`, index, keys);
      if (!b.success) return b;
      if (a.value.role === b.value.role)
        return refuseHumanMotion({
          kind: "parameter",
          axis: path,
          value: edge.a.role,
          reason: "the contact joins a role to itself",
          fix: "join joints from two different roles",
        });
      contacts.push({
        a: a.value,
        b: b.value,
        ...(edge.offset === undefined ? {} : { offset: edge.offset }),
      });
    }
    if (props.anchors !== undefined) {
      const anchored: ReturnType<typeof prepareHumanMeetingMeshAnchors> =
        prepareHumanMeetingMeshAnchors(props.anchors, index, keys);
      if (!anchored.success) return anchored;
      anchors = anchored.value;
    }
  } else {
    for (const [i, edge] of props.contacts.entries()) {
      const a: ReturnType<typeof requireHumanMeetingMeshBone> =
        requireHumanMeetingMeshBone(keys[0]!, edge.a, `contacts[${i}].a`, props.roles[0]);
      if (!a.success) return a;
      const b: ReturnType<typeof requireHumanMeetingMeshBone> =
        requireHumanMeetingMeshBone(keys[1]!, edge.b, `contacts[${i}].b`, props.roles[1]);
      if (!b.success) return b;
      contacts.push({ a: { role: 0, bone: edge.a }, b: { role: 1, bone: edge.b } });
    }
  }
  const adapted: ReturnType<ReturnType<typeof humanHoldMeshPrepareAdapt>> =
    humanHoldMeshPrepareAdapt(bodies, contacts, anchors)(keys);
  if (!adapted.success) return adapted;
  const rolesInMesh: readonly IAutoMovieMotionHumanMeeting.IMeshRole[] = adapted.value;
  const placed: (
    local: IAutoMovieMotionHumanMeeting.IMeshRole,
  ) => IAutoMovieMotionHumanMeeting.IMeshRole = preparePlaceHumanMeetingMeshRole(
    props.meeting.frame,
  );
  return {
    ...adapted,
    value: { roles: Object.fromEntries(
      roles.map(
        (
          role: string,
          i: number,
        ): [string, IAutoMovieMotionHumanMeeting.IMeshRole] => [
          role,
          placed(rolesInMesh[i]!),
        ],
      ),
    ) },
  };
}
