import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanWebInput,
  IAutoMovieHumanWebResult,
} from "@automovie/interface";

import type { AutoMovieHumanWebSurface } from "../../../generation/AutoMovieHumanWebSurface";
import { humanWebColumnsOf } from "../../attachment/web-columns/humanWebColumnsOf";
import { humanWebMeshOf } from "../../attachment/web-mesh/humanWebMeshOf";
import { humanWebSurfaceOf } from "../../attachment/web-surface/humanWebSurfaceOf";
import { humanWebCrestOf } from "../web-crest/humanWebCrestOf";

/**
 * Build the skin from the parent's ring to its children's sections: the
 * webs the ring parts at, every child's columns, the surface's laws, then
 * the mesh.
 */
export function humanBodyWebBuild(
  input: IAutoMovieHumanWebInput,
): IAutoMovieResult<IAutoMovieHumanWebResult, IAutoMovieGeometryError, null> {
  const crests: ReturnType<typeof humanWebCrestOf> = humanWebCrestOf(input);
  if (!crests.success) return crests;
  const columns: ReturnType<typeof humanWebColumnsOf> = humanWebColumnsOf(input, crests.value);
  const warnings: IAutoMovieGeometryError[] = [...(crests.warnings ?? []), ...(columns.warnings ?? [])];
  if (!columns.success) return { ...columns, warnings };
  const surface: AutoMovieHumanWebSurface.IPrepared = humanWebSurfaceOf(
    columns.value.rows,
    columns.value.crestRow,
  );

  return { success: true, value: humanWebMeshOf(input, crests.value, columns.value, surface), warnings };
}
