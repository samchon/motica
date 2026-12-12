import type { AutoMovieQuadrupedLink } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";

/**
 * The entity link that carries a skeleton bone: the bone itself when the
 * closed quadruped link vocabulary names it, else the head, which the jaw,
 * the lip and the ears ride rigidly.
 */
export function linkQuadrupedEntityBone(
  bone: AutoMovieArchetypeQuadrupedBody.Bone,
): AutoMovieQuadrupedLink {
  if (bone === "jaw" || bone === "lip" || bone === "leftEar" || bone === "rightEar")
    return "head";
  return bone;
}
