import { accumulateSkinNormals } from "./accumulateSkinNormals";

/**
 * A moved point changes each adjacent face. All three vertices of that
 * face need normals from their complete fans, including rigid neighbours.
 * A second ring supplies positions only. Work on physical points and
 * expand the change set to the original source vertices at the end.
 */
export function prepareSkinNormalSupport(
  vertex: Int32Array,
  faces: Int32Array,
): (
  moved: readonly number[],
  selected: Int32Array,
  slots: Int32Array,
  read: (vertices: Int32Array, matrices: number, needed: Uint8Array) => void,
  positions: Float64Array,
  normals: Float64Array,
) => Int32Array {
  const state: Uint8Array = new Uint8Array(vertex.length);
  const needed: Uint8Array = new Uint8Array(vertex.length);
  const triangles: Int32Array = new Int32Array(faces.length / 3);
  return (
    moved: readonly number[],
    selected: Int32Array,
    slots: Int32Array,
    read: (vertices: Int32Array, matrices: number, needed: Uint8Array) => void,
    positions: Float64Array,
    normals: Float64Array,
  ): Int32Array => {
    state.fill(0);
    for (const v of moved) state[vertex[v]!] = 2;
    for (let t: number = 0; t < faces.length; t += 3) {
      const a: number = faces[t]!;
      const b: number = faces[t + 1]!;
      const c: number = faces[t + 2]!;
      if (state[a] !== 2 && state[b] !== 2 && state[c] !== 2) continue;
      if (!state[a]) state[a] = 1;
      if (!state[b]) state[b] = 1;
      if (!state[c]) state[c] = 1;
    }
    const affected: number[] = [];
    const extra: number[] = [];
    needed.fill(0);
    for (let i: number = 0; i < vertex.length; ++i) {
      const v: number = vertex[i]!;
      if (!state[v]) continue;
      affected.push(i);
      if (slots[i] === -1) extra.push(i);
      needed[v] = 1;
    }
    const matrices: number = extra.length;
    let count: number = 0;
    for (let t: number = 0; t < faces.length; t += 3) {
      if (!state[faces[t]!] && !state[faces[t + 1]!] && !state[faces[t + 2]!])
        continue;
      triangles[count++] = t;
      for (let k: number = t; k < t + 3; ++k) needed[faces[k]!] = 1;
    }
    for (const v of selected) needed[v] = 0;
    for (let i: number = 0; i < needed.length; ++i)
      if (needed[i] && !state[i]) extra.push(i);
    if (extra.length) read(Int32Array.from(extra), matrices, needed);
    accumulateSkinNormals(faces, triangles.subarray(0, count), positions, normals);
    return Int32Array.from(affected);
  };
}
