import { AutoMovieEngineSolidVector as Vector } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieMeshMorphTarget,
  IAutoMovieSignedMeshQueryHit,
} from "@automovie/interface";

import { HUMAN_MOUTH_CLOSED } from "../head/mouth/HUMAN_MOUTH_CLOSED";
import { HUMAN_MOUTH_PRIOR_MUCOSA } from "../head/mouth-prior/HUMAN_MOUTH_PRIOR_MUCOSA";
import type { IHumanTongueContactFit } from "./IHumanTongueContactFit";
import { smoothstep5 } from "./smoothstep5";

/**
 * Fit a voiced tongue to its contact and the air side of the posed lining.
 *
 * VocalTractLab orders transverse sections before restricting them to the
 * oral profiles (docs/sources/vocaltractlab-tongue-ribs.md). Carry each
 * section with the jaw, distribute the articulation over the contact region
 * and find the roof along the height of each column. A closest-point
 * projection sent several forward sections to the same patch of palate.
 * Invert each vertex's helper skin map for the residual and its normals.
 */
export function fitHumanTongueContact(input: IHumanTongueContactFit): IAutoMovieMeshMorphTarget {
  const { tongue, carried, posed, matrices, point, target, radius }: IHumanTongueContactFit = input;
  const count: number = posed.length / 3;
  const rest: number[] = tongue.positions;
  let nearest: number = 0;
  let minimum: number = Infinity;
  let root: number = Infinity;
  for (let v: number = 0; v < count; ++v) {
    const i: number = 3 * v;
    const square: number = (rest[i]! - point[0]) ** 2 +
      (rest[i + 1]! - point[1]) ** 2 + (rest[i + 2]! - point[2]) ** 2;
    root = Math.min(root, rest[i]!);
    if (square < minimum) {
      nearest = i;
      minimum = square;
    }
  }
  const advance: number = target[0] - carried[nearest]!;
  const lift: number = target[1] - carried[nearest + 1]!;
  const clearance: number = HUMAN_MOUTH_CLOSED / 1000;
  const transition: number = Math.sqrt(clearance * HUMAN_MOUTH_PRIOR_MUCOSA / 1000);
  let crest: number = -Infinity;
  if (input.teeth !== undefined && advance > 0)
    for (let i: number = 0; i < input.teeth.length; i += 3)
      if (input.teeth[i]! > carried[nearest]! && Math.abs(input.teeth[i + 2]!) < advance)
        crest = Math.max(crest, input.teeth[i + 1]! + clearance);
  function back(v: number, delta: readonly number[], out: number[]): void {
    const m: number = 9 * v;
    const solved: AutoMovieVector3Tuple | null = Vector.solve3(
      [matrices[m]!, matrices[m + 3]!, matrices[m + 6]!],
      [matrices[m + 1]!, matrices[m + 4]!, matrices[m + 7]!],
      [matrices[m + 2]!, matrices[m + 5]!, matrices[m + 8]!],
      [delta[0]!, delta[1]!, delta[2]!],
    );
    if (solved === null) throw new Error(`Singular tongue skin at vertex ${v}`);
    for (let k: number = 0; k < 3; ++k) out[k] = solved[k]!;
  }
  const shift: Float64Array = new Float64Array(posed.length);
  const solved: number[] = [];
  function admissible(p: readonly number[]): boolean {
    const hit: IAutoMovieSignedMeshQueryHit = input.query(p);
    return hit.boundary || hit.signedDistance >= clearance;
  }
  // The first surface contact limits the gesture. Stopping each vertex
  // independently would flatten a thin blade against the same roof plane.
  let fraction: number = 1;
  let elevation: number = 1;
  for (let v: number = 0; v < count; ++v) {
    const i: number = 3 * v;
    const along: number = rest[i]! - rest[nearest]!;
    const radial: number = Math.hypot(along, rest[i + 2]!);
    const reach: number = !input.tip
      ? 1 - Math.abs(along) / radius
      : advance > 0
        ? 1 - Math.hypot(Math.min(0, along), rest[i + 2]!) / advance
        : (rest[i]! - root) / (rest[nearest]! - root);
    const p: AutoMovieVector3Tuple = [
      carried[i]! + smoothstep5(reach) * advance,
      carried[i + 1]! + smoothstep5(1 - radial / radius) * lift,
      carried[i + 2]!,
    ];
    // A strictly increasing smooth maximum leaves the underside below the
    // dorsum as both pass over the lower incisor.
    if (crest > -Infinity && p[0] > carried[nearest]! - advance) {
      const over: number = (p[1] + crest + Math.hypot(p[1] - crest, transition)) / 2;
      p[1] += smoothstep5(1 + (p[0] - carried[nearest]!) / advance) * (over - p[1]);
    }
    if (!admissible(p)) {
      const start: number = carried[i + 1]!;
      const end: number = p[1];
      p[1] = start;
      const horizontal: boolean = !admissible(p);
      const x: number = carried[i]!;
      const dx: number = p[0] - x;
      if (horizontal) {
        p[0] = x;
        if (!admissible(p)) throw new Error(`No air-side anchor for ${input.name} at vertex ${v}`);
      }
      let inside: number = 0;
      let outside: number = 1;
      const distance: number = Math.hypot(horizontal ? dx : 0, end - start);
      while ((outside - inside) * distance > clearance) {
        const t: number = (inside + outside) / 2;
        if (horizontal) p[0] = x + dx * t;
        p[1] = start + (end - start) * t;
        if (admissible(p)) inside = t;
        else outside = t;
      }
      if (horizontal) fraction = Math.min(fraction, inside);
      else elevation = Math.min(elevation, inside);
      p[0] = x + dx;
      p[1] = end;
    }
    shift.set(p, i);
  }
  const heightFraction: number = Math.min(fraction, elevation);
  for (let v: number = 0; v < count; ++v) {
    const i: number = 3 * v;
    const p: AutoMovieVector3Tuple = [shift[i]!, shift[i + 1]!, shift[i + 2]!];
    if (fraction < 1) p[0] = carried[i]! + fraction * (p[0] - carried[i]!);
    if (heightFraction < 1) {
      p[1] = carried[i + 1]! + heightFraction * (p[1] - carried[i + 1]!);
      if (!admissible(p)) throw new Error(`Obstructed tongue gesture for ${input.name} at vertex ${v}`);
    }
    back(v, [p[0] - posed[i]!, p[1] - posed[i + 1]!, p[2] - posed[i + 2]!], solved);
    for (let k: number = 0; k < 3; ++k) {
      shift[i + k] = solved[k]! + (input.original?.positions[i + k] ?? 0);
      posed[i + k] = p[k]!;
    }
  }
  const { positions, normals }: ReturnType<IHumanTongueContactFit["shape"]> = input.shape(shift, input.vertices, {
    at: (v: number, out: number[]): void => {
      for (let k: number = 0; k < 3; ++k) out[k] = posed[3 * v + k]!;
    },
    back,
  });
  return { name: input.name, positions, normals };
}
