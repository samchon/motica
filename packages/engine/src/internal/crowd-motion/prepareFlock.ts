import type {
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineMath as M } from "../../math/AutoMovieEngineMath";
import { AutoMovieEngineQuaternion as Q } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 as V } from "../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionCrowd as Crowd } from "../../motion/AutoMovieEngineMotionCrowd";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { AutoMovieEngineRandom } from "../../random/AutoMovieEngineRandom";

/** Advance all headings from the previous population before moving any animal. */
export function prepareFlock(
  props: Crowd.IFlock,
):
  | IAutoMovieResult.ISuccess<Crowd.IFlockPlan, never>
  | IKernelRefusal<Crowd.FlockRefusal> {
  const { start, end, speed, turn, repulsion, orientation, attraction } = props;
  const step = props.step ?? 0.1;
  function refuse(
    type: Crowd.FlockRefusal,
    axis: string,
    value: number,
    minimum: number,
    unit: string,
    fix: string,
  ): IKernelRefusal<Crowd.FlockRefusal> {
    return {
      success: false,
      type,
      axis,
      value,
      feasible: { type: "range", minimum, maximum: null, unit },
      fix,
    };
  }
  if (!props.agents.length)
    return refuse(
      "agents",
      "agents",
      0,
      1,
      "agents",
      "Supply at least one agent.",
    );
  if (repulsion < 0)
    return refuse(
      "zones",
      "repulsion",
      repulsion,
      0,
      "m",
      "Use a nonnegative radius.",
    );
  if (orientation < repulsion)
    return refuse(
      "zones",
      "orientation",
      orientation,
      repulsion,
      "m",
      "Extend the orientation radius.",
    );
  if (attraction < orientation)
    return refuse(
      "zones",
      "attraction",
      attraction,
      orientation,
      "m",
      "Extend the attraction radius.",
    );
  if (speed <= 0)
    return refuse(
      "speed",
      "speed",
      speed,
      Number.MIN_VALUE,
      "m/s",
      "Use a positive speed.",
    );
  if (turn <= 0)
    return refuse(
      "speed",
      "turn",
      turn,
      Number.MIN_VALUE,
      "deg/s",
      "Use a positive turn rate.",
    );
  if (end <= start)
    return refuse(
      "seconds",
      "end",
      end,
      M.adjacentFloat64(start, true),
      "s",
      "End after the start.",
    );
  if (step <= 0)
    return refuse(
      "seconds",
      "step",
      step,
      Number.MIN_VALUE,
      "s",
      "Use a positive time step.",
    );

  const count = Math.ceil((end - start) / step);
  const visibility = Math.cos(M.radians(props.vision / 2)) - 1e-14;
  const turnRate = M.radians(turn);
  const sigma = M.radians(props.noise);
  const lead = props.lead ?? 0.5;
  const floor = props.floor ?? -Infinity;
  const ceiling = props.ceiling ?? Infinity;
  const random = AutoMovieEngineRandom.createRandom(
    AutoMovieEngineRandom.deriveSeed(props.seed, "flock"),
  );
  let points = props.agents.map((agent) => V.copy(agent.at));
  let headings = props.agents.map((agent) => V.normalize(agent.velocity));
  const zero: Vector = V.create();
  const influences: IFlockInfluence[] = points.map(() => ({
    away: undefined,
    aligned: undefined,
    toward: undefined,
  }));
  const tracks = points.map(() => new Array<ReturnType<typeof segment>>());
  const measures: { polarization: number; milling: number }[] = [];
  const forward = V.create(0, 0, 1);
  const facing = M.prepareRotationBetween(forward);
  const rotations = headings.map(facing);
  const obstacles = (props.obstacles ?? []).map((o) => ({
    centre: o.centre,
    reach: o.radius + (o.fear ?? 0),
  }));
  function segment(
    point: Vector,
    next: Vector,
    first: IAutoMovieQuaternion,
    last: IAutoMovieQuaternion,
    dt: number,
  ) {
    const velocity = V.scale(V.subtract(next, point), 1 / dt);
    const rotate = Q.prepareSlerp(first, last);
    const delta = Q.multiply(last, Q.inverse(first));
    const axis = V.create(delta.x, delta.y, delta.z);
    const angle = 2 * Math.atan2(V.length(axis), Math.abs(delta.w));
    const angular = V.scale(
      V.normalize(axis),
      (delta.w < 0 ? -angle : angle) / dt,
    );
    return (u: number, held: boolean) => ({
      transform: {
        position: V.addScaled(point, velocity, dt * u),
        rotation: rotate(u),
      },
      velocity: held ? V.create() : V.copy(velocity),
      angularVelocity: held ? V.create() : V.copy(angular),
      acceleration: V.create(),
    });
  }
  // Couzin et al. (2002), doi:10.1006/jtbi.2002.3065, equations 1–5.
  for (let k = 0; k <= count; ++k) {
    const centre = V.mean(points);
    const moment = headings.map((h, i) =>
      V.cross(V.normalize(V.subtract(points[i]!, centre)), h),
    );
    measures.push({
      polarization: Math.min(1, V.length(V.mean(headings))),
      milling: Math.min(1, V.length(V.mean(moment))),
    });
    if (k === count) break;
    const elapsed = k * step;
    const t = start + elapsed;
    const dt = Math.min(step, end - start - elapsed);
    const turnLimit = turnRate * dt;
    const travel = speed * dt;
    let turnCosine: number | undefined;
    let turnSine: number | undefined;
    const goal = props.goal?.(t);
    const spheres = obstacles.map((o) => ({ at: o.centre(t), reach: o.reach }));
    accumulateFlockInfluences(
      points,
      headings,
      repulsion,
      orientation,
      attraction,
      visibility,
      influences,
      zero,
    );
    const nextHeadings = headings.map((heading, i) => {
      const at = points[i]!;
      const { aligned, toward, away: neighborRepulsion }: IFlockInfluence =
        influences[i]!;
      let away: Vector = neighborRepulsion ?? zero;
      let repelling: boolean = neighborRepulsion !== undefined;
      for (const obstacle of spheres) {
        const offset = V.subtract(at, obstacle.at);
        if (V.length(offset) < obstacle.reach) {
          away = V.add(away, V.normalize(offset));
          repelling = true;
        }
      }
      let desired = repelling
        ? away
        : V.add(
            aligned === undefined ? zero : V.add(aligned, heading),
            toward ?? zero,
          );
      if (V.length(desired) === 0) desired = heading;
      if (!repelling && goal && V.distance(goal, at) > 0)
        desired = V.addScaled(
          V.scale(V.normalize(desired), 1 - lead),
          V.normalize(V.subtract(goal, at)),
          lead,
        );
      let direction = V.length(desired) === 0 ? heading : V.normalize(desired);
      if (sigma > 0) {
        const draw = (k * headings.length + i) * 3;
        const angle =
          sigma *
          Math.sqrt(-2 * Math.log(1 - random.float(draw))) *
          Math.cos(2 * Math.PI * random.float(draw + 1));
        const bearing = 2 * Math.PI * random.float(draw + 2);
        const side = perpendicular(direction);
        const tangent = V.addScaled(
          V.scale(side, Math.cos(bearing)),
          V.cross(direction, side),
          Math.sin(bearing),
        );
        direction = V.addScaled(
          V.scale(direction, Math.cos(angle)),
          tangent,
          Math.sin(angle),
        );
      }
      const cosine = M.clamp(V.dot(heading, direction), -1, 1);
      if (Math.acos(cosine) <= turnLimit) return direction;
      const tangent = V.addScaled(direction, heading, -cosine);
      turnCosine ??= Math.cos(turnLimit);
      turnSine ??= Math.sin(turnLimit);
      return V.addScaled(
        V.scale(heading, turnCosine),
        V.length(tangent) < 1e-12
          ? perpendicular(heading)
          : V.normalize(tangent),
        turnSine,
      );
    });
    points = points.map((point, i) => {
      const next = V.addScaled(point, nextHeadings[i]!, travel);
      next.y = M.clamp(next.y, floor, ceiling);
      const rotation = facing(nextHeadings[i]!);
      tracks[i]!.push(segment(point, next, rotations[i]!, rotation, dt));
      rotations[i] = rotation;
      return next;
    });
    headings = nextHeadings;
  }
  function locate(t: number) {
    const elapsed = M.clamp(t - start, 0, end - start);
    const i = Math.min(count - 1, Math.floor(elapsed / step));
    const u = (elapsed - i * step) / Math.min(step, end - start - i * step);
    return { i, u };
  }
  function measure(t: number, key: "polarization" | "milling"): number {
    const { i, u } = locate(t);
    return measures[i]![key] * (1 - u) + measures[i + 1]![key] * u;
  }
  return {
    success: true,
    value: {
      agents: tracks.map((track) => ({
        start,
        end,
        instants: [],
        at: (t: number) => {
          const { i, u } = locate(t);
          return track[i]!(u, t < start || t > end);
        },
      })),
      polarization: (t) => measure(t, "polarization"),
      milling: (t) => measure(t, "milling"),
    },
  };
}

type Vector = IAutoMovieVector3;

/** Each present sum records at least one contribution, even if it cancels. */
interface IFlockInfluence {
  away: Vector | undefined;
  aligned: Vector | undefined;
  toward: Vector | undefined;
}

/** Measure each pair once and add each member's terms in input order. */
function accumulateFlockInfluences(
  points: readonly Vector[],
  headings: readonly Vector[],
  repulsion: number,
  orientation: number,
  attraction: number,
  visibility: number,
  sums: readonly IFlockInfluence[],
  zero: Vector,
): void {
  for (const sum of sums) {
    sum.away = undefined;
    sum.aligned = undefined;
    sum.toward = undefined;
  }
  for (let i: number = 0; i + 1 < points.length; ++i) {
    const at: Vector = points[i]!;
    const sum: IFlockInfluence = sums[i]!;
    const heading: Vector = headings[i]!;
    for (let j: number = i + 1; j < points.length; ++j) {
      const offset: Vector = V.subtract(points[j]!, at);
      const distance: number = V.length(offset);
      if (distance === 0 || distance > attraction) continue;

      const other: IFlockInfluence = sums[j]!;
      const repelling: boolean = distance < repulsion;
      if (!repelling && sum.away !== undefined && other.away !== undefined)
        continue;
      const direction: Vector = V.scale(offset, 1 / distance);
      if (repelling) {
        sum.away = V.subtract(sum.away ?? zero, direction);
        other.away = V.add(other.away ?? zero, direction);
        continue;
      }

      const otherHeading: Vector = headings[j]!;
      const firstSees: boolean =
        sum.away === undefined && !(V.dot(heading, direction) < visibility);
      const secondSees: boolean =
        other.away === undefined &&
        !(-V.dot(otherHeading, direction) < visibility);
      if (distance < orientation) {
        if (firstSees) sum.aligned = V.add(sum.aligned ?? zero, otherHeading);
        if (secondSees) other.aligned = V.add(other.aligned ?? zero, heading);
      } else {
        if (firstSees) sum.toward = V.add(sum.toward ?? zero, direction);
        if (secondSees) other.toward = V.subtract(other.toward ?? zero, direction);
      }
    }
  }
}

/** Choose a stable tangent when the target points exactly backward. */
function perpendicular(v: Vector): Vector {
  return V.normalize(
    V.cross(v, Math.abs(v.y) < 0.9 ? V.create(0, 1, 0) : V.create(1, 0, 0)),
  );
}
