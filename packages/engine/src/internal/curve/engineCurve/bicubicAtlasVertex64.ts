import {
  type AutoMovieBernsteinPolynomial64,
  type AutoMovieVector3Tuple,
  type IAutoMovieBicubicAtlas64,
  type IAutoMovieBicubicAtlasPlan64,
  type IAutoMovieBicubicAtlasRegistry64,
  type IAutoMovieBicubicAtlasTessellation64,
  type IAutoMovieBicubicAtlasVertex64,
  type IAutoMovieCanonicalBoundaryPhase64,
} from "@automovie/interface";

import { AutoMovieEngineBernsteinAlgebra64 } from "../../../geometry/AutoMovieEngineBernsteinAlgebra64";
import { AutoMovieEngineMath } from "../../../math/AutoMovieEngineMath";
import { clone as clone64 } from "../engineCurveMath64/clone";
import { scale as scale64 } from "../engineCurveMath64/scale";
import type { IBicubicAtlasVertex64Owner } from "./IBicubicAtlasVertex64Owner";

/**
 * Create a patch vertex owner.
 *
 * Each allocation reads the live generator chunk.
 */
export function bicubicAtlasVertex64(
  input: IAutoMovieBicubicAtlasTessellation64.IInput,
  prepared: IAutoMovieBicubicAtlasPlan64.IResult,
  registered: IAutoMovieBicubicAtlasRegistry64.IResult,
  p: number,
  patch: IAutoMovieBicubicAtlas64.IPatch,
  phaseMaps: Map<number, IAutoMovieCanonicalBoundaryPhase64[]>[],
  local: Map<string, IAutoMovieBicubicAtlas64.IVertex>,
  cursor: IAutoMovieBicubicAtlasVertex64.ICursor,
  currentChunk: () => IAutoMovieBicubicAtlasTessellation64.IChunk,
  jet: IAutoMovieBicubicAtlasVertex64.Jet,
  edgeUV: (side: number, t: number) => [number, number],
  SIDES: readonly (readonly number[])[],
): (
  sample: IAutoMovieBicubicAtlas64.ISample,
) => IAutoMovieBicubicAtlas64.IVertex {
  const { plans, boundary, fanVertices }: IAutoMovieBicubicAtlasPlan64.IResult =
    prepared;
  const { root, canonicalPoint }: typeof boundary = boundary;
  const {
    corners,
    patchEdges,
    occurrences,
    summary,
  }: IAutoMovieBicubicAtlasRegistry64.IResult = registered;
  function vertex(
    sample: IAutoMovieBicubicAtlas64.ISample,
  ): IAutoMovieBicubicAtlas64.IVertex {
    const chunk: IAutoMovieBicubicAtlasTessellation64.IChunk = currentChunk();
    const { u, v }: IAutoMovieBicubicAtlas64.ISample = sample;
    const key: string = `${u}:${v}:${sample.phase?.key ?? "interior"}`,
      previous: IAutoMovieBicubicAtlas64.IVertex | undefined = local.get(key);
    if (previous) return previous;
    const isCorner: boolean = (u === 0 || u === 1) && (v === 0 || v === 1);
    const touchingSides: number[] = [
      v === 0 ? 0 : -1,
      u === 1 ? 1 : -1,
      v === 1 ? 2 : -1,
      u === 0 ? 3 : -1,
    ].filter((value: number): boolean => value >= 0);
    const side: number =
      sample.side ??
      touchingSides.find(
        (candidate: number): boolean =>
          occurrences[p]![candidate]?.binding !== undefined,
      ) ??
      touchingSides[0] ??
      -1;
    const cornerId: number = isCorner
      ? patch.controlIds[(v === 1 ? 12 : 0) + (u === 1 ? 3 : 0)]!
      : -1;
    const corner: IAutoMovieBicubicAtlas64.ICorner | undefined = isCorner
      ? corners.get(root(`control:${cornerId}`))
      : undefined;
    const edge: IAutoMovieBicubicAtlas64.IEdge | undefined = side >= 0
      ? patchEdges[p]![side]
      : undefined;
    const requested: IAutoMovieCanonicalBoundaryPhase64 | undefined =
      sample.phase ??
      (side >= 0
        ? phaseMaps[side]!.get(side % 2 === 0 ? u : v)?.[0]
        : undefined);
    if (
      side >= 0 &&
      (requested === undefined ||
        AutoMovieEngineMath.overflowsBinary64(requested.value))
    )
      throw new Error(
        "canonical edge phase is not representable in this chart",
      );
    const q: number = requested?.value ?? 0;
    const declared: IAutoMovieBicubicAtlas64.IOccurrence["binding"] =
      side >= 0 ? occurrences[p]![side]?.binding : undefined;
    if (declared && edge) {
      const phase: IAutoMovieCanonicalBoundaryPhase64 = requested!,
        identity: string = root(`authority:${declared.authority}:${phase.key}`);
      const fans: Map<string, IAutoMovieBicubicAtlas64.IVertex> =
        fanVertices.get(identity) ?? new Map();
      fanVertices.set(identity, fans);
      const fan: string =
        declared.legacy === undefined
          ? `explicit:${declared.normalFan}`
          : `legacy:${declared.legacy}`;
      const shared: IAutoMovieBicubicAtlas64.IVertex | undefined = fans.get(
        fan,
      );
      if (shared) {
        local.set(key, shared);
        return shared;
      }
      const position: AutoMovieVector3Tuple = canonicalPoint(
        declared.authority,
        phase,
      ),
        value: ReturnType<typeof jet> = jet(p, u, v);
      // Evaluating finite controls can overflow binary64.
      if (
        position.some(AutoMovieEngineMath.overflowsBinary64) ||
        cursor.nextIndex + 1 > Number.MAX_SAFE_INTEGER
      )
        throw new Error("Unrepresentable canonical boundary vertex");
      const result: IAutoMovieBicubicAtlas64.IVertex = {
        index: cursor.nextIndex++,
        position: scale64(position, 0.001),
      };
      chunk.positions.push(...result.position);
      chunk.normals.push(...value.normal);
      chunk.physicalVertexIds.push(`${input.topologyDomain}:${identity}`);
      chunk.counts.vertices++;
      summary.vertices++;
      if (!value.regular) chunk.counts.unresolvedVertexNormals++;
      fans.set(fan, result);
      local.set(key, result);
      return result;
    }
    const shared: IAutoMovieBicubicAtlas64.IVertex | undefined =
      corner?.vertex ?? (isCorner ? undefined : edge?.vertices.get(q));
    if (shared) {
      local.set(key, shared);
      return shared;
    }
    let owner: IBicubicAtlasVertex64Owner = { patch: p, u, v };
    let identity: string = `${input.topologyDomain}:patch:${patch.id}:u:${u}:v:${v}`;
    let position: AutoMovieVector3Tuple | undefined;
    if (corner) {
      owner = corner.owner;
      identity = `${input.topologyDomain}:${root(`control:${cornerId}`)}`;
      position = clone64(corner.position);
    } else if (edge) {
      const uv: [number, number] = edgeUV(
        edge.owner.side,
        edge.owner.reverse ? 1 - q : q,
      );
      owner = { patch: edge.owner.patch, u: uv[0], v: uv[1] };
      identity = `${input.topologyDomain}:edge:${edge.key}:phase:${q}`;
      const net: AutoMovieBernsteinPolynomial64 = SIDES[edge.owner.side]!.map(
        (slot: number): AutoMovieVector3Tuple =>
          plans[edge.owner.patch]!.grid[Math.floor(slot / 4)]![slot % 4]!,
      );
      position = AutoMovieEngineBernsteinAlgebra64.value(edge.owner.reverse ? [...net].reverse() : net, q);
    }
    const value: ReturnType<typeof jet> = jet(owner.patch, owner.u, owner.v);
    position ??= value.position;
    if (position.some(AutoMovieEngineMath.overflowsBinary64))
      throw new Error("overflowed generated position");
    if (cursor.nextIndex + 1 > Number.MAX_SAFE_INTEGER)
      throw new Error("resource-unprocessed: global vertex index exhausted");
    const result: IAutoMovieBicubicAtlas64.IVertex = {
      index: cursor.nextIndex++,
      position: scale64(position, 0.001),
    };
    chunk.positions.push(...result.position);
    chunk.normals.push(...value.normal);
    chunk.physicalVertexIds.push(identity);
    chunk.counts.vertices++;
    summary.vertices++;
    if (!value.regular) chunk.counts.unresolvedVertexNormals++;
    local.set(key, result);
    if (corner) corner.vertex = result;
    else if (edge) edge.vertices.set(q, result);
    return result;
  }

  return vertex;
}
