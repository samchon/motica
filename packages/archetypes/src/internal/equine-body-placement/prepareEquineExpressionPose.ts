import type {
  IAutoMovieAffordance,
  IAutoMovieModelPart,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { skinnedArchetypePart } from "../model-assembly/skinnedArchetypePart";
import { QUADRUPED_SKELETON_BONES } from "../quadruped-anatomy/QUADRUPED_SKELETON_BONES";
import { QUADRUPED_SKELETON_INDEX } from "../quadruped-anatomy/QUADRUPED_SKELETON_INDEX";
import type { IQuadrupedCarriageOfResult } from "../quadruped-placement/IQuadrupedCarriageOfResult";
import { ofQuadrupedCarriage } from "../quadruped-placement/ofQuadrupedCarriage";
import type { IEquineExpressionPosePrepared } from "./IEquineExpressionPosePrepared";

/**
 * Resolve the source's rest frames and the carrier of each part and contact
 * to their places: a bone part on its own bone (the jaw, the lip and the ears
 * among them, where the species lays them), every other part and contact
 * on the carrier `ofQuadrupedCarriage` binds it to, so head-carried tack turns
 * with the head, a collar or lead stays on the neck and the rest on the trunk.
 * @param animal The source animal, whose parts and affordances every
 * sample keeps in order.
 * @param species The species' nodding and headed part and contact selectors.
 * @param rest The source's own bone frames at rest.
 * @returns The prepared source.
 */
export function prepareEquineExpressionPose(
  animal: {
    readonly parts: readonly IAutoMovieModelPart[];
    readonly affordances: readonly IAutoMovieAffordance[];
  },
  species: Pick<
    AutoMovieArchetypeQuadruped.ISpecies,
    "nodding" | "headed" | "noddingContacts" | "headedContacts"
  >,
  rest: readonly (IAutoMovieTransform | undefined)[],
): IEquineExpressionPosePrepared {
  const carriage: IQuadrupedCarriageOfResult = ofQuadrupedCarriage(
    animal,
    species,
  );
  return {
    trunk: rest[QUADRUPED_SKELETON_INDEX.trunk]!.rotation,
    head: rest[QUADRUPED_SKELETON_INDEX.head]!.rotation,
    parts: animal.parts.map(
      (
        part: IAutoMovieModelPart,
        place: number,
      ): AutoMovieArchetypeQuadrupedBody.Bone | undefined => {
        const own: AutoMovieArchetypeQuadrupedBody.Bone | undefined =
          QUADRUPED_SKELETON_BONES.find(
            (bone: AutoMovieArchetypeQuadrupedBody.Bone): boolean =>
              bone === part.id,
          );
        // The carriage leaves the bone parts and a part skin without a carrier.
        const carrier: AutoMovieArchetypeQuadrupedBody.Bone | undefined =
          own ?? carriage.parts[place];
        if (carrier === undefined && !skinnedArchetypePart(part))
          throw new RangeError(`Quadruped part ${part.id} has no carrier`);
        return carrier;
      },
    ),
    contacts: carriage.contacts,
  };
}
