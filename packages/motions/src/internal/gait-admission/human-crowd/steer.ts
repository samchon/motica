import {
  AutoMovieEngineMotionCrowd,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieCrowdAgent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanCrowd,
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieMotionHumanFormation,
  IAutoMovieMotionHumanFormationTrajectory,
  IAutoMovieMotionHumanObstacle,
  IAutoMovieResult,
  IAutoMovieSteerCrowd,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_ATTRIBUTE_EFFECT_READERS } from "../../ensemble/HUMAN_ATTRIBUTE_EFFECT_READERS";
import { sampleCrowdTrajectories } from "../sampleCrowdTrajectories";
import type { ICrowdPlacement } from "./ICrowdPlacement";
import { STEP as HUMAN_CROWD_STEP } from "./STEP";
import { groupMembers } from "./groupMembers";
import { prepareCrowdPlacement } from "./prepareCrowdPlacement";
import { prepareDesired as humanCrowdPrepareDesired } from "./prepareDesired";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/*
 * A crowd that keeps no formation, steered: each member (or each walking group,
 * as one agent) heads for its goals at its own drawn speed and avoids the
 * others and the obstacles, by one plan-time pass of the engine's
 * `AutoMovieEngineMotionCrowd`. The pass gives each member a trajectory; the member's own
 * walk or run then keeps station on it (`walkStation`), so its feet are still
 * whole steps.
 *
 * A member's agent is a disc of its shoulders' half breadth (the shoulder
 * joint's half width plus the upper arm's radius) at its desired speed: its
 * gait's speed at its leg length by dynamic similarity (the walk's normal
 * Froude number, or the run's), scaled by a normal draw with the coefficient of
 * variation of pedestrians' desired speeds, 0.26 over 1.34 m/s (Helbing and
 * Molnar 1995), by fatigue, and in flight by morale
 * (`HUMAN_ATTRIBUTE_EFFECTS`). Its start is the cue plus its latency
 * (`HumanResponse`), and in flight its herding share is morale's. Every draw is
 * keyed by the member; adding a member changes the others' trajectories (they avoid
 * it) but never their draws.
 */

/**
 * Plan crowd routes and sample leaders together on the 24 Hz grid.
 *
 * A positive integer stride selects output samples after contact admission.
 * A group's steering disc encloses all of its members' shoulder discs.
 */
export function steer(
  ensemble: IAutoMovieMotionHumanEnsemble.IEnsemble,
  request: IAutoMovieMotionHumanCrowd.IRequest,
  sampleStride: number = 1,
): IAutoMovieResult<IAutoMovieMotionHumanCrowd.IResult, IAutoMovieMotionError, IAutoMovieMotionHumanCrowd.IResult | null> {
  const members: readonly IAutoMovieMotionHumanEnsemble.IMember[] =
    ensemble.members;
  const assigned = groupMembers(members, request.groups ?? [], request.start);
  if (!assigned.success) return { ...assigned, value: null };
  const groups = assigned.value;

  const desire: ReturnType<typeof humanCrowdPrepareDesired> = humanCrowdPrepareDesired(
    ensemble,
    request,
  );
  const { herding } = HUMAN_ATTRIBUTE_EFFECT_READERS;

  // One agent per lone member and per group, led by its first member.
  const leaders: IAutoMovieMotionHumanEnsemble.IMember[] = members.filter(
    (m: IAutoMovieMotionHumanEnsemble.IMember): boolean =>
      (groups.get(m.index)?.[0]?.index ?? m.index) === m.index,
  );
  const placement: ICrowdPlacement[] = [];
  for (const leader of leaders) {
    const placed: ReturnType<typeof prepareCrowdPlacement> = prepareCrowdPlacement(
      groups.get(leader.index) ?? [leader],
      request.start,
    );
    if (!placed.success) return placed;
    placement.push(placed.value);
  }
  const agents: IAutoMovieCrowdAgent[] = leaders.map(
    (m: IAutoMovieMotionHumanEnsemble.IMember, i: number): IAutoMovieCrowdAgent => {
      const { at, radius }: ICrowdPlacement = placement[i]!;
      const goal: ReturnType<IAutoMovieMotionHumanCrowd.IRequest["goals"]> = request.goals(m);
      const shift: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(at, m.place.at);
      const { speed, delay }: IAutoMovieMotionHumanCrowd.IDesired = desire(m);
      return {
        at,
        goal: "x" in goal
          ? AutoMovieEngineVector3.add(goal, shift)
          : goal.map((point: IAutoMovieVector3): IAutoMovieVector3 =>
              AutoMovieEngineVector3.add(point, shift),
            ),
        radius,
        speed,
        start: request.start + delay,
        ...(request.flight === true
          ? { herding: herding(m.attributes.morale, 1) }
          : {}),
      };
    },
  );
  const obstacles: IAutoMovieCrowdAgent.IObstacle[] = (
    request.obstacles ?? []
  ).map(
    (o: IAutoMovieMotionHumanObstacle): IAutoMovieCrowdAgent.IObstacle => ({
      footprint: o.footprint,
      ...(o.motion === undefined ? {} : { motion: o.motion }),
    }),
  );
  const pass: IAutoMovieSteerCrowd.IResult = AutoMovieEngineMotionCrowd.steer({
    agents,
    obstacles,
    start: Math.min(request.start, request.end - 1e-3),
    end: request.end,
    ...(request.panic === undefined ? {} : { panic: request.panic }),
  });
  const errors = pass.contacts.map((contact) => {
      const performer: string = leaders[contact.agent]!.subject;
      const other: string = contact.other.kind === "agent"
        ? leaders[contact.other.index]!.subject
        : request.obstacles![contact.other.index]!.subject;
      return toHumanMotionError({
          kind: "participant",
          performer,
          axis: "crowd",
          value: other,
          reason: `${performer} and ${other} overlap by ${(contact.depth * 1000).toFixed(0)} mm from ${contact.time.toFixed(3)} s at consecutive steering knots`,
          fix: "thin the crowd, widen the way, or start the members apart",
        }, contact.time, pass.trajectories[contact.agent]!.at(contact.time).position);
  });
  const prefixEnd = pass.overlapPrefixEnd;
  if (errors.length !== 0 && (prefixEnd === null || prefixEnd === undefined || prefixEnd <= request.start))
    return { success: false, value: null, errors };
  const end = prefixEnd ?? request.end;

  const samples: IAutoMovieMotionHumanFormation.ISample[][] = sampleCrowdTrajectories(
    pass.trajectories,
    { start: request.start, end },
    HUMAN_CROWD_STEP,
    sampleStride,
  );
  if (errors.length > 0)
    for (const [i, path] of samples.entries()) {
      if (path.at(-1)?.time === end) continue;
      const { x, z } = pass.trajectories[i]!.at(end).position;
      path.push({ time: end, x, y: 0, z });
    }
  // The agent of each member, by its index: its own, or its group leader's.
  const byLeader: (number | undefined)[] = new Array<number | undefined>(
    members.length,
  ).fill(undefined);
  for (const [a, m] of leaders.entries()) byLeader[m.index] = a;
  const value: IAutoMovieMotionHumanCrowd.IResult = {
    trajectories: members.map(
      (member: IAutoMovieMotionHumanEnsemble.IMember): IAutoMovieMotionHumanCrowd.ITrajectory => {
        const agent: number = byLeader[groups.get(member.index)?.[0]?.index ?? member.index]!;
        const origin: IAutoMovieVector3 = placement[agent]!.at;
        const dx: number = member.place.at.x - origin.x;
        const dz: number = member.place.at.z - origin.z;
        const frame: IAutoMovieMotionHumanFormationTrajectory = {
          kind: "trajectory",
          samples: groups.has(member.index)
            ? samples[agent]!.map(
                ({ time, x, y, z }): IAutoMovieMotionHumanFormation.ISample => ({
                  time,
                  x: x + dx,
                  y,
                  z: z + dz,
                }),
              )
            : samples[agent]!,
        };
        const arrival = pass.trajectories[agent]!.arrival;
        return { frame, arrival: arrival === null || arrival > end ? null : arrival };
      },
    ),
  };
  return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
}
