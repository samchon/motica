import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeArticulation } from "../../core/AutoMovieArchetypeArticulation";
import type { AutoMovieArchetypeAssembly } from "../../core/AutoMovieArchetypeAssembly";
import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/** Read a member posed by the assembly's uncoupled local articulations. */
export function readPosedAssemblyMember<M extends Readonly<Record<string, AutoMovieArchetypeAssembly.IMember>>, K extends keyof M & string>(
  assembly: string,
  members: M,
  key: K,
  travelOf: (id: AutoMovieArchetypeAssembly.Ids<M>) => AutoMovieArchetype.IAdmission<number>,
): IAutoMovieResult<AssemblyMember<M[K]>, IAutoMovieArchetypeError, AssemblyMember<M[K]> | null> {
  const member: M[K] | undefined = members[key];
  if (member === undefined)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: assembly,
      axis: "member",
      value: key,
      feasible: { kind: "alternatives", values: Object.keys(members) },
      reason: `the assembly has no member "${key}"`,
      fix: "name one of the assembly's members",
    });
  const archetype: AutoMovieArchetype<
    AutoMovieArchetypeAssembly.MemberId<M[K]>,
    AutoMovieArchetypeAssembly.MemberDimension<M[K]>
  > = member.archetype;
  const state: Partial<
    Record<AutoMovieArchetypeAssembly.MemberId<M[K]>, number>
  > = {};
  for (const affordance of archetype.affordances) {
    if (
      !AutoMovieArchetypeArticulation.KINDS.includes(affordance.kind) ||
      affordance.follows !== undefined
    )
      continue;
    const resolved = travelOf(`${key}/${affordance.id}`);
    if (!resolved.success) return { ...resolved, value: archetype };
    const travel: number = resolved.value;
    if (travel !== 0) state[affordance.id] = travel;
  }
  return archetype.articulate(state);
}

type AssemblyMember<M extends AutoMovieArchetypeAssembly.IMember> =
  AutoMovieArchetype<AutoMovieArchetypeAssembly.MemberId<M>, AutoMovieArchetypeAssembly.MemberDimension<M>>;
