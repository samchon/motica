import type { IAutoMovieAffordance, IAutoMovieArchetypeError, IAutoMovieModelPart } from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { skinnedArchetypePart } from "../model-assembly/skinnedArchetypePart";
import { QUADRUPED_SKELETON_BONES } from "../quadruped-anatomy/QUADRUPED_SKELETON_BONES";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { IQuadrupedCarriageOfResult } from "./IQuadrupedCarriageOfResult";

/** Bind a complete rigid carrier layout after resolving model and selector identities. */
export function admitQuadrupedCarriage(
  animal: {
    readonly archetype?: string;
    readonly parts: readonly (Pick<IAutoMovieModelPart, "id"> & Partial<Pick<IAutoMovieModelPart, "geometry">>)[];
    readonly affordances: readonly Pick<IAutoMovieAffordance, "id">[];
  },
  species: Pick<AutoMovieArchetypeQuadruped.ISpecies, "nodding" | "headed" | "quartered" | "noddingContacts" | "headedContacts">,
): AutoMovieArchetype.IAdmission<IQuadrupedCarriageOfResult> {
  const errors: IAutoMovieArchetypeError[] = [];
  const bones: ReadonlySet<string> = new Set(QUADRUPED_SKELETON_BONES);
  const face: ReadonlySet<string> = new Set(AutoMovieArchetypeQuadrupedBody.FACE);
  const nodding: ReadonlySet<string> = selectors("nodding");
  const headed: ReadonlySet<string> = selectors("headed");
  for (const [index, id] of (species.headed ?? []).entries())
    if (!nodding.has(id))
      refuse("headed", `record.species.headed[${index}]`, id, `Headed quadruped part ${id} is not nodding`, "Declare that part in nodding too.");
  const quartered: ReadonlySet<string> = selectors("quartered");
  for (const [index, id] of (species.quartered ?? []).entries())
    if (bones.has(id) || nodding.has(id))
      refuse("quartered", `record.species.quartered[${index}]`, id, `Quartered quadruped part ${id} is a bone or nodding`, "Select a hindquarters accessory that the neck and the rig do not carry.");
  const noddingContacts: ReadonlySet<string> = selectors("noddingContacts");
  const headedContacts: ReadonlySet<string> = selectors("headedContacts");
  for (const [index, id] of (species.headedContacts ?? []).entries())
    if (!noddingContacts.has(id))
      refuse("headedContacts", `record.species.headedContacts[${index}]`, id, `Headed quadruped contact ${id} is not a nodding contact`, "Declare that contact in noddingContacts too.");
  for (const [index, id] of species.nodding.entries())
    if (bones.has(id) && id !== "neck" && id !== "head")
      refuse("nodding", `record.species.nodding[${index}]`, id, `Self-carried quadruped bone ${id} cannot be a neck accessory`, "Select a neck accessory or the neck or head itself.");

  const partIds: Set<string> = new Set();
  const contactIds: Set<string> = new Set();
  for (const [index, { id }] of animal.parts.entries()) {
    if (partIds.has(id))
      refuse("parts", `parts[${index}].id`, id, `Duplicate quadruped part identity ${id}`, "Give each part its own identity.");
    partIds.add(id);
  }
  for (const bone of bones)
    if (!partIds.has(bone) && !face.has(bone))
      refuse("parts", "parts", bone, `Quadruped carriage is missing actual bone ${bone}`, "Supply the producer's complete physical skeleton.");
  for (const [index, { id }] of animal.affordances.entries()) {
    if (contactIds.has(id))
      refuse("affordances", `affordances[${index}].id`, id, `Duplicate quadruped contact identity ${id}`, "Give each contact its own identity.");
    contactIds.add(id);
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  return {
    success: true,
    value: {
      parts: animal.parts.map(({ id, geometry }): AutoMovieArchetypeQuadrupedBody.Bone | undefined =>
        bones.has(id) || (geometry !== undefined && skinnedArchetypePart({ geometry }))
          ? undefined
          : headed.has(id) ? "head" : nodding.has(id) ? "neck" : quartered.has(id) ? "hindquarters" : "trunk",
      ),
      contacts: animal.affordances.map(({ id }): AutoMovieArchetypeQuadrupedBody.Bone =>
        headedContacts.has(id) ? "head" : noddingContacts.has(id) ? "neck" : "trunk",
      ),
    },
  };

  function selectors(field: keyof typeof species): ReadonlySet<string> {
    const unique: Set<string> = new Set();
    for (const [index, id] of (species[field] ?? []).entries()) {
      if (unique.has(id))
        refuse(field, `record.species.${field}[${index}]`, id, `Duplicate quadruped ${field} selector ${id}`, "Name each selected identity once.");
      unique.add(id);
    }
    return unique;
  }

  function refuse(axis: string, path: string, value: string, reason: string, fix: string): void {
    errors.push(createArchetypeError({
      kind: "articulation", archetype: animal.archetype ?? "quadruped",
      axis, path: `$input.animal.${path}`, value, reason, fix,
    }));
  }
}
