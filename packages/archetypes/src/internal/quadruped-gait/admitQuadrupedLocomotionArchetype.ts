import type { IAutoMovieGaitTable } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { QUADRUPED_GAIT_LIMBS } from "./QUADRUPED_GAIT_LIMBS";
import { admitQuadrupedGaitRows } from "./admitQuadrupedGaitRows";
import { collectedQuadrupedGaitAdmission } from "./collectedQuadrupedGaitAdmission";
import { elevationQuadrupedGaitAdmission } from "./elevationQuadrupedGaitAdmission";
import { nonnegativeQuadrupedLocomotion } from "./nonnegativeQuadrupedLocomotion";
import { positiveQuadrupedLocomotion } from "./positiveQuadrupedLocomotion";
import { refuseQuadrupedLocomotion } from "./refuseQuadrupedLocomotion";
import { transitionQuadrupedGait } from "./transitionQuadrupedGait";
import { unitQuadrupedLocomotion } from "./unitQuadrupedLocomotion";

/** Validates and copies the clock and pose inputs for a complete gait table. */
export function admitQuadrupedLocomotionArchetype(
  table: AutoMovieArchetypeQuadrupedGait.ITable,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.ITable> {
  if (table.order.length === 0)
    return refuseQuadrupedLocomotion("table.order", table.order, "list at least one supported gait");
  const invalidTable: ReturnType<typeof refuseQuadrupedLocomotion> | null =
    positiveQuadrupedLocomotion(table.reference, "table.reference") ??
    nonnegativeQuadrupedLocomotion(table.hysteresis, "table.hysteresis") ??
    unitQuadrupedLocomotion(table.follow.fore, "table.follow.fore") ??
    unitQuadrupedLocomotion(table.follow.hind, "table.follow.hind");
  if (invalidTable !== null) return invalidTable;
  // The ride plants exactly the four limbs, left fore first as the stride's reference foot.
  if (
    table.limbs.length !== QUADRUPED_GAIT_LIMBS.length ||
    QUADRUPED_GAIT_LIMBS.some(
      (
        limb: IAutoMovieGaitTable.ILimb<AutoMovieArchetypeQuadrupedBody.Limb>,
        index: number,
      ): boolean =>
        table.limbs[index]!.effector !== limb.effector ||
        table.limbs[index]!.pair !== limb.pair ||
        table.limbs[index]!.side !== limb.side,
    )
  )
    return refuseQuadrupedLocomotion(
      "table.limbs",
      table.limbs,
      "declare the four limbs, left fore first, with their pairs and sides",
    );
  const order: AutoMovieArchetypeQuadrupedGait.Gait[] = [];
  const explicit: AutoMovieArchetypeQuadrupedGait.Gait[] = [];
  const declared: readonly AutoMovieArchetypeQuadrupedGait.Gait[] = [
    ...table.order,
    ...(table.explicit ?? []),
  ];
  const gaits: Partial<
    Record<
      AutoMovieArchetypeQuadrupedGait.Gait,
      AutoMovieArchetypeQuadrupedGait.IGait
    >
  > = {};
  let previous: AutoMovieArchetypeQuadrupedGait.IGait | undefined;
  for (let index: number = 0; index < declared.length; index++) {
    const kind: AutoMovieArchetypeQuadrupedGait.Gait = declared[index]!;
    const automatic: boolean = index < table.order.length;
    if (gaits[kind] !== undefined)
      return refuseQuadrupedLocomotion(
        automatic ? "table.order" : "table.explicit",
        kind,
        "use distinct supported gait names across both lists",
      );
    const source: AutoMovieArchetypeQuadrupedGait.IGait | undefined =
      table.gaits[kind];
    const axis: string = `table.gaits.${kind}`;
    if (source === undefined)
      return refuseQuadrupedLocomotion(axis, source, "supply every ordered gait");
    const admittedRows: ReturnType<typeof admitQuadrupedGaitRows> = admitQuadrupedGaitRows(
      source.rows,
      `${axis}.rows`,
    );
    if (!admittedRows.success) return admittedRows;
    const rows: IAutoMovieGaitTable.IRow[] = admittedRows.value;
    const phases: Record<AutoMovieArchetypeQuadrupedBody.Limb, number> = {
      ...source.phases,
    };
    for (const limb of [
      "leftFore",
      "rightFore",
      "leftHind",
      "rightHind",
    ] as const) {
      const invalidPhase: ReturnType<typeof unitQuadrupedLocomotion> =
        unitQuadrupedLocomotion(phases[limb], `${axis}.phases.${limb}`);
      if (invalidPhase !== null) return invalidPhase;
      if (phases[limb] === 1)
        return refuseQuadrupedLocomotion(`${axis}.phases.${limb}`, 1, "use a phase below one");
    }
    if (phases.leftFore !== 0)
      return refuseQuadrupedLocomotion(
        `${axis}.phases.leftFore`,
        phases.leftFore,
        "start the stride at leftFore touchdown",
      );
    const invalidCarriage: ReturnType<typeof nonnegativeQuadrupedLocomotion> =
      nonnegativeQuadrupedLocomotion(source.bob, `${axis}.bob`) ??
      nonnegativeQuadrupedLocomotion(source.nod.range, `${axis}.nod.range`);
    if (invalidCarriage !== null) return invalidCarriage;
    for (const end of ["fore", "hind"] as const) {
      const invalidSwing: ReturnType<typeof nonnegativeQuadrupedLocomotion> =
        nonnegativeQuadrupedLocomotion(source.fold[end], `${axis}.fold.${end}`) ??
        nonnegativeQuadrupedLocomotion(source.lift[end], `${axis}.lift.${end}`);
      if (invalidSwing !== null) return invalidSwing;
    }
    if (!automatic && source.change !== undefined)
      return refuseQuadrupedLocomotion(
        `${axis}.change`,
        source.change,
        "omit automatic transitions for explicit-only gaits",
      );
    const change: ReturnType<typeof transitionQuadrupedGait> | undefined = automatic
      ? transitionQuadrupedGait(source.change, previous, rows, axis)
      : undefined;
    if (change?.success === false) return change;
    const elevation: ReturnType<typeof elevationQuadrupedGaitAdmission> = elevationQuadrupedGaitAdmission(source.elevation, axis);
    if (!elevation.success) return elevation;
    const current: AutoMovieArchetypeQuadrupedGait.IGait = {
      rows,
      phases,
      bob: source.bob,
      nod: { range: source.nod.range, timing: source.nod.timing },
      fold: { ...source.fold },
      lift: { ...source.lift },
      ...elevation.value,
      ...(change?.value === undefined ? {} : { change: change.value }),
    };
    if (automatic) {
      order.push(kind);
      previous = current;
    } else explicit.push(kind);
    gaits[kind] = current;
  }
  if (
    Object.keys(table.gaits).some(
      (key: string): boolean =>
        !declared.some(
          (gait: AutoMovieArchetypeQuadrupedGait.Gait): boolean =>
            gait === key,
        ),
    )
  )
    return refuseQuadrupedLocomotion(
      "table.gaits",
      table.gaits,
      "list every supplied gait in order or explicit",
    );
  if (table.backward !== undefined && !explicit.includes(table.backward))
    return refuseQuadrupedLocomotion(
      "table.backward",
      table.backward,
      "name an explicit-only gait as the backward gait",
    );
  const collected: ReturnType<typeof collectedQuadrupedGaitAdmission> =
    collectedQuadrupedGaitAdmission(table.collected, order, explicit);
  if (!collected.success) return collected;
  return {
    success: true,
    value: {
      limbs: QUADRUPED_GAIT_LIMBS,
      order,
      ...(explicit.length === 0 ? {} : { explicit }),
      ...(table.backward === undefined ? {} : { backward: table.backward }),
      ...collected.value,
      gaits,
      reference: table.reference,
      hysteresis: table.hysteresis,
      follow: { ...table.follow },
      ...(table.scaling === undefined ? {} : { scaling: table.scaling }),
    },
  };
}
