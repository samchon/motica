import { AutoMovieEngineLoftPoint } from "@automovie/engine";
import type {
  IAutoMovieHumanApertureSpan,
  IAutoMovieHumanBodyApertures,
  IAutoMovieHumanBranchEvent,
  IAutoMovieHumanBranchSplit,
  IAutoMovieLoftChain,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanLoftApertureRange } from "../../loft-sampling/loft-aperture/humanLoftApertureRange";
import { humanResultFailure } from "../../result/humanResultFailure";
import { HUMAN_APERTURE_SPAN_TURN } from "./HUMAN_APERTURE_SPAN_TURN";
import { humanApertureSpanNearest } from "./humanApertureSpanNearest";
import { humanApertureSpanPhaseOf } from "./humanApertureSpanPhaseOf";

/**
 * The span of an opening, or the reason, with its numbers, why its margin
 * lies on no chain or pair of chains that share a ring.
 *
 * @param prepared The opening.
 * @param chains The candidate chains: the declared base alone, or every chain of the calibration.
 * @param events The calibration's events, which name the owner of a shared ring.
 */
export function humanApertureSpanOf(
  prepared: IAutoMovieHumanBodyApertures.IPrepared,
  chains: readonly IAutoMovieLoftChain[],
  events: readonly IAutoMovieHumanBranchEvent[],
): IAutoMovieResult<IAutoMovieHumanApertureSpan.ISpan, IAutoMovieGeometryError, null> {
  const margin: readonly [number, number, number][] = prepared.edge;
  const range: [number, number] = humanLoftApertureRange(margin);
  const tolerance: number = prepared.aperture.depth;
  const warnings: IAutoMovieGeometryError[] = [];

  // Feet of every margin point on every chain whose surface comes near it,
  // searched over the stations whose sections do: a tilted section's front
  // stands far from its station's height (the planes under the nose turn
  // front-down), so a station is no height.
  const feet: Map<string, IFoot[]> = new Map();
  for (const chain of chains) {
    const reach: ReturnType<typeof window> = window(
      chain,
      margin,
      tolerance + REACH,
    );
    if (reach.warnings !== undefined) warnings.push(...reach.warnings);
    if (!reach.success) return { ...reach, warnings };
    if (reach.value === null) continue;
    const measured: ReturnType<typeof footing> =
      footing(chain, margin, prepared.outline.forward, reach.value);
    if (measured.warnings !== undefined) warnings.push(...measured.warnings);
    if (!measured.success) return { ...measured, warnings };
    feet.set(chain.name, measured.value);
  }

  // Each margin point on the chain whose foot inside it lies on its line of
  // sight. A point whose line meets no skin (it runs along a slit's groove
  // between the lips, or past the silhouette where a nostril's outer end
  // overhangs the turning base) has no foot and is left out, so the loop
  // runs through the feet that exist, in margin order.
  const owners: (string | null)[] = margin.map(
    (_: [number, number, number], i: number): string | null => {
      let best: string | null = null;
      let least: number = SOLVED;
      for (const [name, list] of feet) {
        const f: IFoot = list[i]!;
        if (!f.past && f.distance <= least) {
          least = f.distance;
          best = name;
        }
      }
      return best;
    },
  );
  const kept: number[] = owners
    .map((o: string | null, i: number): number => (o === null ? -1 : i))
    .filter((i: number): boolean => i >= 0);
  if (kept.length < MARGIN) {
    const reading: string = [...feet]
      .map(([name, list]: [string, IFoot[]]): string => {
        const inside: IFoot[] = list.filter((f: IFoot): boolean => !f.past);
        const worst: number = inside.reduce(
          (a: number, f: IFoot): number => Math.max(a, f.distance),
          0,
        );
        return `${name}: ${inside.length} inside, worst ${worst.toFixed(3)} mm`;
      })
      .join("; ");
    return { ...humanResultFailure(
      `${kept.length} of ${owners.length} margin points have a foot over heights ${range[0].toFixed(1)} to ${range[1].toFixed(1)} (${reading})`,
      "$input.prepared.edge",
      range,
      "source footing for every aperture margin point",
      "surface",
    ), warnings };
  }
  const names: string[] = [
    ...new Set(kept.map((i: number): string => owners[i]!)),
  ].sort(
    (a: string, b: string): number => count(owners, b) - count(owners, a),
  );
  const byName: Map<string, IAutoMovieLoftChain> = new Map(
    chains.map((c: IAutoMovieLoftChain): [string, IAutoMovieLoftChain] => [
      c.name,
      c,
    ]),
  );
  function at(i: number): IAutoMovieHumanApertureSpan.IPoint {
    const name: string = owners[i]!;
    const f: IFoot = feet.get(name)![i]!;
    return { chain: name, s: f.s, t: f.t };
  }
  if (names.length === 1) {
    const points: IAutoMovieHumanApertureSpan.IPoint[] = kept.map(at);
    return {
      success: true,
      warnings,
      value: {
        chains: names,
        points,
        loops: new Map([
          [
            names[0]!,
            points.map(
              (p: IAutoMovieHumanApertureSpan.IPoint): [number, number] => [
                p.s,
                p.t,
              ],
            ),
          ],
        ]),
      },
    };
  }
  if (names.length !== 2)
    return { ...humanResultFailure(
      `margin on ${names.length} chains: ${names.join(", ")}`,
      "$input.chains",
      names,
      "one or two owning chains for the margin",
      "surface",
    ), warnings };

  // The two chains must meet at one ring; its owner is the event's parent.
  const ring: IRing | null = shared(
    byName.get(names[0]!)!,
    byName.get(names[1]!)!,
    events,
  );
  if (ring === null) return { ...humanResultFailure(
    `chains ${names.join(" and ")} share no ring`,
    "$input.chains",
    names,
    "two owning chains on one common ring",
    "surface",
  ), warnings };
  const owner: IAutoMovieLoftChain = byName.get(ring.owner)!;
  const neighbour: IAutoMovieLoftChain = byName.get(ring.neighbour)!;

  // The loop with a crossing on the ring between every two kept points on
  // different chains: the owner's ring point nearest the margin's chord
  // there, copied by the neighbour.
  const sequence: IAutoMovieHumanApertureSpan.IPoint[] = [];
  for (let k: number = 0; k < kept.length; k++) {
    const i: number = kept[k]!;
    const j: number = kept[(k + 1) % kept.length]!;
    const p: IAutoMovieHumanApertureSpan.IPoint = at(i);
    sequence.push(p);
    if (owners[j] === owners[i]) continue;
    const q: IAutoMovieHumanApertureSpan.IPoint = at(j);
    const a: [number, number, number] = margin[i]!;
    const b: [number, number, number] = margin[j]!;
    const nearest: ReturnType<typeof humanApertureSpanNearest> = humanApertureSpanNearest(
      owner,
      ring.station,
      (x: readonly number[]): number => chord(x, a, b),
      (p.chain === ring.owner ? p : q).t,
    );
    if (nearest.warnings !== undefined) warnings.push(...nearest.warnings);
    if (!nearest.success) return { ...nearest, warnings };
    const t: number = nearest.value;
    const sampled: ReturnType<typeof AutoMovieEngineLoftPoint.point> = AutoMovieEngineLoftPoint.point(
      owner,
      ring.station,
      t,
    );
    if (sampled.warnings !== undefined) warnings.push(...sampled.warnings);
    if (!sampled.success) return { ...sampled, warnings };
    const other: ReturnType<typeof humanApertureSpanPhaseOf> = humanApertureSpanPhaseOf(
      neighbour,
      ring.station,
      sampled.value,
      (p.chain === ring.neighbour ? p : q).t,
    );
    if (other.warnings !== undefined) warnings.push(...other.warnings);
    if (!other.success) return { ...other, warnings };
    sequence.push({
      chain: ring.owner,
      s: ring.station,
      t,
      also: { chain: ring.neighbour, s: ring.station, t: other.value },
    });
  }

  // Each chain's polygon: its own points and the crossings in its chart,
  // and past the ring where the loop runs on the other chain.
  const loops: Map<string, [number, number][]> = new Map();
  for (const name of names) {
    const away: number = name === ring.lower ? 1 : -1;
    const polygon: [number, number][] = [];
    function chart(
      p: IAutoMovieHumanApertureSpan.IPoint,
    ): [number, number] | null {
      return p.chain === name
        ? [p.s, p.t]
        : p.also?.chain === name
          ? [p.also.s, p.also.t]
          : null;
    }
    const start: number = sequence.findIndex(
      (p: IAutoMovieHumanApertureSpan.IPoint): boolean =>
        p.chain === name && p.also === undefined,
    );
    for (let k: number = 0; k < sequence.length; k++) {
      const p: IAutoMovieHumanApertureSpan.IPoint =
        sequence[(start + k) % sequence.length]!;
      const c: [number, number] | null = chart(p);
      if (c === null) continue;
      const before: IAutoMovieHumanApertureSpan.IPoint =
        sequence[(start + k - 1 + sequence.length) % sequence.length]!;
      const after: IAutoMovieHumanApertureSpan.IPoint =
        sequence[(start + k + 1) % sequence.length]!;
      if (p.also !== undefined && chart(before) === null)
        polygon.push([ring.station + away * PAST, c[1]]);
      polygon.push(c);
      if (p.also !== undefined && chart(after) === null)
        polygon.push([ring.station + away * PAST, c[1]]);
    }
    loops.set(name, polygon);
  }
  return {
    success: true,
    warnings,
    value: { chains: names, points: kept.map(at), loops },
  };
}

/**
 * Squared distance of a point from the segment between two margin points.
 */
function chord(
  x: readonly number[],
  a: readonly number[],
  b: readonly number[],
): number {
  const d: number[] = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
  const l: number = d[0]! ** 2 + d[1]! ** 2 + d[2]! ** 2;
  const u: number =
    l > 0
      ? Math.min(
          1,
          Math.max(
            0,
            ((x[0]! - a[0]!) * d[0]! +
              (x[1]! - a[1]!) * d[1]! +
              (x[2]! - a[2]!) * d[2]!) /
              l,
          ),
        )
      : 0;
  return (
    (a[0]! + u * d[0]! - x[0]!) ** 2 +
    (a[1]! + u * d[1]! - x[1]!) ** 2 +
    (a[2]! + u * d[2]! - x[2]!) ** 2
  );
}

/**
 * The ring two chains share, its owner the event parent whose contact layer
 * it is, or null.
 */
function shared(
  a: IAutoMovieLoftChain,
  b: IAutoMovieLoftChain,
  events: readonly IAutoMovieHumanBranchEvent[],
): IRing | null {
  for (const e of events) {
    const child: string | undefined = e.splits.find(
      (sp: IAutoMovieHumanBranchSplit): boolean =>
        sp.child === a.name || sp.child === b.name,
    )?.child;
    if (child === undefined) continue;
    const parentName: string = child === a.name ? b.name : a.name;
    if (e.parent !== parentName) continue;
    const parent: IAutoMovieLoftChain = parentName === a.name ? a : b;
    const station: number =
      e.direction === "down"
        ? parent.layers[0]!.y
        : parent.layers[parent.layers.length - 1]!.y;
    return {
      owner: parentName,
      neighbour: child,
      station,
      lower: e.direction === "down" ? child : parentName,
    };
  }
  return null;
}

/**
 * Every margin point's foot on one chain: the chain point nearest the
 * margin point's line of sight along the opening's `forward` axis, so the
 * foot projects onto the margin's outline (`AutoMovieHumanLoftAperture.IOutline`,
 * the margin seen along that axis) wherever the line meets the skin, and is
 * the skin's nearest point to the line where the margin overhangs the
 * skin's silhouette along it. A coarse search of the front-most skin finds
 * the first; Gauss-Newton on the squared distance to the line starts each
 * from the previous foot, the station held inside the chain and its
 * difference one-sided at the chain's ends. A foot held at an end ring with
 * the distance still falling past it lies on the chain beyond (`past`).
 */
function footing(
  chain: IAutoMovieLoftChain,
  margin: readonly [number, number, number][],
  forward: readonly number[],
  stations: [number, number],
): IAutoMovieResult<IFoot[], IAutoMovieGeometryError, null> {
  const warnings: IAutoMovieGeometryError[] = [];
  const y0: number = chain.layers[0]!.y;
  const y1: number = chain.layers[chain.layers.length - 1]!.y;

  // The part of a vector square to the line of sight.
  function square(v: readonly number[]): number[] {
    const along: number = dot(v, forward);
    return [
      v[0]! - along * forward[0]!,
      v[1]! - along * forward[1]!,
      v[2]! - along * forward[2]!,
    ];
  }
  // The coarse search's grid, its points read once for every margin point
  // (a solve that stalls searches again): every half millimetre of the
  // window by 512 phases, `[s, t, x, y, z]` rows.
  function points(): IAutoMovieResult<Float64Array, IAutoMovieGeometryError, null> {
    const rows: number[] = [];
    for (
      let s: number = Math.max(y0, stations[0] - REACH);
      s <= Math.min(y1, stations[1] + REACH);
      s += 0.5
    ) {
      const section: ReturnType<typeof AutoMovieEngineLoftPoint.sampler> =
        AutoMovieEngineLoftPoint.sampler(chain, s);
      if (section.warnings !== undefined) warnings.push(...section.warnings);
      if (!section.success) return { ...section, warnings };
      for (let i: number = 0; i < 512; i++) {
        const t: number = (2 * Math.PI * i) / 512;
        const sample: ReturnType<typeof section.value> = section.value(t);
        if (sample.warnings !== undefined) warnings.push(...sample.warnings);
        if (!sample.success) return { ...sample, warnings };
        const p: typeof sample.value = sample.value;
        rows.push(s, t, p[0], p[1], p[2]);
      }
    }
    return { success: true, value: Float64Array.from(rows), warnings };
  }
  const grid: ReturnType<typeof points> = points();
  if (!grid.success) return grid;
  const g: Float64Array = grid.value;
  // A coarse search of the front-most skin nearest a margin point's line.
  function seed(target: readonly number[]): [number, number] {
    let found: [number, number] = [
      Math.min(y1, Math.max(y0, (stations[0] + stations[1]) / 2)),
      0,
    ];
    let best: number = Infinity;
    for (let k: number = 0; k < g.length; k += 5) {
      const off: number[] = [
        g[k + 2]! - target[0]!,
        g[k + 3]! - target[1]!,
        g[k + 4]! - target[2]!,
      ];

      // Front-most skin only: the opening's own side of the head.
      const d: number = Math.hypot(...square(off)) - 1e-3 * dot(off, forward);
      if (d < best) {
        best = d;
        found = [g[k]!, g[k + 1]!];
      }
    }
    return found;
  }

  /** Keep the chain's findings in the order of the difference probes. */
  function sample(s: number, t: number): ReturnType<typeof AutoMovieEngineLoftPoint.point> {
    const result: ReturnType<typeof AutoMovieEngineLoftPoint.point> =
      AutoMovieEngineLoftPoint.point(chain, s, t);
    if (result.warnings !== undefined) warnings.push(...result.warnings);
    return result;
  }

  /** Gauss-Newton on the squared distance to a margin point's line of sight. */
  function solve(
    start: [number, number],
    target: readonly number[],
  ): IAutoMovieResult<IFoot, IAutoMovieGeometryError, null> {
    let [s, t]: [number, number] = start;
    let past: boolean = false;
    let current: ReturnType<typeof sample> = sample(s, t);
    if (!current.success) return { ...current, warnings };
    for (let iteration: number = 0; iteration < 30; iteration++) {
      const p: [number, number, number] = current.value;
      const r: number[] = square([
        p[0] - target[0]!,
        p[1] - target[1]!,
        p[2] - target[2]!,
      ]);
      const h: number = s + STEP <= y1 ? STEP : -STEP;
      const station: ReturnType<typeof sample> = sample(s + h, t);
      if (!station.success) return { ...station, warnings };
      const ps: typeof station.value = station.value;
      const phase: ReturnType<typeof sample> = sample(s, t + HUMAN_APERTURE_SPAN_TURN);
      if (!phase.success) return { ...phase, warnings };
      const pt: typeof phase.value = phase.value;
      const du: number[] = square([
        (ps[0] - p[0]) / h,
        (ps[1] - p[1]) / h,
        (ps[2] - p[2]) / h,
      ]);
      const dv: number[] = square([
        (pt[0] - p[0]) / HUMAN_APERTURE_SPAN_TURN,
        (pt[1] - p[1]) / HUMAN_APERTURE_SPAN_TURN,
        (pt[2] - p[2]) / HUMAN_APERTURE_SPAN_TURN,
      ]);
      const a11: number = dot(du, du);
      const a12: number = dot(du, dv);
      const a22: number = dot(dv, dv);
      const b1: number = -dot(du, r);
      const b2: number = -dot(dv, r);
      const det: number = a11 * a22 - a12 * a12;
      if (Math.abs(det) <= 1e-12) break;
      let ds: number = (b1 * a22 - b2 * a12) / det;
      let dt: number = (a11 * b2 - a12 * b1) / det;

      // Bound the step to a millimetre of skin.
      const length: number = Math.hypot(ds, dt * Math.sqrt(a22));
      if (length > 1) {
        ds /= length;
        dt /= length;
      }
      const next: number = Math.min(y1, Math.max(y0, s + ds));
      past = next !== s + ds && Math.abs(ds) > 1e-6;
      if (Math.abs(next - s) < 1e-7 && Math.abs(dt) < 1e-9) break;
      s = next;
      t += dt;
      current = sample(s, t);
      if (!current.success) return { ...current, warnings };
    }
    const p: [number, number, number] = current.value;
    return {
      success: true,
      value: {
        s,
        t,
        distance: Math.hypot(
          ...square([p[0] - target[0]!, p[1] - target[1]!, p[2] - target[2]!]),
        ),
        past,
      },
      warnings,
    };
  }

  // Each foot from the previous one; a solve that stops off the line of
  // sight starts once more from the coarse search for its own point, since
  // a local solve can stall in a neighbouring valley of the distance (the
  // lips' groove beside a slit) that the line never reaches.
  let guess: [number, number] = seed(margin[0]!);
  const feet: IFoot[] = [];
  for (const target of margin) {
    const first: ReturnType<typeof solve> = solve(guess, target);
    if (!first.success) return first;
    let foot: IFoot = first.value;
    if (foot.distance > SOLVED) {
      const again: ReturnType<typeof solve> = solve(seed(target), target);
      if (!again.success) return again;
      if (again.value.distance < foot.distance) foot = again.value;
    }
    guess = [foot.s, foot.t];
    feet.push(foot);
  }
  return { success: true, value: feet, warnings };
}

/**
 * The stations of a chain whose sections pass near a margin, or null: the
 * span of the layers whose ring, read at a few phases, comes within `reach`
 * of the margin's box, widened by one layer on each side.
 */
function window(
  chain: IAutoMovieLoftChain,
  margin: readonly [number, number, number][],
  reach: number,
): IAutoMovieResult<[number, number] | null, IAutoMovieGeometryError, null> {
  const warnings: IAutoMovieGeometryError[] = [];
  const low: number[] = [Infinity, Infinity, Infinity];
  const high: number[] = [-Infinity, -Infinity, -Infinity];
  for (const m of margin)
    for (let c: number = 0; c < 3; c++) {
      low[c] = Math.min(low[c]!, m[c]! - reach);
      high[c] = Math.max(high[c]!, m[c]! + reach);
    }
  const layers: readonly IAutoMovieLoftChain.ILayer[] = chain.layers;
  let first: number = -1;
  let last: number = -1;
  for (const [k, layer] of layers.entries()) {
    const section: ReturnType<typeof AutoMovieEngineLoftPoint.sampler> =
      AutoMovieEngineLoftPoint.sampler(chain, layer.y);
    if (section.warnings !== undefined) warnings.push(...section.warnings);
    if (!section.success) return { ...section, warnings };
    for (let i: number = 0; i < PHASES; i++) {
      const sample: ReturnType<typeof section.value> =
        section.value((2 * Math.PI * i) / PHASES);
      if (sample.warnings !== undefined) warnings.push(...sample.warnings);
      if (!sample.success) return { ...sample, warnings };
      const p: typeof sample.value = sample.value;
      if (
        p.every(
          (v: number, c: number): boolean => low[c]! <= v && v <= high[c]!,
        )
      ) {
        if (first < 0) first = k;
        last = k;
        break;
      }
    }
  }
  if (first < 0) return { success: true, value: null, warnings };
  return {
    success: true,
    value: [
      layers[Math.max(0, first - 1)]!.y,
      layers[Math.min(layers.length - 1, last + 1)]!.y,
    ],
    warnings,
  };
}

/**
 * Dot product.
 */
function dot(a: readonly number[], b: readonly number[]): number {
  return a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
}

/**
 * How many points name a chain.
 */
function count(owners: readonly (string | null)[], name: string): number {
  return owners.filter((o: string | null): boolean => o === name).length;
}

/**
 * Distance from its line of sight under which a foot is solved, mm: the
 * station step the skin takes round an opening (`AutoMovieHumanBodyApertures`,
 * 0.5 mm) over five, the distance within which a skin point already counted
 * as lying on an opening's outline.
 */
const SOLVED: number = 0.1;

/**
 * How far past the shared ring a chain's polygon is closed, mm, so its cells on the ring fall inside.
 */
const PAST: number = 1;

/**
 * Least feet a trim loop is drawn through, as for `AutoMovieEngineSolidTrim`'s landmarks.
 */
const MARGIN: number = 4;

/**
 * Distance beyond the margin and its tolerance a chain's section is searched over, mm.
 */
const REACH: number = 8;

/**
 * Phases a layer's ring is read at to find the stations near a margin.
 */
const PHASES: number = 64;

/**
 * Station step of a difference, mm.
 */
const STEP: number = 0.01;

/**
 * A foot of one margin point.
 */
interface IFoot {
  /**
   * Station.
   */
  s: number;

  /**
   * Phase.
   */
  t: number;

  /**
   * Distance from the margin point's line of sight, mm.
   */
  distance: number;

  /**
   * Whether the foot is held at an end ring while the nearest point lies beyond it.
   */
  past: boolean;
}

/**
 * A ring two chains share.
 */
interface IRing {
  /**
   * The event parent, whose contact layer the ring is.
   */
  owner: string;

  /**
   * The child that copies it.
   */
  neighbour: string;

  /**
   * The ring's station, mm.
   */
  station: number;

  /**
   * The chain below the ring.
   */
  lower: string;
}
