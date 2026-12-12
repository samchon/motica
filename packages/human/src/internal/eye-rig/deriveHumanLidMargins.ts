import type { IAutoMovieConstructionRealization } from "@automovie/interface";

import { humanEyelidPortBand } from "../head/eyelid-port/humanEyelidPortBand";
import type { IHumanLidBoundaries } from "./IHumanLidBoundaries";

/**
 * Recover the posterior edges of the tarsal shelf. A triangle joining a
 * pocket edge to the eyelid port identifies the common boundary, independent
 * of the four skin weights kept at either corner. Split that cycle at its
 * canthi, the lateral extrema in the seated head. Both paths run towards +Z.
 *
 * @param mesh Realized skin and owner charts before weight truncation.
 * @returns The posterior paths and the strip's fixed boundary for the face.
 */
export function deriveHumanLidMargins(
  mesh: Pick<IAutoMovieConstructionRealization.IMesh, "positions" | "indices" | "coordinates" | "owners">,
): IHumanLidBoundaries {
  const { indices, coordinates, positions } = mesh;
  const kind: number[] = mesh.owners.map((owner: string): number =>
    owner === "eye.pocket" || owner === "eye.pocket.mirror"
      ? 1
      : owner === humanEyelidPortBand("eye.pocket") ||
          owner === humanEyelidPortBand("eye.pocket.mirror")
        ? 2
        : 0,
  );
  const paths: Map<number, [number[], number[]]> = new Map();
  const influence: Map<number, number> = new Map();
  const boundaries: IHumanLidBoundaries = { margins: paths, influence };
  if (!kind.includes(2)) return boundaries;
  const links: Map<number, number[]> = new Map();
  function connect(a: number, b: number): void {
    const neighbours: number[] = links.get(a) ?? [];
    neighbours.push(b);
    links.set(a, neighbours);
  }
  function type(v: number): number {
    return kind[coordinates[3 * v]!]!;
  }
  for (let i: number = 0; i < indices.length; i += 3) {
    const a: number = indices[i]!;
    const b: number = indices[i + 1]!;
    const c: number = indices[i + 2]!;
    const first: number = type(a);
    const second: number = type(b);
    const third: number = type(c);
    if (first !== 2 && second !== 2 && third !== 2) continue;
    // The triangulator stores the skin-side edge in the host chart. Its
    // vertices belong to the same fixed boundary as the rest of the strip.
    influence.set(a, 1);
    influence.set(b, 1);
    influence.set(c, 1);
    if (first === 1 && second === 1) {
      connect(a, b);
      connect(b, a);
    } else if (second === 1 && third === 1) {
      connect(b, c);
      connect(c, b);
    } else if (third === 1 && first === 1) {
      connect(c, a);
      connect(a, c);
    }
  }
  function z(v: number): number {
    return positions[3 * v + 2]!;
  }
  for (const sign of [-1, 1]) {
    const cycle: number[] = [...links.keys()].filter((v: number): boolean =>
      Math.sign(z(v)) === sign,
    );
    if (cycle.length === 0) continue;
    const start: number = cycle.reduce((a: number, b: number): number => z(a) < z(b) ? a : b);
    const end: number = cycle.reduce((a: number, b: number): number => z(a) > z(b) ? a : b);
    function path(next: number): number[] {
      const arc: number[] = [start, next];
      while (next !== end) {
        const pair: number[] = links.get(next)!;
        if (pair.length !== 2 || arc.length >= cycle.length)
          throw new Error("The eyelid port has no simple posterior edge");
        next = pair[0] === arc.at(-2) ? pair[1]! : pair[0]!;
        arc.push(next);
      }
      return arc;
    }
    const edges: number[] = links.get(start)!;
    if (edges.length !== 2) throw new Error("The eyelid port has no canthal pair");
    const a: number[] = path(edges[0]!);
    const b: number[] = path(edges[1]!);
    if (a.length + b.length !== cycle.length + 2)
      throw new Error("The eyelid port has disconnected posterior edges");
    paths.set(sign, [a, b]);
  }
  return boundaries;
}
