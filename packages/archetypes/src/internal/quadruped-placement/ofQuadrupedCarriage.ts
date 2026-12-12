import { admitQuadrupedCarriage } from "./admitQuadrupedCarriage";
import type { IQuadrupedCarriageOfResult } from "./IQuadrupedCarriageOfResult";

/*
 * Explicit rigid carriers for a quadruped's accessories and contacts. Species
 * nod selectors describe optional producer vocabulary: an absent tack selector
 * creates no attachment and does not require an unbuilt accessory.
 */
/**
 * Bind every accessory/contact to the declared head, neck, hindquarters or
 * trunk carrier.
 *
 * The bone parts carry themselves and have no carrier in parts; the face
 * bones are bones only where the species lays them. A part-skinned coat has
 * none either: it follows its joint parts from where the model has it
 * (`skinnedArchetypePart`), so a carrier would move it twice. Accessories
 * named by species.nodding follow the common neck nod: those species.headed
 * also names ride the head, so they stay on it where the head turns on the
 * neck, and the others ride the neck. Accessories species.quartered names ride
 * the hindquarters; every remaining accessory follows trunk. Contacts follow
 * the same split: those headedContacts names ride the head, the other
 * noddingContacts the neck, and the remaining contacts retain trunk carriage,
 * including the current equid held-rein policy. Flexible two-end spans are
 * another owner. Optional producer vocabulary may name absent tack, but
 * duplicate selectors and declarations assigning another bone to neck refuse.
 * @param animal The source parts and original affordances, unchanged.
 * @param species Its declared nod-part/contact selectors and trunk default.
 * @returns The carrier of each accessory part and of each contact, at its place
 * in the animal's parts and affordances; a bone part and a part-skinned part
 * have none.
 * @throws {RangeError} For duplicate identities or selectors, a missing bone
 * other than a face bone, a nod selector
 * conflicting with a self-carried bone, a headed selector that is not nodding,
 * a headed contact that is not a nodding contact, or a quartered selector
 * that is a bone or nodding.
 */
export function ofQuadrupedCarriage(
  animal: Parameters<typeof admitQuadrupedCarriage>[0],
  species: Parameters<typeof admitQuadrupedCarriage>[1],
): IQuadrupedCarriageOfResult {
  const admitted = admitQuadrupedCarriage(animal, species);
  if (!admitted.success)
    throw new RangeError(admitted.errors[0]!.reason, { cause: admitted.errors });
  return admitted.value;
}
