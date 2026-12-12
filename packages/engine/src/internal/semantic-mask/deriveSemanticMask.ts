import type {
  IAutoMovieRenderSubject,
  IAutoMovieResult,
  IAutoMovieSemanticMask,
  IAutoMovieSemanticMaskEntry,
  IAutoMovieSemanticMaskError,
} from "@automovie/interface";

import type { IClaim } from "./IClaim";
import type { IDeriveSemanticMaskSlots } from "./IDeriveSemanticMaskSlots";
import { SEMANTIC_MASK_PROTOCOL } from "./SEMANTIC_MASK_PROTOCOL";
import { SEMANTIC_MASK_VERSION } from "./SEMANTIC_MASK_VERSION";
import { allocate } from "./allocate";
import { admitSemanticMaskCapacity } from "./admitSemanticMaskCapacity";
import { collectClaims } from "./collectClaims";
import { collectSlotClaims } from "./collectSlotClaims";
import { digestSemanticMask } from "./digestSemanticMask";

export function deriveSemanticMask(
  subject: IAutoMovieRenderSubject,
): IAutoMovieResult<IAutoMovieSemanticMask, IAutoMovieSemanticMaskError, null> {
  const claims: IClaim[] = collectClaims(subject);
  // Two claimants of one semantic id would take two colours under one name, and
  // every reverse lookup of that name would answer with whichever entry the
  // index happened to keep. A mask that cannot say which thing a colour meant
  // is not evidence, so the ambiguity is refused where it is created.
  const claimed: Set<string> = new Set<string>();
  for (const claim of claims) {
    if (claimed.has(claim.id))
      return {
        success: false,
        value: null,
        errors: [
          {
            domain: "semantic-mask",
            kind: "duplicate-identity",
            severity: "error",
            path: "$input",
            value: claim.id,
            semanticId: claim.id,
            expected: "One semantic claim per stable identity.",
            reason: `The semantic mask has two claimants of "${claim.id}".`,
            fix: "Give each claimant a distinct authored identity.",
          },
        ],
      };
    claimed.add(claim.id);
  }
  const capacity = admitSemanticMaskCapacity(claims.length);
  if (!capacity.success) return capacity;
  const slots: IDeriveSemanticMaskSlots = collectSlotClaims(
    subject,
    claims.length,
  );
  const entries: IAutoMovieSemanticMaskEntry[] = allocate([
    ...claims,
    ...slots.claims,
  ]);
  const payload: Omit<IAutoMovieSemanticMask, "digest"> = {
    version: SEMANTIC_MASK_VERSION as IAutoMovieSemanticMask["version"],
    protocol: SEMANTIC_MASK_PROTOCOL as IAutoMovieSemanticMask["protocol"],
    background: "#000000",
    entries,
    unaddressed: slots.unaddressed,
  };
  return { success: true, value: { ...payload, digest: digestSemanticMask(payload) } };
}
