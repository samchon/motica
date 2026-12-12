import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { IQuadrupedAttachmentsBarrel } from "./IQuadrupedAttachmentsBarrel";
import type { QuadrupedAttachmentsParent } from "./QuadrupedAttachmentsParent";

/**
 * The torso barrels that both construction and the body layout use; the
 * back is the trunk's dorsal line.
 */
export function solidsQuadrupedAttachments(
  rig: Pick<
    AutoMovieArchetypeQuadrupedBody.IRig,
    "back" | "trunk" | "barrel" | "quarters" | "quartersCapDepth"
  >,
): Readonly<Record<QuadrupedAttachmentsParent, IQuadrupedAttachmentsBarrel>> {
  const rear: IAutoMovieVector3 = {
    x: 0,
    y: rig.back - rig.barrel.halfDepth,
    z: -rig.trunk / 2,
  };
  return {
    trunk: {
      from: rear,
      to: { x: 0, y: rear.y, z: rig.trunk / 2 },
      section: { ...rig.barrel },
    },
    hindquarters: {
      from: { ...rear },
      to: { ...rig.quarters },
      section: { ...rig.barrel },
      capDepth: rig.quartersCapDepth,
    },
  };
}
