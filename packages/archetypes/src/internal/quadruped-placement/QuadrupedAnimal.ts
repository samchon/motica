import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { QUADRUPED_SPECIES } from "../quadruped-anatomy/QUADRUPED_SPECIES";
import { layQuadrupedBodyArchetype } from "../quadruped-anatomy/layQuadrupedBodyArchetype";
import type { IQuadrupedAnimalProps } from "./IQuadrupedAnimalProps";

/**
 * Build a non-equid prototype from its declared dimensions and coarse body.
 *
 * Unlike the equid builder this applies no horse weight law, saddle, segment
 * mass shares or hoof friction. The dog supplies its measured cohort dimensions
 * and an authored total mass. Missing segment shares use the builder's uniform
 * solid-density approximation; missing foot material leaves friction unknown.
 * @param props The producer identity, dimensions, body and optional additions.
 * @returns The independently owned animal model.
 */
export function QuadrupedAnimal<Id extends string>(
  props: IQuadrupedAnimalProps<Id>,
): AutoMovieArchetype<Id, AutoMovieArchetypeQuadrupedBody.Dimension> {
  const dimensions: Readonly<
    Partial<Record<AutoMovieArchetypeQuadrupedBody.Dimension, number>>
  > = props.draw.values;
  const builder: AutoMovieArchetypeBuilder<
    Id,
    AutoMovieArchetypeQuadrupedBody.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: props.id,
    name: props.name,
    draw: props.draw,
    material: "skin",
  });
  // The animal publishes its own species: its kind's gaits and carriage, at
  // the stance its own body stands at.
  builder.publish({
    kind: "quadruped",
    species: {
      ...QUADRUPED_SPECIES[props.kind],
      stance: props.body.stance,
    },
    barrel: layQuadrupedBodyArchetype(
      props.body,
      builder,
      dimensions.withersHeight!,
      props.rig,
    ),
  });
  props.add?.(builder, props.rig);
  return builder.build(dimensions.mass!, { rests: props.body.foot });
}
