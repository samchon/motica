import type {
  IAutoMovieConstructionState,
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieResult,
  IAutoMovieSolidBody,
  IAutoMovieSolidMesh,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidMeshTessellate } from "../../geometry/AutoMovieEngineSolidMeshTessellate";
import { AutoMovieEngineSolidMeshWrite } from "../../geometry/AutoMovieEngineSolidMeshWrite";
import { closeConstructionSkinOwnedPoint } from "./closeConstructionSkinOwnedPoint";

export function closeConstructionSkin(
  body: IAutoMovieSolidBody.IBody,
  state: IAutoMovieConstructionState.IState,
  open: readonly (readonly IAutoMovieSolidMesh.IOpen[])[],
): IAutoMovieResult<IAutoMovieSolidBody.IBody, IAutoMovieGeometryError> {
  const chainOf: Map<IAutoMovieSolidSurface, IAutoMovieLoftChain> = new Map(
    state.chainSurfaces.map(
      (
        s: IAutoMovieSolidSurface,
        i: number,
      ): [IAutoMovieSolidSurface, IAutoMovieLoftChain] => [
        s,
        state.chainList[i]!,
      ],
    ),
  );
  const errors: IAutoMovieGeometryError[] = [];
  const warnings: IAutoMovieGeometryError[] = [];
  body.faces.forEach((f: IAutoMovieSolidBody.IFace, i: number): void => {
    const chain: IAutoMovieLoftChain | undefined = chainOf.get(f.surface);
    if (chain === undefined) return;
    const first: number = chain.layers[0]!.y;
    const last: number = chain.layers[chain.layers.length - 1]!.y;
    for (const boundary of open[i] ?? []) {
      const cycle: number[] = boundary.vertices;
      const end: "bottom" | "top" | null = boundary.end;
      if (cycle.length === 0 || end === null) continue;
      const pole: IAutoMovieLoftChain["pole"] =
        chain.pole?.end === end
          ? chain.pole
          : chain.opposite?.end === end
            ? chain.opposite
            : undefined;
      if (pole === undefined) continue;
      const station: number =
        pole.source?.station ?? (end === "bottom" ? first : last);
      const sampled: ReturnType<typeof closeConstructionSkinOwnedPoint> =
        pole.source === undefined
          ? { success: true, value: pole.point }
          : closeConstructionSkinOwnedPoint(f.surface, station);
      if (sampled.warnings !== undefined) warnings.push(...sampled.warnings);
      if (!sampled.success) {
        errors.push(...sampled.errors);
        continue;
      }
      const owner: number = AutoMovieEngineSolidMeshWrite.owner(body.mesh, f.surface);
      const apex: number = AutoMovieEngineSolidMeshWrite.vertex(
        body.mesh,
        sampled.value,
        owner,
        station,
        0,
      );
      const fan: [number, number, number][] = cycle.map(
        (v: number, k: number): [number, number, number] => [
          v,
          cycle[(k + 1) % cycle.length]!,
          apex,
        ],
      );
      AutoMovieEngineSolidMeshTessellate.close(
        body.mesh,
        fan,
        f.surface,
        f.inverted === true,
      );
    }
  });
  const findings: Pick<IAutoMovieResult.ISuccess<IAutoMovieSolidBody.IBody, IAutoMovieGeometryError>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  return errors.length === 0
    ? { success: true, value: body, ...findings }
    : { success: false, value: body, errors, ...findings };
}
