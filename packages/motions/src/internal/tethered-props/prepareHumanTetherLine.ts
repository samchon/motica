import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanTether,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { findHumanProp } from "../action-placement";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { prepareBeginHumanTether } from "./prepareBeginHumanTether";
import { prepareHumanTetherLength } from "./prepareHumanTetherLength";
import { prepareHumanTetherPaid } from "./prepareHumanTetherPaid";
import { prepareHumanTetherPoint } from "./prepareHumanTetherPoint";
import { readDeclaredHumanTetherProp } from "./readDeclaredHumanTetherProp";

/** Bind the same material endpoints and driver for drawing the line and pulling its load. */
export function prepareHumanTetherLine(
  self: IHumanPerformanceState,
  source: IAutoMovieMotionHumanPerformanceState.IPropState,
  tether: IAutoMovieMotionHumanTether,
): IAutoMovieResult<IAutoMovieMotionHumanPerformanceState.ITethered, IAutoMovieMotionError, null> {
  const { length }: IAutoMovieMotionHumanTether = tether;
  const near: ReturnType<typeof prepareHumanTetherPoint> = prepareHumanTetherPoint(source.prop, tether.from);
  const target: ReturnType<typeof findHumanProp> = findHumanProp(self, tether.to.prop);
  const destination: ReturnType<typeof readDeclaredHumanTetherProp> =
    readDeclaredHumanTetherProp(target, tether.to.prop);
  const far: ReturnType<typeof prepareHumanTetherPoint> = destination.success
    ? prepareHumanTetherPoint(destination.value, tether.to.point)
    : destination;
  const out: ReturnType<typeof prepareHumanTetherLength> = prepareHumanTetherLength(tether);
  const driver: ReturnType<typeof readDeclaredHumanTetherProp> | undefined = length.kind === "free"
    ? undefined
    : readDeclaredHumanTetherProp(findHumanProp(self, length.articulation.prop), length.articulation.prop);
  if (!near.success || !far.success || !out.success || driver?.success === false)
    return {
      success: false, value: null,
      errors: [
        ...(near.success ? [] : near.errors),
        ...(far.success ? [] : far.errors),
        ...(out.success ? [] : out.errors),
        ...(driver?.success === false ? driver.errors : []),
      ],
    };
  const tied: IAutoMovieMotionHumanPerformanceState.ITethered = {
    owner: source.prop,
    tether,
    near: near.value,
    far: far.value,
    out: out.value,
    begin: length.kind === "free"
      ? (): number => Infinity
      : prepareBeginHumanTether(self, driver!.value, length.articulation.point),
    fromFrame: (...args: Parameters<IAutoMovieMotionHumanPerformanceState.IPropFrame>): IAutoMovieRigidTransform =>
      source.display!.frame(...args),
    toFrame: (t: number): IAutoMovieRigidTransform => target!.display!.frame(t),
  };
  if (length.kind === "driven")
    tied.paid = prepareHumanTetherPaid(self, length, tied, driver!.value, tied.begin);
  return { success: true, value: tied };
}
