import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionPortCurve,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";

/**
 * The chart points and places of a port's collar rings on its host
 * (`IAutoMovieConstructionPort.collar`), and the rim the band starts from.
 *
 * Each ring's chart point lies on the host along the chart line from its column
 * whose tangent image is the plane's direction square to the curve and away
 * from it, at the ring's distance from the column: Newton's method on the
 * chord's length along that line, from the previous ring. A host curving away
 * from its tangent plane, as the lips rolling into their contact line, would
 * set a ring stepped along the plane alone 9% too far out. The direction is
 * oriented outward by the curve's chart normal, which the base ellipse's
 * inward direction points against wherever the curve runs: the inward
 * direction itself lies nearly along a slit's curve, where its sign against the
 * plane's normal falls to rounding. Without a crease the rings stand on these
 * points and the rim on the curve.
 *
 * Where the band leaves the curve as a crease, the loop is a slit whose two
 * rims meet, and the collar is the skin of its two sides meeting in a groove.
 * A host whose own grid cannot follow the groove, as a loft whose sections run
 * across the lips' contact line, fills it with a rounded valley: the rims on
 * its floor, each side's skin falling into it concave before it turns convex
 * over the lip, the turn a light ridge beside a dark band along the slit.
 * Each column's skin therefore runs straight from where the host turns convex
 * along its chart line, along its tangent there, back to the apex where it
 * meets the opposite column's (the column at the mirrored clock, the slit's
 * other side at the same place along it): the point nearest both tangent lines
 * in the section square to the slit there, held toward the two rims' middle
 * where the lines run nearly parallel, as on a host convex at its rims. The rims recess to the apex, kept their own offset apart,
 * and each side turns into the crease on the quadratic from its line through
 * the apex to the band's ray, both legs the first ring's distance long, so the
 * skin meets the band G1 and stays convex from the band to the host. The ring
 * points stand on this profile at the shares of its length that their
 * distances are of the last ring's, the last on the host. The rings reach
 * shorter toward the slit's ends, as the hyperbolic tangent of the rim's
 * distance from the nearer end over the last ring's distance: there the
 * columns turn round the end within one column's clock, and a full collar
 * fanned them into a facet as wide as its reach.
 *
 * At each recessed end the two sides share a column. Viewed along the
 * crease, its strip leaves the rim along the exterior angle bisector of
 * the two sampled edges. The smooth loop's normal alone can run outside
 * this narrow wedge and fold the first strip through the opposite side.
 * The end column returns to the host with no change of position or slope
 * at the outer ring.
 *
 * @param host The host read in the port's chart.
 * @param curve The port curve, one column per address.
 * @param widths The rings' distances, mm, increasing.
 * @param crease The unit direction the band leaves the curve along, if it
 *   leaves as a crease.
 * @returns Per ring, each column's chart point, `[station mm, phase rad]`,
 *   and its place, mm; per column, the rim the band starts from, mm.
 */
export function collarConstructionPortRings(
  host: IAutoMovieSolidSurface,
  curve: IAutoMovieConstructionPortCurve.ICurve,
  widths: readonly number[],
  crease?: Readonly<AutoMovieVector3Tuple>,
): IAutoMovieResult<{
  charts: [number, number][][];
  points: AutoMovieVector3Tuple[][];
  rims: AutoMovieVector3Tuple[];
}> {
  const V: typeof AutoMovieEngineSolidVector = AutoMovieEngineSolidVector;
  const n: number = curve.addresses.length;
  const outer: number = widths.at(-1)!;
  const charts: [number, number][][] = widths.map((): [number, number][] => []);
  if (crease !== undefined && n % 2 !== 0)
    return {
      success: false,
      reason: `a creased collar pairs its ${n} columns across the slit, so it needs an even count`,
    };
  // The slit's two ends, where its sides turn into each other.
  const ends: AutoMovieVector3Tuple[] = [Math.PI / 2, (3 * Math.PI) / 2].map(
    (c: number): AutoMovieVector3Tuple => host.jet(...curve.at(c).point).p,
  );
  const columns: IColumn[] = [];
  for (let k: number = 0; k < n; ++k) {
    const [s, p]: [number, number] = curve.addresses[k]!;
    const jet: IAutoMovieSolidSurface.IJet = host.jet(s, p);
    const [ts, tp]: [number, number] = curve.at((2 * Math.PI * k) / n).first;
    const [is, ip]: [number, number] = curve.inward[k]!;
    const away: 1 | -1 = tp * is - ts * ip > 0 ? -1 : 1;
    const tangent: AutoMovieVector3Tuple = V.combine([
      [ts, jet.u],
      [tp, jet.v],
    ]);
    const outward: AutoMovieVector3Tuple = V.combine([
      [away * tp, jet.u],
      [-away * ts, jet.v],
    ]);
    const normal: AutoMovieVector3Tuple = V.cross(
      V.cross(jet.u, jet.v),
      tangent,
    );
    const square: AutoMovieVector3Tuple | null = V.unit(
      V.scale(normal, V.dot(normal, outward) < 0 ? -1 : 1),
    );
    const e: number = V.dot(jet.u, jet.u);
    const f: number = V.dot(jet.u, jet.v);
    const g: number = V.dot(jet.v, jet.v);
    const det: number = e * g - f * f;
    if (square === null || !(det > 0))
      return {
        success: false,
        reason: `collar column ${k}: the host's tangent plane or the curve's tangent is degenerate`,
      };
    const bu: number = V.dot(square, jet.u);
    const bv: number = V.dot(square, jet.v);
    const du: number = (g * bu - f * bv) / det;
    const dv: number = (e * bv - f * bu) / det;
    const share: number =
      crease === undefined
        ? 1
        : Math.tanh(
            (Math.min(...ends.map((end: AutoMovieVector3Tuple): number => V.distance(end, jet.p))) +
              widths[0]!) /
              outer,
          );
    // The chord from the column at chart step t along the line and its rate, to a billionth of the distance in at most 32 steps.
    let t: number = 0;
    for (let r: number = 0; r < widths.length; ++r) {
      const w: number = widths[r]! * share;
      t += w - (r === 0 ? 0 : widths[r - 1]! * share);
      let solved: boolean = false;
      for (let i: number = 0; i < 32 && !solved; ++i) {
        const at: IAutoMovieSolidSurface.IJet = host.jet(s + t * du, p + t * dv);
        const chord: AutoMovieVector3Tuple = V.sub(at.p, jet.p);
        const length: number = V.norm(chord);
        const rate: number =
          V.dot(
            chord,
            V.combine([
              [du, at.u],
              [dv, at.v],
            ]),
          ) / length;
        if (!(rate > 0)) break;
        const change: number = (length - w) / rate;
        t -= change;
        solved = Math.abs(change) <= 1e-9 * w;
      }
      if (!solved || !(t > 0))
        return {
          success: false,
          reason: `collar column ${k}: no point on the host stands ${w} mm out square to the curve`,
        };
      charts[r]!.push([s + t * du, p + t * dv]);
    }
    columns.push({ s, p, du, dv, rim: jet.p, tangent, last: t, share });
  }
  if (crease === undefined)
    return {
      success: true,
      value: {
        charts,
        points: charts.map((ring: [number, number][]): AutoMovieVector3Tuple[] =>
          ring.map(([s, p]: [number, number]): AutoMovieVector3Tuple => {
            const at: AutoMovieVector3Tuple = host.jet(s, p).p;
            return [at[0], at[1], at[2]];
          }),
        ),
        rims: columns.map((c: IColumn): AutoMovieVector3Tuple => [c.rim[0], c.rim[1], c.rim[2]]),
      },
    };

  // Where each column's host turns convex along its chart line: the first sign change of its normal curvature there, outward
  // positive where the host bends toward its outside, by a scan of the line and bisection to a billionth of its reach.
  const turns: ITurn[] = columns.map((c: IColumn): ITurn => {
    function line(t: number): IAutoMovieSolidSurface.IJet {
      return host.jet(c.s + t * c.du, c.p + t * c.dv);
    }
    function bend(t: number): number {
      const j: IAutoMovieSolidSurface.IJet = line(t);
      return (
        host.orientation *
        V.dot(
          V.cross(j.u, j.v),
          V.combine([
            [c.du * c.du, j.uu],
            [2 * c.du * c.dv, j.uv],
            [c.dv * c.dv, j.vv],
          ]),
        )
      );
    }
    let low: number = 0;
    let high: number = c.last;
    if (bend(0) > 0) {
      let found: boolean = false;
      for (let i: number = 1; i <= SCAN && !found; ++i) {
        const t: number = (c.last * i) / SCAN;
        if (bend(t) <= 0) {
          [low, high] = [(c.last * (i - 1)) / SCAN, t];
          found = true;
        }
      }
      if (found)
        while (high - low > 1e-9 * c.last) {
          const middle: number = (low + high) / 2;
          if (bend(middle) > 0) low = middle;
          else high = middle;
        }
    } else high = 0;
    const j: IAutoMovieSolidSurface.IJet = line(high);
    return {
      at: j.p,
      along: V.unit(V.combine([[c.du, j.u], [c.dv, j.v]]))!,
      t: high,
    };
  });

  const points: AutoMovieVector3Tuple[][] = widths.map((): AutoMovieVector3Tuple[] => []);
  const rims: AutoMovieVector3Tuple[] = [];
  for (let k: number = 0; k < n; ++k) {
    const c: IColumn = columns[k]!;
    const o: number = (((n / 2 - k) % n) + n) % n;
    const middle: AutoMovieVector3Tuple = V.scale(V.add(c.rim, columns[o]!.rim), 0.5);
    // The point nearest both tangent lines in the section square to the slit, `(P_k + P_o + e^2 I) x = P_k a_k + P_o a_o + e^2 m`
    // with `P = I - d d^T - l l^T`, `l` the slit's direction there (the two columns' curve tangents run opposite ways) and `d` each
    // line's direction without it: lines converging along the slit, as its sides do toward its ends, meet in no groove. A column
    // paired with itself at an end, or a line along the slit, reads the lines whole.
    const pair: number[] = [k, o];
    const slit: AutoMovieVector3Tuple | null = V.unit(V.sub(c.tangent, columns[o]!.tangent));
    const across: (AutoMovieVector3Tuple | null)[] = pair.map((m: number): AutoMovieVector3Tuple | null =>
      slit === null ? null : V.unit(V.sub(turns[m]!.along, V.scale(slit, V.dot(turns[m]!.along, slit)))),
    );
    const removed: AutoMovieVector3Tuple[][] = across.every((d: AutoMovieVector3Tuple | null): boolean => d !== null)
      ? across.map((d: AutoMovieVector3Tuple | null): AutoMovieVector3Tuple[] => [d!, slit!])
      : pair.map((m: number): AutoMovieVector3Tuple[] => [turns[m]!.along]);
    const matrix: AutoMovieVector3Tuple[] = [0, 1, 2].map((i: number): AutoMovieVector3Tuple => {
      const column: AutoMovieVector3Tuple = [0, 0, 0];
      column[i] = HOLD * HOLD;
      for (const directions of removed) {
        column[i] += 1;
        for (const d of directions) for (let r: number = 0; r < 3; ++r) column[r] -= d[r]! * d[i]!;
      }
      return column;
    });
    const right: AutoMovieVector3Tuple = V.scale(middle, HOLD * HOLD);
    pair.forEach((m: number, i: number): void => {
      const { at }: ITurn = turns[m]!;
      let kept: AutoMovieVector3Tuple = [at[0], at[1], at[2]];
      for (const d of removed[i]!) kept = V.sub(kept, V.scale(d, V.dot(d, at)));
      for (let r: number = 0; r < 3; ++r) right[r] += kept[r]!;
    });
    const meet: AutoMovieVector3Tuple | null = V.solve3(matrix[0]!, matrix[1]!, matrix[2]!, right);
    if (meet === null)
      return {
        success: false,
        reason: `collar column ${k}: the slit's two sides have no apex`,
      };
    // The apex on this side, the rims' own offset apart, no farther from where the host turns convex than twice the collar's
    // reach: lines nearly parallel and not held by the rims' middle would set it far behind the slit.
    const turn: ITurn = turns[k]!;
    let apex: AutoMovieVector3Tuple = V.add(meet, V.sub(c.rim, middle));
    const reach: number = 2 * outer * c.share;
    if (V.distance(apex, turn.at) > reach)
      apex = V.add(turn.at, V.scale(V.unit(V.sub(apex, turn.at))!, reach));
    // An apex no deeper than where the host turns convex leaves the host whole to the rim.
    if (!(V.dot(V.sub(turn.at, apex), turn.along) > 0)) apex = turn.at;
    const toward: AutoMovieVector3Tuple = V.sub(turn.at, apex);
    const straight: number = V.norm(toward);
    const leg: number = Math.min(widths[0]! * c.share, straight / 2);
    const side: AutoMovieVector3Tuple = V.unit(toward) ?? turn.along;
    const rim: AutoMovieVector3Tuple = V.add(apex, V.scale(crease, leg));
    const meeting: AutoMovieVector3Tuple = V.add(apex, V.scale(side, leg));
    // The profile from the rim: the quadratic into the side's line, the line to where the host turns convex, the host to the last ring.
    const profile: AutoMovieVector3Tuple[] = [];
    for (let i: number = 0; i <= ROUND; ++i) {
      const q: number = i / ROUND;
      profile.push(
        V.combine([
          [(1 - q) * (1 - q), rim],
          [2 * q * (1 - q), apex],
          [q * q, meeting],
        ]),
      );
    }
    for (let i: number = straight > 0 ? 0 : 1; i <= HOST; ++i) {
      const t: number = turn.t + ((c.last - turn.t) * i) / HOST;
      profile.push(host.jet(c.s + t * c.du, c.p + t * c.dv).p);
    }
    const lengths: number[] = [0];
    for (let i: number = 1; i < profile.length; ++i)
      lengths.push(lengths[i - 1]! + V.distance(profile[i - 1]!, profile[i]!));
    const total: number = lengths.at(-1)!;
    let i: number = 1;
    for (let r: number = 0; r < widths.length; ++r) {
      if (r + 1 === widths.length) {
        const end: AutoMovieVector3Tuple = profile.at(-1)!;
        points[r]!.push([end[0], end[1], end[2]]);
        continue;
      }
      const target: number = (total * widths[r]!) / outer;
      while (i + 1 < lengths.length && lengths[i]! < target) ++i;
      const span: number = lengths[i]! - lengths[i - 1]!;
      const q: number = span > 0 ? (target - lengths[i - 1]!) / span : 0;
      points[r]!.push(
        V.combine([
          [1 - q, profile[i - 1]!],
          [q, profile[i]!],
        ]),
      );
    }
    rims.push(rim);
  }
  // Clipper2 bisects the unit edge normals for a miter join (Angus
  // Johnson, Boost Software License 1.0, algorithm reference only).
  // https://github.com/AngusJohnson/Clipper2/blob/4be4655694d7e15e76ac6bfe9024fa534eed3428/CPP/Clipper2Lib/src/clipper.offset.cpp#L258-L271
  // In the section square to the crease this is the sum of the unit
  // rays from the adjacent samples to the tip. Keep the collar's reach
  // instead of extending the miter to the offset lines' intersection.
  if (n % 4 === 0 && points.length > 1)
    for (const k of [n / 4, 3 * n / 4]) {
      if (turns[k]!.t === 0) continue;
      const tip: AutoMovieVector3Tuple = rims[k]!;
      function section(point: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
        const ray: AutoMovieVector3Tuple = V.sub(point, tip);
        return V.sub(ray, V.scale(crease!, V.dot(ray, crease!)));
      }
      const left: AutoMovieVector3Tuple | null = V.unit(section(rims[k - 1]!));
      const right: AutoMovieVector3Tuple | null = V.unit(section(rims[k + 1]!));
      const end: AutoMovieVector3Tuple = section(points.at(-1)![k]!);
      const forward: AutoMovieVector3Tuple | null = V.unit(end);
      if (left === null || right === null || forward === null) continue;
      const bisector: AutoMovieVector3Tuple = V.scale(V.add(left, right), -1);
      const run: number = V.dot(bisector, forward);
      if (run <= 0) continue;
      const slope: AutoMovieVector3Tuple = V.sub(V.scale(bisector, 1 / run), forward);
      const span: number = V.norm(end);
      // The cubic with this initial slope and zero end slope and offsets.
      for (let r: number = 0; r + 1 < points.length; ++r) {
        const ring: AutoMovieVector3Tuple[] = points[r]!;
        const distance: number = V.dot(V.sub(ring[k]!, tip), forward);
        ring[k] = V.add(ring[k]!, V.scale(slope, distance * (1 - distance / span) ** 2));
      }
    }
  return { success: true, value: { charts, points, rims } };
}

/** One column's chart line out from the curve. */
interface IColumn {
  /** The column's station, mm. */
  s: number;

  /** The column's phase, radians. */
  p: number;

  /** The line's station step per unit of its parameter. */
  du: number;

  /** The line's phase step per unit of its parameter. */
  dv: number;

  /** The host on the curve at the column, mm. */
  rim: AutoMovieVector3Tuple;

  /** The curve's tangent there, by clock, mm per radian. */
  tangent: AutoMovieVector3Tuple;

  /** The line's parameter at the last ring. */
  last: number;

  /** The share of the rings' distances this column reaches. */
  share: number;
}

/** Where a column's host turns convex along its chart line. */
interface ITurn {
  /** The host's point there, mm. */
  at: AutoMovieVector3Tuple;

  /** The line's unit tangent there, away from the curve. */
  along: AutoMovieVector3Tuple;

  /** The line's parameter there. */
  t: number;
}

/** Steps of the scan for where a column's host turns convex. */
const SCAN: number = 96;

/** Samples of a column's quadratic into the crease. */
const ROUND: number = 24;

/** Samples of a column's host from where it turns convex to the last ring. */
const HOST: number = 48;

/**
 * Weight holding the apex toward the two rims' middle against the tangent
 * lines, dimensionless: a thousandth of a line's own, felt only where the two
 * lines run nearly parallel.
 */
const HOLD: number = 0.03;
