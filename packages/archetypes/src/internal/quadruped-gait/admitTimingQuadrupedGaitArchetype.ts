import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type { IAutoMovieArchetypeError, IAutoMovieGaitTable } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { IQuadrupedTimingContactRow } from "./IQuadrupedTimingContactRow";
import type { IQuadrupedGaitClockAdmission } from "./IQuadrupedGaitClockAdmission";
import { admitQuadrupedGaitArchetype } from "./admitQuadrupedGaitArchetype";
import { prepareBlendQuadrupedTiming } from "./prepareBlendQuadrupedTiming";
import { scaleQuadrupedGaitArchetype } from "./scaleQuadrupedGaitArchetype";

/** Bind an admitted gait table and height to read stride timing by speed. */
export function admitTimingQuadrupedGaitArchetype(
  species: AutoMovieArchetypeQuadrupedGait.ClockSource,
  gait: AutoMovieArchetypeQuadrupedGait.Gait,
  tempo: number = 0,
  withers: number = species.table.reference,
): AutoMovieArchetype.IAdmission<IQuadrupedGaitClockAdmission> {
  /**
   * Report a malformed timing coordinate with its dimensional range.
   */
  function refuse(
    axis: string,
    value: number,
    low: number,
    high: number | null,
    unit: string,
    reason: string,
  ): IAutoMovieArchetypeError {
    return createArchetypeError({
      kind: "parameter",
      archetype: species.archetype,
      axis,
      path: `$input.${axis}`,
      value,
      feasible: { kind: "range", minimum: low, maximum: high, unit },
      reason,
      fix: `give a ${axis} inside its range`,
    });
  }
  const errors: IAutoMovieArchetypeError[] = [];
  if (withers <= 0)
    errors.push(refuse("withers", withers, 0, null, "m", "a height is positive"));
  if (tempo < -1 || tempo > 1)
    errors.push(refuse(
      "tempo",
      tempo,
      -1,
      1,
      "",
      "tempo is a coordinate from -1 to 1 of the declared timing spread",
    ));
  const declared = admitQuadrupedGaitArchetype(species, gait);
  if (!declared.success) return { ...declared, errors: [...errors, ...declared.errors] };
  if (errors.length !== 0) return { success: false, value: null, errors };
  const rows: readonly IAutoMovieGaitTable.IRow[] = declared.value.rows;
  const by: number = scaleQuadrupedGaitArchetype(species, withers);
  const lowest: number = rows[0]!.speed;
  const highest: number = rows[rows.length - 1]!.speed;
  const minimum: number = lowest * by;
  const maximum: number = highest * by;
  const bracket: (t: number) => number = AutoMovieEngineKeyframeSearch.prepareSegment(
    rows.length,
    (index: number): number => rows[index]!.speed,
    "previous",
  );
  const single: boolean = rows.length === 1;
  const contacts: IQuadrupedTimingContactRow[] = rows.map(
    (row: IAutoMovieGaitTable.IRow): IQuadrupedTimingContactRow => ({
      speed: row.speed,
      stride: row.stride,
      deviation: row.deviation,
      fore: row.stances?.fore ?? row.stance,
      hind: row.stances?.hind ?? row.hindStance ?? row.stance,
      separateHind:
        row.hindStance !== undefined ||
        row.stances?.fore !== undefined ||
        row.stances?.hind !== undefined,
    }),
  );
  const segments: ((similar: number) => AutoMovieArchetypeQuadrupedGait.ITiming)[] =
    (single ? contacts : contacts.slice(0, -1)).map(
      (
        low: IQuadrupedTimingContactRow,
        index: number,
      ): ((similar: number) => AutoMovieArchetypeQuadrupedGait.ITiming) => {
        const high: IQuadrupedTimingContactRow = single ? low : contacts[index + 1]!;
        const span: number = high.speed - low.speed;
        const deviationOf: (share: number) => number = prepareBlendQuadrupedTiming(
          low.deviation,
          high.deviation,
        );
        const strideOf: (share: number) => number = prepareBlendQuadrupedTiming(
          low.stride,
          high.stride,
        );
        const stanceOf: (share: number) => number = prepareBlendQuadrupedTiming(
          low.fore,
          high.fore,
        );
        const hindOf: ((share: number) => number) | undefined =
          low.separateHind || high.separateHind
            ? prepareBlendQuadrupedTiming(low.hind, high.hind)
            : undefined;
        return (similar: number): AutoMovieArchetypeQuadrupedGait.ITiming => {
          const share: number = single ? 0 : (similar - low.speed) / span;
          const deviation: number = deviationOf(share);
          const stride: number = strideOf(share);
          return {
            stride: (stride + tempo * deviation) * by,
            deviation: deviation * by,
            duty: stanceOf(share) / stride,
            ...(hindOf === undefined ? {} : { hindDuty: hindOf(share) / stride }),
          };
        };
      },
    );
  return { success: true, value: { contains, sample, finding } };

  function contains(speed: number): boolean {
    return !(speed < minimum || speed > maximum);
  }

  function finding(speed: number): IAutoMovieArchetypeError {
    return createArchetypeError({
        kind: "parameter",
        archetype: species.archetype,
        axis: "speed",
        path: "$input.speed",
        value: speed,
        feasible: { kind: "range", minimum, maximum, unit: "m/s" },
        reason: `a ${species.archetype} of ${withers} m has no declared ${gait} at ${speed} m/s`,
        fix: "choose a speed inside the gait's range, or another gait",
    });
  }

  function sample(speed: number): AutoMovieArchetypeQuadrupedGait.ITiming {
    // Read the reference speed at the same Froude number, held inside the
    // rows against rounding at the ends.
    const similar: number = Math.max(lowest, Math.min(highest, speed / by));
    return segments[bracket(similar)]!(similar);
  }
}
