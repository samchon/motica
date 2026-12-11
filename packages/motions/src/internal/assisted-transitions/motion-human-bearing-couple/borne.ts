import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionCoupling,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBearing,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanCarriedCouplingPose,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import {
  prepareReadHumanStance,
} from "../../foot-support/prepareReadHumanStance";
import {
  prepareHumanCarriedCouplingPosePosture,
} from "../placement/prepareHumanCarriedCouplingPosePosture";
import { ALL } from "./ALL";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import type { CastRole } from "./CastRole";
import { GROUND } from "./GROUND";
import type { ICoupled } from "./ICoupled";
import type { ILift } from "./ILift";
import type { IMember } from "./IMember";
import type { IMembers } from "./IMembers";
import type { IWindow } from "./IWindow";
import type { Posture } from "./Posture";
import type { Shown } from "./Shown";
import { prepareDown } from "./prepareDown";
import { prepareHeld } from "./prepareHeld";
import { prepareLift } from "./prepareLift";
import { row } from "./row";
import { subjectOf } from "./subjectOf";

/**
 * The borne role's part: the whole body on its bearers over the hold.
 */
export function borne(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBearing.ICouple<string>,
  coupling: IAutoMovieMotionCoupling,
  at: IWindow,
  end: number,
  members: IMembers,
): IAutoMovieResult<ICoupled, IAutoMovieMotionError, ICoupled | null> {
  const carried: ReturnType<
    typeof prepareHumanCarriedCouplingPosePosture
  > = prepareHumanCarriedCouplingPosePosture(
    context.body,
    coupling,
    row(props.key),
    members.bearer.body,
    members.second?.body,
  );
  // Each bearer is read only at the bones the coupling names on it: the
  // first bearer's anchor and every region a borne hand clings to.
  // The reader takes a bone named twice once.
  function prepareShown(
    role: "bearer" | "second",
    member: IMember | undefined,
  ): Shown | undefined {
    const read: IAutoMovieMotionHumanPerformerReader | undefined =
      member?.reader;
    if (member === undefined || read === undefined) return undefined;
    const body: IAutoMovieMotionHumanBody = member.body;
    const requested: readonly AutoMovieHumanoidBone[] = [
      ...(role === coupling.bearer ? [coupling.anchor] : []),
      ...coupling.contacts
        .filter(
          (contact: IAutoMovieMotionCoupling.IContact): boolean =>
            contact.kind === "grip" && contact.on.role === role,
        )
        .map(
          (contact: IAutoMovieMotionCoupling.IContact): AutoMovieHumanoidBone =>
            body.surfaces.regions[contact.on.region].bone,
        ),
    ];
    const bones: ReturnType<IAutoMovieMotionHumanPerformerReader["prepareBones"]> =
      read.prepareBones(requested);
    return (
      t: number,
    ): IAutoMovieMotionHumanCarriedCouplingPose.IBearer => ({
      body,
      bones: bones(t),
    });
  }
  const first: IAutoMovieMotionHumanPerformerReader = members.bearer.reader!;
  const bearer: Shown = prepareShown("bearer", members.bearer)!;
  const second: Shown | undefined = prepareShown("second", members.second);
  const began: number = context.offset;
  // The ride at a second: the key pose on the bearers' displayed bones.
  function ridden(t: number): IAutoMovieMotionHumanPosture {
    const film: number = began + t;
    return carried(bearer(film), second?.(film));
  }
  const lifting: ReturnType<typeof prepareLift> | undefined = at.reach < at.start
    ? prepareLift(context, props, coupling, at, first, ridden)
    : undefined;
  if (lifting?.success === false) return lifting;
  const lift: ILift | undefined = lifting?.value;
  const lowering: ReturnType<typeof prepareDown> | undefined = at.back > at.end
    ? prepareDown(context, props, at, first, ridden)
    : undefined;
  const down: Posture | undefined = lowering?.value ?? undefined;
  // A missing dismount leaves the body on the bearer through the last held key.
  const duration: number = lowering?.success === false ? at.end : end;
  if (lowering?.success === false && duration <= at.reach)
    return withContactWarnings(lowering, lifting);
  const contacts: IAutoMovieMotionHumanContactWindow[] = coupling.contacts.map(
    (
      contact: IAutoMovieMotionCoupling.IContact,
    ): IAutoMovieMotionHumanContactWindow => ({
      part: contact.part,
      kind: contact.kind,
      region: contact.region,
      start: at.start / duration,
      end: at.end / duration,
      load: contact.load,
      support:
        contact.on.role === GROUND
          ? { kind: "ground" }
          : {
              kind: "person",
              subject: subjectOf(
                props.partners,
                contact.on.role as CastRole,
              ),
              region: contact.on.region,
            },
    }),
  );
  const held: (t: number) => boolean = prepareHeld(at, duration);
  const stance: Posture = prepareReadHumanStance(context);
  const value: ICoupled = {
    channels: ALL,
    plan: {
      end: duration,
      events: [],
      contacts,
      posture: (t: number): IAutoMovieMotionHumanPosture =>
        !held(t)
          ? stance(t)
          : down !== undefined && t >= at.end
            ? down(t)
            : lift !== undefined && t < at.start
              ? lift.posture(t)
              : ridden(t),
      ...(lift === undefined ? {} : { defaults: [lift.use] }),
      // A body laid on the floor ends the act lying, so the next action
      // enters from the floor.
      ...(down !== undefined && props.down?.type === "lie"
        ? { base: { kind: "lying" } }
        : {}),
    },
  };
  if (lowering?.success === false) return withContactWarnings({ ...lowering, value }, lifting);
  return withContactWarnings({ success: true, value }, lifting, lowering);
}
