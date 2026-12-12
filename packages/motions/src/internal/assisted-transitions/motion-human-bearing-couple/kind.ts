import type {
  IAutoMovieMotionHumanBearing,
  IAutoMovieMotionMeetingKind,
  IAutoMovieMotionMeetingRole,
  IAutoMovieMotionMeetingTiming,
} from "@automovie/interface";

import {
  humanCarriedCouplingCoupleCouple,
} from "../coupling/humanCarriedCouplingCoupleCouple";
import type { CastRole } from "./CastRole";
import type { ICast } from "./ICast";
import { ROLES } from "./ROLES";
import { digest } from "./digest";
import { keyed } from "./keyed";

/**
 * The meeting kind of a coupling: its roles and the solve of its key, named by
 * the key so two couplings of one cast never share a record.
 */
export function kind(
  props: IAutoMovieMotionHumanBearing.ICouple<string>,
  cast: readonly ICast[],
  elbow: number,
): IAutoMovieMotionMeetingKind {
  return {
    name: `bearing:${props.key.rests ?? "seat"}-on-${props.key.on ?? "hands"}:${digest(
      JSON.stringify([
        props.key,
        props.secondKey ?? null,
        props.extra ?? 0,
        elbow,
      ]),
    )}`,
    roles: cast.map(({ role }: ICast): CastRole => role),
    contacts: {},
    timing: (): IAutoMovieMotionMeetingTiming => ({
      ready: 0,
      stroke: 0,
      relax: 0,
    }),
    couple: (roles: readonly IAutoMovieMotionMeetingRole[], instants: IAutoMovieMotionMeetingTiming) => {
      // The roles' names resolved once, where they enter.
      let bearer: IAutoMovieMotionMeetingRole | undefined;
      let borne: IAutoMovieMotionMeetingRole | undefined;
      let second: IAutoMovieMotionMeetingRole | undefined;
      for (const r of roles)
        if (r.name === "bearer") bearer ??= r;
        else if (r.name === "borne") borne ??= r;
        else if (r.name === "second") second ??= r;
      return humanCarriedCouplingCoupleCouple(
        ROLES,
        bearer!.body,
        borne!.body,
        keyed(props.key, elbow),
        props.extra ?? 0,
        second === undefined || props.secondKey === undefined
          ? undefined
          : { body: second.body, keyed: keyed(props.secondKey, elbow) },
        instants.ready,
      );
    },
  };
}
