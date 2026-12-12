import type {
  IAutoMovieError,
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineMath } from "../../../math/AutoMovieEngineMath";
import { AutoMovieEngineQuaternion } from "../../../math/AutoMovieEngineQuaternion";
import { readMotionTrajectoryRotationVectorRate } from "../rotation/readMotionTrajectoryRotationVectorRate";
import { scaleMotionTrajectoryRotationVector } from "../rotation/scaleMotionTrajectoryRotationVector";
import { turnMotionTrajectoryQuaternion } from "../rotation/turnMotionTrajectoryQuaternion";
import type { IMotionTrajectoryFixed } from "../sampling/IMotionTrajectoryFixed";
import { prepareFixedMotionTrajectoryRead } from "../sampling/prepareFixedMotionTrajectoryRead";

/**
 * Integrate an admitted interval on the fixed grid of step `h`.
 *
 * Runge–Kutta–Munthe-Kaas carries the vector and the optional orientation. A
 * vector-only trajectory stops at the first dense event root. The caller owns
 * the admission of the interval, step, state and rate.
 */
export function integrateFixedMotionTrajectory(
  props: Omit<IAutoMovieIntegrateMotionTrajectory.IProps, "f">,
  rate: IAutoMovieIntegrateMotionTrajectory.IProps["f"],
  h: number,
): IAutoMovieResult.ISuccess<IMotionTrajectoryFixed, never>;
export function integrateFixedMotionTrajectory<Finding extends IAutoMovieError>(
  props: Omit<IAutoMovieIntegrateMotionTrajectory.IProps, "f">,
  rate: IAutoMovieIntegrateMotionTrajectory.IFixedReadProps<Finding>["rate"],
  h: number,
): IAutoMovieResult<IMotionTrajectoryFixed, Finding, IMotionTrajectoryFixed | null>;
export function integrateFixedMotionTrajectory<Finding extends IAutoMovieError>(
  props: Omit<IAutoMovieIntegrateMotionTrajectory.IProps, "f">,
  rate: IAutoMovieIntegrateMotionTrajectory.IProps["f"] | IAutoMovieIntegrateMotionTrajectory.IFixedReadProps<Finding>["rate"],
  h: number,
): IAutoMovieResult<IMotionTrajectoryFixed, Finding, IMotionTrajectoryFixed | null> {
  const { start, end: requestedEnd } = props;
  const n: number = props.x0.length;
  const oriented: boolean = props.q0 !== undefined;
  function add(x: number[], k: readonly number[], s: number): number[] {
    return x.length === 0
      ? x
      : x.map((v: number, i: number): number => v + s * k[i]!);
  }

  // Only retained knot derivatives need an owned snapshot. Copy numeric
  // indices rather than iterating an externally supplied derivative array.
  const warnings: Set<Finding> = new Set();
  let failure: IAutoMovieResult.IFailure<null, Finding> | undefined;
  function admit(
    t: number,
    x: readonly number[],
    q: IAutoMovieQuaternion | null,
  ): IAutoMovieIntegrateMotionTrajectory.IRate | null {
    const read = rate(t, x, q);
    if (!("success" in read)) return read;
    for (const warning of read.warnings ?? []) warnings.add(warning);
    if (!read.success) failure = read;
    return read.value;
  }
  function retained(
    t: number,
    x: readonly number[],
    q: IAutoMovieQuaternion | null,
  ): IAutoMovieIntegrateMotionTrajectory.IRate | null {
    const r = admit(t, x, q);
    if (r === null) return null;
    let dx: readonly number[] = x;
    if (n !== 0) {
      const values: number[] = [];
      for (let i: number = 0; i < n; i++) values.push(r.dx[i]!);
      dx = values;
    }
    const w: IAutoMovieVector3 | undefined = oriented ? r.w : undefined;
    return {
      dx,
      w: w === undefined ? undefined : { x: w.x, y: w.y, z: w.z },
    };
  }

  const steps: number = Math.ceil((requestedEnd - start) / h);

  // A step so fine that the count passes 2^53 (Infinity for a subnormal
  // step over a whole second) leaves a grid no index counts exactly.
  if (steps > Number.MAX_SAFE_INTEGER)
    throw new Error(
      `integrateMotionTrajectory: the step ${h} makes a count of ${steps} steps over the interval, which is not a safe-integer count`,
    );
  const times: number[] = [start];
  const xs: number[][] = [[...props.x0]];
  const qs: (IAutoMovieQuaternion | null)[] = [
    oriented ? AutoMovieEngineQuaternion.normalize(props.q0!) : null,
  ];
  const initial = retained(start, xs[0]!, qs[0]!);
  if (initial === null) return { ...failure!, warnings: [...warnings] };
  const ks: IAutoMovieIntegrateMotionTrajectory.IRate[] = [initial];
  // Events end the trajectory where they cross (vector states only).
  const events: readonly IAutoMovieIntegrateMotionTrajectory.IEvent[] =
    oriented ? [] : (props.events ?? []);
  let signs: number[] = events.map(
    (e: IAutoMovieIntegrateMotionTrajectory.IEvent): number =>
      e.g(start, xs[0]!),
  );
  let end: number = requestedEnd;
  let stopped: number | undefined;
  for (let s: number = 0; s < steps; s++) {
    const t: number = times[s]!;
    const next: number =
      s === steps - 1 ? requestedEnd : start + (s + 1) * h;
    const dt: number = next - t;
    const x: number[] = xs[s]!;
    const q: IAutoMovieQuaternion | null = qs[s]!;

    // Runge-Kutta-Munthe-Kaas: each stage's orientation is the step's start
    // turned by a rotation vector, and the stage's body rate is carried back
    // to that vector's derivative by the inverse differential of the
    // exponential, so the orientation keeps the method's fourth order.
    const k1: IAutoMovieIntegrateMotionTrajectory.IRate = ks[s]!;
    const u1: IAutoMovieVector3 | undefined = k1.w;
    const v2: IAutoMovieVector3 | undefined = oriented
      ? scaleMotionTrajectoryRotationVector(u1, dt / 2)
      : undefined;
    const k2 = admit(
      t + dt / 2,
      add(x, k1.dx, dt / 2),
      oriented ? turnMotionTrajectoryQuaternion(q, v2) : null,
    );
    if (k2 === null) break;
    const u2: IAutoMovieVector3 | undefined = oriented
      ? readMotionTrajectoryRotationVectorRate(v2, k2.w)
      : undefined;
    const v3: IAutoMovieVector3 | undefined = oriented
      ? scaleMotionTrajectoryRotationVector(u2, dt / 2)
      : undefined;
    const k3 = admit(
      t + dt / 2,
      add(x, k2.dx, dt / 2),
      oriented ? turnMotionTrajectoryQuaternion(q, v3) : null,
    );
    if (k3 === null) break;
    const u3: IAutoMovieVector3 | undefined = oriented
      ? readMotionTrajectoryRotationVectorRate(v3, k3.w)
      : undefined;
    const v4: IAutoMovieVector3 | undefined = oriented
      ? scaleMotionTrajectoryRotationVector(u3, dt)
      : undefined;
    const k4 = admit(
      t + dt,
      add(x, k3.dx, dt),
      oriented ? turnMotionTrajectoryQuaternion(q, v4) : null,
    );
    if (k4 === null) break;
    const u4: IAutoMovieVector3 | undefined = oriented
      ? readMotionTrajectoryRotationVectorRate(v4, k4.w)
      : undefined;
    const xn: number[] =
      n === 0
        ? x
        : x.map(
            (v: number, i: number): number =>
              v +
              (dt / 6) *
                (k1.dx[i]! + 2 * k2.dx[i]! + 2 * k3.dx[i]! + k4.dx[i]!),
          );
    const step: IAutoMovieVector3 | undefined =
      q === null
        ? undefined
        : {
            x: (dt / 6) * (u1!.x + 2 * u2!.x + 2 * u3!.x + u4!.x),
            y: (dt / 6) * (u1!.y + 2 * u2!.y + 2 * u3!.y + u4!.y),
            z: (dt / 6) * (u1!.z + 2 * u2!.z + 2 * u3!.z + u4!.z),
          };
    const qn: IAutoMovieQuaternion | null =
      q === null
        ? null
        : AutoMovieEngineQuaternion.normalize(
            turnMotionTrajectoryQuaternion(q, step)!,
          );
    const kn = retained(
      next,
      xn,
      qn,
    );
    if (kn === null) break;

    // The first event that crosses in its direction within this step ends
    // the trajectory at its root on the step's cubic Hermite, the knots'
    // own dense output (SciPy `solve_ivp` `solve_event_equation`; Hairer,
    // Nørsett and Wanner II.6).
    if (events.length !== 0) {
      const hermite = (at: number): number[] => {
        const u: number = (at - t) / dt;
        const u2: number = u * u;
        const u3: number = u2 * u;
        return x.map(
          (v: number, i: number): number =>
            (2 * u3 - 3 * u2 + 1) * v +
            (u3 - 2 * u2 + u) * dt * k1.dx[i]! +
            (-2 * u3 + 3 * u2) * xn[i]! +
            (u3 - u2) * dt * kn.dx[i]!,
        );
      };
      const after: number[] = events.map(
        (e: IAutoMovieIntegrateMotionTrajectory.IEvent): number =>
          e.g(next, xn),
      );
      let first: number = Infinity;
      for (const [k, e] of events.entries()) {
        const before: number = signs[k]!;
        const now: number = after[k]!;
        const rising: boolean = before < 0 && now >= 0;
        const falling: boolean = before > 0 && now <= 0;
        const counted: boolean =
          e.direction === "rising"
            ? rising
            : e.direction === "falling"
              ? falling
              : rising || falling;
        if (!counted) continue;
        const root: number =
          now === 0
            ? next
            : AutoMovieEngineMath.bracketedRoot(
                (at: number): number => e.g(at, hermite(at)),
                t,
                next,
                dt * 2 ** -40,
              );
        if (root < first) {
          first = root;
          stopped = k;
        }
      }
      signs = after;
      if (stopped !== undefined) {
        end = first;
        const xe: number[] = first === next ? xn : hermite(first);
        const ke = first === next ? kn : retained(first, xe, null);
        if (ke === null) break;
        times.push(first);
        xs.push(xe);
        qs.push(null);
        ks.push(ke);
        break;
      }
    }
    times.push(next);
    xs.push(xn);
    qs.push(qn);
    ks.push(kn);
  }

  const advisories = warnings.size === 0 ? {} : { warnings: [...warnings] };
  if (failure !== undefined) {
    if (times.length === 1) return { ...failure, ...advisories };
    end = times.at(-1)!;
    stopped = undefined;
  }
  const trajectory: IMotionTrajectoryFixed =
    prepareFixedMotionTrajectoryRead({
      start,
      end,
      h,
      times,
      xs,
      qs,
      ks,
      oriented,
    });
  if (failure !== undefined) return { ...failure, value: trajectory, ...advisories };
  return { success: true, value: stopped === undefined ? trajectory : { ...trajectory, stopped }, ...advisories };
}
