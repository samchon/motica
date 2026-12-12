import type { IAutoMovieMeshPhysicalVertices } from "@automovie/interface";

/**
 * Assign a physical source when the first copy of a vertex appears.
 *
 * As in meshoptimizer v0.24, src/indexgenerator.cpp, generateVertexRemap,
 * a copy reads the representative's destination index. Here only duplicates
 * need a source, so defer both its ID and the output table until a second
 * vertex uses that position. This preserves the weld's discovery order.
 *
 * @param first First vertex on each physical grid point, by render index.
 * @returns Seam correspondence, or undefined for a mesh without duplicates.
 */
export function prepareHumanPhysicalVertices(
  first: Int32Array,
): IAutoMovieMeshPhysicalVertices | undefined {
  let physical: IAutoMovieMeshPhysicalVertices | undefined;
  for (let v: number = 0; v < first.length; ++v) {
    const representative: number = first[v]!;
    if (representative === v) continue;
    physical ??= {
      sources: [],
      vertices: new Array<number | null>(first.length).fill(null),
    };
    const { sources, vertices }: IAutoMovieMeshPhysicalVertices = physical;
    const id: number = vertices[representative] ?? sources.length;
    if (id === sources.length) {
      vertices[representative] = id;
      sources.push({ domain: "human.skin.seam", id });
    }
    vertices[v] = id;
  }
  return physical;
}
