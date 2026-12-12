import type {
  IAutoMovieMotionCoupling,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionMeeting,
  IAutoMovieMotionMeetingKind,
  IAutoMovieMotionMeetingRole,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  prepareStandPosture,
} from "../../../locomotion/prepareStandPosture";
import { motionActionContext } from "../motionActionContext";

/**
 * Build a quiet-standing context for one performer in a coupling test.
 *
 * Each partner holds the stand prepared for its own body, floor point and
 * heading. A meeting resolves the requested roles in the law's order and
 * records the resulting coupling without staging a film.
 *
 * @param subject The performer whose context this is.
 * @param cast Each member's body and floor point, by subject.
 * @param roles The meeting role each subject plays, by role name.
 * @param solves Receives every coupling the meeting solves, in order.
 * @param params The law's parameters; none when absent.
 * @returns The context.
 */
export function motionCoupleContext<P extends object>(
  subject: string,
  cast: Readonly<Record<string, motionCoupleContext.IMember>>,
  roles: Readonly<Record<string, string>>,
  solves: IAutoMovieMotionCoupling[],
  params: P = {} as P,
): IAutoMovieMotionHumanActionContext<P> {
  const standing = ({
    body,
    at,
    yaw = 0,
  }: motionCoupleContext.IMember): IAutoMovieMotionHumanPosture =>
    prepareStandPosture(body)(at, yaw);
  return motionActionContext(cast[subject]!.body, params, {
    subject,
    at: cast[subject]!.at,
    posture: standing(cast[subject]!),
    partners: Object.keys(cast)
      .filter((who: string): boolean => who !== subject)
      .map((who: string): motionActionContext.IPartner => {
        const member: motionCoupleContext.IMember = cast[who]!;
        const posture: IAutoMovieMotionHumanPosture = standing(member);
        return {
          subject: who,
          body: member.body,
          plan: {
            end: 10,
            events: [],
            contacts: [],
            posture: (): IAutoMovieMotionHumanPosture => posture,
          },
        };
      }),
    meeting: (kind: IAutoMovieMotionMeetingKind): IAutoMovieMotionMeeting.IResult => {
      const members: IAutoMovieMotionMeetingRole[] = kind.roles.map(
        (name: string) =>
          ({
            name,
            subject: roles[name]!,
            body: cast[roles[name]!]!.body,
          }) as IAutoMovieMotionMeetingRole,
      );
      const prepared: ReturnType<NonNullable<IAutoMovieMotionMeetingKind["couple"]>> = kind.couple!(members, {
        ready: 0,
        stroke: 0,
        relax: 0,
      });
      if (!prepared.success) return prepared;
      const coupling: IAutoMovieMotionCoupling = prepared.value;
      solves.push(coupling);
      return {
        ...prepared,
        value: {
          kind: kind.name,
          frame: { origin: { x: 0, y: 0, z: 0 }, yaw: 0 },
          contacts: {},
          instants: { ready: 0, stroke: 0, relax: 0 },
          roles: members,
          solid: true,
          coupling,
        },
      };
    },
  });
}

/** Companion types of {@link motionCoupleContext}. */
export namespace motionCoupleContext {
  /** One member of the cast. */
  export interface IMember {
    /** Its body. */
    body: IAutoMovieMotionHumanBody;

    /** The floor point it stands at, world metres. */
    at: IAutoMovieVector3;

    /** Its heading about +Y, degrees; facing +Z when absent. */
    yaw?: number;
  }
}
