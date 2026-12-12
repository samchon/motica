import type {
  IAutoMovieAdmitBicubicAtlas,
  IAutoMovieBicubicAtlasGeometry,
  IAutoMovieBicubicAtlasTessellation64,
  IAutoMovieGeometryError,
  IAutoMovieMesh,
  IAutoMovieRealizeBicubicAtlas64,
  IAutoMovieResult,
} from "@automovie/interface";

import { tessellateBicubicAtlas64 } from "../curve/engineCurve/tessellateBicubicAtlas64";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { admitBicubicAtlas } from "./admitBicubicAtlas";

export function realizeBicubicAtlas64(
  input: IAutoMovieBicubicAtlasGeometry,
  options: IAutoMovieRealizeBicubicAtlas64.IOptions = {},
): IAutoMovieResult<
  IAutoMovieRealizeBicubicAtlas64.IResult,
  IAutoMovieGeometryError,
  IAutoMovieRealizeBicubicAtlas64.IResult | null
> {
  const admission: ReturnType<typeof admitBicubicAtlas> = admitBicubicAtlas(input);
  if (!admission.success && admission.value === null)
    return { ...admission, value: null };
  const admitted: IAutoMovieAdmitBicubicAtlas.IResult = admission.value!;
  let patchCoefficients: IAutoMovieBicubicAtlasTessellation64.ISummary["patchCoefficients"] =
    options.retainPatchCoefficients ? [] : undefined;
  const patchesWithCoefficients: Set<string> | undefined =
    patchCoefficients === undefined ? undefined : new Set();
  const triangleParameters: number[] | undefined =
    options.retainTriangleParameters ? [] : undefined;
  const mesh: IAutoMovieMesh = {
    positions: [],
    normals: [],
    indices: [],
    uvs: null,
    skin: null,
    physicalVertices: { sources: [], vertices: [] },
  };
  const primitiveRanges: IAutoMovieRealizeBicubicAtlas64.IPrimitiveRange[] = [];
  const diagnostics: string[] = [...admitted.diagnostics];
  const counts: IAutoMovieRealizeBicubicAtlas64.IResultCounts = {
    retainedCoarseCells: 0,
    omittedZeroAreaTriangles: 0,
    unresolvedVertexNormals: 0,
    maxErrorBoundMm: 0,
  };
  const errors: IAutoMovieGeometryError[] = admission.success ? [] : [...admission.errors];
  const warnings: IAutoMovieGeometryError[] = [...(admission.warnings ?? [])];
  function processed(reason: string, severity: IAutoMovieGeometryError["severity"], path: string = "$input.patches"): void {
    diagnostics.push(reason);
    const finding = refuseGeometry("surface", reason, { path }).errors[0]!;
    if (severity === "error") errors.push(finding);
    else warnings.push({ ...finding, severity });
  }
  const slots: Map<number, number> = new Map(
    admitted.controls.map((id: number, slot: number): [number, number] => [
      id,
      slot,
    ]),
  );
  const iterator: Generator<
    IAutoMovieBicubicAtlasTessellation64.IChunk,
    IAutoMovieBicubicAtlasTessellation64.ISummary,
    void
  > = tessellateBicubicAtlas64({
    ...(options.retainPatchCoefficients
      ? { retainPatchCoefficients: true }
      : {}),
    topologyDomain: input.topologyDomain,
    controlsMm: admitted.controls.map(
      (id: number): [number, number, number] => {
        const point: IAutoMovieBicubicAtlasGeometry["controls"][number] =
          input.controls[id]!;
        return [point.x * 1000, point.y * 1000, point.z * 1000];
      },
    ),
    patches: admitted.patches.map(
      (id: number): { id: string; controlIds: number[] } => ({
        id: input.patches[id]!.id,
        controlIds: input.patches[id]!.controlIds.map(
          (control: number): number => slots.get(control)!,
        ),
      }),
    ),
    boundaryAuthorities: admitted.boundaryAuthorities.map(
      (
        authority: NonNullable<
          IAutoMovieBicubicAtlasGeometry["boundaryAuthorities"]
        >[number],
      ): NonNullable<
        IAutoMovieBicubicAtlasTessellation64.IInput["boundaryAuthorities"]
      >[number] => ({
        id: authority.id,
        controlIds: authority.controlIds.map(
          (id: number): number => slots.get(id)!,
        ) as [number, number, number, number],
      }),
    ),
    boundaryBindings: admitted.boundaryBindings,
    toleranceMm: input.tolerance * 1000,
    maxCells: input.maxCells,
    cellBudgetPolicy: input.cellBudgetPolicy,
    maxVerticesPerChunk: Math.min(4096, input.maxVertices),
    vertexOffset: 0,
    retainTriangleParameters: options.retainTriangleParameters,
  });
  const physical: Map<string, number> = new Map();
  let complete: boolean = admitted.patches.length === input.patches.length;
  let approximationQualified: boolean = false;
  try {
    let result: ReturnType<typeof iterator.next> = iterator.next();
    while (!result.done) {
      const chunk: IAutoMovieBicubicAtlasTessellation64.IChunk = result.value;
      const vertexCount: number = mesh.positions.length / 3;
      const addedVertices: number = chunk.positions.length / 3;
      const endVertex: number = vertexCount + addedVertices;
      if (endVertex > input.maxVertices) {
        complete = false;
        processed(
          `resource-unprocessed: maxVertices before patch ${chunk.patch}`,
          "error",
          "$input.maxVertices",
        );
        break;
      }
      if (
        chunk.vertexStart !== vertexCount ||
        chunk.positions.length !== chunk.normals.length ||
        addedVertices !== chunk.physicalVertexIds.length ||
        (triangleParameters !== undefined &&
          chunk.triangleParameters?.length !== chunk.indices.length * 2) ||
        chunk.indices.some(
          (index: number): boolean =>
            index < 0 || index >= endVertex,
        )
      )
        throw new Error(
          "Atlas engine violated append-only shared mesh identity",
        );
      const firstTriangle: number = mesh.indices!.length / 3;
      if (
        patchCoefficients !== undefined &&
        chunk.indices.length > 0 &&
        chunk.patchCoefficients !== undefined &&
        !patchesWithCoefficients!.has(chunk.patch)
      ) {
        patchesWithCoefficients!.add(chunk.patch);
        patchCoefficients.push({
          patch: chunk.patch,
          gridMm: chunk.patchCoefficients,
        });
      }
      for (const value of chunk.positions) mesh.positions.push(value);
      for (const value of chunk.normals) mesh.normals!.push(value);
      for (const value of chunk.indices) mesh.indices!.push(value);
      if (triangleParameters !== undefined)
        for (const value of chunk.triangleParameters!)
          triangleParameters.push(value);
      for (let i: number = 0; i < chunk.physicalVertexIds.length; i++) {
        const id: number = vertexCount + i;
        const identity: string = chunk.physicalVertexIds[i]!;
        let owner: number | undefined = physical.get(identity);
        if (owner === undefined) {
          owner = mesh.physicalVertices!.sources.length;
          physical.set(identity, owner);
          mesh.physicalVertices!.sources.push({
            domain: input.topologyDomain,
            id,
          });
        }
        mesh.physicalVertices!.vertices.push(owner);
      }
      for (const range of chunk.faceRanges)
        primitiveRanges.push({
          patch: chunk.patch,
          firstTriangle: firstTriangle + range.triangleStart,
          triangleCount: range.triangleCount,
          u0: range.u0,
          u1: range.u1,
          v0: range.v0,
          v1: range.v1,
          approximationBoundMm: range.approximationBoundMm,
        });
      counts.retainedCoarseCells += chunk.counts.retainedCoarseCells;
      counts.omittedZeroAreaTriangles += chunk.counts.omittedZeroAreaTriangles;
      counts.unresolvedVertexNormals += chunk.counts.unresolvedVertexNormals;
      counts.maxErrorBoundMm = Math.max(
        counts.maxErrorBoundMm,
        chunk.counts.maxErrorBoundMm,
      );
      for (const diagnostic of chunk.diagnostics) processed(diagnostic, "warning");
      result = iterator.next();
    }
    if (result.done) {
      if (patchCoefficients !== undefined) {
        const retained: Set<string> = new Set(
          primitiveRanges.map(
            (range: IAutoMovieRealizeBicubicAtlas64.IPrimitiveRange): string =>
              range.patch,
          ),
        );
        patchCoefficients = (result.value.patchCoefficients ?? []).filter(
          (
            patch: NonNullable<
              IAutoMovieBicubicAtlasTessellation64.ISummary["patchCoefficients"]
            >[number],
          ): boolean => retained.has(patch.patch),
        );
      }
      complete &&= result.value.omittedPatches === 0;
      approximationQualified = result.value.approximationQualified && complete;
      for (const diagnostic of result.value.diagnostics)
        processed(diagnostic, result.value.omittedPatches === 0 ? "warning" : "error");
    }
  } finally {
    iterator.return({
      patches: 0,
      omittedPatches: 0,
      approximationQualified: false,
      retainedCoarseCells: 0,
      vertices: 0,
      triangles: 0,
      diagnostics: [],
    });
  }
  if (!complete || counts.omittedZeroAreaTriangles || !mesh.indices!.length) {
    // Streaming consumers may still refer to earlier suffixes, so compaction
    // belongs after generator completion/cancellation, never inside a chunk.
    const vertexCount: number = mesh.positions.length / 3,
      remap: Float64Array = new Float64Array(vertexCount).fill(-1);
    for (const index of mesh.indices!) remap[index] = 0;
    let retained: number = 0;
    for (let old: number = 0; old < vertexCount; old++)
      if (remap[old] === 0) {
        remap[old] = retained;
        for (let axis: number = 0; axis < 3; axis++) {
          mesh.positions[retained * 3 + axis] = mesh.positions[old * 3 + axis]!;
          mesh.normals![retained * 3 + axis] = mesh.normals![old * 3 + axis]!;
        }
        mesh.physicalVertices!.vertices[retained] =
          mesh.physicalVertices!.vertices[old]!;
        retained++;
      }
    if (retained !== vertexCount) {
      for (let i: number = 0; i < mesh.indices!.length; i++)
        mesh.indices![i] = remap[mesh.indices![i]!]!;
      mesh.positions.length = retained * 3;
      mesh.normals!.length = retained * 3;
      mesh.physicalVertices!.vertices.length = retained;
      remap.fill(-1);
      const sources: NonNullable<
        IAutoMovieMesh["physicalVertices"]
      >["sources"] = [];
      for (let i: number = 0; i < retained; i++) {
        const original: number | null = mesh.physicalVertices!.vertices[i]!;
        if (original === null)
          throw new Error(
            "Generated atlas vertices require explicit physical ownership",
          );
        if (remap[original] === -1) {
          remap[original] = sources.length;
          sources.push(mesh.physicalVertices!.sources[original]!);
        }
        mesh.physicalVertices!.vertices[i] = remap[original]!;
      }
      mesh.physicalVertices!.sources = sources;
      processed(
        `Omitted ${vertexCount - retained} unreferenced generated render vertices after local omissions; retained physical identities and triangle ordinals are unchanged`,
        "warning",
      );
    }
  }
  if (!complete && errors.length === 0)
    processed("The atlas could not generate every declared patch.", "error");
  const value: IAutoMovieRealizeBicubicAtlas64.IResult = {
    mesh,
    ...(patchCoefficients === undefined ? {} : { patchCoefficients }),
    ...(triangleParameters === undefined ? {} : { triangleParameters }),
    complete,
    approximationQualified,
    diagnostics,
    primitiveRanges,
    counts,
  };
  if (errors.length !== 0)
    return { success: false, value: mesh.indices!.length === 0 ? null : value, errors, warnings };
  return { success: true, value, warnings };
}
