import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFracture } from "../../core/AutoMovieArchetypeFracture";
import { AutoMovieArchetypeMass } from "../../core/AutoMovieArchetypeMass";

/** Convert an admitted fracture into posed archetypes with their fragment velocities. */
export function breakArchetypeModel<Id extends string, Dimension extends string>(
  rest: AutoMovieArchetype.IProps<Id, Dimension, AutoMovieArchetypeMass.IProperties | null>,
  hit: AutoMovieArchetypeFracture.IHit,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeFracture.IPieces<Id, Dimension> | null> {
  const properties: AutoMovieArchetypeMass.IProperties | null =
    rest.properties;
  if (properties === null) return { success: true, value: null };
  const outcome: ReturnType<typeof AutoMovieArchetypeFracture.split<Id, Dimension>> =
    AutoMovieArchetypeFracture.split({ ...rest, properties }, hit);
  if (!outcome.success) return outcome;
  const split: AutoMovieArchetypeFracture.IBroken<Id, Dimension> | null = outcome.value;
  if (split === null) return { ...outcome, value: null };
  const value: AutoMovieArchetypeFracture.IPieces<Id, Dimension> = {
    remainder:
      split.remainder === null
        ? null
        : new AutoMovieArchetype<Id, Dimension>(split.remainder),
    fragments: split.fragments.map(
      (
        f: AutoMovieArchetypeFracture.IFragment<Dimension, Id>,
      ): AutoMovieArchetypeFracture.IPiece<Dimension, Id> => ({
        id: f.id,
        archetype: new AutoMovieArchetype<Id, Dimension>(f.props),
        velocity: f.velocity,
      }),
    ),
  };
  return { ...outcome, value };
}
