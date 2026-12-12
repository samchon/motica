import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import type {
  AutoMovieVector2Tuple,
  IAutoMovieResult,
  IAutoMovieLoftContract,
  IAutoMovieSolidBlendChain,
  IAutoMovieSolidBody,
  IAutoMovieSolidClip,
  IAutoMovieSolidCycle,
  IAutoMovieSolidJoin,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { carrySolidBlendRail } from "../solid-blending/carrySolidBlendRail";
import { raiseSolidBlendGuide } from "../solid-blending/raiseSolidBlendGuide";
import { solidCycleCopy } from "../solid-cycle/solidCycleCopy";
import { solidBlendChainOf } from "../solid-join/solidBlendChainOf";
import { solidChainSurface } from "../solid-join/solidChainSurface";
import { solidDiffCreate } from "../solid-join/solidDiffCreate";
import { solidJoinCreate } from "../solid-join/solidJoinCreate";
import { solidMergeCreate } from "../solid-join/solidMergeCreate";
import { solidMeshWriteOwner } from "../solid-mesh/solidMeshWriteOwner";
import { solidMeshWriteVertex } from "../solid-mesh/solidMeshWriteVertex";
import { solidClipRail } from "../solid-rail/solidClipRail";
import { solidClipTrim } from "../solid-rail/solidClipTrim";
import { solidBodyMergeAtlas } from "./solidBodyMergeAtlas";
import { solidBodyMergeReverses } from "./solidBodyMergeReverses";
import type { IPreparedSolidBodyBand } from "./IPreparedSolidBodyBand";

export function solidBodyMergeMerge(
  body: IAutoMovieSolidBody.IBody,
  input: IAutoMovieSolidBody.IMerge,
): IAutoMovieResult<IAutoMovieSolidBody.IMerged, IAutoMovieGeometryError> {
  /*
   * Diagnostics retained in their original production order.
   */
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [];
  // Returned rail/trim failures restore these populations; callback throws remain uncaught.

  /*
   * Original face population restored on a returned failure.
   */
  const faceCount: number = body.faces.length;

  /*
   * Cycle copies isolate rollback from in-place clipping.
   */
  const cycles: IAutoMovieSolidCycle.ICycle[][] = body.faces.map(
    (f: IAutoMovieSolidBody.IFace): IAutoMovieSolidCycle.ICycle[] =>
      f.cycles.map(solidCycleCopy),
  );

  /*
   * Scalar-array and owner populations, rather than vertex counts.
   */
  const positions: number = body.mesh.positions.length;
  const coordinates: number = body.mesh.coordinates.length;
  const indices: number = body.mesh.indices.length;
  const owners: number = body.mesh.owners.length;

  /*
   * Restore exactly the original checkpoint and return its diagnostic.
   */
  function fail(
    contract: string,
    detail: string,
    failure: IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> =
      refuseGeometry("construction", detail, {
        path: `body.${body.name}.${input.name}.${contract}`,
      }),
  ): IAutoMovieResult.IFailure<IAutoMovieSolidBody.IMerged, IAutoMovieGeometryError> {
    diagnostics.push({
      producer: `solid.body.${body.name}.${input.name}`,
      level: 6,
      contract,
      detail,
    });
    body.faces.length = faceCount;
    body.faces.forEach(
      (f: IAutoMovieSolidBody.IFace, i: number): void =>
        void (f.cycles = cycles[i]!),
    );
    body.mesh.positions.length = positions;
    body.mesh.coordinates.length = coordinates;
    body.mesh.indices.length = indices;
    body.mesh.owners.length = owners;
    return { ...failure, value: { blend: null, join: null, diagnostics } };
  }

  // The part's face, and the host as the atlas of every other face.

  /*
   * Existing part index, or the original new-part sentinel.
   */
  const selected: IAutoMovieSolidBody.IMergePart =
    typeof input.part === "number"
      ? { type: "index", index: input.part }
      : input.part.type === undefined
        ? { type: "face", face: input.part }
        : input.part;
  if (
    selected.type === "index" &&
    (selected.index < 0 || selected.index >= body.faces.length)
  )
    return fail(
      "part",
      `face index ${selected.index} does not identify an existing face`,
    );
  const known: number = selected.type === "index" ? selected.index : -1;

  /*
   * Original part surface reference supplied to the join.
   */
  const partSurface: IAutoMovieSolidSurface =
    selected.type === "index"
      ? body.faces[selected.index]!.surface
      : selected.face.surface;

  /*
   * Frozen host atlas paired with its body-face identifiers.
   */
  const {
    atlas: host,
    index,
  }: IAutoMovieSolidBody.IAtlasResult = solidBodyMergeAtlas(
    body,
    known,
  );

  /*
   * Existing merge/diff result before a new body face is appended.
   */
  const joinInput: IAutoMovieSolidJoin.IInput = {
    ...input.join,
    part: partSurface,
    host: { type: "atlas", atlas: host },
  };
  const created: IAutoMovieSolidJoin.IResult = (
    input.kind === "merge" ? solidMergeCreate : solidDiffCreate
  )(joinInput);
  diagnostics.push(...created.diagnostics);
  if (created.join === null) {
    const finding = refuseGeometry("construction", "The part and host have no admitted join.", {
      path: `body.${body.name}.${input.name}.join`, value: created.diagnostics,
    });
    return { ...finding, value: { blend: null, join: null, diagnostics } };
  }

  /*
   * Accepted join whose original callbacks supply the rails.
   */
  let join: IAutoMovieSolidJoin.IJoin = created.join;
  function prepareBand(join: IAutoMovieSolidJoin.IJoin): IAutoMovieResult<IPreparedSolidBodyBand, IAutoMovieGeometryError, null> {
    const blend = solidBlendChainOf(input.name, join, input.count);
    if (blend === null)
      return refuseGeometry("construction", "a column of the blend has no rail", {
        path: "blend.rails", value: input.name,
      });
    const preparedSurface = solidChainSurface(blend.chain);
    if (!preparedSurface.success) return preparedSurface;
    const blendSurface = preparedSurface.value;
    const carriedResult =
      input.kind === "merge" && blend.parameter === "arc"
        ? carrySolidBlendRail(blendSurface, blend, host.faces, partSurface)
        : null;
    if (carriedResult !== null && !carriedResult.success) return carriedResult;
    const carried: IPreparedSolidBodyBand["carried"] = carriedResult?.value ?? null;
    const registered = carried?.surface ?? blendSurface;
    const guide =
      input.interiorGuide === undefined
        ? null
        : raiseSolidBlendGuide(registered, blend, input.interiorGuide);
    if (guide !== null && !guide.success) return guide;
    if (guide?.value === null)
      return refuseGeometry("construction", "the interior guide has no regular rail chord", {
        path: "interiorGuide", value: input.interiorGuide,
      });
    const guidedSurface: IAutoMovieSolidSurface = guide?.value ?? registered;
    const rows: number = Math.max(input.rows, carried?.minimumRows ?? 0);
    return {
      success: true,
      value: { blend, blendSurface, carried, guidedSurface, rows },
      ...(guide?.warnings === undefined ? {} : { warnings: guide.warnings }),
    };
  }
  const prepared = prepareBand(join);
  if (!prepared.success) return fail("blend surface", readGeometryFailureReason(prepared), prepared);
  let band: IPreparedSolidBodyBand = prepared.value;
  // The co-normal repair can fold after the original column check. Try the
  // same contact with the lean in its receiving chart. The sampled normals
  // select an improvement while the original join keeps its own admission.
  if (
    input.kind === "merge" &&
    joinInput.parameter?.kind === "arc" &&
    joinInput.parameter.lean === true &&
    band.carried?.minimumRows !== undefined
  ) {
    const reversed = solidBodyMergeReverses(band.guidedSurface, band.blend.length, band.rows, input.count);
    if (!reversed.success) return fail("blend surface", readGeometryFailureReason(reversed), reversed);
    if (reversed.value) {
      const projected: IAutoMovieSolidJoin.IResult = solidJoinCreate(
        { ...joinInput, curve: join.curve }, "outside", true,
      );
      if (projected.join !== null) {
        const next = prepareBand(projected.join);
        if (next.success) {
          const alternative = next.value;
          const folded = solidBodyMergeReverses(
            alternative.guidedSurface, alternative.blend.length, alternative.rows, input.count,
          );
          if (folded.success && !folded.value) {
            join = projected.join;
            band = alternative;
          }
        }
      }
    }
  }
  const { blend, blendSurface, carried, guidedSurface, rows } = band;
  // The faces: the part's (new or known) and the blend's.

  /*
   * Reuse the existing face or append the new part in order.
   */
  const part: number =
    selected.type === "index"
      ? selected.index
      : body.faces.push({
          ...selected.face,
          cycles: [],
          inverted: input.kind === "diff",
        }) - 1;

  /*
   * Body index reserved for the next blend face.
   */
  const blendFace: number = body.faces.length;
  const stations: number[] = Array.from(
    { length: rows + 1 },
    (_: unknown, i: number): number => (blend.length * i) / rows,
  );
  body.faces.push({
    surface: guidedSurface,
    stations,
    phases: Array.from(
      { length: input.count },
      (_: unknown, k: number): number => (2 * Math.PI * k) / input.count,
    ),
    cycles: [],
  });

  // The host rail with the crossings between faces, and the part rail.

  /*
   * Host rail including existing cross-face bisection observations.
   */
  const railResult: IAutoMovieResult<IAutoMovieSolidClip.IRailPoint[], IAutoMovieGeometryError, null> =
    solidClipRail(body, join, blend, index, input.count);
  if (!railResult.success)
    return fail(
      "rails",
      `the host rail's crossing between two faces could not be placed: ${readGeometryFailureReason(railResult)}`,
      railResult,
    );
  const rail: IAutoMovieSolidClip.IRailPoint[] = railResult.value;

  /*
   * Existing unique-name mesh owner, registered on first use.
   */
  const partOwner: number = solidMeshWriteOwner(body.mesh, partSurface);

  /*
   * One evaluated part-rail vertex for each original column.
   */
  const partVertices: number[] = [];
  for (const c of blend.part.chart) {
    const jet = partSurface.jet(c[0], c[1]);
    if (!jet.success) return fail("part rail", readGeometryFailureReason(jet), jet);
    partVertices.push(solidMeshWriteVertex(
        body.mesh,
        jet.value.p,
        partOwner,
        c[0],
        c[1],
    ));
  }

  /*
   * Original uniform column phase, radians.
   */
  function phase(k: number): number {
    return (2 * Math.PI * k) / input.count;
  }

  // The blend face's two station-end cycles.
  body.faces[blendFace]!.cycles.push(
    {
      kind: "start",
      ...(carried === null ? {} : { exact: carried.start.band }),
      vertices: rail.map(
        (r: IAutoMovieSolidClip.IRailPoint): number => r.vertex,
      ),
      chart: rail.map(
        (r: IAutoMovieSolidClip.IRailPoint): AutoMovieVector2Tuple => [0, r.phase],
      ),
      neighbours: rail.map(
        (
          r: IAutoMovieSolidClip.IRailPoint,
          k: number,
        ): IAutoMovieSolidCycle.INeighbour => {
          /*
           * Following rail point for this directed neighbour segment.
           */
          const next: IAutoMovieSolidClip.IRailPoint =
            rail[(k + 1) % rail.length]!;

          /*
           * Original common-face choice, including its first-face fallback.
           */
          const face: number =
            r.faces.find((f: number): boolean => next.faces.includes(f)) ??
            (r.faces[0] as number);
          return {
            face,
            from: r.chart.get(face)!,
            to: next.chart.get(face)!,
          };
        },
      ),
    },
    {
      kind: "end",
      ...(carried === null ? {} : { exact: carried.end.band }),
      // Its own copy: a later clip splices vertices into one face's cycle in place, which must not reach the other's.
      vertices: partVertices.slice(),
      chart: partVertices.map((_: number, k: number): AutoMovieVector2Tuple => [
        blend.length,
        phase(k),
      ]),
      neighbours: partVertices.map(
        (_: number, k: number): IAutoMovieSolidCycle.INeighbour => ({
          face: part,
          from: blend.part.chart[k]!,
          to: blend.part.chart[(k + 1) % partVertices.length]!,
        }),
      ),
    },
  );

  // The part face's rail cycle.
  body.faces[part]!.cycles.push({
    kind: blend.part.kind,
    ...(carried === null ? {} : { exact: carried.end.owner }),
    vertices: partVertices,
    chart: blend.part.chart.map((c: AutoMovieVector2Tuple): AutoMovieVector2Tuple => [
      c[0],
      c[1],
    ]),
    neighbours: partVertices.map(
      (_: number, k: number): IAutoMovieSolidCycle.INeighbour => ({
        face: blendFace,
        from: [blend.length, phase(k)],
        to: [
          blend.length,
          phase((k + 1) % partVertices.length) +
            (k + 1 === partVertices.length ? 2 * Math.PI : 0),
        ],
      }),
    ),
  });

  // Every host face the rail runs over.

  /*
   * Existing clipping reason that triggers the returned-failure rollback.
   */
  const clipped: IAutoMovieResult<null, IAutoMovieGeometryError, null> = solidClipTrim(
    body,
    rail,
    blendFace,
    blend.host.kind,
    carried?.start.owner,
  );
  if (!clipped.success) return fail("trim", readGeometryFailureReason(clipped), clipped);
  const published: IAutoMovieSolidBlendChain.IBlend =
    guidedSurface === blendSurface
      ? blend
      : {
          ...blend,
          chain: {
            ...blend.chain,
            solid: { surface: guidedSurface, stations },
          },
        };
  body.blends.push(published);
  return { success: true, value: { blend: published, join, diagnostics } };
}
