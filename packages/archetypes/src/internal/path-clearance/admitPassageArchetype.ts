import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypePassage } from "../../core/AutoMovieArchetypePassage";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { conflictsPassageArchetype } from "./conflictsPassageArchetype";

/** Admit a passage: refuse its first conflict. */
export function admitPassageArchetype(
  archetype: string,
  props: AutoMovieArchetypePassage.IProps,
): AutoMovieArchetype.IAdmission<null> {
  const found = conflictsPassageArchetype(archetype, props);
  if (!found.success) return found;
  const first: AutoMovieArchetypePassage.IConflict | undefined = found.value[0];
  if (first === undefined) return { success: true, value: null };
  const ids: string[] = props.participants.map(
    (participant: AutoMovieArchetypePassage.IParticipant): string => participant.id,
  );
  const routed: number = ids.includes(first.other)
    ? ids.indexOf(first.other)
    : ids.indexOf(first.subject);
  return refuseArchetypeOperation({
    kind: "parameter",
    archetype,
    axis: `participants[${routed}].plan`,
    value: first,
    feasible: {
      kind: "range",
      minimum: first.required,
      maximum: null,
      unit: "m",
    },
    reason: `${first.subject} and ${first.other} come within ${first.clearance} m from ${first.from} s to ${first.to} s, closest at ${first.seconds} s, inside their ${first.required} m margin`,
    fix: "reroute or retime one of them through that interval, or space their marks wider",
  });
}
