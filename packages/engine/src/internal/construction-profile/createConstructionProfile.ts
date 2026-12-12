import type {
  IAutoMovieConstructionProfile,
  IAutoMovieConstructionProfileRegion,
  IAutoMovieConstructionProfileSource,
  IAutoMovieGeometryError,
  IAutoMoviePreparedConstructionProfile,
  IAutoMovieResult,
  IAutoMovieSolidAtlas,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { ICreateConstructionProfilePiece } from "./ICreateConstructionProfilePiece";
import { admitConstructionProfileTopology } from "./admitConstructionProfileTopology";
import { constructionProfileSurface } from "./constructionProfileSurface";
import { createConstructionProfileInside } from "./createConstructionProfileInside";
import { createConstructionProfileInterval } from "./createConstructionProfileInterval";
import { createConstructionProfileJoined } from "./createConstructionProfileJoined";
import { createConstructionProfilePhase } from "./createConstructionProfilePhase";

export function createConstructionProfile(
  source: IAutoMovieConstructionProfileSource,
): IAutoMovieResult<IAutoMoviePreparedConstructionProfile.IPrepared, IAutoMovieGeometryError, null> {
  const definition: IAutoMovieConstructionProfile = structuredClone(
    source.definition,
  );
  if (
    !definition.name ||
    !createConstructionProfileInterval({
      start: 1000 * definition.domain.start, end: 1000 * definition.domain.end,
    }) ||
    definition.plane !== source.plane.id ||
    !definition.revisions.source ||
    !definition.revisions.constraints ||
    !definition.revisions.topology
  )
    return refuseGeometry(
      "construction",
      "The original profile has no retained domain or matching plane owner.",
      { path: "definition", value: definition },
    );
  const topology = admitConstructionProfileTopology(definition, source);
  if (!topology.success) return topology;
  const records: ICreateConstructionProfilePiece[] = [];
  const byPiece: Map<string, ICreateConstructionProfilePiece> = new Map();
  const byLoop: Map<string, ICreateConstructionProfilePiece[]> = new Map();
  const byRegion: Map<string, IAutoMovieConstructionProfileRegion> =
    new Map();
  for (const loop of definition.loops) {
    if (
      !loop.id ||
      byLoop.has(loop.id) ||
      !createConstructionProfileInterval(loop.domain) ||
      !createConstructionProfileInside(loop.domain, definition.domain) ||
      loop.pieces.length === 0 ||
      (loop.orientation !== 1 && loop.orientation !== -1) ||
      (loop.surfaceOrientation !== undefined &&
        loop.surfaceOrientation !== 1 &&
        loop.surfaceOrientation !== -1) ||
      (loop.kind !== "outer" && loop.kind !== "hole")
    )
      return refuseGeometry(
        "construction",
        "The original profile has a malformed, duplicate or empty loop.",
        { path: `definition.loops.${loop.id}`, value: loop },
      );
    const offset: number = records.length;
    const loopRecords: ICreateConstructionProfilePiece[] = [];
    byLoop.set(loop.id, loopRecords);
    for (const piece of loop.pieces) {
      const curve: IAutoMovieConstructionProfileSource.ICurve | undefined =
        source.curves.get(piece.source);
      if (
        !piece.id ||
        byPiece.has(piece.id) ||
        !piece.branch ||
        !createConstructionProfileInterval(piece.clock) ||
        (piece.direction !== 1 && piece.direction !== -1) ||
        curve === undefined ||
        !createConstructionProfileInterval(curve.domain) ||
        !createConstructionProfileInterval(curve.clock) ||
        !createConstructionProfileInside(
          { start: 1000 * loop.domain.start, end: 1000 * loop.domain.end },
          curve.domain,
        ) ||
        !createConstructionProfileInside(piece.clock, curve.clock)
      )
        return refuseGeometry(
          "construction",
          `Original profile piece ${piece.id} has an unavailable owner or invalid interval.`,
          { path: `definition.loops.${loop.id}.pieces.${piece.id}`, value: piece },
        );
      const retained = constructionProfileSurface(
        source, definition.name, loop, piece, curve,
      );
      if (!retained.success) return retained;
      const index: number = records.length;
      const record: ICreateConstructionProfilePiece = {
        index,
        previous:
          offset +
          ((index - offset + loop.pieces.length - 1) % loop.pieces.length),
        next: offset + ((index - offset + 1) % loop.pieces.length),
        piece,
        loop,
        curve,
        surface: retained.value,
      };
      records.push(record);
      loopRecords.push(record);
      byPiece.set(piece.id, record);
    }
  }
  if (records.length === 0)
    return refuseGeometry(
      "construction",
      "An original profile needs at least one actual loop.",
      { path: "definition.loops", value: definition.loops },
    );
  const guideIds: Set<string> = new Set();
  for (const guide of definition.guides) {
    const record: ICreateConstructionProfilePiece | undefined = byPiece.get(
      guide.piece,
    );
    if (
      !guide.id ||
      guideIds.has(guide.id) ||
      record === undefined ||
      guide.clock < record.piece.clock.start ||
      guide.clock > record.piece.clock.end
    )
      return refuseGeometry(
        "construction",
        `Original guide ${guide.id} has no valid piece/clock address.`,
        { path: `definition.guides.${guide.id}`, value: guide },
      );
    guideIds.add(guide.id);
  }
  const regionPieces: Map<string, Set<string>> = new Map();
  for (const region of definition.regions) {
    if (
      !region.id ||
      byRegion.has(region.id) ||
      !region.material ||
      !region.binding ||
      region.pieces.length === 0 ||
      region.pieces.some((id: string): boolean => !byPiece.has(id))
    )
      return refuseGeometry(
        "construction",
        `Original region ${region.id} has no valid piece/material/binding address.`,
        { path: `definition.regions.${region.id}`, value: region },
      );
    const domain: IAutoMovieConstructionProfile.IInterval =
      region.domain ?? definition.domain;
    const hasTrim: boolean =
      region.trim !== undefined && region.trim !== null;
    const trim: IAutoMovieConstructionProfileSource.IRegion | undefined =
      hasTrim ? source.regions?.get(region.trim!) : undefined;
    if (
      !createConstructionProfileInterval(domain) ||
      !createConstructionProfileInside(domain, definition.domain) ||
      (hasTrim &&
        (trim === undefined ||
          !createConstructionProfileInterval(trim.domain) ||
          !createConstructionProfileInside({ start: 1000 * domain.start, end: 1000 * domain.end }, trim.domain)))
    )
      return refuseGeometry(
        "construction",
        `Original region ${region.id} has an unavailable active domain or trim owner.`,
        { path: `definition.regions.${region.id}`, value: region },
      );
    regionPieces.set(region.id, new Set(region.pieces));
    byRegion.set(region.id, region);
  }
  const surfaces: Map<string, IAutoMovieSolidSurface> = new Map();
  const originals: Map<string, IAutoMovieSolidSurface> = new Map();
  for (const record of records) {
    const original = constructionProfileSurface(
      source,
      definition.name,
      record.loop,
      record.piece,
      record.curve,
      record.curve.domain,
    );
    if (!original.success) return original;
    surfaces.set(record.piece.id, record.surface);
    originals.set(record.piece.id, original.value);
  }
  const atlas: IAutoMovieSolidAtlas = {
    name: definition.name,
    faces: records.map(
      (record: ICreateConstructionProfilePiece): IAutoMovieSolidSurface => record.surface,
    ),
    kept: (face: number, u: number, v: number): ReturnType<IAutoMovieSolidAtlas["kept"]> => {
      const current: ICreateConstructionProfilePiece | undefined = records[face];
      return {
        success: true,
        value: current !== undefined &&
          u >= current.surface.domain![0] &&
          u <= current.surface.domain![1] &&
          (current.surface.period !== undefined || (v >= 0 && v <= 1)),
      };
    },
    across: (
      face: number,
      u: number,
      v: number,
    ): IAutoMovieResult<IAutoMovieSolidAtlas.IAcrossResult | null, IAutoMovieGeometryError, null> => {
      const current: ICreateConstructionProfilePiece | undefined = records[face];
      if (
        current === undefined ||
        current.surface.period !== undefined ||
        u < current.surface.domain![0] ||
        u > current.surface.domain![1] ||
        (v >= 0 && v <= 1)
      )
        return { success: true, value: null };
      const neighbor: number = v < 0 ? current.previous : current.next;
      const target: number = v < 0 ? 1 : 0;
      const end = current.surface.point!(u, v < 0 ? 0 : 1);
      if (!end.success) return end;
      const start = records[neighbor]!.surface.point!(u, target);
      if (!start.success) return start;
      const joined = createConstructionProfileJoined(end.value, start.value, current.loop.id);
      if (!joined.success) return joined;
      return { success: true, value: { face: neighbor, u, v: target } };
    },
  };
  const prepared: IAutoMoviePreparedConstructionProfile.IPrepared = {
    definition,
    atlas,
    surfaces,
    originals,
    phase: createConstructionProfilePhase(source, definition),
    section: (station: number): IAutoMovieResult<readonly string[], IAutoMovieGeometryError, null> => {
      if (
        station < 1000 * definition.domain.start ||
        station > 1000 * definition.domain.end
      )
        return refuseGeometry(
          "surface",
          "Original section query is outside its retained domain.",
          { path: "station", value: station },
        );
      const active: string[] = [];
      for (const loop of definition.loops) {
        if (
          station < 1000 * loop.domain.start ||
          station > 1000 * loop.domain.end
        )
          continue;
        const pieces: ICreateConstructionProfilePiece[] = byLoop.get(loop.id)!;
        for (let index: number = 0; index < pieces.length; index++) {
          const end = pieces[index]!.surface.point!(
            station,
            1,
          );
          if (!end.success) return end;
          const start = pieces[
            (index + 1) % pieces.length
          ]!.surface.point!(station, 0);
          if (!start.success) return start;
          const joined = createConstructionProfileJoined(end.value, start.value, loop.id);
          if (!joined.success) return joined;
        }
        active.push(loop.id);
      }
      if (active.length === 0)
        return refuseGeometry(
          "surface",
          "No original loop owns this profile station.",
          { path: "station", value: station },
        );
      return { success: true, value: active };
    },
    contains: (
      regionId: string,
      pieceId: string,
      station: number,
      coordinate: number,
    ): IAutoMovieResult<boolean, IAutoMovieGeometryError, null> => {
      const region: IAutoMovieConstructionProfileRegion | undefined =
        byRegion.get(regionId);
      const record: ICreateConstructionProfilePiece | undefined = byPiece.get(pieceId);
      if (region === undefined || record === undefined)
        return refuseGeometry(
          "surface",
          "Original region query has an unknown region or piece address.",
          { path: "region", value: { region: regionId, piece: pieceId } },
        );
      const domain: IAutoMovieConstructionProfile.IInterval =
        region.domain ?? definition.domain;
      if (
        coordinate < 0 ||
        coordinate > 1 ||
        !regionPieces.get(regionId)!.has(pieceId) ||
        station < 1000 * domain.start ||
        station > 1000 * domain.end
      )
        return { success: true, value: false };
      const kept = atlas.kept(record.index, station, coordinate);
      if (!kept.success || !kept.value) return kept;
      const original: number =
        (record.piece.direction === 1 ? record.piece.clock.start : record.piece.clock.end) +
        record.piece.direction *
          (record.piece.clock.end - record.piece.clock.start) *
          coordinate;
      return {
        success: true,
        value: region.trim === undefined || region.trim === null ||
          source.regions!.get(region.trim)!.contains(station, original),
      };
    },
  };
  return { success: true, value: prepared };
}
