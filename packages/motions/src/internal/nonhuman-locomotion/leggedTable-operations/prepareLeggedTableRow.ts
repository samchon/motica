import type {
  IAutoMovieGaitTable,
  IAutoMovieMotionLegged,
} from "@automovie/interface";

import type { LeggedTableDuties } from "./LeggedTableDuties";
import type { ILeggedTableReading } from "./ILeggedTableReading";
import type { ILeggedTableSlot } from "./ILeggedTableSlot";
import { limb } from "./limb";
import { readLeggedTableGait } from "./readLeggedTableGait";
import { readLeggedTableLead } from "./readLeggedTableLead";
import { wrapLeggedTablePhase } from "./wrapLeggedTablePhase";

/**
 * A gait's footfall row for a lead at a speed, in the table's limb order:
 * each foot's touchdown share, 0 mapped to 1 so a stride ends with its
 * reference foot's touchdown, and its duty factor. A right lead mirrors a
 * leaded gait's left-lead phases limb for limb, so its leading fore lands at
 * the stride's end as the left lead's does; a gait without a lead reads its
 * phases as given.
 */
export function prepareLeggedTableRow<Gait extends string, Effector extends string>(
  reading: ILeggedTableReading<Gait, Effector>,
  name: Gait,
  lead: IAutoMovieMotionLegged.Lead,
  duties: LeggedTableDuties,
): (speed: number) => ILeggedTableSlot[] {
  const phases: Readonly<Record<Effector, number>> = readLeggedTableGait(
    reading,
    name,
  ).phases;
  const mirrored: boolean = lead === "right" && readLeggedTableLead(reading, name);
  // Each foot's touchdown and the pair whose duty it takes, in the table's
  // limb order.
  const feet: { touchdown: number; pair: number }[] =
    reading.table.limbs.map(
      (
        entry: IAutoMovieGaitTable.ILimb<Effector, string>,
      ): { touchdown: number; pair: number } => {
        const source: Effector = mirrored
          ? limb(
              reading,
              entry.pair,
              entry.side === "left" ? "right" : "left",
            ).effector
          : entry.effector;
        const phase: number = wrapLeggedTablePhase(phases[source]);
        return {
          touchdown: phase === 0 ? 1 : phase,
          pair: reading.pairs.indexOf(entry.pair),
        };
      },
    );
  return (speed: number): ILeggedTableSlot[] => {
    const duty: readonly number[] = duties(speed);
    return feet.map(
      (foot: { touchdown: number; pair: number }): ILeggedTableSlot => ({
        touchdown: foot.touchdown,
        duty: duty[foot.pair]!,
      }),
    );
  };
}
