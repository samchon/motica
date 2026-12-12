import { AutoMovieEngineMath } from "@automovie/engine";

import type { AutoMovieHumanNativeRadialContact } from "../../../generation/AutoMovieHumanNativeRadialContact";
import type { IHumanNativeRadialContactChart } from "./IHumanNativeRadialContactChart";

/**
 * The seed of a cutter line `line(s)`, s from `from` to `to` in material mm, entering `host`, scanned at `samples` equal steps.
 *
 * @evidence contracts/development/implementation.md#principled-implementation The radial inside function of a star-shaped host about its straight path; the first sign change along the declared seed line is bracketed and refined by the engine's root owner.
 * @evidence contracts/development/implementation.md#clear-and-simple-structure One scan, one root, one chart reading.
 * @evidence contracts/development/implementation.md#prohibited-implementation-shortcuts A line that never crosses the host, a degenerate path or a host station outside its domain is refused; no stored contact or retry stands in.
 * @evidence contracts/development/implementation.md#efficient-algorithms samples + 1 inside evaluations plus at most 64 root iterations, each one host point read.
 * @evidenceExclude contracts/development/implementation.md#reuse-equivalent-work A pure derivation coordinates no shared work.
 * @evidence contracts/development/implementation.md#bound-retention-and-release-resources Returns plain numbers; nothing is retained.
 */
export function humanNativeRadialContactSeed(line: (s: number) => readonly number[], from: number, to: number, host: AutoMovieHumanNativeRadialContact.IHost, samples: number = 64): AutoMovieHumanNativeRadialContact.IResult {
  if (to <= from || samples < 2)
    throw new Error("radial contact needs an ordered seed window and at least two samples");
  const o0: readonly number[] = host.at(0).origin;
  const o1: readonly number[] = host.at(1).origin;
  const t: AutoMovieHumanNativeRadialContact.V = [
    o1[0]! - o0[0]!,
    o1[1]! - o0[1]!,
    o1[2]! - o0[2]!,
  ];
  const speed2: number = t[0] * t[0] + t[1] * t[1] + t[2] * t[2];
  if (speed2 === Infinity || speed2 <= 0) throw new Error("radial contact host path has no direction");
  function dot(a: readonly number[], b: readonly number[]): number {
    return a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
  }
  function chart(p: readonly number[]): IHumanNativeRadialContactChart {
    const station: number = dot([p[0]! - o0[0]!, p[1]! - o0[1]!, p[2]! - o0[2]!], t) / speed2;
    const frame: AutoMovieHumanNativeRadialContact.IFrame = host.at(station);
    const q: AutoMovieHumanNativeRadialContact.V = [
      p[0]! - frame.origin[0]!,
      p[1]! - frame.origin[1]!,
      p[2]! - frame.origin[2]!,
    ];
    const [a, b]: number[] = [dot(q, frame.u), dot(q, frame.v)];
    return {
      station,
      phase: Math.atan2(b!, a!),
      r: Math.hypot(a!, b!),
      frame,
    };
  }
  // Null where the line's point charts outside the host's station domain.
  function inside(s: number): number | null {
    const c: IHumanNativeRadialContactChart = chart(line(s));
    if (c.station < host.domain[0] || c.station > host.domain[1]) return null;
    const h: readonly number[] = host.point(c.station, c.phase);
    const g: AutoMovieHumanNativeRadialContact.V = [
      h[0]! - c.frame.origin[0]!,
      h[1]! - c.frame.origin[1]!,
      h[2]! - c.frame.origin[2]!,
    ];
    return c.r - Math.hypot(dot(g, c.frame.u), dot(g, c.frame.v));
  }
  // Both ends lie in the host domain; an interior point outside it has no
  // sign, which stops the engine root and refuses the seed.
  function refine(low: number, high: number): number {
    const found: ReturnType<typeof AutoMovieEngineMath.bracketedRootSearch> =
      AutoMovieEngineMath.bracketedRootSearch(
        inside,
        low,
        high,
        1e-9 * Math.max(1, Math.abs(high)),
        64,
      );
    if (found.success && typeof found.value === "number") return found.value;
    const reason: string = found.success
      ? "The root search supplied no converged station."
      : found.errors[0]!.reason;
    throw new Error(`radial contact: the seed line's crossing could not be refined. ${reason}`);
  }
  let previous: number = from;
  let before: number | null = inside(from);
  let at: number | null = null;
  for (let k: number = 1; k <= samples && at === null; ++k) {
    const s: number = from + ((to - from) * k) / samples;
    const now: number | null = inside(s);
    if (before !== null && now !== null && before * now <= 0)
      at = before === 0 ? previous : now === 0 ? s : refine(previous, s);
    previous = s;
    before = now;
  }
  if (at === null) throw new Error("radial contact: the seed line does not cross its host in its window");
  const p: readonly number[] = line(at);
  const c: IHumanNativeRadialContactChart = chart(p);
  const turn: number = 2 * Math.PI;
  const phase: number = ((c.phase % turn) + turn) % turn;
  const h: readonly number[] = host.point(c.station, phase);
  return {
    part: at,
    host: [c.station, phase],
    point: [p[0]!, p[1]!, p[2]!],
    target: [h[0]!, h[1]!, h[2]!],
  };
}
