import type { IAutoMoviePhysicalProfile } from "@automovie/interface";

import type { IPhysicalContactBindingAdmissionSceneAdmission } from "./IPhysicalContactBindingAdmissionSceneAdmission";
import type { PhysicalContactBindingAdmissionAdmit } from "./PhysicalContactBindingAdmissionAdmit";
import type { PhysicalContactBindingAdmissionBody } from "./PhysicalContactBindingAdmissionBody";
import type { PhysicalContactBindingAdmissionProfiles } from "./PhysicalContactBindingAdmissionProfiles";
import { hasPhysicalContactBindingAdmissionRelationships } from "./hasPhysicalContactBindingAdmissionRelationships";
import { preparePhysicalContactBindingAdmissionBody } from "./preparePhysicalContactBindingAdmissionBody";

/**
 * Index the scene once and prepare only the bodies whose target rows an owner
 * admits. Binding receivers retain first-match lookup; point bounds retain
 * the original last profile for a repeated ID.
 */
export function preparePhysicalContactBindingAdmission(
  bodies: readonly PhysicalContactBindingAdmissionBody[],
): IPhysicalContactBindingAdmissionSceneAdmission {
  const receivers: Map<string, PhysicalContactBindingAdmissionBody> = new Map();
  for (const body of bodies)
    if (!receivers.has(body.id)) receivers.set(body.id, body);
  const profilesById: Map<string, IAutoMoviePhysicalProfile> = new Map();
  for (const body of bodies) profilesById.set(body.id, body.profile);
  const profiles: PhysicalContactBindingAdmissionProfiles = Object.fromEntries(profilesById);
  const prepared: Map<PhysicalContactBindingAdmissionBody, PhysicalContactBindingAdmissionAdmit> = new Map();
  return {
    profiles,
    repeated: receivers.size !== bodies.length,
    forBody(body: PhysicalContactBindingAdmissionBody, relationships?: boolean): PhysicalContactBindingAdmissionAdmit {
      const existing: PhysicalContactBindingAdmissionAdmit | undefined = prepared.get(body);
      if (existing !== undefined) return existing;
      const needed: boolean =
        relationships ?? body.targets.some(hasPhysicalContactBindingAdmissionRelationships);
      const admit: PhysicalContactBindingAdmissionAdmit = preparePhysicalContactBindingAdmissionBody(body, needed, receivers, profiles);
      prepared.set(body, admit);
      return admit;
    },
  };
}
