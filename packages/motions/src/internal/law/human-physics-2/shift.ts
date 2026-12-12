import type { IAutoMovieMotionError, IAutoMovieMotionHumanBalance, IAutoMovieResult } from "@automovie/interface";

import { HumanPhysicsInvalid } from "../HumanPhysicsInvalid";
import { HumanPhysicsMissing } from "../HumanPhysicsMissing";
import type { IBalanced as IHumanPhysicsBalanced } from "../human-physics/IBalanced";
import type { ILaw as IHumanPhysicsLaw } from "../human-physics/ILaw";
import type { Shift as HumanPhysicsShift } from "../human-physics/Shift";

/*
 * The one reader of the balance option (`IAutoMovieMotionHumanBalance`): the
 * shift an action applies, by how much at a film second, and whether the audit
 * judges the body's balance over it. Absent on the params, none: a posed,
 * planted action computes no centre of mass and is not checked against gravity
 * unless its law stages a physical outcome
 * (`IAutoMovieMotionHumanActionLaw.physical`). Given, each field is the
 * caller's where given, else the law's recommendation
 * (`IAutoMovieMotionHumanActionLaw.balance`), and a field neither gives is
 * refused, naming it, except for the explicit weight and ramp defaults. Its
 * bounds are events, resolved as the scheduled instants are
 * (`AutoMovieMotionHumanPerformance.instant`). The law only asks for a correction where the
 * prepared window has positive weight.
 */

/**
 * The shift an action applies: none when its params give no balance; given,
 * each field the caller's where given, else the law's.
 * Parameter params: The action's params; none when absent.
 * Parameter law: The action's law; it recommends none when absent.
 * Returns: The shift, or null for none.
 * When a part or bound is missing, or a supplied term
 * is outside its domain.
 */
export function shift(params?: IHumanPhysicsBalanced, law?: IHumanPhysicsLaw): IAutoMovieResult<HumanPhysicsShift, IAutoMovieMotionError, null> {
  const given: IAutoMovieMotionHumanBalance | undefined = params?.balance;
  if (given === undefined) return { success: true, value: null };
  const recommended: IAutoMovieMotionHumanBalance = law?.balance ?? {};
  const by: IAutoMovieMotionHumanBalance.Part | undefined =
    given.by ?? recommended.by;
  const weight: number = given.weight ?? recommended.weight ?? 1;
  const from: IAutoMovieMotionHumanBalance.IBound | undefined =
    given.from ?? recommended.from;
  const to: IAutoMovieMotionHumanBalance.IBound | undefined =
    given.to ?? recommended.to;
  const ramp: IAutoMovieMotionHumanBalance.IRamp = given.ramp ??
    recommended.ramp ?? { in: 0, out: 0 };
  const errors: IAutoMovieMotionError[] = [];
  if (by === undefined) errors.push(HumanPhysicsMissing("by"));
  if (from === undefined) errors.push(HumanPhysicsMissing("from"));
  if (to === undefined) errors.push(HumanPhysicsMissing("to"));
  if (weight < 0 || weight > 1)
    errors.push(HumanPhysicsInvalid("weight", weight, "give a weight from 0 to 1"));
  if (ramp.in < 0)
    errors.push(HumanPhysicsInvalid("ramp.in", ramp.in, "give a nonnegative duration in seconds"));
  if (ramp.out < 0)
    errors.push(HumanPhysicsInvalid("ramp.out", ramp.out, "give a nonnegative duration in seconds"));
  if (by === undefined || from === undefined || to === undefined || errors.length !== 0)
    return { success: false, value: null, errors };
  return { success: true, value: { by, weight, from: { ...from }, to: { ...to }, ramp: { ...ramp } } };
}
