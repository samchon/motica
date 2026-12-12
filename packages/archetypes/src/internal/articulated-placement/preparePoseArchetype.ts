import type { IAutoMovieAffordance } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeArticulation } from "../../core/AutoMovieArchetypeArticulation";
import type { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import type { IAutoMovieArchetypeProps } from "../../core/IAutoMovieArchetypeProps";
import type { IArchetypePose } from "./IArchetypePose";
import type { IPreparedArchetypePose } from "./IPreparedArchetypePose";
import { preparePoseArticulationArchetype } from "./preparePoseArticulationArchetype";
import { preparePoseSpanArchetype } from "./preparePoseSpanArchetype";

/**
 * Resolve one archetype's articulations, flexible geometry and held contact
 * axes.
 *
 * @param props Rest geometry and its original contact/span declarations.
 * @returns Current parts/contact frames and the articulation owner's travels
 *   for a request in the producer's units.
 * Unsupported travels reach both readers as findings.
 */
export function preparePoseArchetype<Id extends string>(
  props: Pick<
    IAutoMovieArchetypeProps<Id, string>,
    "archetype" | "parts" | "affordances" | "spans"
  >,
): IPreparedArchetypePose<Id> {
  const articulate: AutoMovieArchetypeArticulation.IPreparedPose =
    preparePoseArticulationArchetype(props.archetype, {
      parts: props.parts,
      affordances: props.affordances,
    });
  const poseSpans = preparePoseSpanArchetype(
    props.archetype,
    props.spans,
    props.parts,
  );
  const pose = (travels: ReadonlyMap<string, number>): AutoMovieArchetype.IAdmission<IArchetypePose<Id>> => {
    const result = articulate(travels);
    if (!result.success) return result;
    const posed: AutoMovieArchetypeArticulation.IResult = result.value;
    const spanResult = poseSpans(posed.parts, posed.affordances);
    if (!spanResult.success) return spanResult;
    const spans: AutoMovieArchetypeSpan.IPose = spanResult.value;
    // The poses keep the affordances' order, so each posed contact takes back the
    // id its rest declaration carried.
    const value: IArchetypePose<Id> = {
      ...posed,
      parts: spans.parts,
      affordances: spans.affordances.map(
        (a: IAutoMovieAffordance, i: number): IAutoMovieAffordance<Id> => ({
          ...a,
          id: props.affordances[i]!.id,
        }),
      ),
    };
    return { success: true, value };
  };
  return Object.assign(pose, { project: articulate.project });
}
