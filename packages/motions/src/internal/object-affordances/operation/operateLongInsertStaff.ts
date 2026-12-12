import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanOperateInsert,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IOperateLongInsertStaffContext } from "./operate-long-insert-staff/IOperateLongInsertStaffContext";
import type { IRun as IOperateLongInsertStaffRun } from "./operate-long-insert-staff/IRun";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A long insertion's staff: its grippable run, metres behind its working point,
 * from the longest handle or bar it declares (a sponge and rammer's `shaft`),
 * read along the staff's line from the working point, and that grip's width
 * across.
 * Parameter context: The operation's context.
 * Parameter mechanism: The insertion.
 * Returns: The run and its width.
 * When the staff declares no working point or no handle
 * or bar with a length.
 */
export function operateLongInsertStaff(
  context: IOperateLongInsertStaffContext,
  mechanism: Pick<
    IAutoMovieMotionHumanOperateInsert.IMechanism,
    "prop" | "tip"
  >,
  filmTime?: number,
): IAutoMovieResult<IOperateLongInsertStaffRun, IAutoMovieMotionError, null> {
  const sites: readonly IAutoMovieAffordance[] =
    context.prop(mechanism.prop).prop.affordances ?? [];
  const tip: IAutoMovieAffordance | undefined = sites.find(
    (a: IAutoMovieAffordance): boolean => a.id === (mechanism.tip ?? "tip"),
  );
  // The longest handle or bar, the first declared among equals.
  let bar: IAutoMovieAffordance | undefined;
  for (const a of sites)
    if (
      (a.kind === "bar" || a.kind === "handle") &&
      (a.length ?? 0) > (bar?.length ?? 0)
    )
      bar = a;
  if (tip === undefined || bar === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "mechanism.prop",
      value: mechanism.prop,
      feasible: null,
      reason: `${mechanism.prop} declares no working point and handle or bar with a length along it to regrip`,
      fix: "insert a staff that declares its grippable run, or insert no deeper than one grip reaches",
    }, filmTime);
  const middle: number = AutoMovieEngineVector3.distance(
    bar.frame.translation,
    tip.frame.translation,
  );
  const value: IOperateLongInsertStaffRun = {
    lo: middle - bar.length! / 2,
    hi: middle + bar.length! / 2,
    width: bar.aperture ?? 0,
  };
  return { success: true, value };
}
