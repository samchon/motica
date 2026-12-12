import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieSolidAtlas,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidRail,
  IAutoMovieSolidSharedCurve,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { solidDomainJet } from "../solid-trace/solidDomainJet";
import { solidIntersectionTraceAtlas } from "../solid-trace/solidIntersectionTraceAtlas";
import { solidSurfacePoint } from "../solid-trace/solidSurfacePoint";
import type { ISolidSharedCurveFootRead } from "./ISolidSharedCurveFootRead";
import { SOLID_SHARED_CURVE_GRID } from "./SOLID_SHARED_CURVE_GRID";
import { SOLID_SHARED_CURVE_ROUNDING } from "./SOLID_SHARED_CURVE_ROUNDING";
import { SOLID_SHARED_CURVE_STEPS } from "./SOLID_SHARED_CURVE_STEPS";
import { solidSharedCurveRefuseFoot } from "./solidSharedCurveRefuseFoot";

export function solidSharedCurveCreate(
  input: IAutoMovieSolidSharedCurve.IInput,
): IAutoMovieSolidSharedCurve.IResult {
  const host: IAutoMovieSolidAtlas = solidIntersectionTraceAtlas(input.host);
  const index: number = input.face ?? 0;
  const face: IAutoMovieSolidSurface = host.faces[index]!;
  const part: IAutoMovieSolidSurface = input.part;
  const producer: string = `solid.shared.${part.name}.${host.name}`;
  const turn: number = 2 * Math.PI;
  const period: number = part.period ?? turn;

  /** Build one refusal. */
  function refuse(
    contract: string,
    detail: string,
    errors?: readonly IAutoMovieGeometryError[],
  ): IAutoMovieSolidSharedCurve.IResult {
    return {
      shared: null,
      diagnostics: [{ producer, level: 6, contract, detail }],
      ...(errors === undefined ? {} : { errors }),
    };
  }

  /**
   * Read the curve's point at a clock, with the part's foot from a guess.
   *
   * Fails with the premise that broke.
   */
  function evaluate(
    t: number,
    guess: readonly [number, number],
  ): IAutoMovieResult<ISolidSharedCurveFootRead, IAutoMovieGeometryError, null> {
    const c: ReturnType<IAutoMovieSolidSharedCurve.Loop> = input.loop(t);
    const hostSample = solidDomainJet(
      face,
      c.point[0],
      c.point[1],
    );
    if (!hostSample.success) return hostSample;
    const b = hostSample.value;
    if (b === null)
      return solidSharedCurveRefuseFoot(
        `the loop leaves the host face's domain at [${c.point[0]}, ${c.point[1]}]`,
      );

    // The host's map of the loop: the curve's point and its two clock derivatives.
    const tangent: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.combine([
      [c.first[0], b.u],
      [c.first[1], b.v],
    ]);
    const second: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.combine([
      [c.first[0] * c.first[0], b.uu],
      [2 * c.first[0] * c.first[1], b.uv],
      [c.first[1] * c.first[1], b.vv],
      [c.second[0], b.u],
      [c.second[1], b.v],
    ]);

    // The part's foot of the point: Newton on the two orthogonality equations with their own second-order terms.
    let s: number = guess[0];
    let phi: number = guess[1];
    const reach: number = SOLID_SHARED_CURVE_ROUNDING * (1 + AutoMovieEngineSolidVector.norm(b.p));
    let settled: boolean = false;
    for (let step: number = 0; step < SOLID_SHARED_CURVE_STEPS && !settled; ++step) {
      const partSample = solidDomainJet(
        part,
        s,
        phi,
      );
      if (!partSample.success) return partSample;
      const a = partSample.value;
      if (a === null)
        return solidSharedCurveRefuseFoot(
          `the part has no jet at [${s}, ${phi}] on the way to the loop point's foot`,
        );
      const r: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(a.p, b.p);
      const move: [number, number] | null = AutoMovieEngineSolidVector.solve2(
        AutoMovieEngineSolidVector.dot(a.u, a.u) + AutoMovieEngineSolidVector.dot(a.uu, r),
        AutoMovieEngineSolidVector.dot(a.u, a.v) + AutoMovieEngineSolidVector.dot(a.uv, r),
        AutoMovieEngineSolidVector.dot(a.u, a.v) + AutoMovieEngineSolidVector.dot(a.uv, r),
        AutoMovieEngineSolidVector.dot(a.v, a.v) + AutoMovieEngineSolidVector.dot(a.vv, r),
        [
          -AutoMovieEngineSolidVector.dot(a.u, r),
          -AutoMovieEngineSolidVector.dot(a.v, r),
        ],
      );
      if (move === null)
        return solidSharedCurveRefuseFoot(
          `the part's foot of the loop point is singular at [${s}, ${phi}]`,
        );
      s += move[0];
      phi += move[1];
      settled =
        AutoMovieEngineSolidVector.norm(
          AutoMovieEngineSolidVector.combine([
            [move[0], a.u],
            [move[1], a.v],
          ]),
        ) <= reach;
    }
    if (!settled)
      return solidSharedCurveRefuseFoot(
        `the part's foot of the loop point did not settle in ${SOLID_SHARED_CURVE_STEPS} steps`,
      );
    const foot = solidDomainJet(part, s, phi);
    if (!foot.success) return foot;
    const a = foot.value;
    if (a === null)
      return solidSharedCurveRefuseFoot(
        `the part has no jet at the loop point's foot [${s}, ${phi}]`,
      );

    // The part's rates along the curve: the tangent and the second derivative read in the part's own tangent plane.
    const E: number = AutoMovieEngineSolidVector.dot(a.u, a.u);
    const F: number = AutoMovieEngineSolidVector.dot(a.u, a.v);
    const G: number = AutoMovieEngineSolidVector.dot(a.v, a.v);
    const rate: [number, number] | null = AutoMovieEngineSolidVector.solve2(
      E,
      F,
      F,
      G,
      [
        AutoMovieEngineSolidVector.dot(a.u, tangent),
        AutoMovieEngineSolidVector.dot(a.v, tangent),
      ],
    );
    if (rate === null)
      return solidSharedCurveRefuseFoot(
        `the part's chart is singular at the loop point's foot [${s}, ${phi}]`,
      );
    const rest: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
      second,
      AutoMovieEngineSolidVector.combine([
        [rate[0] * rate[0], a.uu],
        [2 * rate[0] * rate[1], a.uv],
        [rate[1] * rate[1], a.vv],
      ]),
    );
    const rate2: [number, number] | null = AutoMovieEngineSolidVector.solve2(
      E,
      F,
      F,
      G,
      [
        AutoMovieEngineSolidVector.dot(a.u, rest),
        AutoMovieEngineSolidVector.dot(a.v, rest),
      ],
    );
    const nA: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.cross(a.u, a.v),
    );
    const nB: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.cross(b.u, b.v),
    );
    if (rate2 === null || nA === null || nB === null)
      return solidSharedCurveRefuseFoot(
        `a normal vanishes at the loop point [${c.point[0]}, ${c.point[1]}]`,
      );
    return {
      success: true,
      value: {
        point: {
          t,
          phi,
          s,
          face: index,
          y: c.point[0],
          theta: c.point[1],
          point: b.p,
          tangent,
          second,
          rate: [rate[0], rate[1], c.first[0], c.first[1]],
          rate2: [rate2[0], rate2[1], c.second[0], c.second[1]],
          angle: Math.acos(
            Math.min(1, Math.abs(AutoMovieEngineSolidVector.dot(nA, nB))),
          ),
        },
        gap: AutoMovieEngineSolidVector.norm(
          AutoMovieEngineSolidVector.sub(a.p, b.p),
        ),
      },
    };
  }

  // Where the first foot starts: the given chart point, or the nearest point of a grid over the part.
  if (input.count < 8)
    return refuse(
      "shared loop",
      `the count ${input.count} is not an integer of at least 8`,
    );
  let guess: [number, number];
  if (input.start !== undefined) guess = [input.start[0], input.start[1]];
  else {
    if (part.domain === undefined)
      return refuse(
        "shared loop",
        "a part without a declared domain needs the start of its first foot",
      );
    const first = input.loop(0);
    const sampled = solidDomainJet(
      face,
      first.point[0],
      first.point[1],
    );
    if (!sampled.success)
      return refuse("shared loop", readGeometryFailureReason(sampled), sampled.errors);
    const origin = sampled.value;
    if (origin === null)
      return refuse(
        "shared loop",
        "the loop's first point lies outside the host face's domain",
      );
    guess = [part.domain[0], 0];
    let least: number = Infinity;
    for (let i: number = 0; i < SOLID_SHARED_CURVE_GRID[0]; ++i)
      for (let j: number = 0; j < SOLID_SHARED_CURVE_GRID[1]; ++j) {
        const s: number =
          part.domain[0] +
          ((part.domain[1] - part.domain[0]) * i) / (SOLID_SHARED_CURVE_GRID[0] - 1);
        const phi: number = (period * j) / SOLID_SHARED_CURVE_GRID[1];
        const point = solidSurfacePoint(part, s, phi);
        if (!point.success)
          return refuse("shared loop", readGeometryFailureReason(point), point.errors);
        const distance: number = AutoMovieEngineSolidVector.norm(
          AutoMovieEngineSolidVector.sub(point.value, origin.p),
        );
        if (distance < least) [least, guess] = [distance, [s, phi]];
      }
  }

  // The stored points, each foot from the one before it, every one within the tolerance of the part.
  const points: IAutoMovieSolidIntersection.IPoint[] = [];
  const gaps: number[] = [];
  for (let i: number = 0; i < input.count; ++i) {
    const t: number = (turn * i) / input.count;
    const read: IAutoMovieResult<ISolidSharedCurveFootRead, IAutoMovieGeometryError, null> = evaluate(
      t,
      guess,
    );
    if (!read.success)
      return refuse("shared loop", `at clock ${t}: ${readGeometryFailureReason(read)}`, read.errors);
    const foot: ISolidSharedCurveFootRead = read.value;
    points.push(foot.point);
    gaps.push(foot.gap);
    guess = [foot.point.s, foot.point.phi];
  }

  // A part that leaves the loop is refused with the arc it leaves over: the longest run of points off it, from its first clock to its last.
  const off: boolean[] = gaps.map(
    (gap: number): boolean => gap > input.tolerance,
  );
  if (off.some((x: boolean): boolean => x)) {
    const worst: number = gaps.indexOf(Math.max(...gaps));
    let from: number = 0;
    let length: number = input.count;
    if (!off.every((x: boolean): boolean => x)) {
      length = 0;
      for (let i: number = 0; i < input.count; ++i) {
        if (!off[i] || off[(i + input.count - 1) % input.count]) continue;
        let run: number = 1;
        while (off[(i + run) % input.count]) ++run;
        if (run > length) [from, length] = [i, run];
      }
    }
    return refuse(
      "shared loop",
      `the part does not pass through the loop over the clocks [${points[from]!.t}, ${points[from]!.t + (turn * (length - 1)) / input.count}], ${off.filter((x: boolean): boolean => x).length} of ${input.count} points: the point at clock ${points[worst]!.t} stands ${gaps[worst]} mm off it (tolerance ${input.tolerance} mm)`,
    );
  }

  // One turn must bring the foot back onto itself, the part's phase by whole periods.
  const first: IAutoMovieSolidIntersection.IPoint = points[0]!;
  const closing: IAutoMovieResult<ISolidSharedCurveFootRead, IAutoMovieGeometryError, null> = evaluate(
    turn,
    guess,
  );
  if (!closing.success)
    return refuse("closed loop", `at the end of the turn: ${readGeometryFailureReason(closing)}`, closing.errors);
  const closingPoint: IAutoMovieSolidIntersection.IPoint = closing.value.point;
  const partWinding: number =
    part.period === undefined
      ? 0
      : Math.round((closingPoint.phi - first.phi) / period);
  const opened = part.jet(first.s, first.phi);
  if (!opened.success)
    return refuse("closed loop", readGeometryFailureReason(opened), opened.errors);
  const start = opened.value;
  const miss: number = AutoMovieEngineSolidVector.norm(
    AutoMovieEngineSolidVector.combine([
      [closingPoint.s - first.s, start.u],
      [closingPoint.phi - first.phi - partWinding * period, start.v],
    ]),
  );
  if (miss > 10 * input.tolerance)
    return refuse(
      "closed loop",
      `the part's foot returns ${miss} mm from its start after one turn of the loop`,
    );
  const winding: number =
    face.period === undefined
      ? 0
      : Math.round((closingPoint.theta - first.theta) / face.period);
  if (winding !== 0)
    return refuse(
      "enclosed loop",
      `the loop winds ${winding} times round the host's phase: it must enclose a region of the host's chart`,
    );

  // The loop's sense in the host's chart: its outside is on the right of a counter-clockwise loop and on the left of a clockwise one.
  let area: number = 0;
  points.forEach((p: IAutoMovieSolidIntersection.IPoint, i: number): void => {
    const q: IAutoMovieSolidIntersection.IPoint = points[(i + 1) % points.length]!;
    area +=
      (p.y - first.y) * (q.theta - first.theta) -
      (q.y - first.y) * (p.theta - first.theta);
  });
  if (!(area !== 0))
    return refuse(
      "enclosed loop",
      "the loop encloses no area of the host's chart",
    );
  const sense: number = area > 0 ? 1 : -1;

  /**
   * Read both rails' sides at a point.
   *
   * The host's is outside the loop; the part's comes from the normals on a
   * fold arc and from the loop on a smooth one.
   */
  const toward: IAutoMovieSolidSharedCurve.IShared["toward"] = (
    p: IAutoMovieSolidIntersection.IPoint,
  ) => {
    const hostSample = face.jet(p.y, p.theta);
    if (!hostSample.success) return hostSample;
    const partSample = part.jet(p.s, p.phi);
    if (!partSample.success) return partSample;
    const b = hostSample.value;
    const a = partSample.value;
    const along: number = AutoMovieEngineSolidVector.dot(p.tangent, p.tangent);
    if (along <= 0) return { success: true, value: null };

    // The host's direction square to the curve on the loop's outside: the chart's outward normal mapped, less its part along the curve.
    const outward: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.combine([
      [sense * p.rate[3], b.u],
      [-sense * p.rate[2], b.v],
    ]);
    const hostSide: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.sub(
        outward,
        AutoMovieEngineSolidVector.scale(
          p.tangent,
          AutoMovieEngineSolidVector.dot(outward, p.tangent) / along,
        ),
      ),
    );
    const nB: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.cross(b.u, b.v),
    );
    const nA: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.cross(a.u, a.v),
    );
    if (hostSide === null || nB === null || nA === null)
      return { success: true, value: null };
    const square: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.cross(nA, p.tangent),
    );
    if (square === null) return { success: true, value: null };

    // A fold arc: the side the normals name, as a traced join reads it. A smooth arc: the side on which the part runs on across the loop.
    const product: number =
      p.angle < input.grazing
        ? -AutoMovieEngineSolidVector.dot(square, hostSide)
        : AutoMovieEngineSolidVector.dot(square, nB) *
          face.orientation *
          (input.keep === "outside" ? 1 : -1);
    if (Math.abs(product) <= 0) return { success: true, value: null };
    return { success: true, value: {
      part: AutoMovieEngineSolidVector.scale(square, product > 0 ? 1 : -1),
      host: hostSide,
    } };
  };

  // One kept side all round: neighbouring points' part directions turn with the loop, never against each other.
  const last = points[points.length - 1]!;
  const closingToward = toward(last);
  if (!closingToward.success)
    return refuse("one kept side", readGeometryFailureReason(closingToward), closingToward.errors);
  let before: IAutoMovieSolidRail.IToward | null = closingToward.value;
  for (const p of points) {
    const sampled = p === last ? closingToward : toward(p);
    if (!sampled.success)
      return refuse("one kept side", readGeometryFailureReason(sampled), sampled.errors);
    const here = sampled.value;
    if (here === null || before === null)
      return refuse(
        "one kept side",
        `no side can be read at clock ${p.t}: a direction square to the curve vanishes`,
      );
    if (AutoMovieEngineSolidVector.dot(here.part, before.part) <= 0)
      return refuse(
        "one kept side",
        `the part's kept side reverses before clock ${p.t} (product ${AutoMovieEngineSolidVector.dot(here.part, before.part)}): the part passes under its host along an arc of the loop instead of rising from it`,
      );
    before = here;
  }
  const count: number = points.length;
  return {
    shared: {
      curve: {
        part: part.name,
        host: host.name,
        parameter: { kind: "arc" },
        points,
        winding: 0,
        partWinding,
        at: (t: number): IAutoMovieSolidIntersection.IPoint | null => {
          const nearest: number = Math.round((t * count) / turn);
          const k: number = ((nearest % count) + count) % count;
          const base: IAutoMovieSolidIntersection.IPoint = points[k]!;
          if ((turn * nearest) / count === t && nearest === k) return base;
          const read: IAutoMovieResult<ISolidSharedCurveFootRead, IAutoMovieGeometryError, null> = evaluate(
            t,
            [base.s, base.phi + ((nearest - k) / count) * partWinding * period],
          );
          return !read.success ? null : read.value.point;
        },
      },
      toward,
      arc: (p: IAutoMovieSolidIntersection.IPoint): "smooth" | "fold" =>
        p.angle < input.grazing ? "smooth" : "fold",
    },
    diagnostics: [],
  };
}
