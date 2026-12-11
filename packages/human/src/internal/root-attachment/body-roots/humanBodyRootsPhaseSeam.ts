import type { IAutoMovieHumanLoftMesh } from "@automovie/interface";

/**
 * Zipper between two loops winding once round a cap pole: both put in
 * rising phase, the outer started at the vertex nearest the inner's first
 * in phase, then merged by the phase each has turned since its start.
 */
export function humanBodyRootsPhaseSeam(
  mesh: IAutoMovieHumanLoftMesh.IContext,
  inner: readonly number[],
  innerCharts: readonly [number, number][],
  outer: readonly number[],
  outerCharts: readonly [number, number][],
): void {
  function rising(charts: readonly [number, number][]): boolean {
    return (
      charts.reduce((a: number, p: [number, number], i: number): number => {
        const q: [number, number] = charts[(i + 1) % charts.length]!;
        return a + Math.atan2(Math.sin(q[1] - p[1]), Math.cos(q[1] - p[1]));
      }, 0) >= 0
    );
  }
  let innerVertices: number[] = [...inner];
  let I: [number, number][] = [...innerCharts];
  if (!rising(I)) {
    innerVertices = innerVertices.reverse();
    I = I.reverse();
  }
  let outerVertices: number[] = [...outer];
  let O: [number, number][] = [...outerCharts];
  if (!rising(O)) {
    outerVertices = outerVertices.reverse();
    O = O.reverse();
  }
  function turn(a: number, b: number): number {
    const d: number = (b - a) % (2 * Math.PI);
    return d < 0 ? d + 2 * Math.PI : d;
  }
  let first: number = 0;
  let best: number = Infinity;
  O.forEach((p: [number, number], i: number): void => {
    const d: number = Math.min(turn(I[0]![1], p[1]), turn(p[1], I[0]![1]));
    if (d < best) {
      best = d;
      first = i;
    }
  });
  O = [...O.slice(first), ...O.slice(0, first)];
  outerVertices = [
    ...outerVertices.slice(first),
    ...outerVertices.slice(0, first),
  ];
  // Phase turned from each loop's start, closing at a whole turn.
  function turned(loop: [number, number][]): number[] {
    const out: number[] = [0];
    for (let i: number = 1; i < loop.length; i++)
      out.push(out[i - 1]! + turn(loop[i - 1]![1], loop[i]![1]));
    out.push(2 * Math.PI);
    return out;
  }
  const fi: number[] = turned(I);
  const fo: number[] = turned(O);
  let i: number = 0;
  let j: number = 0;
  const n: number = I.length;
  const m: number = O.length;
  while (i < n || j < m) {
    const advanceInner: boolean = j >= m || (i < n && fi[i + 1]! <= fo[j + 1]!);
    if (advanceInner) {
      mesh.indices.push(
        innerVertices[i % n]!,
        outerVertices[j % m]!,
        innerVertices[(i + 1) % n]!,
      );
      i++;
    } else {
      mesh.indices.push(
        innerVertices[i % n]!,
        outerVertices[j % m]!,
        outerVertices[(j + 1) % m]!,
      );
      j++;
    }
  }
}
