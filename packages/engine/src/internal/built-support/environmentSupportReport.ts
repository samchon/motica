import type {
  IAutoMovieEnvironmentSupportReport,
  IAutoMoviePropBox,
  IAutoMoviePropSpec,
  IAutoMovieSetPieceSupport,
  IAutoMovieStageSetPiece,
  IAutoMovieSurface,
  IAutoMovieVector3,
  IAutoMovieWallMount,
} from "@automovie/interface";

import {
  AutoMovieEngineSupportTolerance,
} from "../../architecture/AutoMovieEngineSupportTolerance";
import { AutoMovieEngineProp } from "../../film/AutoMovieEngineProp";
import { AutoMovieEngineStaging } from "../../film/AutoMovieEngineStaging";
import { AutoMovieEngineSpace } from "../../space/AutoMovieEngineSpace";
import { footprintsOverlap } from "../built-placement/footprintsOverlap";
import { transformPoint } from "../matrix/matrix4/transformPoint";
import type { IModelRestPart } from "../model-rest-geometry/IModelRestPart";
import { modelRestFaces } from "../model-rest-geometry/modelRestFaces";
import { modelRestParts } from "../model-rest-geometry/modelRestParts";
import {
  modelRestPartsExtent,
} from "../model-rest-geometry/modelRestPartsExtent";
import { boundWorldPoints } from "../world-point-bounds/boundWorldPoints";
import type { ICandidate } from "./ICandidate";
import type {
  IEnvironmentSupportReportFace,
} from "./IEnvironmentSupportReportFace";
import type { IMeasured } from "./IMeasured";
import type { IModelRest } from "./IModelRest";
import { buildingFindings } from "./buildingFindings";
import { precedes } from "./precedes";
import { prepareGap } from "./prepareGap";
import { prepareUndersideGap } from "./prepareUndersideGap";
import { supportToleranceFinding } from "./supportToleranceFinding";

export function environmentSupportReport(
  props: IAutoMovieEnvironmentSupportReport.IProps,
): IAutoMovieEnvironmentSupportReport.IResult {
  const tolerance: number = props.tolerance ?? AutoMovieEngineSupportTolerance;
  if (tolerance < 0)
    return {
      success: false,
      value: null,
      errors: [{
        ...supportToleranceFinding("$input.tolerance", tolerance),
        reason: `environment support tolerance must be non-negative, but was ${String(tolerance)}`,
      }],
    };
  const built = buildingFindings(
    props.buildings ?? [],
    tolerance,
  );
  const walkable: readonly string[] = props.space?.walkable ?? [];
  const surfaces: IEnvironmentSupportReportFace[] = (
    props.space?.surfaces ?? []
  )
    .filter((surface: IAutoMovieSurface): boolean =>
      walkable.includes(surface.id),
    )
    .map(
      (surface: IAutoMovieSurface): IEnvironmentSupportReportFace => ({
        id: surface.id,
        readGap: prepareGap(() => AutoMovieEngineProp.preparePropSupportGap({
          polygon: AutoMovieEngineSpace.surfaceFootprint(surface),
          height: surface,
        })),
      }),
    );

  // Every measurable piece once, so each is both a subject and a candidate.
  // Each model's parts are realized once for all its occurrences, and each
  // piece's faces are read only when some other piece stands over it.
  const needed = new Set(props.set.map((piece) => piece.model));
  const rests = new Map<string, IModelRest | null>();
  for (const model of props.models) {
    if (!needed.has(model.id) || rests.has(model.id)) continue;
    const parts: IModelRestPart[] = modelRestParts(model);
    const extent: IAutoMoviePropBox | null = modelRestPartsExtent(parts);
    const corners: IAutoMovieVector3[] = [];
    if (extent !== null)
      for (const x of [extent.min.x, extent.max.x])
        for (const y of [extent.min.y, extent.max.y])
          for (const z of [extent.min.z, extent.max.z]) corners.push({ x, y, z });
    rests.set(model.id, extent === null ? null : { parts, corners });
  }
  const measured: (IMeasured | undefined)[] = [];
  props.set.forEach((piece: IAutoMovieStageSetPiece, index: number): void => {
    const rest: IModelRest | null | undefined = rests.get(piece.model);
    if (rest === undefined || rest === null) return;
    const matrix: number[] = AutoMovieEngineStaging.setPieceMatrix(piece);
    const corners: IAutoMovieVector3[] = rest.corners.map(
      (point): IAutoMovieVector3 => transformPoint(matrix, point),
    );
    measured[index] = {
      node: piece.node,
      box: boundWorldPoints(corners)!,
      corners,
      parts: rest.parts,
      matrix,
      faces: null,
      hosting: false,
    };
  });
  const pieces: IMeasured[] = measured.filter(
    (entry: IMeasured | undefined): entry is IMeasured => entry !== undefined,
  );

  // A composed building's body takes its building's verdict, and a declared
  // prop its declaration; neither is judged against hosts.
  const settled: (IAutoMovieSetPieceSupport | undefined)[] = props.set.map(
    (piece: IAutoMovieStageSetPiece): IAutoMovieSetPieceSupport | undefined =>
      built.value.find(
        (finding: IAutoMovieSetPieceSupport): boolean =>
          finding.node === piece.node,
      ) ??
      (props.props.some(
        (prop: IAutoMoviePropSpec): boolean =>
          prop.placement !== undefined && prop.node === piece.node,
      )
        ? { node: piece.node, status: "declared", gap: null, support: null }
        : undefined),
  );
  const hostsOf: (IMeasured[] | undefined)[] = props.set.map(
    (_: IAutoMovieStageSetPiece, index: number): IMeasured[] | undefined => {
      const subject: IMeasured | undefined = measured[index];
      if (settled[index] !== undefined || subject === undefined)
        return undefined;
      return pieces.filter(
        (other: IMeasured): boolean =>
          other !== subject && footprintsOverlap(subject.box, other.box),
      );
    },
  );
  for (const hosts of hostsOf)
    for (const host of hosts ?? []) host.hosting = true;
  for (const piece of pieces)
    if (piece.hosting) {
      const faces = modelRestFaces(piece.parts, piece.matrix, tolerance);
      piece.faces = {
        upward: faces.upward.map((face) =>
          prepareGap(() => AutoMovieEngineProp.preparePropSupportGap(face)),
        ),
        downward: faces.downward.map((face) => prepareGap(() => prepareUndersideGap(face))),
      };
    }

  const value = props.set.map(
    (piece: IAutoMovieStageSetPiece, index: number): IAutoMovieSetPieceSupport => {
      const node: string = piece.node;
      const verdict: IAutoMovieSetPieceSupport | undefined = settled[index];
      if (verdict !== undefined) return verdict;
      const subject: IMeasured | undefined = measured[index];
      if (subject === undefined)
        return { node, status: "unresolved", gap: null, support: null };
      const hosts: IMeasured[] = hostsOf[index]!;

      // Every face under or over the underside, the highest at or below it
      // plus the tolerance, and the one nearest it on either side.
      const candidates: ICandidate[] = [];
      for (const { id, readGap } of surfaces) {
        const gap: number | null = readGap(subject.box);
        if (gap !== null) candidates.push({ id, surface: true, gap });
      }
      for (const host of hosts)
        for (const readGap of host.faces!.upward) {
          const gap: number | null = readGap(subject.box);
          if (gap !== null)
            candidates.push({ id: host.node, surface: false, gap });
        }
      let below: ICandidate | null = null;
      let nearest: ICandidate | null = null;
      for (const candidate of candidates) {
        if (
          candidate.gap >= -tolerance &&
          (below === null ||
            precedes(candidate, below, candidate.gap, below.gap))
        )
          below = candidate;
        if (
          nearest === null ||
          precedes(
            candidate,
            nearest,
            Math.abs(candidate.gap),
            Math.abs(nearest.gap),
          )
        )
          nearest = candidate;
      }
      if (below !== null && below.gap <= tolerance)
        return { node, status: "resting", gap: below.gap, support: below.id };

      const mount: IAutoMovieWallMount | undefined = (props.mounts ?? []).find(
        (candidate: IAutoMovieWallMount): boolean => candidate.node === node,
      );
      if (mount !== undefined) {
        const back: number = Math.min(
          ...subject.corners.map(
            (corner: IAutoMovieVector3): number =>
              (corner.x - mount.point.x) * mount.normal.x +
              (corner.y - mount.point.y) * mount.normal.y +
              (corner.z - mount.point.z) * mount.normal.z,
          ),
        );
        if (Math.abs(back) <= tolerance)
          return {
            node,
            status: "wall-borne",
            gap: back,
            support: mount.wall,
          };
      }

      // The lowest underside at or above the top minus the tolerance.
      let hung: ICandidate | null = null;
      for (const host of hosts)
        for (const readGap of host.faces!.downward) {
          const gap: number | null = readGap(subject.box);
          if (gap === null || gap < -tolerance) continue;
          const candidate: ICandidate = { id: host.node, surface: false, gap };
          if (hung === null || precedes(candidate, hung, gap, hung.gap))
            hung = candidate;
        }
      if (hung !== null && hung.gap <= tolerance)
        return { node, status: "hanging", gap: hung.gap, support: hung.id };

      if (nearest === null)
        return { node, status: "floating", gap: null, support: null };
      return {
        node,
        status: nearest.gap > 0 ? "floating" : "sunk",
        gap: nearest.gap,
        support: nearest.id,
      };
    },
  );
  return { ...built, value };
}
