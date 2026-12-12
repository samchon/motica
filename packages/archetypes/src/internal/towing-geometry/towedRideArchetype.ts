import { AutoMovieEngineMotionTrajectory } from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import type { IArchetypeTowingFront } from "./IArchetypeTowingFront";
import type { IArchetypeTowingPrepared } from "./IArchetypeTowingPrepared";
import type { IArchetypeTowedLineTail } from "./IArchetypeTowedLineTail";
import type { ITowedRideModel } from "./ITowedRideModel";
import { checkSteeringArchetypeTowing } from "./checkSteeringArchetypeTowing";
import { prepareArchetypeTowing } from "./prepareArchetypeTowing";
import { prepareArchetypeOperation } from "../seeded-parameters/prepareArchetypeOperation";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A trailer towed by a leader: the trailer's coupling held on the leader's
 * hitch at every second, and its axle following as a single-axle trailer does,
 * its heading lagging into the turns.
 */
export function towedRideArchetype<
  LeaderId extends string,
  LeaderDimension extends string,
  Id extends string,
  Dimension extends string,
>(
  leader: AutoMovieArchetypeRide.IRide<LeaderId, LeaderDimension>,
  hitch: LeaderId,
  trailer: AutoMovieArchetype<Id, Dimension>,
  coupling: Id,
  options: AutoMovieArchetypeRide.ITowedOptions<Id, Dimension> = {},
): IAutoMovieResult<AutoMovieArchetypeRide.ITowedWithLeader<LeaderId, LeaderDimension, Id, Dimension>, IAutoMovieArchetypeError, AutoMovieArchetypeRide.ITowedWithLeader<LeaderId, LeaderDimension, Id, Dimension> | null> {
  type IPreparedTow = AutoMovieArchetypeRide.ITowedWithLeader<LeaderId, LeaderDimension, Id, Dimension>;
  const prepared: AutoMovieArchetype.IAdmission<IArchetypeTowingPrepared<Id>> = prepareArchetypeTowing(
    trailer,
    coupling,
    options,
  );
  if (!prepared.success) return prepared;
  const geometry: IArchetypeTowingPrepared<Id> = prepared.value;
  const front: IArchetypeTowingFront<Id> | null = geometry.front;
  // The hitch is one contact of the leader, read by itself on every route.
  function hitchAt(t: number): IAutoMovieVector3 {
    return leader.frame(hitch, t).translation;
  }
  function groundAt(t: number): number {
    return leader.plan.at(t).placement.translation.y;
  }
  const end: number = Math.max(leader.duration, 1e-3);
  const initial: AutoMovieArchetypeRide.ISample<LeaderId, LeaderDimension> = leader.at(0);
  const start: IAutoMovieVector3 = AutoMovieArchetypeFrame.axis(
    initial.placement,
    "z",
  );
  const yaw: number = Math.atan2(start.x, start.z);

  // The headings, radians about +Y: the first link's turning toward the hitch at its sideways speed over its reach; a second link's toward the pivot at the pivot's sideways speed over the body's length.
  const integrated: IAutoMovieResult<
    IAutoMovieIntegrateMotionTrajectory.ITrajectory,
    IAutoMovieArchetypeError,
    IAutoMovieIntegrateMotionTrajectory.ITrajectory | null
  > = AutoMovieEngineMotionTrajectory.integrateMotionTrajectory({
      rate: (
        t: number,
        x: readonly number[],
      ): AutoMovieArchetype.IAdmission<IAutoMovieIntegrateMotionTrajectory.IRate> => {
        const lesson: AutoMovieArchetype.IAdmission<ReturnType<typeof rate>> =
          prepareArchetypeOperation((): ReturnType<typeof rate> => rate(t, x));
        const result: ReturnType<typeof rate> = lesson.success ? lesson.value : lesson;
        if (result.success) return result;
        return { ...result, errors: result.errors.map((error: IAutoMovieArchetypeError): IAutoMovieArchetypeError => ({
          ...error, location: { filmTime: t, ...error.location },
        })) };
      },
      x0: front === null ? [yaw] : [yaw, yaw],
      start: 0,
      end,
    });
  let heading: IAutoMovieIntegrateMotionTrajectory.ITrajectory;
  if (integrated.success) heading = integrated.value;
  else {
    if (integrated.value === null)
      return {
        ...integrated, value: null,
        warnings: [...(prepared.warnings ?? []), ...(integrated.warnings ?? [])],
      };
    heading = integrated.value;
  }
  const steering: ReturnType<typeof checkSteeringArchetypeTowing> = checkSteeringArchetypeTowing(trailer, front, heading);
  const warnings: IAutoMovieArchetypeError[] = [
    ...(prepared.warnings ?? []), ...(integrated.warnings ?? []), ...(steering.warnings ?? []),
  ];
  const errors: IAutoMovieArchetypeError[] = [
    ...(!integrated.success ? integrated.errors : []),
    ...(!steering.success ? steering.errors : []),
  ];
  if (!steering.success && steering.value === null)
    return { success: false, value: null, errors, warnings };
  const duration: number = Math.min(heading.end, leader.duration, steering.value ?? heading.end);

  function rate(t: number, x: readonly number[]): AutoMovieArchetype.IAdmission<IAutoMovieIntegrateMotionTrajectory.IRate> {
        const ahead: IAutoMovieVector3 = hitchAt(t + 5e-4);
        const behind: IAutoMovieVector3 = hitchAt(t - 5e-4);
        const vx: number = (ahead.x - behind.x) / 1e-3;
        const vz: number = (ahead.z - behind.z) / 1e-3;
        const theta: number = x[0]!;
        const centre: IAutoMovieVector3 = hitchAt(t);
        const ground: ReturnType<typeof solveGround> = solveGround(centre, theta, t);
        if (!ground.success) return ground;
        const supported: ReturnType<typeof geometry.height> = geometry.height(centre.y, ground.value);
        if (!supported.success) return { ...supported, warnings: ground.warnings };
        const reach: number = supported.value.reach;
        const rate: number =
          (vx * Math.cos(theta) - vz * Math.sin(theta)) / reach;
        if (front === null) return { ...ground, value: { dx: [rate] } };
        const forward: ReturnType<typeof geometry.height> = geometry.height(ahead.y, groundAt(t + 5e-4));
        if (!forward.success) return { ...forward, warnings: ground.warnings };
        const backward: ReturnType<typeof geometry.height> = geometry.height(behind.y, groundAt(t - 5e-4));
        if (!backward.success) return { ...backward, warnings: ground.warnings };
        const reachRate: number = (forward.value.reach - backward.value.reach) / 1e-3;
        const px: number =
          vx - reachRate * Math.sin(theta) - reach * rate * Math.cos(theta);
        const pz: number =
          vz - reachRate * Math.cos(theta) + reach * rate * Math.sin(theta);
        const phi: number = x[1]!;
        return {
          ...ground,
          value: { dx: [
            rate,
            (px * Math.cos(phi) - pz * Math.sin(phi)) / geometry.body,
          ] },
        };
  }
  function solveGround(point: IAutoMovieVector3, theta: number, t: number): AutoMovieArchetype.IAdmission<number> {
    const read: AutoMovieArchetype.IAdmission<ReturnType<typeof geometry.ground>> =
      prepareArchetypeOperation((): ReturnType<typeof geometry.ground> => geometry.ground(point, theta, groundAt(t)));
    const result: ReturnType<typeof geometry.ground> = read.success ? read.value : read;
    return result.success ? result : { ...result, errors: result.errors.map((error: IAutoMovieArchetypeError): IAutoMovieArchetypeError => ({
      ...error, location: { point, ...error.location, filmTime: t },
    })) };
  }

  const lines: Map<string, AutoMovieArchetypeRide.ILine> = new Map<string, AutoMovieArchetypeRide.ILine>();
  for (const [index, line] of (options.lines ?? []).entries()) {
    if (line.points.length < 2) {
      errors.push(...refusedArchetypeConstruction([createArchetypeError({
        kind: "parameter",
        archetype: trailer.archetype,
        axis: line.id,
        path: `lines[${index}].points`,
        value: line.points.length,
        feasible: { kind: "range", minimum: 2, maximum: null, unit: "" },
        reason: `the line ${line.id} has ${line.points.length} points`,
        fix: "give the line its two ends at least",
      })]).errors);
      continue;
    }
    if (lines.has(line.id)) continue;
    const before: number = errors.length;
    for (const [place, point] of line.points.entries()) {
      if (point.type === "held") continue;
      const model: ITowedRideModel = point.type === "leader" ? initial.archetype : trailer;
      const end: AutoMovieArchetypeSpan.IEnd = point.type === "leader" ? point.leader : point.trailer;
      const located: ReturnType<typeof AutoMovieArchetypeSpan.locate> =
        AutoMovieArchetypeSpan.locate(model.archetype, end, model.parts, model.affordances);
      warnings.push(...(located.warnings ?? []));
      if (!located.success)
        for (const error of located.errors)
          errors.push({
            ...error,
            path: `$input.lines[${index}].points[${place}].${point.type}.${end.type}`,
          });
    }
    if (before === errors.length) lines.set(line.id, line);
  }
  const displayedLines: readonly AutoMovieArchetypeRide.ILine[] | undefined =
    options.lines === undefined ? undefined : Array.from(lines.values());

  /**
   * The span owner resolves the posed endpoint before world placement.
   */
  function world(
    model: Readonly<ITowedRideModel>,
    where: IAutoMovieTransform,
    end: AutoMovieArchetypeSpan.IEnd,
  ): AutoMovieArchetype.IAdmission<IAutoMovieVector3> {
    const located: ReturnType<typeof AutoMovieArchetypeSpan.locate> =
      AutoMovieArchetypeSpan.locate(model.archetype, end, model.parts, model.affordances);
    return located.success
      ? { ...located, value: AutoMovieArchetypeFrame.point(where, located.value) }
      : located;
  }
  /**
   * Solve the current support once. Only a demanded frame or line lays its
   * geometry.
   */
  function read(
    seconds: number,
  ): AutoMovieArchetypeRide.ITowedSample<Id> & {
    leader: AutoMovieArchetypeRide.ISample<LeaderId, LeaderDimension>;
    full(): AutoMovieArchetypeRide.ISample<Id, Dimension>;
  } {
    const t: number = Math.min(seconds, duration);
    const reading: AutoMovieArchetypeRide.IReading<LeaderId, LeaderDimension> | undefined = leader.read?.(
      t,
    );
    const sample: AutoMovieArchetypeRide.ISample<LeaderId, LeaderDimension> = reading?.sample ?? leader.at(t);
    const state: readonly number[] = heading.at(t).x;
    const theta: number = state[0]!;
    const phi: number = front === null ? theta : state[1]!;
    const posed: AutoMovieArchetype<Id, Dimension> =
      options.pose?.(sample.trajectory) ?? trailer;
    const hitchSample: AutoMovieArchetype.IAdmission<IAutoMovieVector3> =
      prepareArchetypeOperation((): IAutoMovieVector3 =>
        reading === undefined ? hitchAt(t) : reading.frame(hitch).translation,
      );
    if (!hitchSample.success)
      return heldBefore({
        ...hitchSample,
        errors: hitchSample.errors.map((error: IAutoMovieArchetypeError): IAutoMovieArchetypeError => ({
          ...error,
          location: { point: sample.placement.translation, filmTime: t, ...error.location },
        })),
      });
    const point: IAutoMovieVector3 = hitchSample.value;
    const ground: ReturnType<typeof solveGround> = solveGround(point, theta, t);
    const placementResult: ReturnType<typeof geometry.pose> = ground.success ? geometry.pose(point, ground.value, theta, phi) : ground;
    if (!placementResult.success) {
      return heldBefore({
        ...placementResult,
        errors: placementResult.errors.map((error: IAutoMovieArchetypeError): IAutoMovieArchetypeError => ({
          ...error, location: { point, filmTime: t, ...error.location },
        })),
        warnings: ground === placementResult ? ground.warnings : [
          ...(ground.warnings ?? []), ...(placementResult.warnings ?? []),
        ],
      });
    }
    const solved: typeof placementResult.value = placementResult.value;
    const placement: IAutoMovieTransform = solved.placement;
    const posedArticulation: ReturnType<typeof posed.articulate> | undefined =
      Object.keys(solved.travels).length === 0
        ? undefined
        : posed.articulate({ ...posed.state, ...solved.travels });
    const steered: AutoMovieArchetype<Id, Dimension> = posedArticulation?.value ?? posed;
    const contact: ReturnType<typeof steered.affordanceResult> = steered.affordanceResult(coupling);
    const warnings: IAutoMovieArchetypeError[] = [
      ...(ground.warnings ?? []), ...(placementResult.warnings ?? []),
      ...(posedArticulation?.warnings ?? []), ...(contact.warnings ?? []),
    ];
    if (!contact.success)
      return heldBefore({
        success: false, value: null, warnings,
        errors: [
          ...(posedArticulation?.success === false ? posedArticulation.errors : []),
          ...contact.errors.map((error: IAutoMovieArchetypeError): IAutoMovieArchetypeError => ({
            ...error, location: { point, filmTime: t, ...error.location },
          })),
        ],
      });
    const articulation: AutoMovieArchetypeRide.ISample<Id, Dimension>["articulation"] = posedArticulation?.success === false
      ? { ...posedArticulation, warnings }
      : warnings.length === 0 ? undefined : { success: true as const, value: steered, warnings };
    const local: IAutoMovieVector3 =
      contact.value.frame.translation;
    const achieved: IAutoMovieVector3 = AutoMovieArchetypeFrame.point(
      placement,
      local,
    );
    const scale: number = Math.max(
      ...[point, local, placement.translation].flatMap(
        (p: IAutoMovieVector3): number[] => [
          Math.abs(p.x),
          Math.abs(p.y),
          Math.abs(p.z),
        ],
      ),
    );
    const error: number = Math.hypot(
      achieved.x - point.x,
      achieved.y - point.y,
      achieved.z - point.z,
    );
    if (error > 64 * Number.EPSILON * scale) {
      const couplingFailure: ReturnType<typeof refusedArchetypeConstruction> = refusedArchetypeConstruction([
        createArchetypeError({
            kind: "parameter",
            archetype: trailer.archetype,
            axis: "coupling",
            value: achieved,
            feasible: null,
            reason: "The posed source coupling does not close on its declared supported geometry",
            fix: "Keep the source coupling on its declared axle/drawbar and preserve those frames in pose.",
            location: { point: achieved, filmTime: t },
        }),
      ]);
      return heldBefore({
        ...couplingFailure,
        errors: [...(posedArticulation?.success === false ? posedArticulation.errors : []), ...couplingFailure.errors],
        warnings,
      });
    }
    function pointAt(part: AutoMovieArchetypeRide.ILinePoint): AutoMovieArchetype.IAdmission<IAutoMovieVector3> {
      if (part.type === "leader")
        return world(sample.archetype, sample.placement, part.leader);
      if (part.type === "trailer")
        return world(steered, placement, part.trailer);
      return { success: true, value: { ...part.held(t) } };
    }
    return {
      leader: sample,
      placement,
      frame: (id: Id): IAutoMovieTransform =>
        AutoMovieArchetypeFrame.compose(
          placement,
          steered.affordance(id).frame,
        ),
      tail: (id: string): ReturnType<AutoMovieArchetypeRide.ITowedSample<Id>["tail"]> => {
        const line: AutoMovieArchetypeRide.ILine | undefined = lines.get(id);
        if (line === undefined) return { success: true, value: undefined };
        const from: ReturnType<typeof pointAt> = pointAt(line.points.at(-2)!);
        const to: ReturnType<typeof pointAt> = pointAt(line.points.at(-1)!);
        const advice: IAutoMovieArchetypeError[] = [
          ...warnings, ...(from.warnings ?? []), ...(to.warnings ?? []),
        ];
        const failures: IAutoMovieArchetypeError[] = [
          ...(articulation?.success === false ? articulation.errors : []),
        ];
        for (const endpoint of [from, to])
          if (!endpoint.success)
            for (const error of endpoint.errors)
              failures.push({ ...error, location: { filmTime: t, ...error.location } });
        if (!from.success || !to.success)
          return { success: false, value: null, errors: failures, warnings: advice };
        const value: IArchetypeTowedLineTail = { from: from.value, to: to.value };
        return failures.length === 0
          ? { success: true, value, warnings: advice }
          : { success: false, value, errors: failures, warnings: advice };
      },
      full: (): AutoMovieArchetypeRide.ISample<Id, Dimension> => {
        const value: AutoMovieArchetypeRide.ISample<Id, Dimension> = {
          archetype: steered,
          placement,
          trajectory: { ...sample.trajectory, placement },
          ...(articulation === undefined ? {} : { articulation }),
        };
        if (displayedLines === undefined) return value;
        const laid: AutoMovieArchetypeRide.ILineState[] = [];
        const failures: IAutoMovieArchetypeError[] = [];
        const advice: IAutoMovieArchetypeError[] = [];
        for (const line of displayedLines) {
          const points: IAutoMovieVector3[] = [];
          for (const point of line.points) {
            const result: ReturnType<typeof pointAt> = pointAt(point);
            advice.push(...(result.warnings ?? []));
            if (result.success) points.push(result.value);
            else for (const error of result.errors)
              failures.push({ ...error, location: { filmTime: t, ...error.location } });
          }
          if (points.length === line.points.length)
            laid.push({ id: line.id, radius: line.radius, points });
        }
        if (failures.length === 0 && advice.length === 0) return { ...value, lines: laid };
        const findings: IAutoMovieArchetypeError[] = [...warnings, ...advice];
        return {
          ...value,
          lines: laid,
          articulation: failures.length !== 0 || articulation?.success === false
            ? {
                success: false,
                value: articulation === undefined ? steered : articulation.value,
                errors: [...(articulation?.success === false ? articulation.errors : []), ...failures],
                warnings: findings,
              }
            : { success: true, value: steered, warnings: findings },
        };
      },
    };

    function heldBefore(refusal: IAutoMovieResult.IFailure<null, IAutoMovieArchetypeError>): ReturnType<typeof read> {
      const previous: number | undefined = heading.interval?.(t).start;
      if (previous === undefined || previous >= t) return {
        leader: sample,
        placement: sample.placement,
        frame: (id: Id): IAutoMovieTransform => AutoMovieArchetypeFrame.compose(sample.placement, posed.affordance(id).frame),
        tail: (id: string): ReturnType<AutoMovieArchetypeRide.ITowedSample<Id>["tail"]> =>
          lines.has(id) ? refusal : { success: true, value: undefined },
        full: () => ({ archetype: posed, placement: sample.placement, trajectory: sample.trajectory, articulation: refusal }),
      };
      const held: ReturnType<typeof read> = read(previous);
      return {
        ...held,
        leader: sample,
        tail: (id: string): ReturnType<AutoMovieArchetypeRide.ITowedSample<Id>["tail"]> =>
          lines.has(id) ? refusal : { success: true, value: undefined },
        full: () => {
          const { lines: _lines, articulation: earlier, ...value } = held.full();
          return {
            ...value,
            trajectory: sample.trajectory,
            articulation: {
              ...refusal,
              value: earlier?.success === false ? earlier.value : value.archetype,
              errors: [...(earlier?.success === false ? earlier.errors : []), ...refusal.errors],
              warnings: [...(earlier?.warnings ?? []), ...(refusal.warnings ?? [])],
            },
          };
        },
      };
    }
  }
  function at(t: number): AutoMovieArchetypeRide.ISample<Id, Dimension> {
    return read(t).full();
  }
  const value: IPreparedTow = {
    plan: leader.plan,
    duration,
    instants: duration === leader.duration ? leader.instants : leader.instants.filter(({ time }: (typeof leader.instants)[number]): boolean => time <= duration),
    at,
    readTow: (t: number): AutoMovieArchetypeRide.ITow<LeaderId, LeaderDimension, Id, Dimension> => {
      const sample: ReturnType<typeof read> = read(t);
      return { leader: sample.leader, trailer: sample.full() };
    },
    geometry: read,
    hasLine: (id: string): boolean => lines.has(id),
    // A contact's frame reads the solved support only; the lines are laid by `at` alone.
    frame: (id: Id, t: number): IAutoMovieTransform =>
      read(t).frame(id),
  };
  return errors.length === 0
    ? { success: true, value, warnings }
    : { success: false, value, errors, warnings };
}
