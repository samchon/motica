import type {
  IAutoMovieGeometryError,
  IAutoMovieMesh,
  IAutoMovieMeshSweep,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareMeshSweep } from "./prepareMeshSweep";

/** Tessellate a sweep with normals and metric UVs. */
export function meshSweep(
  props: IAutoMovieMeshSweep.IProps,
): IAutoMovieResult<IAutoMovieMesh, IAutoMovieGeometryError, null> {
  const prepared = prepareMeshSweep(props);
  if (!prepared.success) return prepared;
  return { success: true, value: prepared.value() };
}
