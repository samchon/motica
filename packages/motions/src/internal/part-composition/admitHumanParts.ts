import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitHumanBases } from "../action-admission/admitHumanBases";
import type { IHumanPartRefusal } from "../action-admission/IHumanPartRefusal";
import { admitHumanClaims } from "../action-admission/admitHumanClaims";
import { admitHumanFlights } from "../action-admission/admitHumanFlights";
import { admitHumanForces } from "../action-admission/admitHumanForces";
import { admitHumanLimits } from "../action-admission/admitHumanLimits";
import { admitHumanModifiers } from "../action-admission/admitHumanModifiers";
import { admitHumanTools } from "../action-admission/admitHumanTools";
import { admitHumanWeaponModifiers } from "../action-admission/admitHumanWeaponModifiers";
import { admitHumanWeapons } from "../action-admission/admitHumanWeapons";
import { partName } from "../action-preparation/partName";
import { prepareAdmitHumanInputs } from "./prepareAdmitHumanInputs";

type Parts = readonly [IAutoMovieMotionHumanPreparedPart, ...IAutoMovieMotionHumanPreparedPart[]];
type Context = Pick<IAutoMovieMotionHumanActionContext, "subject"> &
  Partial<Pick<IAutoMovieMotionHumanActionContext, "body">>;

/** Check composition-wide conflicts before each part's input, weapon and force checks. */
export function admitHumanParts(
  context: Context,
  props: Pick<IAutoMovieMotionHumanAuthoring.IPrepare, "base" | "parts"> & {
    phases: { end: number };
  },
): IAutoMovieResult<Parts, IAutoMovieMotionError, Parts | null> {
  const parts: Parts = [props.base, ...props.parts];
  const failures: readonly IHumanPartRefusal[] = check(context, parts, props.phases.end);
  if (failures.length === 0) return { success: true, value: parts };
  const errors: IAutoMovieMotionError[] = failures.map(({ finding }) => finding);
  // A kept part can depend on a later modifier. Admit the shorter sequence
  // against its own composition before exposing it as playable.
  let count: number = Math.min(...failures.map(({ part }) => part));
  while (count > 0) {
    const kept: Parts = [props.base, ...props.parts.slice(0, count - 1)];
    const conflicts: IHumanPartRefusal[] = check(context, kept, props.phases.end);
    if (conflicts.length === 0) return { success: false, value: kept, errors };
    errors.push(...conflicts.map(({ finding }) => finding));
    count = Math.min(...conflicts.map(({ part }) => part));
  }
  return { success: false, value: null, errors };
}

function check(
  context: Context,
  parts: Parts,
  end: number,
): IHumanPartRefusal[] {
  const modifiers: ReturnType<typeof admitHumanModifiers> =
    admitHumanModifiers(parts);
  // Body regions share one vocabulary across performers (the acting body's);
  // a context without a body knows none, and keeps every site exclusive.
  const conflicts: IHumanPartRefusal[] = [
    ...(Array.isArray(modifiers) ? [] : [modifiers]),
    admitHumanClaims(
      parts,
      (site: string): boolean =>
        context.body !== undefined &&
        Object.hasOwn(context.body.surfaces.regions, site),
    ),
    Array.isArray(modifiers) ? admitHumanWeaponModifiers(parts, modifiers) : undefined,
    admitHumanBases(parts.slice(1)),
    admitHumanTools(parts),
    admitHumanFlights(parts[0], parts.slice(1)),
    admitHumanLimits(parts),
  ].filter((conflict): conflict is IHumanPartRefusal => conflict !== undefined);
  const admitInputs: ReturnType<typeof prepareAdmitHumanInputs> =
    prepareAdmitHumanInputs();
  const earlier: IAutoMovieMotionHumanPreparedPart[] = [];
  for (const [i, part] of parts.entries()) {
    const name: string = partName(i);
    for (const finding of [
      admitInputs(name, part),
      admitHumanWeapons(name, part, earlier),
      admitHumanForces(name, part, context.subject, end),
    ])
      if (finding !== undefined) conflicts.push({ part: i, finding });
    earlier.push(part);
  }
  return conflicts;
}
