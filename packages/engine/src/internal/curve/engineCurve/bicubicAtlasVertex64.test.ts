import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieBicubicAtlas64, IAutoMovieBicubicAtlasTessellation64, IAutoMovieBicubicAtlasVertex64, IAutoMovieCanonicalBoundaryPhase64 } from "@automovie/interface";

import { ATLAS_CORNERS } from "./ATLAS_CORNERS";
import { ATLAS_SIDES } from "./ATLAS_SIDES";
import { bicubicAtlasPlan64 } from "./bicubicAtlasPlan64";
import { bicubicAtlasRegistry64 } from "./bicubicAtlasRegistry64";
import { bicubicAtlasVertex64 } from "./bicubicAtlasVertex64";

const ids: number[] = Array.from({ length: 16 }, (_: unknown, i: number): number => i);
const plane: AutoMovieVector3Tuple[] = ids.map((id: number): AutoMovieVector3Tuple => [id % 4, 0, Math.floor(id / 4)]);
const input: IAutoMovieBicubicAtlasTessellation64.IInput = {
  topologyDomain: "vertex",
  controlsMm: plane,
  patches: [{ id: "first", controlIds: ids }],
  toleranceMm: 0.01,
  maxCells: 2,
  maxVerticesPerChunk: 64,
};

interface IHarness {
  vertex: (sample: IAutoMovieBicubicAtlas64.ISample) => IAutoMovieBicubicAtlas64.IVertex;
  chunk: IAutoMovieBicubicAtlasTessellation64.IChunk;
  cursor: IAutoMovieBicubicAtlasVertex64.ICursor;
  summary: IAutoMovieBicubicAtlasTessellation64.ISummary;
}
// The plane's own jet: position (3u, 0, 3v) mm with the y normal, regular unless told otherwise.
const harness = (jet: IAutoMovieBicubicAtlasVertex64.Jet = (_: number, u: number, v: number) => ({ position: [3 * u, 0, 3 * v], normal: [0, 1, 0], regular: true }), next: number = 0): IHarness => {
  const prepared = bicubicAtlasPlan64(input, ATLAS_SIDES, ATLAS_CORNERS);
  const registered = bicubicAtlasRegistry64(input, prepared, ATLAS_SIDES, ATLAS_CORNERS);
  const phaseMaps: Map<number, IAutoMovieCanonicalBoundaryPhase64[]>[] = [0, 1, 2, 3].map((side: number) => {
    const map: Map<number, IAutoMovieCanonicalBoundaryPhase64[]> = new Map();
    const edge = registered.patchEdges[0]![side];
    const occurrence = registered.occurrences[0]![side];
    for (const phase of edge?.samples ?? []) {
      const t: number = occurrence!.requests.get(phase.key)!;
      map.set(t, [...(map.get(t) ?? []), phase]);
    }
    return map;
  });
  const chunk = {
    patch: "first",
    vertexStart: 0,
    positions: [],
    normals: [],
    physicalVertexIds: [],
    indices: [],
    faceRanges: [],
    diagnostics: [],
    counts: { cells: 0, retainedCoarseCells: 0, vertices: 0, triangles: 0, omittedZeroAreaTriangles: 0, unresolvedVertexNormals: 0, maxErrorBoundMm: 0 },
  } as unknown as IAutoMovieBicubicAtlasTessellation64.IChunk;
  const cursor: IAutoMovieBicubicAtlasVertex64.ICursor = { nextIndex: next };
  const vertex = bicubicAtlasVertex64(
    input,
    prepared,
    registered,
    0,
    input.patches[0]!,
    phaseMaps,
    new Map(),
    cursor,
    () => chunk,
    jet,
    (_: number, t: number): [number, number] => [t, 0],
    ATLAS_SIDES,
  );
  return { vertex, chunk, cursor, summary: registered.summary };
};

describe("bicubicAtlasVertex64", () => {
  test("emits an interior vertex from the jet in metres under its patch identity", () => {
    const h: IHarness = harness();
    const made = h.vertex({ u: 0.5, v: 0.25 });
    assert.deepEqual(made, { index: 0, position: [0.0015, 0, 0.00075] });
    assert.deepEqual(h.chunk.positions, [0.0015, 0, 0.00075]);
    assert.deepEqual(h.chunk.normals, [0, 1, 0]);
    assert.deepEqual(h.chunk.physicalVertexIds, ["vertex:patch:first:u:0.5:v:0.25"]);
    assert.equal(h.chunk.counts.vertices, 1);
    assert.equal(h.summary.vertices, 1);
    assert.equal(h.cursor.nextIndex, 1);
  });

  test("returns the one vertex of a repeated sample", () => {
    const h: IHarness = harness();
    const first = h.vertex({ u: 0.5, v: 0.5 });
    assert.equal(h.vertex({ u: 0.5, v: 0.5 }), first);
    assert.equal(h.cursor.nextIndex, 1);
    assert.equal(h.chunk.counts.vertices, 1);
  });

  test("places a corner at its control and keeps it on the corner record", () => {
    const h: IHarness = harness();
    const corner = h.vertex({ u: 1, v: 0 });
    // Control 3 sits at (3, 0, 0) mm.
    assert.deepEqual(corner.position, [0.003, 0, 0]);
    assert.match(h.chunk.physicalVertexIds[0]!, /^vertex:control:3$/);
  });

  test("counts an irregular normal", () => {
    const h: IHarness = harness((_: number, u: number, v: number) => ({ position: [u, 0, v], normal: [0, 0, 0], regular: false }));
    h.vertex({ u: 0.5, v: 0.5 });
    assert.equal(h.chunk.counts.unresolvedVertexNormals, 1);
  });

  test("refuses an overflowed position and an exhausted index", () => {
    assert.throws(
      () => harness(() => ({ position: [Infinity, 0, 0], normal: [0, 1, 0], regular: true })).vertex({ u: 0.5, v: 0.5 }),
      /overflowed generated position/,
    );
    assert.throws(() => harness(undefined, Number.MAX_SAFE_INTEGER).vertex({ u: 0.5, v: 0.5 }), /resource-unprocessed: global vertex index exhausted/);
  });
});
