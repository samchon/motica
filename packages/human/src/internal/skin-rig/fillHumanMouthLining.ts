import type { IAutoMovieHumanOralAnatomy } from "@automovie/interface";

import { HUMAN_MOUTH_LINING_OWNERS } from "./HUMAN_MOUTH_LINING_OWNERS";
import type { IHumanHarmonicField } from "./IHumanHarmonicField";
import { prepareHumanHarmonicField } from "./prepareHumanHarmonicField";
import { prepareHumanMouthLiningBinding } from "./prepareHumanMouthLiningBinding";

/**
 * Fill the mouth's free lining with the harmonic field of its bounds
 * (generalization.md, Mouth).
 *
 * The lining between the fornices (`prepareHumanMouthLiningBinding`) takes, joint by
 * joint, the discrete harmonic function on the skin whose values on the
 * neighbouring vertices, the lips' rims and the mucosa bound to the bone, are
 * their own: the Laplace equation with cotangent edge weights, each clamped at
 * zero so every share stays within its bounds' range, solved by conjugate
 * gradients with a diagonal preconditioner. Seam copies on one 10-micrometre
 * grid point are one node. No edge crosses the lips' slit, so the field jumps
 * there as the rims do and closes round the commissures as a cut's harmonic
 * field does at its tips. MetaHuman's lining reads so: its inner lips and
 * vestibules keep their lip's share, and its cheeks and throat pass from the
 * head's to the jaw's across the occlusal plane.
 *
 * Each free node keeps its four largest joints, normalized; a node with no
 * edge keeps its own weights.
 */
export function fillHumanMouthLining(input: {
  /** Vertex positions, metres. */
  positions: readonly number[];
  indices: readonly number[];
  /** `[owner, station, phase]` per vertex. */
  coordinates: readonly number[];
  owners: readonly string[];
  /** Each vertex's first vertex on its 10-micrometre grid point. */
  coincident: Int32Array;
  /** The mouth, millimetres. */
  mouth: IAutoMovieHumanOralAnatomy;
  boneIndices: number[];
  weights: number[];
}): void {
  const { positions, indices, coordinates, owners, coincident, mouth } = input;
  const { boneIndices, weights } = input;
  const vertexCount: number = positions.length / 3;
  const lining: Uint8Array = new Uint8Array(owners.length);
  owners.forEach((name: string, oi: number): void => {
    if (HUMAN_MOUTH_LINING_OWNERS.has(name)) lining[oi] = 1;
  });

  // A node is free when every copy on it is free lining.
  const binding = prepareHumanMouthLiningBinding(mouth);
  const free: Uint8Array = new Uint8Array(vertexCount);
  for (let v: number = 0; v < vertexCount; ++v)
    if (coincident[v] === v) free[v] = 1;
  for (let v: number = 0; v < vertexCount; ++v) {
    const node: number = coincident[v]!;
    if (free[node] === 0) continue;
    if (
      lining[coordinates[3 * v]!] === 0 ||
      binding([
        positions[3 * v]! * 1000,
        positions[3 * v + 1]! * 1000,
        positions[3 * v + 2]! * 1000,
      ]).bound
    )
      free[node] = 0;
  }

  const field: IHumanHarmonicField | null = prepareHumanHarmonicField(
    positions, indices, coincident, free,
  );
  if (field === null) return;
  const { unknown, nodes, boundary, solve } = field;
  const n: number = nodes.length;

  // The joints on the bounds by their mass there, and each one's pull on its
  // free neighbours.
  const mass: Map<number, Float64Array> = new Map();
  boundary((i: number, node: number, w: number): void => {
    for (let k: number = 0; k < 4; ++k) {
      const share: number = weights[4 * node + k]!;
      if (!(share > 0)) continue;
      const joint: number = boneIndices[4 * node + k]!;
      let rhs: Float64Array | undefined = mass.get(joint);
      if (rhs === undefined) mass.set(joint, (rhs = new Float64Array(n)));
      rhs[i] = rhs[i]! + w * share;
    }
  });
  const totals: Map<number, number> = new Map();
  for (const [joint, rhs] of mass)
    totals.set(joint, rhs.reduce((a: number, b: number): number => a + b, 0));
  const joints: number[] = [...mass.keys()].sort(
    (a: number, b: number): number => totals.get(b)! - totals.get(a)! || a - b,
  );
  if (joints.length === 0) return;

  // Solve (D - W_ff) x = W_fb b for every joint but the heaviest, which takes
  // the rest: the field of shares summing to one sums to one.
  const fields: Float64Array[] = joints.map(
    (joint: number, k: number): Float64Array =>
      k === 0 ? new Float64Array(n) : solve(mass.get(joint)!),
  );
  for (let i: number = 0; i < n; ++i) {
    let rest: number = 1;
    for (let k: number = 1; k < joints.length; ++k) rest -= fields[k]![i]!;
    fields[0]![i] = rest;
  }

  // Each free node's four largest joints, normalized, on every copy.
  const solvedJoint: Int32Array = new Int32Array(4 * n);
  const solvedShare: Float64Array = new Float64Array(4 * n);
  const solved: Uint8Array = new Uint8Array(n);
  const top: [number, number][] = [];
  for (let i: number = 0; i < n; ++i) {
    top.length = 0;
    joints.forEach((joint: number, k: number): void => {
      const w: number = fields[k]![i]!;
      if (w > 0) top.push([joint, w]);
    });
    top.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    let sum: number = 0;
    for (let k: number = 0; k < 4 && k < top.length; ++k) sum += top[k]![1];
    if (!(sum > 0)) continue;
    solved[i] = 1;
    for (let k: number = 0; k < 4; ++k) {
      solvedJoint[4 * i + k] = k < top.length ? top[k]![0] : top[0]![0];
      solvedShare[4 * i + k] = k < top.length ? top[k]![1] / sum : 0;
    }
  }
  for (let v: number = 0; v < vertexCount; ++v) {
    const i: number = unknown[coincident[v]!]!;
    if (i === -1 || solved[i] === 0) continue;
    for (let k: number = 0; k < 4; ++k) {
      boneIndices[4 * v + k] = solvedJoint[4 * i + k]!;
      weights[4 * v + k] = solvedShare[4 * i + k]!;
    }
  }
}
