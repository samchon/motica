import { AutoMovieEngineRandom } from "@automovie/engine";

import type { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { createArchetypeError } from "./createArchetypeError";
import type { IArchetypeDrawState } from "./IArchetypeDrawState";
import { ownArchetypeRecordKeys } from "./ownArchetypeRecordKeys";
import { reportArchetypeDrawError } from "./reportArchetypeDrawError";

/** Select an admitted model entry and record the dimensions it supplies. */
export function selectArchetypeCatalogueModel<Dimension extends string, Name extends string>(
  archetype: string,
  state: IArchetypeDrawState<Dimension>,
  axis: string,
  value: Name | undefined,
  models: Readonly<Partial<Record<Name, Readonly<Partial<Record<Dimension, number>>>>>> | undefined,
): AutoMovieArchetypeDrawSession.IModel<Name, Dimension> {
  const names: Name[] =
    models === undefined ? [] : ownArchetypeRecordKeys(models);
  // A dependent selection supplies only some of its axis's names.
  if (value !== undefined && !names.includes(value)) {
    reportArchetypeDrawError(
      state.errors,
      createArchetypeError({
        kind: "parameter",
        archetype,
        axis,
        value,
        feasible: { kind: "alternatives", values: names },
        reason: `${axis} "${value}" is not one this selection makes`,
        fix: `set ${axis} to one of the listed values`,
      }),
    );
    const none: Partial<Record<Dimension, number>> = {};
    return { name: undefined, figures: none };
  }
  if (names.length === 0) {
    // No figures: an empty record, which a generic Dimension cannot type-check as empty without being told.
    const none: Partial<Record<Dimension, number>> = {};
    return { name: undefined, figures: none };
  }
  const name: Name =
    value !== undefined
      ? value
      : state.root === null
        ? names[0]!
        : names[
            Math.min(
              Math.floor(
                names.length *
                  AutoMovieEngineRandom.createRandom(
                    AutoMovieEngineRandom.deriveSeed(state.root, axis),
                  ).float(0),
              ),
              names.length - 1,
            )
          ]!;
  const figures: Readonly<Partial<Record<Dimension, number>>> =
    models![name]!;
  const dimensions: Dimension[] = ownArchetypeRecordKeys(figures);
  for (const dimension of dimensions)
    if (state.fixed[dimension] !== undefined)
      reportArchetypeDrawError(
        state.errors,
        createArchetypeError({
          kind: "parameter",
          archetype,
          axis: dimension,
          value: state.fixed[dimension],
          feasible: { kind: "alternatives", values: names },
          reason: `${dimension} is the ${axis} ${name}'s own figure, ${figures[dimension]}`,
          fix: `leave ${dimension} out, and give the ${axis} whose ${dimension} you want`,
        }),
      );
  for (const dimension of dimensions) {
    const unit: AutoMovieArchetypeDrawSession.Unit = state.units[dimension];
    state.values[dimension] = figures[dimension];
    state.figures[dimension] = axis;
    state.given[dimension] = unit;
    // A band drawn before the pick no longer stands behind this value, so the record names no band for it.
    delete state.bands[dimension];
  }
  state.models[axis] = name;
  return { name, figures };
}
