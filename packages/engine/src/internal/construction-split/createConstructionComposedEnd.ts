import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionComposedEnd,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import type { CreateConstructionComposedEndV2 } from "./CreateConstructionComposedEndV2";
import type { ICreateConstructionComposedEndCut } from "./ICreateConstructionComposedEndCut";
import type { ICreateConstructionComposedEndNearestItem } from "./ICreateConstructionComposedEndNearestItem";
import type { ICreateConstructionComposedEndNext } from "./ICreateConstructionComposedEndNext";

export function createConstructionComposedEnd(
  input: IAutoMovieConstructionComposedEnd.IInput,
): IAutoMovieResult<IAutoMovieConstructionComposedEnd.IComposition, IAutoMovieGeometryError, null> {
  const { sections, normal }: IAutoMovieConstructionComposedEnd.IInput =
    input;
  const m: number = input.samples;
  const turn: number = 2 * Math.PI;
  if (sections.length < 2)
    return refuseGeometry("construction", "an end is composed of at least two sections");
  if (m < 8)
    return refuseGeometry("construction", `the composition's ${m} samples are fewer than 8`);

  // The plane's own axes: the world axis least along the normal, made square to it, and their cross product.
  const least: number = [0, 1, 2].reduce(
    (a: number, b: number): number =>
      Math.abs(normal[b]!) < Math.abs(normal[a]!) ? b : a,
    0,
  );
  const seed: AutoMovieVector3Tuple = [
    least === 0 ? 1 : 0,
    least === 1 ? 1 : 0,
    least === 2 ? 1 : 0,
  ];
  const axis: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    AutoMovieEngineSolidVector.sub(
      seed,
      AutoMovieEngineSolidVector.scale(
        normal,
        AutoMovieEngineSolidVector.dot(seed, normal),
      ),
    ),
  );
  if (axis === null)
    return refuseGeometry("construction", "the end plane has no normal");
  // Bound after the refusal, so the hoisted readers below see a present axis.
  const e1: AutoMovieVector3Tuple = axis;
  const e2: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.cross(
    normal,
    e1,
  );
  function flat(p: AutoMovieVector3Tuple): CreateConstructionComposedEndV2 {
    return [
      AutoMovieEngineSolidVector.dot(
        AutoMovieEngineSolidVector.sub(p, input.point),
        e1,
      ),
      AutoMovieEngineSolidVector.dot(
        AutoMovieEngineSolidVector.sub(p, input.point),
        e2,
      ),
    ];
  }
  function lean(d: AutoMovieVector3Tuple): CreateConstructionComposedEndV2 {
    return [
      AutoMovieEngineSolidVector.dot(d, e1),
      AutoMovieEngineSolidVector.dot(d, e2),
    ];
  }

  const polygons: CreateConstructionComposedEndV2[][] = [];
  for (const section of sections) {
    const points: CreateConstructionComposedEndV2[] = [];
    for (let k = 0; k < m; k++) {
      const read = section.at((turn * k) / m);
      if (!read.success) return read;
      points.push(flat(read.value.point));
    }
    polygons.push(points);
  }
  const centres: CreateConstructionComposedEndV2[] = polygons.map(
    (q: CreateConstructionComposedEndV2[]): CreateConstructionComposedEndV2 => [
      q.reduce((sum: number, p: CreateConstructionComposedEndV2): number => sum + p[0], 0) / m,
      q.reduce((sum: number, p: CreateConstructionComposedEndV2): number => sum + p[1], 0) / m,
    ],
  );

  /** Whether a point lies inside a polygon, by crossing parity. */
  function inside(q: CreateConstructionComposedEndV2[], p: CreateConstructionComposedEndV2): boolean {
    let odd: boolean = false;
    for (let k: number = 0; k < q.length; ++k) {
      const a: CreateConstructionComposedEndV2 = q[k]!;
      const b: CreateConstructionComposedEndV2 = q[(k + 1) % q.length]!;
      if (
        a[1] > p[1] !== b[1] > p[1] &&
        p[0] < a[0] + ((p[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1])
      )
        odd = !odd;
    }
    return odd;
  }

  /**
   * Find two sections' polygon crossings as phase pairs, or the refusal.
   *
   * Each pair is then solved on the curves.
   */
  function crossings(
    i: number,
    k: number,
  ): IAutoMovieResult<[number, number][], IAutoMovieGeometryError, null> {
    const found: [number, number][] = [];
    for (let a: number = 0; a < m; ++a) {
      const p: CreateConstructionComposedEndV2 = polygons[i]![a]!;
      const r: CreateConstructionComposedEndV2 = [
        polygons[i]![(a + 1) % m]![0] - p[0],
        polygons[i]![(a + 1) % m]![1] - p[1],
      ];
      for (let b: number = 0; b < m; ++b) {
        const q: CreateConstructionComposedEndV2 = polygons[k]![b]!;
        const s: CreateConstructionComposedEndV2 = [
          polygons[k]![(b + 1) % m]![0] - q[0],
          polygons[k]![(b + 1) % m]![1] - q[1],
        ];
        const den: number = r[0] * s[1] - r[1] * s[0];
        if (den === 0) continue;
        const t: number = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / den;
        const w: number = ((q[0] - p[0]) * r[1] - (q[1] - p[1]) * r[0]) / den;
        if (t < 0 || t >= 1 || w < 0 || w >= 1) continue;

        // Newton on both phases from the edges' crossing: P_i(x) - P_k(y) = 0 in the plane.
        let [x, y]: [number, number] = [
          (turn * (a + t)) / m,
          (turn * (b + w)) / m,
        ];
        let settled: boolean = false;
        for (let step: number = 0; step < 32 && !settled; ++step) {
          const first = sections[i]!.at(x);
          if (!first.success) return first;
          const second = sections[k]!.at(y);
          if (!second.success) return second;
          const A = first.value;
          const B = second.value;
          const gap: CreateConstructionComposedEndV2 = lean(
            AutoMovieEngineSolidVector.sub(A.point, B.point),
          );
          const [da, db]: [CreateConstructionComposedEndV2, CreateConstructionComposedEndV2] = [
            lean(A.first),
            lean(B.first),
          ];
          const det: number = -da[0] * db[1] + da[1] * db[0];
          if (det === 0) break;
          const dx: number = (gap[0] * db[1] - gap[1] * db[0]) / det;
          const dy: number = (da[1] * gap[0] - da[0] * gap[1]) / det;
          x += dx;
          y += dy;
          // Settled once a step moves both phases by under 1e-12 rad, some hundred times the rounding of a section reading.
          settled = Math.abs(dx) + Math.abs(dy) <= 1e-12;
        }
        if (
          !settled ||
          Math.abs(x - (turn * (a + t)) / m) > turn / m ||
          Math.abs(y - (turn * (b + w)) / m) > turn / m
        )
          return refuseGeometry("construction", `the sections of ${sections[i]!.name} and ${sections[k]!.name} touch where they cross, near phase ${(turn * (a + t)) / m} rad of the first`);
        found.push([((x % turn) + turn) % turn, ((y % turn) + turn) % turn]);
      }
    }
    return { success: true, value: found };
  }

  // Sections that are not neighbours stand apart.
  for (let i: number = 0; i < sections.length; ++i)
    for (let k: number = i + 2; k < sections.length; ++k) {
      const crossing = crossings(i, k);
      if (!crossing.success) return crossing;
      const met = crossing.value;
      if (
        met.length !== 0 ||
        inside(polygons[k]!, centres[i]!) ||
        inside(polygons[i]!, centres[k]!)
      )
        return refuseGeometry("construction", `the sections of ${sections[i]!.name} and ${sections[k]!.name}, which are not neighbours, overlap in the end plane`);
    }

  // Each neighbouring pair's forks and seam plane.
  const seams: IAutoMovieConstructionComposedEnd.ISeam[] = [];
  for (let i: number = 0; i + 1 < sections.length; ++i) {
    const [lower, upper]: [
      IAutoMovieConstructionComposedEnd.ISection,
      IAutoMovieConstructionComposedEnd.ISection,
    ] = [sections[i]!, sections[i + 1]!];
    const crossing = crossings(i, i + 1);
    if (!crossing.success) return crossing;
    const met = crossing.value;
    if (met.length !== 2)
      return refuseGeometry("construction", `the sections of ${lower.name} and ${upper.name} cross ${met.length} times in the end plane, not twice`);
    const forks: IAutoMovieConstructionComposedEnd.IFork[] = [];
    for (const phases of met) {
      const fork = lower.at(phases[0]);
      if (!fork.success) return fork;
      forks.push({ point: fork.value.point, phases });
    }
    const across: CreateConstructionComposedEndV2 = [
      centres[i + 1]![0] - centres[i]![0],
      centres[i + 1]![1] - centres[i]![1],
    ];
    function side(f: IAutoMovieConstructionComposedEnd.IFork): number {
      const p: CreateConstructionComposedEndV2 = flat(f.point);
      return (
        across[0] * (p[1] - centres[i]![1]) -
        across[1] * (p[0] - centres[i]![0])
      );
    }
    const [first, second]: [
      IAutoMovieConstructionComposedEnd.IFork,
      IAutoMovieConstructionComposedEnd.IFork,
    ] =
      side(forks[0]!) >= side(forks[1]!)
        ? [forks[0]!, forks[1]!]
        : [forks[1]!, forks[0]!];
    const chord: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.sub(second.point, first.point),
    );
    const heading: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.add(lower.axis, upper.axis),
    );
    if (chord === null)
      return refuseGeometry("construction", `the forks between ${lower.name} and ${upper.name} coincide`);
    if (heading === null)
      return refuseGeometry("construction", `the axes of ${lower.name} and ${upper.name} are opposite, so they have no bisector`);
    // The bisector's part square to the chord, the sine of their angle: at the rounding of two unit vectors it is no direction.
    const across2: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
      heading,
      AutoMovieEngineSolidVector.scale(
        chord,
        AutoMovieEngineSolidVector.dot(heading, chord),
      ),
    );
    const square: AutoMovieVector3Tuple | null =
      AutoMovieEngineSolidVector.norm(across2) > 64 * Number.EPSILON
        ? AutoMovieEngineSolidVector.unit(across2)
        : null;
    if (square === null)
      return refuseGeometry("construction", `the bisector of the axes of ${lower.name} and ${upper.name} runs along the chord between their forks, so no seam plane stands`);
    const raw: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.cross(
      chord,
      square,
    );
    const toward: number = AutoMovieEngineSolidVector.dot(
      raw,
      AutoMovieEngineSolidVector.add(
        AutoMovieEngineSolidVector.scale(e1, across[0]),
        AutoMovieEngineSolidVector.scale(e2, across[1]),
      ),
    );
    if (toward === 0)
      return refuseGeometry("construction", `the seam plane between ${lower.name} and ${upper.name} holds the line through their centres`);
    seams.push({
      forks: [first, second],
      normal: AutoMovieEngineSolidVector.scale(raw, Math.sign(toward)),
      heading,
    });
  }

  // Each section's lobes: the arcs between its forks whose middle lies outside its neighbours.
  // Each lobe remembers the fork at each of its ends, as `seam * 2 + fork`.
  interface ILobe {
    from: number;
    to: number;
    first: number;
    last: number;
  }
  const tagged: ILobe[][] = [];
  for (const [i, s] of sections.entries()) {
      const cuts: ICreateConstructionComposedEndCut[] = [
        ...(i > 0
          ? seams[i - 1]!.forks.map(
              (
                f: IAutoMovieConstructionComposedEnd.IFork,
                k: number,
              ): ICreateConstructionComposedEndCut => ({
                phase: f.phases[1],
                fork: 2 * (i - 1) + k,
              }),
            )
          : []),
        ...(i < seams.length
          ? seams[i]!.forks.map(
              (
                f: IAutoMovieConstructionComposedEnd.IFork,
                k: number,
              ): ICreateConstructionComposedEndCut => ({
                phase: f.phases[0],
                fork: 2 * i + k,
              }),
            )
          : []),
      ].sort(
        (a, b): number => a.phase - b.phase,
      );
      const out: ILobe[] = [];
      for (const [k, from] of cuts.entries()) {
          const next: ICreateConstructionComposedEndNext = cuts[(k + 1) % cuts.length]!;
          const to: number =
            k + 1 < cuts.length ? next.phase : next.phase + turn;
          const sampled = s.at((from.phase + to) / 2);
          if (!sampled.success) return sampled;
          const middle = flat(sampled.value.point);
          const covered: boolean =
            (i > 0 && inside(polygons[i - 1]!, middle)) ||
            (i + 1 < sections.length && inside(polygons[i + 1]!, middle));
          if (!covered)
            out.push({
              from: from.phase,
              to,
              first: from.fork,
              last: next.fork,
            });
      }
      tagged.push(out);
  }

  // The outline: from the first section's lobe, each piece ends in a fork at which the neighbouring section's lobe begins.
  const pieces: IAutoMovieConstructionComposedEnd.IPiece[] = [];
  const total: number = tagged.reduce(
    (sum: number, list: ILobe[]): number => sum + list.length,
    0,
  );
  if (tagged[0]!.length !== 1)
    return refuseGeometry("construction", `the section of ${sections[0]!.name} keeps ${tagged[0]!.length} lobes on the outline, not one`);
  let section: number = 0;
  let fork: number = tagged[0]![0]!.last;
  pieces.push({
    section: 0,
    from: tagged[0]![0]!.from,
    to: tagged[0]![0]!.to,
  });
  while (pieces.length < total) {
    const seam: number = Math.floor(fork / 2);
    const other: number = section === seam ? seam + 1 : seam;
    const lobe: ILobe | undefined = tagged[other]!.find(
      (l: ILobe): boolean => l.first === fork || l.last === fork,
    );
    if (lobe === undefined) break;
    const forward: boolean = lobe.first === fork;
    pieces.push({
      section: other,
      from: forward ? lobe.from : lobe.to,
      to: forward ? lobe.to : lobe.from,
    });
    section = other;
    fork = forward ? lobe.last : lobe.first;
  }
  if (
    pieces.length !== total ||
    section !== 1 ||
    fork !== tagged[0]![0]!.first
  )
    return refuseGeometry("construction", "the sections' lobes do not close into one outline");

  function read(
    piece: IAutoMovieConstructionComposedEnd.IPiece,
    share: number,
  ): ReturnType<IAutoMovieConstructionComposedEnd.IOutline["at"]> {
    const span: number = piece.to - piece.from;
    const reading = sections[piece.section]!.at(piece.from + span * share);
    if (!reading.success) return reading;
    const r = reading.value;
    return { ...reading, value: {
      point: r.point,
      first: AutoMovieEngineSolidVector.scale(r.first, span),
      ...(r.second === undefined
        ? {}
        : { second: AutoMovieEngineSolidVector.scale(r.second, span * span) }),
    } };
  }
  // Each piece at `samples + 1` equal shares, in the plane: where a distance to the outline starts from.
  const samples: CreateConstructionComposedEndV2[][] = [];
  for (const piece of pieces) {
    const points: CreateConstructionComposedEndV2[] = [];
    for (let k = 0; k <= m; k++) {
      const reading = read(piece, k / m);
      if (!reading.success) return reading;
      points.push(flat(reading.value.point));
    }
    samples.push(points);
  }
  const composition: IAutoMovieConstructionComposedEnd.IComposition = {
    seams,
    lobes: tagged.map((list: ILobe[]): [number, number][] =>
      list.map((l: ILobe): [number, number] => [l.from, l.to]),
    ),
    centres: centres.map(
      (c: CreateConstructionComposedEndV2): AutoMovieVector3Tuple =>
        AutoMovieEngineSolidVector.add(input.point, AutoMovieEngineSolidVector.add(AutoMovieEngineSolidVector.scale(e1, c[0]), AutoMovieEngineSolidVector.scale(e2, c[1]))),
    ),
    outline: {
      pieces,
      at(t: number): ReturnType<IAutoMovieConstructionComposedEnd.IOutline["at"]> {
        const x: number =
          ((t % pieces.length) + pieces.length) % pieces.length;
        const i: number = Math.min(pieces.length - 1, Math.floor(x));
        return read(pieces[i]!, x - i);
      },
      distance(point: AutoMovieVector3Tuple): ReturnType<IAutoMovieConstructionComposedEnd.IOutline["distance"]> {
        const q: CreateConstructionComposedEndV2 = flat(point);
        // Each piece's nearest sample; then, on the two pieces whose samples stand nearest, the foot on the section itself: each
        // step moves the share by the gap's part along the tangent over the tangent's length, held inside the piece, until it
        // moves by under 1e-14 of the piece.
        const nearest: ICreateConstructionComposedEndNearestItem[] = samples
          .map(
            (
              list: CreateConstructionComposedEndV2[],
              i: number,
            ): ICreateConstructionComposedEndNearestItem => {
              let [share, least]: [number, number] = [0, Infinity];
              list.forEach((p: CreateConstructionComposedEndV2, k: number): void => {
                const d: number = Math.hypot(p[0] - q[0], p[1] - q[1]);
                if (d < least) [least, share] = [d, k / m];
              });
              return { piece: i, share, d: least };
            },
          )
          .sort((a, b): number => a.d - b.d);
        let best: number = nearest[0]!.d;
        for (const start of nearest.slice(0, 2)) {
          const piece: IAutoMovieConstructionComposedEnd.IPiece =
            pieces[start.piece]!;
          let share: number = start.share;
          for (let step: number = 0; step < 32; ++step) {
            const point = read(piece, share);
            if (!point.success) return point;
            const p = flat(point.value.point);
            const d = lean(point.value.first);
            best = Math.min(best, Math.hypot(p[0] - q[0], p[1] - q[1]));
            const speed: number = d[0] * d[0] + d[1] * d[1];
            if (speed <= 0) break;
            const next: number = Math.min(
              1,
              Math.max(
                0,
                share + ((q[0] - p[0]) * d[0] + (q[1] - p[1]) * d[1]) / speed,
              ),
            );
            if (Math.abs(next - share) <= 1e-14) break;
            share = next;
          }
        }
        return { success: true, value: best };
      },
    },
  };
  return { success: true, value: composition };
}
