import type { IAutoMovieMotionJointTiming, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IAgreeMotionJointTimingRole } from "./IAgreeMotionJointTimingRole";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Agree a mutual act's phase timing from every role's needs
 * (`IAutoMovieMotionJointTiming`): phase by phase, the longest need of the
 * roles, the first phase ending where the latest role's own set-out second plus
 * its need falls. This is the time synchronization of a multi-joint trajectory:
 * each joint's minimum time is a candidate, the largest is taken and the others
 * are retimed to arrive with it (ruckig 14c9814,
 * `include/ruckig/calculator_target.hpp`, `synchronize`), applied segment by
 * segment with the agreed duration written back for every joint (MoveIt 2
 * 5399d29, `moveit_core/trajectory_processing/src/ruckig_traj_smoothing.cpp`,
 * `setWayPointDurationFromPrevious`). One closed form, no iteration.
 *
 * The act's one phase order merges the roles' lists: a phase only one role
 * names follows the last phase before it in that role's list.
 * Parameter roles: Each role's subject, set-out second and needs; at least
 * one.
 * Returns: The agreed timing.
 * A `parameter` refusal on `needs` for a negative need,
 * or for phases two roles list in different orders (or one role twice).
 */
export function agreeMotionJointTiming(
  roles: readonly IAgreeMotionJointTimingRole[],
): IAutoMovieResult<IAutoMovieMotionJointTiming, IAutoMovieMotionError, null> {
  const errors: IAutoMovieMotionError[] = [];
  const order: IPhaseNeed[] = [];
  for (let place: number = 0; place < roles.length; ++place) {
    const role: IAgreeMotionJointTimingRole = roles[place]!;
    // The place in the merged order of this role's last phase.
    let last: number = -1;
    for (const need of role.needs) {
      if (need.least < 0)
        errors.push(toHumanMotionError({
          performer: role.subject,
          kind: "parameter",
          axis: "needs",
          value: need.least,
          feasible: { kind: "range", minimum: 0, maximum: null, unit: "s" },
          reason: `${role.subject} needs ${need.least} s for the phase "${need.name}", and a phase cannot take a negative or unbounded time`,
          fix: "state each phase's least length as a finite number of seconds, 0 or more",
        }, role.start));
      // The need's phase in the act's order, resolved once by its name.
      const found: number = order.findIndex(
        (phase: IPhaseNeed): boolean => phase.name === need.name,
      );
      if (found === -1) {
        order.splice(last + 1, 0, {
          name: need.name,
          least: roles.map(
            (_: IAgreeMotionJointTimingRole, other: number): number =>
              other === place ? need.least : 0,
          ),
        });
        ++last;
      } else if (found <= last) {
        const names: string[] = order.map(
          (phase: IPhaseNeed): string => phase.name,
        );
        errors.push(toHumanMotionError({
          performer: role.subject,
          kind: "parameter",
          axis: "needs",
          value: role.needs.map(
            (n: IAutoMovieMotionJointTiming.INeed): string => n.name,
          ),
          feasible: { kind: "alternatives", values: names },
          reason: `${role.subject} lists the phase "${need.name}" out of the order its partners agree on (${names.join(", ")}), or twice`,
          fix: "list every role's phases in the act's one order, each once",
        }, role.start));
      } else {
        order[found]!.least[place] = need.least;
        last = found;
      }
    }
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  const earliest: number = Math.min(
    ...roles.map((r: IAgreeMotionJointTimingRole): number => r.start),
  );
  const value: IAutoMovieMotionJointTiming = {
    phases: order.reduce(
      (
        phases: IAutoMovieMotionJointTiming.IPhase[],
        { name, least }: IPhaseNeed,
        k: number,
      ): IAutoMovieMotionJointTiming.IPhase[] => {
        const start: number = k === 0 ? earliest : phases[k - 1]!.end;
        const end: number =
          k === 0
            ? Math.max(
                ...roles.map(
                  (r: IAgreeMotionJointTimingRole, place: number): number =>
                    r.start + least[place]!,
                ),
              )
            : start + Math.max(...least);
        return [...phases, { name, start, end }];
      },
      [],
    ),
    starts: Object.fromEntries(
      roles.map((r: IAgreeMotionJointTimingRole): [string, number] => [
        r.subject,
        r.start,
      ]),
    ),
  };
  return { success: true, value };
}

/**
 * One phase of the merged order: its name, and each role's least length of it,
 * seconds, in the roles' order, 0 for a role that does not name it.
 */
interface IPhaseNeed {
  name: string;
  least: number[];
}
