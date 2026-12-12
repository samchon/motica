import { AutoMovieEngineImplicitSkinning } from "@automovie/engine";
import type {
  IAutoMovieHumanMaterialCoordinate,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanPreparedSkinMouthPart,
  IAutoMovieHumanSkinInstance,
  IAutoMovieMesh,
} from "@automovie/interface";

import type { IHumanTongueRest } from "./IHumanTongueRest";
import { createHumanSkinInstance } from "./createHumanSkinInstance";
import { prepareHumanTongueContacts } from "./prepareHumanTongueContacts";
import { prepareLocateHumanSkinPoint } from "./prepareLocateHumanSkinPoint";

/**
 * Bind the readers shared by newly prepared and decoded skins.
 *
 * Instances share the material charts, strain operator and contact fields.
 * Each instance owns its workspace for the projections the skin requests.
 * Cold preparation supplies the tongue's rest thickness for consonant
 * contact. Decoded skins already contain those targets.
 */
export function restoreHumanSkin(
  data: Omit<IAutoMovieHumanPreparedSkin, "coordinate" | "locate" | "instantiate">,
  rest?: IHumanTongueRest,
): IAutoMovieHumanPreparedSkin {
  const { bodyMesh, coordinates, owners }: typeof data = data;
  if (bodyMesh.indices === null)
    throw new Error("A prepared Human skin needs indexed body triangles.");
  const contact: AutoMovieEngineImplicitSkinning.IMeshContact | undefined =
    bodyMesh.contact === undefined && bodyMesh.skin?.strain === undefined
      ? undefined
      : AutoMovieEngineImplicitSkinning.prepareMeshContact(
          bodyMesh,
          data.restBones,
          data.skeleton.helpers ?? [],
          data.jointAxes,
        );
  const tongue: IAutoMovieMesh | undefined = data.mouthMeshes.find(
    (part: IAutoMovieHumanPreparedSkinMouthPart): boolean => part.name === "mouth.tongue",
  )?.mesh;
  const strain: AutoMovieEngineImplicitSkinning.IMeshContact | undefined =
    tongue?.skin?.strain === undefined
      ? undefined
      : AutoMovieEngineImplicitSkinning.prepareMeshContact(
          tongue, data.restBones, data.skeleton.helpers, data.jointAxes,
        );
  const prepared: IAutoMovieHumanPreparedSkin = {
    ...data,
    coordinate(vertex: number): IAutoMovieHumanMaterialCoordinate {
      return {
        owner: owners[coordinates[3 * vertex]!]!,
        station: coordinates[3 * vertex + 1]!,
        phase: coordinates[3 * vertex + 2]!,
      };
    },
    locate: prepareLocateHumanSkinPoint({
      coordinates,
      owners,
      indices: bodyMesh.indices,
    }),
    instantiate(): IAutoMovieHumanSkinInstance {
      return createHumanSkinInstance(prepared, contact, strain);
    },
  };
  if (rest && tongue && strain && owners.includes("mouth.sac"))
    prepareHumanTongueContacts(
      prepared, rest.mouth, tongue, strain.instantiate(), rest.thickness,
    );
  return prepared;
}
