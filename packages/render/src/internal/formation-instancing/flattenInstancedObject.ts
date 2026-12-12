import type { IAutoMovieRenderModelObject } from "../../scene/IAutoMovieRenderModelObject";
import type { IAutoMovieConstraintError, IAutoMovieResult } from "@automovie/interface";
import { collectSceneMeshes } from "../scene-assembly/collectSceneMeshes";
import type { IInstancedModelRepresentation } from "./IInstancedModelRepresentation";
import { flattenRigidParts } from "./flattenRigidParts";

/**
 * Flatten one already-loaded rigid generated or imported model prototype.
 *
 * The merged geometry is owned by the returned representation. Its material
 * objects remain borrowed from the supplied model and retain the host's
 * lifetime; flattening neither clones nor disposes those materials.
 */
export function flattenInstancedObject(
  built: IAutoMovieRenderModelObject,
  owner: string = "Loaded instanced runtime model",
  path?: string,
): IAutoMovieResult<IInstancedModelRepresentation<null>, IAutoMovieConstraintError, null> {
  built.object.updateMatrixWorld(true);
  const flattened: ReturnType<typeof flattenRigidParts> =
    flattenRigidParts(collectSceneMeshes(built.object), owner, path);
  return flattened.success
    ? { ...flattened, value: { ...flattened.value, cycle: null } }
    : flattened;
}
