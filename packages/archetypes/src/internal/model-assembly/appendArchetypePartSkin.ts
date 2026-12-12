import type {
  IAutoMovieMesh,
  IAutoMovieMeshPartSkin,
  IAutoMovieModelPart,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IArchetypeBuilderParts } from "./IArchetypeBuilderParts";
import { addArchetypeBuilderPart } from "./addArchetypeBuilderPart";

/**
 * Place a part-skinned mesh at the model's origin, binding each joint at the
 * placement its part was laid at. A builder part rides no bone, so its bind is
 * its own `transform`.
 *
 * @param inventory The builder's parts, extended in place.
 * @param id Unique part id.
 * @param mesh The surface at rest in the model's metres.
 * @param skin The joint part ids and each vertex's four influences.
 * @param options Colour.
 * @throws {Error} For a repeated id, or a joint that names no part laid before
 *   or one on a bone, a producer's defect.
 */
export function appendArchetypePartSkin(
  inventory: IArchetypeBuilderParts,
  id: string,
  mesh: Omit<IAutoMovieMesh, "partSkin">,
  skin: Omit<IAutoMovieMeshPartSkin, "binds">,
  options: Pick<AutoMovieArchetypeBuilder.IOptions, "color"> | undefined,
): void {
  const binds: IAutoMovieTransform[] = skin.joints.map(
    (joint: string): IAutoMovieTransform => {
      const part: IAutoMovieModelPart | undefined = inventory.parts.find(
        (each: IAutoMovieModelPart): boolean => each.id === joint,
      );
      if (
        part === undefined ||
        part.transform === null ||
        part.attachedBone !== null
      )
        throw new Error(
          `Archetype ${inventory.archetype} skin "${id}" binds "${joint}", which is no part laid on the model's root`,
        );
      return AutoMovieArchetypeFrame.copy(part.transform);
    },
  );
  addArchetypeBuilderPart(
    inventory,
    id,
    { type: "mesh", mesh: { ...mesh, partSkin: { ...skin, binds } } },
    { x: 0, y: 0, z: 0 },
    undefined,
    options,
  );
}
