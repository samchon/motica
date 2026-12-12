import {
  AutoMovieEngineBuiltRoute,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionCrowd,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieErrorRange,
  IAutoMovieCrowdAgent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanObstacle,
  IAutoMovieMotionHumanTravelAvoidance,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { half as shoulderRadius } from "../gait-admission/human-crowd/half";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { WALK_ROOT_REFERENCE_HIP } from "../locomotion/WALK_ROOT_REFERENCE_HIP";
import { WALK_ROOT_SWAY } from "../locomotion/WALK_ROOT_SWAY";
import type { IWalkPath } from "../walk-footprints/IWalkPath";
import { prepareWalkPath } from "../walk-footprints/prepareWalkPath";
import type { IHumanTravelClearance } from "./IHumanTravelClearance";
import type { IHumanTravelDisplay } from "./IHumanTravelDisplay";
import type { IHumanTravelObstacle } from "./IHumanTravelObstacle";
import type { IPreparedHumanTravelAvoidance } from "./IPreparedHumanTravelAvoidance";
import { measureHumanTravelClearance } from "./measureHumanTravelClearance";
import { prepareHumanTravelDisc } from "./prepareHumanTravelDisc";
import { prepareHumanTravelSolid } from "./prepareHumanTravelSolid";

/**
 * Keep authored marks when their planned way is clear. Where it approaches
 * a moving peer or an obstacle, submit both passing sides to the engine's
 * single-agent ORCA steering with those trajectories as prescribed obstacles.
 * The gait places its ordinary footfalls on the better-clearance route.
 */
export function prepareHumanTravelAvoidance<P extends Omit<IAutoMovieMotionHumanWalkParams, "pace">>(
  context: IAutoMovieMotionHumanActionContext<P>,
  speed: number,
): IAutoMovieResult<IPreparedHumanTravelAvoidance<P> | undefined, IAutoMovieMotionError, null> {
  const { params, offset: start, entry, body }: IAutoMovieMotionHumanActionContext<P> = context;
  const avoid: IAutoMovieMotionHumanTravelAvoidance | undefined = params.avoid;
  if (avoid === undefined || speed <= 0) return { success: true, value: undefined };
  // Add a provisional passing margin of 12 cm beyond each shoulder.
  const margin: number = 0.12;
  const radius: number = avoid.clearance ?? shoulderRadius({ body }) + margin;
  const positiveRadius: IAutoMovieErrorRange = { kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "m" } as const;
  const personal: IAutoMovieResult<number, IAutoMovieMotionError, null> = admitHumanNumericRange("avoid.clearance", radius, positiveRadius);
  if (!personal.success) return personal;
  // The prepared pelvis oscillates to either side of the footstep centreline.
  // Reserve its maximum sway in a route proposed to clear an obstacle.
  const steeringRadius: number = radius + WALK_ROOT_SWAY * body.measure.hipHeight / WALK_ROOT_REFERENCE_HIP;
  const obstacles: IHumanTravelObstacle[] = [];
  for (const [i, obstacle] of (avoid.obstacles ?? []).entries()) {
    const size: IAutoMovieResult<number, IAutoMovieMotionError, null> = admitHumanNumericRange(`avoid.obstacles[${i}].radius`, obstacle.radius, positiveRadius);
    if (!size.success) return size;
    obstacles.push(prepareHumanTravelDisc(
      `obstacle ${i + 1}`, obstacle.radius, (): IAutoMovieVector3 => obstacle.at,
    ));
  }
  if (avoid.subjects !== undefined)
    for (const peer of context.prepareTravelPeers?.(avoid.subjects) ?? [])
      obstacles.push(prepareHumanTravelDisc(
        peer.subject,
        shoulderRadius(peer) + margin,
        (t: number): IAutoMovieVector3 => peer.root(t).position,
        peer.knots ?? [],
      ));
  for (const obstacle of context.obstacles())
    if (closed(obstacle)) obstacles.push(prepareHumanTravelSolid(obstacle));
  if (obstacles.length === 0) return { success: true, value: undefined };

  const feet = entry.feet;
  const from: IAutoMovieVector3 = {
    x: (feet.left.ankle.x + feet.right.ankle.x) / 2,
    y: 0,
    z: (feet.left.ankle.z + feet.right.ankle.z) / 2,
  };
  const goals: readonly IAutoMovieVector3[] = [...(params.via ?? []), params.to];
  const path: IWalkPath = prepareWalkPath([from, ...goals]);
  if (path.length === 0) return { success: true, value: undefined };
  const step: number = 1 / 60;
  const value: IPreparedHumanTravelAvoidance<P> = {
    select<Plan, Fallback = null>(
      prepare: (route: IAutoMovieMotionHumanActionContext<P>) => IAutoMovieResult<Plan, IAutoMovieMotionError, Fallback>,
      read: (plan: Plan) => IHumanTravelDisplay,
    ): IAutoMovieResult<Plan, IAutoMovieMotionError, Plan | Fallback> {
      let best: IShownTravelPlan<Plan> | undefined;
      let witness: IHumanTravelClearance;
      const nominal: IAutoMovieResult<Plan, IAutoMovieMotionError, Fallback> = prepare(context);
      if (nominal.success) {
        const measured: ReturnType<typeof measure> = measure(read(nominal.value));
        if (!measured.success) return { ...measured, value: nominal.value };
        const shown: IHumanTravelClearance | undefined = measured.value;
        if (shown === undefined || shown.gap >= 0) return nominal;
        best = { result: nominal, shown };
        witness = shown;
      } else {
        if (nominal.errors[0]?.axis !== "path") return nominal;
        const measured: ReturnType<typeof clearance> = clearance(path);
        if (!measured.success) return nominal;
        const collision: IHumanTravelClearance | undefined = measured.value;
        if (collision === undefined || collision.gap >= 0) return nominal;
        witness = collision;
      }
      for (const via of detours(witness)) {
        const route: IAutoMovieMotionHumanActionContext<P> = {
          ...context, params: { ...params, via },
        };
        const result: IAutoMovieResult<Plan, IAutoMovieMotionError, Fallback> = prepare(route);
        if (!result.success) continue;
        const measured: ReturnType<typeof measure> = measure(read(result.value));
        if (!measured.success) continue;
        const shown: IHumanTravelClearance | undefined = measured.value;
        if (shown === undefined || shown.gap >= 0) return result;
        if (best === undefined || shown.gap > best.shown.gap)
          best = { result, shown };
      }
      if (best === undefined) return nominal;
      return {
        ...best.result,
        warnings: [...(best.result.warnings ?? []), warning(best.shown)],
      };
    },
  };
  return { success: true, value };

  function detours(witness: IHumanTravelClearance): IAutoMovieVector3[][] {
    const obstacle: IHumanTravelObstacle = witness.obstacle;
    const center: IAutoMovieVector3 = obstacle.center(witness.time);
    const travel: number = path.nearest(witness.point);
    const room: number = steeringRadius + obstacle.radius;
    const heading: number = path.prepareHeading(room)(travel) * Math.PI / 180;
    const asideX: number = Math.cos(heading) * room;
    const asideZ: number = -Math.sin(heading) * room;
    // Use each authored occurrence's arc length. A prior visit to the same
    // coordinates can belong to an earlier section of the route.
    const after: number = path.knots.findIndex((length, index): boolean => index > 0 && length >= travel);
    const slot: number = after === -1 ? goals.length - 1 : after - 1;
    const finish: number = start + (path.length + 2 * room) / speed + AutoMovieEngineMotionCrowd.HORIZON;
    const count: number = Math.ceil((finish - start) / step);
    if (!Number.isSafeInteger(count)) return [];
    const steering: readonly IAutoMovieCrowdAgent.IObstacle[] =
      obstacles.map((known): IAutoMovieCrowdAgent.IObstacle => known.obstacle);
    const candidates: ITravelDetour[] = [];
    for (const side of [-1, 1] as const) {
      const guide: IAutoMovieVector3 = {
        x: center.x + side * asideX, y: 0, z: center.z + side * asideZ,
      };
      const agent: IAutoMovieCrowdAgent = {
        at: from,
        goal: [...goals.slice(0, slot), guide, ...goals.slice(slot)],
        radius: steeringRadius,
        speed,
        start,
      };
      const [steered] = AutoMovieEngineMotionCrowd.steer({ agents: [agent], obstacles: steering, start, end: finish, step }).trajectories;
      const traced: IAutoMovieVector3[] = [from];
      for (let i: number = 1; i <= count; ++i) {
        const point: IAutoMovieVector3 = steered!.at(Math.min(finish, start + i * step)).position;
        if (floorDistance(point, traced.at(-1)!) > AutoMovieEngineFilmTolerance.RIGID)
          traced.push(point);
      }
      if (floorDistance(traced.at(-1)!, params.to) <= AutoMovieEngineFilmTolerance.RIGID)
        traced[traced.length - 1] = { ...params.to, y: 0 };
      else traced.push({ ...params.to, y: 0 });
      const marks: IAutoMovieVector3[] = AutoMovieEngineBuiltRoute.simplify(
        traced,
        AutoMovieEngineFilmTolerance.RIGID,
        staticShortcut,
      ).slice(1, -1);
      for (const via of [marks, ...(marks.length < traced.length - 2 ? [traced.slice(1, -1)] : [])]) {
        const routed: IWalkPath = prepareWalkPath([from, ...via, params.to]);
        const measured: ReturnType<typeof clearance> = clearance(routed);
        if (measured.success && measured.value !== undefined) candidates.push({ via, gap: measured.value.gap });
      }
    }
    return candidates.sort((a, b): number => b.gap - a.gap)
      .map(({ via }): IAutoMovieVector3[] => via);
  }

  function measure({ read, end, knots }: IHumanTravelDisplay): ReturnType<typeof measureHumanTravelClearance> {
    return measureHumanTravelClearance(
      (t: number): IAutoMovieVector3 => ({ ...read(t - start), y: 0 }),
      start, start + end, step, obstacles, radius,
      knots.map((time: number): number => time + start),
    );
  }

  function warning(shown: IHumanTravelClearance): IAutoMovieMotionError {
    return toHumanMotionError({
      kind: "reach",
      axis: "avoid.clearance",
      value: shown.gap,
      reason: `the displayed route needs ${(-shown.gap).toFixed(2)} m more clearance from ${shown.obstacle.subject} near ${shown.time.toFixed(2)} s`,
      fix: "give the paths more room, stagger their starts, or request a smaller personal radius",
    }, shown.time, shown.point, "warning");
  }

  function clearance(route: IWalkPath): ReturnType<typeof measureHumanTravelClearance> {
    return measureHumanTravelClearance(
      (t: number): IAutoMovieVector3 => route.at((t - start) * speed),
      start, start + route.length / speed, step, obstacles, radius,
      route.knots.map((length: number): number => start + length / speed),
    );
  }

  function staticShortcut(a: IAutoMovieVector3, b: IAutoMovieVector3): boolean {
    return obstacles.every((barrier: IHumanTravelObstacle): boolean => {
      if (barrier.knots !== undefined) return true;
      const share: number = barrier.closest(a, b, start, start);
      const point: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(a, b)(share);
      return barrier.distance(point, start) >= steeringRadius;
    });
  }

  function closed(obstacle: IAutoMovieMotionHumanObstacle): boolean {
    // Existing aperture admission continues to own the passages through
    // authored openings. Use the solid footprint for a closed wall only.
    return obstacle.bottom < body.measure.stature && obstacle.top > 0 &&
      obstacle.footprint.length >= 3 && obstacle.motion === undefined &&
      (obstacle.apertures?.length ?? 0) === 0;
  }
}

function floorDistance(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** A prepared travel plan with its measured displayed clearance. */
interface IShownTravelPlan<Plan> {
  result: IAutoMovieResult.ISuccess<Plan, IAutoMovieMotionError>;
  shown: IHumanTravelClearance;
}

/** A detour's waypoints and measured gap. */
interface ITravelDetour {
  via: IAutoMovieVector3[];
  gap: number;
}
