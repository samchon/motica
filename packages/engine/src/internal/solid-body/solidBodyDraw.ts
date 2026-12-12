import type {
  IAutoMovieResult,
  IAutoMovieSolidBody,
  IAutoMovieSolidCycle,
  IAutoMovieSolidMesh,
} from "@automovie/interface";

import { solidMeshFace } from "../solid-mesh/solidMeshFace";

export function solidBodyDraw(
  body: IAutoMovieSolidBody.IBody,
): IAutoMovieResult<IAutoMovieSolidMesh.IOpen[][], IAutoMovieSolidMesh.IDrawError> {
  const open: IAutoMovieSolidMesh.IOpen[][] = [];
  const errors: IAutoMovieSolidMesh.IDrawError[] = [];
  for (const f of body.faces) {
      const result = solidMeshFace(body.mesh, {
        surface: f.surface,
        stations: f.stations,
        phases: f.phases,
        domainLoops: f.meshLoops,
        loops: f.cycles.map(
          (c: IAutoMovieSolidCycle.ICycle): IAutoMovieSolidMesh.ILoop => ({
            kind: c.kind,
            vertices: c.vertices,
            chart: c.chart,
          }),
        ),
        inverted: f.inverted,
      });
      open.push(result.value ?? []);
      if (!result.success)
        for (const error of result.errors)
          errors.push({
            ...error,
            face: f.surface.name,
          });
  }
  return errors.length === 0
    ? { success: true, value: open }
    : { success: false, value: open, errors };
}
