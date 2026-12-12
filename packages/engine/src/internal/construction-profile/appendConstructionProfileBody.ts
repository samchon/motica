import type {
  AutoMovieVector2Tuple,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionProfileBody,
  IAutoMovieGeometryError,
  IAutoMoviePreparedConstructionProfile,
  IAutoMovieResult,
  IAutoMovieSolidBody,
  IAutoMovieSolidMesh,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidMeshWrite } from "../../geometry/AutoMovieEngineSolidMeshWrite";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { IConstructionProfileGridIndex } from "./IConstructionProfileGridIndex";
import { createConstructionProfileGrid } from "./createConstructionProfileGrid";

export function appendConstructionProfileBody(
  body: IAutoMovieSolidBody.IBody,
  prepared: IAutoMoviePreparedConstructionProfile.IPrepared,
  tolerance: number,
): IAutoMovieResult<IAutoMovieConstructionProfileBody.IEnd[], IAutoMovieGeometryError, null> {
  const grids = createConstructionProfileGrid(prepared, tolerance);
  if (!grids.success) return grids;
  const points: Map<string, Map<number, Map<number, AutoMovieVector3Tuple>>> = new Map();
  for (const grid of grids.value)
    for (const piece of grid.loop.pieces) {
      const surface: IAutoMovieSolidSurface = prepared.surfaces.get(piece.id)!;
      const phases: number[] = grid.phases.get(piece.id)!;
      const rows: Map<number, Map<number, AutoMovieVector3Tuple>> = new Map();
      points.set(piece.id, rows);
      for (const station of grid.stations) {
        const columns: Map<number, AutoMovieVector3Tuple> = new Map();
        rows.set(station, columns);
        for (const phase of phases) {
          const jet = surface.jet(station, phase);
          if (!jet.success) return jet;
        }
        for (const phase of phases.slice(0, -1)) {
          const point = surface.point?.(station, phase);
          if (point === undefined)
            return refuseGeometry("surface", "Original profile has no Point0.", {
              path: `pieces.${piece.id}.point`,
              value: { station, phase },
            });
          if (!point.success) return point;
          columns.set(phase, point.value);
        }
      }
    }
  const offset: number = body.faces.length;
  const result: IAutoMovieConstructionProfileBody.IEnd[] = [];
  for (const grid of grids.value) {
    const pieces: typeof grid.loop.pieces = grid.loop.pieces;
    const owners: number[] = pieces.map(
      (piece: (typeof pieces)[number]): number =>
        AutoMovieEngineSolidMeshWrite.owner(
          body.mesh,
          prepared.originals.get(piece.id)!,
        ),
    );
    const faces: number[] = pieces.map(
      (piece: (typeof pieces)[number]): number =>
        offset +
        prepared.atlas.faces.indexOf(prepared.surfaces.get(piece.id)!),
    );
    const rowCount: number = grid.stations.length;
    const known: Map<string, number> = new Map();

    /**
     * Read or write the vertex at a piece's row and column.
     *
     * A piece's last column is the next piece's first; boundary equality was
     * checked against both source endpoints before one owner is assigned.
     */
    function vertex(i: number, row: number, column: number): number {
      const piece: (typeof pieces)[number] = pieces[i]!;
      const phases: number[] = grid.phases.get(piece.id)!;
      if (column === phases.length - 1)
        return vertex((i + 1) % pieces.length, row, 0);
      const key: string = i + "/" + row + "/" + column;
      const old: number | undefined = known.get(key);
      if (old !== undefined) return old;
      const station: number = grid.stations[row]!;
      const phase: number = phases[column]!;
      const id: number = AutoMovieEngineSolidMeshWrite.vertex(
        body.mesh,
        points.get(piece.id)!.get(station)!.get(phase)!,
        owners[i]!,
        station,
        phase,
      );
      known.set(key, id);
      return id;
    }
    for (let i: number = 0; i < pieces.length; i++) {
      const piece: (typeof pieces)[number] = pieces[i]!;
      const surface: IAutoMovieSolidSurface = prepared.surfaces.get(piece.id)!;
      const phases: number[] = grid.phases.get(piece.id)!;
      const loops: IAutoMovieSolidMesh.ILoop[] = [];
      if (surface.period !== undefined) {
        for (const row of [0, rowCount - 1])
          loops.push({
            kind: row === 0 ? "start" : "end",
            vertices: phases
              .slice(0, -1)
              .map((_phase: number, j: number): number => vertex(i, row, j)),
            chart: phases
              .slice(0, -1)
              .map((phase: number): AutoMovieVector2Tuple => [
                grid.stations[row]!,
                phase,
              ]),
          });
      } else {
        const boundary: IConstructionProfileGridIndex[] = [];
        for (let row: number = 0; row < rowCount; row++)
          boundary.push({ row, column: 0 });
        for (let j: number = 1; j < phases.length; j++)
          boundary.push({ row: rowCount - 1, column: j });
        for (let row: number = rowCount - 2; row >= 0; row--)
          boundary.push({ row, column: phases.length - 1 });
        for (let j: number = phases.length - 2; j > 0; j--)
          boundary.push({ row: 0, column: j });
        loops.push({
          kind: "island",
          vertices: boundary.map(({ row, column }: IConstructionProfileGridIndex): number =>
            vertex(i, row, column),
          ),
          chart: boundary.map(
            ({ row, column }: IConstructionProfileGridIndex): AutoMovieVector2Tuple => [
              grid.stations[row]!,
              phases[column]!,
            ],
          ),
        });
      }
      body.faces.push({
        surface,
        stations: grid.stations,
        phases: surface.period === undefined ? phases : phases.slice(0, -1),
        cycles: [],
        meshLoops: loops,
        sourceAtlas: {
          atlas: prepared.atlas,
          face: faces[i]! - offset,
          offset,
        },
      });
    }
    for (const end of ["bottom", "top"] as const) {
      if (grid.loop.pole !== end && grid.loop.pole !== "both") continue;
      const row: number = end === "bottom" ? 0 : rowCount - 1;
      const vertices: number[] = [];
      const checks: IAutoMovieConstructionProfileBody.IEnd["checks"] = [];
      for (let i: number = 0; i < pieces.length; i++) {
        const phases: number[] = grid.phases.get(pieces[i]!.id)!;
        for (let j: number = 0; j < phases.length - 1; j++) {
          vertices.push(vertex(i, row, j));
          checks.push({
            face: faces[i]!,
            phase: phases[j]! / 2 + phases[j + 1]! / 2,
            from: vertex(i, row, j),
            to: vertex(i, row, j + 1),
          });
        }
      }
      if (end === "bottom") vertices.reverse();
      result.push({
        surface: prepared.surfaces.get(pieces[0]!.id)!,
        station: 1000 * (end === "bottom" ? grid.loop.domain.start : grid.loop.domain.end),
        regular: grid.stations[row]!,
        vertices,
        checks,
      });
    }
  }
  return { success: true, value: result };
}
