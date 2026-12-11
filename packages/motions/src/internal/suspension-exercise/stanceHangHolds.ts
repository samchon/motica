import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanSupport,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IStationaryHangOpening } from "../container-opening/IStationaryHangOpening";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHangStaged } from "./IHangStaged";
import type { IHangStanced } from "./IHangStanced";
import { hangHoldPart } from "./hangHoldPart";
import { holdHangContact } from "./holdHangContact";

/**
 * A hang's stances in the order of their instants, each on its holds.
 */
export function stanceHangHolds(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IHang<string>,
  opening: IStationaryHangOpening | undefined,
): IAutoMovieResult<IHangStanced, IAutoMovieMotionError, null> {
  const stances: IAutoMovieMotionHumanSupport.IStance[] = [];
  const staged: IHangStaged[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  let opened: number = 0;
  const course: readonly IAutoMovieMotionHumanBase.IHangStance<string>[] =
    opening === undefined
      ? props.stances
      : [{ ...opening, time: "start" }, ...props.stances];
  for (const [i, stance] of course.entries()) {
    const placed: IAutoMovieResult<number, IAutoMovieMotionError, null> =
      readHumanValidation(context, (): number => props.phases.time(stance.time));
    if (!placed.success) return withContactWarnings(placed, { warnings });
    const at: number = placed.value;
    if (at <= opened && !(i === 0 && opening !== undefined && at === 0))
      return withContactWarnings(refuseHumanMotion({
        kind: "parameter",
        axis: `stances[${i}].at`,
        value: stance.time,
        feasible: {
          kind: "range",
          minimum: opened,
          maximum: null,
          unit: "s",
          open: "minimum",
        },
        reason: `"${stance.time}" falls at ${at.toFixed(3)} s, not after ${opened.toFixed(3)} s`,
        fix: "order the stances by their instants",
      }, context.offset + at, context.entry.posture.root), { warnings });
    if (stance.holds.length === 0)
      return withContactWarnings(refuseHumanMotion({
        kind: "parameter",
        axis: `stances[${i}].holds`,
        value: 0,
        reason: "a stance bears on nothing",
        fix: "give each stance at least one hold",
      }, context.offset + at, context.entry.posture.root), { warnings });
    const contacts: IAutoMovieMotionHumanSupport.IContact[] = [];
    for (const [j, hold] of stance.holds.entries()) {
      const contact: ReturnType<typeof holdHangContact> =
        holdHangContact(context, hold, `stances[${i}].holds[${j}].target`, staged);
      if (!contact.success) return withContactWarnings(contact, { warnings });
      warnings.push(...(contact.warnings ?? []));
      contacts.push(contact.value);
    }
    stances.push({
      contacts,
      duration: at - opened,
      event: stance.time,
      ...(stance.free === undefined
        ? {}
        : { free: stance.free.map(hangHoldPart) }),
      ...(stance.prefer === undefined ? {} : { prefer: stance.prefer }),
      ...(stance.turn === undefined ? {} : { turn: stance.turn }),
    });
    opened = at;
  }
  return withContactWarnings({ success: true, value: { stances, staged, end: opened } }, { warnings });
}
