/**
 * Minimize the area-weighted squared distance of every triangle's
 * differential to the spectral norm ball. A vertex can affect only its
 * incident triangles. Keep that support through extrapolation within the
 * pose. See Human's docs/sources/posed-surface-strain.md.
 */
export function prepareStretchLimit(
  faces: Int32Array,
  inverse: Float64Array,
  area: Float64Array,
  active: Int32Array,
  diagonal: Float64Array,
  maximum: number,
): () => (positions: Float64Array, shift: Float64Array, rhs: Float64Array) => void {
  const first: Int32Array = new Int32Array(diagonal.length).fill(-1);
  const next: Int32Array = new Int32Array(faces.length);
  const step: Float64Array = new Float64Array(diagonal.length);
  for (const i of active) step[i] = 1 / (3 * diagonal[i]!);
  for (let t: number = 0; t < faces.length; t += 3) {
    if (!area[t / 3]) continue;
    for (let k: number = t; k < t + 3; ++k) {
      const i: number = faces[k]!;
      if (!step[i]) continue;
      next[k] = first[i]!;
      first[i] = k;
    }
  }
  const threshold: number = maximum * maximum * (1 + 64 * Number.EPSILON);
  // Nesterov's objective bound falls as 4/(k+1)^2. Bound the work on
  // inconsistent anchors at the squared relative tolerance of the fit.
  const budget: number = Math.ceil(2 / Math.sqrt(1e-6));
  const inertia: number[] = [];
  return () => {
    const previous: Float64Array = new Float64Array(3 * active.length);
    const live: Uint8Array = new Uint8Array(first.length);
    const vertices: Int32Array = new Int32Array(active.length);
    const queued: Uint8Array = new Uint8Array(area.length);
    const triangles: Int32Array = new Int32Array(area.length);
    return (
      positions: Float64Array,
      shift: Float64Array,
      rhs: Float64Array,
    ): void => {
      let rows: number = 0;
      let count: number = 0;
      let violated: boolean = false;
      for (let pass: number = 0; pass < budget; ++pass) {
        violated = false;
        const end: number = count;
        if (pass === 0) {
          for (let f: number = 0; f < area.length; ++f)
            if (area[f]) project(f);
        } else for (let k: number = 0; k < end; ++k) project(triangles[k]!);
        if (!violated) break;
        if (inertia.length === pass) inertia.push(pass / (pass + 3));
        const momentum: number = inertia[pass]!;
        let changed: boolean = false;
        for (let row: number = 0; row < rows; ++row) {
          const i: number = vertices[row]!;
          for (let d: number = 0; d < 3; ++d) {
            const index: number = 3 * i + d;
            const last: number = 3 * row + d;
            const value: number = shift[index]! - step[i]! * rhs[index]!;
            const result: number = value + momentum * (value - previous[last]!);
            if (result !== shift[index]) changed = true;
            shift[index] = result;
            previous[last] = value;
            rhs[index] = 0;
          }
        }
        if (!changed) break;
      }
      for (let i: number = 0; i < rows; ++i) live[vertices[i]!] = 0;
      for (let i: number = 0; i < count; ++i) queued[triangles[i]!] = 0;

      function project(f: number): void {
        const t: number = 3 * f;
        const a: number = faces[t]!;
        const b: number = faces[t + 1]!;
        const c: number = faces[t + 2]!;
        const x: number = edge(a, b, 0);
        const y: number = edge(a, b, 1);
        const z: number = edge(a, b, 2);
        const u: number = edge(a, c, 0);
        const v: number = edge(a, c, 1);
        const w: number = edge(a, c, 2);
        const h: number = inverse[t]!;
        const q: number = inverse[t + 1]!;
        const r: number = inverse[t + 2]!;
        const l: number = q * x + r * u;
        const m: number = q * y + r * v;
        const n: number = q * z + r * w;
        const hx: number = h * x;
        const hy: number = h * y;
        const hz: number = h * z;
        const xx: number = hx * hx + hy * hy + hz * hz;
        const yy: number = l * l + m * m + n * n;
        const trace: number = xx + yy;
        if (trace <= threshold) return;
        const xy: number = hx * l + hy * m + hz * n;
        const gap: number = Math.sqrt((xx - yy) ** 2 + 4 * xy * xy);
        const largest: number = 0.5 * (trace + gap);
        if (largest <= threshold) return;
        violated = true;
        let i: number = xx > yy ? largest - yy : xy;
        let j: number = xx > yy ? xy : largest - xx;
        const length: number = Math.sqrt(i * i + j * j);
        if (length > 0) {
          i /= length;
          j /= length;
        } else i = 1;
        accumulate(i, j, largest);
        const smallest: number = 0.5 * (trace - gap);
        if (smallest > threshold) accumulate(-j, i, smallest);

        function accumulate(s: number, t: number, square: number): void {
          const ob: number = h * s + q * t;
          const oc: number = r * t;
          const scale: number = area[f]! * (1 - maximum / Math.sqrt(square));
          const dx: number = scale * (ob * x + oc * u);
          const dy: number = scale * (ob * y + oc * v);
          const dz: number = scale * (ob * z + oc * w);
          add(a, -ob - oc);
          add(b, ob);
          add(c, oc);
          function add(index: number, share: number): void {
            if (!step[index] || !share) return;
            const base: number = 3 * index;
            if (!live[index]) {
              live[index] = 1;
              for (let k: number = first[index]!; k !== -1; k = next[k]!) {
                const face: number = Math.floor(k / 3);
                if (queued[face]) continue;
                queued[face] = 1;
                triangles[count++] = face;
              }
              for (let d: number = 0; d < 3; ++d) {
                rhs[base + d] = 0;
                previous[3 * rows + d] = shift[base + d]!;
              }
              vertices[rows++] = index;
            }
            rhs[base] = rhs[base]! + share * dx;
            rhs[base + 1] = rhs[base + 1]! + share * dy;
            rhs[base + 2] = rhs[base + 2]! + share * dz;
          }
        }
      }

      function edge(i: number, j: number, d: number): number {
        const a: number = 3 * i + d;
        const b: number = 3 * j + d;
        return positions[b]! - positions[a]! + (shift[b]! - shift[a]!);
      }
    };
  };
}
