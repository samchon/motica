import { HUMAN_MOUTH_LINING_OWNERS } from "./HUMAN_MOUTH_LINING_OWNERS";

/**
 * Identify the two lips by the oriented boundary of the recessed port.
 *
 * The port loop has positive sense on the host. On the outward-facing
 * band its upper edge advances in host phase and its lower edge retreats.
 * Both touch a single corner, which takes the upper label by convention.
 * The motion there is shared. See docs/sources/birkholz-2013-vocal-tract.md.
 *
 * @param indices The skin's triangles.
 * @param coordinates The owner, station and phase of each vertex.
 * @param owners The surface owners' names.
 * @param crease Optional output pairing the first band ring with the rim.
 * @returns +1 above, -1 below and 0 elsewhere, per vertex.
 */
export function readHumanMouthRimSides(
  indices: readonly number[],
  coordinates: ArrayLike<number>,
  owners: readonly string[],
  crease?: Map<number, number>,
): Int8Array {
  const sides: Int8Array = new Int8Array(coordinates.length / 3);
  const band: number = owners.indexOf("band.mouth");
  if (band === -1) return sides;
  const lining: Uint8Array = Uint8Array.from(owners, (name: string): number =>
    Number(HUMAN_MOUTH_LINING_OWNERS.has(name)),
  );
  const turn: number = 2 * Math.PI;
  const partial: Map<number, number> = new Map();
  const next: Map<number, number> = new Map();
  const ring: Set<number> = new Set();
  for (let t: number = 0; t < indices.length; t += 3) {
    let count: number = 0;
    let inner: number = 0;
    let outer: number = 0;
    for (let k: number = 0; k < 3; ++k) {
      if (coordinates[3 * indices[t + k]!] === band) {
        ++count;
        inner = k;
      } else outer = k;
    }
    if (count === 1) {
      const a: number = indices[t + (inner + 1) % 3]!;
      const b: number = indices[t + (inner + 2) % 3]!;
      if (lining[coordinates[3 * a]!] || lining[coordinates[3 * b]!]) continue;
      const phase: number = coordinates[3 * b + 2]! - coordinates[3 * a + 2]!;
      const side: number = Math.sign(phase - turn * Math.round(phase / turn));
      if (crease) next.set(a, b);
      for (const v of [a, b])
        if (sides[v] !== 1) sides[v] = side;
    } else if (count === 2) {
      const host: number = indices[t + outer]!;
      if (lining[coordinates[3 * host]!]) continue;
      if (!sides[host]) partial.set(host, t + outer);
      if (crease) {
        ring.add(indices[t + (outer + 1) % 3]!);
        ring.add(indices[t + (outer + 2) % 3]!);
      }
    }
  }
  // A chart fragment can include a single rim point with no host edge.
  // Only in that case use the clocks of the two exposed band samples.
  for (const [v, index] of partial) {
    if (sides[v]) continue;
    const t: number = index - index % 3;
    const a: number = indices[t + (index + 1) % 3]!;
    const b: number = indices[t + (index + 2) % 3]!;
    sides[v] = Math.sign(Math.cos(coordinates[3 * a + 2]!) + Math.cos(coordinates[3 * b + 2]!));
  }
  // The port's two rings have one vertex per column. Walk the host from
  // the right corner, where the lower arc starts, in increasing band clock.
  // Either diagonal of a quad gives the same correspondence.
  if (crease && ring.size === next.size && ring.size > 0) {
    const columns: Map<number, number> = new Map();
    for (const v of ring) {
      const clock: number = coordinates[3 * v + 2]!;
      const column: number = Math.round(clock / turn * ring.size) - Math.round(ring.size / 4);
      columns.set(column - ring.size * Math.floor(column / ring.size), v);
    }
    if (columns.size !== ring.size) return sides;
    for (const [a, b] of next) {
      if (sides[a] !== 1 || sides[b] !== -1) continue;
      let host: number | undefined = a;
      for (let i: number = 0; i < ring.size; ++i) {
        if (host === undefined || (host === a && i > 0)) break;
        crease.set(columns.get(i)!, host);
        host = next.get(host);
      }
      if (host !== a || crease.size !== ring.size) crease.clear();
      break;
    }
  }
  return sides;
}
