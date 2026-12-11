import { AutoMovieEngineRandom } from "@automovie/engine";

import { createArchetypeError } from "./createArchetypeError";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import type { IArchetypeDrawState } from "./IArchetypeDrawState";
import { ownArchetypeRecordKeys } from "./ownArchetypeRecordKeys";
import { reportArchetypeDrawError } from "./reportArchetypeDrawError";

/** Admit fixed and drawn dimensions against their declared bands and units. */
export function drawArchetypeDimensions<Dimension extends string, Drawn extends Dimension>(
  archetype: string,
  state: IArchetypeDrawState<Dimension>,
  bands: Readonly<Partial<Record<Drawn, IAutoMovieArchetypeBand>>>,
  family?: Readonly<Record<string, Readonly<Partial<Record<string, IAutoMovieArchetypeBand>>>>>,
): Partial<Record<Drawn, number>> {
  // A dimension another variant of the producer has, fixed on a variant that lacks it, is a request this variant cannot honour.
  const given: Readonly<Record<string, unknown>> = state.fixed;
  if (family !== undefined) {
    let reported: Set<string> | undefined;
    for (const variant of Object.values(family))
      for (const name of Object.keys(variant))
        if (given[name] !== undefined && !Object.hasOwn(state.figures, name) && !Object.hasOwn(bands, name) && reported?.has(name) !== true) {
          if (state.errors !== undefined) (reported ??= new Set()).add(name);
          reportArchetypeDrawError(
            state.errors,
            createArchetypeError({
              kind: "parameter",
              archetype,
              axis: name,
              value: given[name],
              feasible: { kind: "alternatives", values: Object.keys(bands) },
              reason: `${name} is not a dimension of this variant`,
              fix: `leave ${name} out, or choose the variant that has it`,
            }),
          );
        }
  }

  const values: Partial<Record<Drawn, number>> = {};
  for (const name of ownArchetypeRecordKeys(bands)) {
    const band: IAutoMovieArchetypeBand | undefined = bands[name];
    if (band === undefined) continue;
    if (band.unit !== state.units[name])
      throw new Error(
        `Archetype ${archetype} draws ${name} in "${band.unit}", but declares it in "${state.units[name]}"`,
      );
    // The catalogue already checked and reported any conflicting fixed
    // value. A band for another variant has no authority over this figure.
    const fixed: number | undefined = Object.hasOwn(state.figures, name) ? undefined : state.fixed[name];
    if (fixed !== undefined) {
      if (!Number.isFinite(fixed) || fixed < band.minimum || fixed > band.maximum) {
        reportArchetypeDrawError(
          state.errors,
          createArchetypeError({
            kind: "parameter",
            archetype,
            axis: name,
            value: fixed,
            feasible: {
              kind: "range",
              minimum: band.minimum,
              maximum: band.maximum,
              unit: band.unit,
            },
            reason: `${name} of ${fixed} lies outside the band of ${band.source}`,
            fix: `set ${name} inside its band, or leave it out to draw it from the seed`,
          }),
        );
        continue;
      }
      values[name] = fixed;
    } else if (state.root === null) {
      const sum: number = band.minimum + band.maximum;
      values[name] =
        Math.abs(sum) === Infinity
          ? band.minimum / 2 + band.maximum / 2
          : sum / 2;
    } else {
      const width: number = band.maximum - band.minimum;
      const share: number = AutoMovieEngineRandom.createRandom(
        AutoMovieEngineRandom.deriveSeed(state.root, name),
      ).float(0);
      // If the interval spans zero and its width overflows, the two
      // weighted endpoints remain finite and their sum cannot overflow.
      values[name] =
        Math.abs(width) === Infinity
          ? band.minimum * (1 - share) + band.maximum * share
          : band.minimum + width * share;
    }
    // A model's figure is the producer's word over a band's draw, whichever came first.
    if (Object.hasOwn(state.figures, name)) continue;
    state.values[name] = values[name];
    state.bands[name] = band;
    state.given[name] = band.unit;
  }
  return values;
}
