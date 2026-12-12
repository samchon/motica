import type {
  IAutoMovieCompiledFormationLod,
  IAutoMovieCompiledInstancePrototype,
  IAutoMovieConstraintError,
  IAutoMovieModel,
  IAutoMovieResult,
} from "@automovie/interface";
import type * as THREE from "three";

import type { IAutoMovieRenderBuildInstancedInstanceSetProps } from "../../scene/IAutoMovieRenderBuildInstancedInstanceSetProps";
import type { IAutoMovieRenderModelObject } from "../../scene/IAutoMovieRenderModelObject";
import type { IOwnedResource } from "../scene-assembly/IOwnedResource";
import { constructOwnedSceneResources } from "../scene-assembly/constructOwnedSceneResources";
import type { IInstanceRepresentation } from "./IInstanceRepresentation";
import { exactPaletteMaterial } from "./exactPaletteMaterial";
import { flattenInstancedModel } from "./flattenInstancedModel";
import { flattenInstancedObject } from "./flattenInstancedObject";

/** Prepare one prototype's complete LOD table and release it if a tier refuses. */
export function prepareInstanceSetPrototypeRepresentation(
  input: IAutoMovieRenderBuildInstancedInstanceSetProps,
  prototype: IAutoMovieCompiledInstancePrototype,
  index: number,
): IAutoMovieResult<Map<IAutoMovieCompiledFormationLod["tier"], IInstanceRepresentation>, IAutoMovieConstraintError, null> {
  return constructOwnedSceneResources(
    (own: <Resource extends IOwnedResource>(resource: Resource) => Resource):
      IAutoMovieResult<Map<IAutoMovieCompiledFormationLod["tier"], IInstanceRepresentation>, IAutoMovieConstraintError, null> => {
      const tiers: Map<IAutoMovieCompiledFormationLod["tier"], IInstanceRepresentation> = new Map();
      const errors: IAutoMovieConstraintError[] = [];
      for (const [tierIndex, lod] of prototype.lod.entries()) {
        const model: IAutoMovieModel | undefined = input.models.get(lod.runtimeModel);
        const owner: string = `Instance set "${input.instanceSet.id}" prototype "${prototype.id}" LOD "${lod.tier}"`;
        const path: string = `$input.instanceSet.prototypes[${index}].lod[${tierIndex}].runtimeModel`;
        if (model === undefined) {
          errors.push({
            domain: "constraint", kind: "type", severity: "error", path, value: lod.runtimeModel,
            expected: "A supplied runtime model for the prototype tier",
            reason: `${owner} references missing runtime model "${lod.runtimeModel}".`,
            fix: "Supply that runtime model or refer to a model in the set's registry.",
          });
          continue;
        }
        const loaded: IAutoMovieRenderModelObject | undefined = input.prototypeObjects?.get(lod.runtimeModel);
        const shaped: ReturnType<typeof flattenInstancedModel> = loaded === undefined
          ? flattenInstancedModel(model, owner, undefined, `${path}.parts`)
          : flattenInstancedObject(loaded, owner, `${path}.parts`);
        if (!shaped.success) errors.push(...shaped.errors);
        if (shaped.value === null) continue;
        const representation: NonNullable<(typeof shaped)["value"]> = shaped.value;
        own(representation.geometry);
        if (loaded === undefined)
          for (const material of representation.materials) own(material);
        tiers.set(lod.tier, {
          geometry: representation.geometry,
          materials: representation.materials.map(
            (material: THREE.Material): THREE.Material => own(exactPaletteMaterial(material, loaded !== undefined)),
          ),
        });
      }
      return errors.length === 0
        ? { success: true, value: tiers }
        : { success: false, value: null, errors };
    },
    (result): boolean => result.success,
  );
}
