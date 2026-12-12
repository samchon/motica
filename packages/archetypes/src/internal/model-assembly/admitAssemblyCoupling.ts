import type {
  IAutoMovieAffordance,
  IAutoMovieAffordanceCoupling,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeArticulation } from "../../core/AutoMovieArchetypeArticulation";
import type { AutoMovieArchetypeAssembly } from "../../core/AutoMovieArchetypeAssembly";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/** Admit an assembly coupling and return independent affordances for the new assembly. */
export function admitAssemblyCoupling<M extends Readonly<Record<string, AutoMovieArchetypeAssembly.IMember>>>(
  archetype: string,
  props: AutoMovieArchetype.IProps<AutoMovieArchetypeAssembly.Ids<M>, never>,
  follower: AutoMovieArchetypeAssembly.Ids<M>,
  follows: IAutoMovieAffordanceCoupling & { id: AutoMovieArchetypeAssembly.Ids<M> },
): AutoMovieArchetype.IAdmission<AutoMovieArchetype.IProps<AutoMovieArchetypeAssembly.Ids<M>, never>> {
  const found: IAutoMovieAffordance | undefined =
    props.affordances.find(
      (a: IAutoMovieAffordance): boolean => a.id === follower,
    );
  if (
    found === undefined ||
    !AutoMovieArchetypeArticulation.KINDS.includes(found.kind)
  )
    return refuseArchetypeOperation({
      kind: "articulation",
      archetype: archetype,
      axis: "articulation",
      value: follower,
      feasible: {
        kind: "alternatives",
        values: props.affordances
          .filter((a: IAutoMovieAffordance): boolean =>
            AutoMovieArchetypeArticulation.KINDS.includes(a.kind),
          )
          .map((a: IAutoMovieAffordance): string => a.id),
      },
      reason: `"${follower}" is not an articulation of this assembly`,
      fix: "couple one of the assembly's articulations",
    });
  if (found.follows !== undefined)
    return refuseArchetypeOperation({
      kind: "articulation",
      archetype: archetype,
      axis: follower,
      value: follows.id,
      feasible: { kind: "alternatives", values: [found.follows.id] },
      reason: `"${follower}" already follows "${found.follows.id}"`,
      fix: "couple an articulation that is set on its own",
    });
  const value: AutoMovieArchetype.IProps<AutoMovieArchetypeAssembly.Ids<M>, never> = {
    ...props,
    affordances: props.affordances.map((a: (typeof props.affordances)[number]): (typeof props.affordances)[number] => (a.id === follower
      ? { ...a, follows }
      : a)),
  };
  return { success: true, value };
}
