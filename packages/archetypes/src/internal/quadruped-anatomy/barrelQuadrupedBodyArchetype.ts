import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { IQuadrupedAttachmentsBarrel } from "../quadruped-equipment/IQuadrupedAttachmentsBarrel";
import type { QuadrupedAttachmentsParent } from "../quadruped-equipment/QuadrupedAttachmentsParent";
import { solidsQuadrupedAttachments } from "../quadruped-equipment/solidsQuadrupedAttachments";

/** The barrel of a rest rig. */
export function barrelQuadrupedBodyArchetype(
  rig: Pick<AutoMovieArchetypeQuadrupedBody.IRig, "back" | "trunk" | "barrel" | "quarters" | "quartersCapDepth">,
): AutoMovieArchetypeQuadrupedBody.IBarrel {
  const parents: Readonly<
    Record<QuadrupedAttachmentsParent, IQuadrupedAttachmentsBarrel>
  > = solidsQuadrupedAttachments(rig);
  function part(solid: IQuadrupedAttachmentsBarrel): AutoMovieArchetypeQuadrupedBody.IBarrelPart {
    return {
      section: { ...rig.barrel },
      length: AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(solid.to, solid.from),
      ),
      ...(solid.capDepth === undefined ? {} : { capDepth: solid.capDepth }),
    };
  }
  return {
    trunk: part(parents.trunk),
    hindquarters: part(parents.hindquarters),
  };
}
