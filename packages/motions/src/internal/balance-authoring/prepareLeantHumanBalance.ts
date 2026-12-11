import {
  AutoMovieEngineGravity,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanBalanceAppliedForce } from "./IHumanBalanceAppliedForce";
import { prepareHumanBalanceForces } from "./prepareHumanBalanceForces";
import { readHumanBalanceFeetCentre } from "./readHumanBalanceFeetCentre";

import type { ILeantBalance } from "./ILeantBalance";

/**
 * How far the body's centre moves off its ankles so its weight's moment meets a
 * force's at a second, world metres.
 */
export function prepareLeantHumanBalance(
  context: IAutoMovieMotionHumanActionContext,
  force: IAutoMovieMotionHumanBalance.IForce,
  stance: (t: number) => IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null>,
  opening: number = 0,
): IAutoMovieResult<(t: number) => IAutoMovieResult<ILeantBalance, IAutoMovieMotionError, null>, IAutoMovieMotionError, null> {
  const weight: number =
    context.body.massModel.mass * AutoMovieEngineGravity.STANDARD;
  const forces: ReturnType<typeof prepareHumanBalanceForces> = prepareHumanBalanceForces(
    context,
    force,
    opening,
  );
  if (!forces.success) return forces;
  const readForces: typeof forces.value = forces.value;
  function sample(t: number): IAutoMovieResult<ILeantBalance, IAutoMovieMotionError, null> {
    const stood: ReturnType<typeof stance> = stance(t);
    if (!stood.success) return stood;
    const posture: IAutoMovieMotionHumanPosture = stood.value;
    const base: IAutoMovieVector3 = readHumanBalanceFeetCentre(posture);
    const applied: ReturnType<typeof readForces> = readForces(t, posture);
    if (!applied.success) return withContactWarnings(applied, stood);
    const moment: IAutoMovieVector3 = applied.value.reduce(
      (sum: IAutoMovieVector3, applied: IHumanBalanceAppliedForce): IAutoMovieVector3 =>
        AutoMovieEngineVector3.add(
          sum,
          AutoMovieEngineVector3.cross(
            AutoMovieEngineVector3.subtract(applied.at, base),
            applied.force,
          ),
        ),
      { x: 0, y: 0, z: 0 },
    );
    return withContactWarnings({ ...applied, value: { beneath: posture, shift: { x: moment.z / weight, y: 0, z: -moment.x / weight } } }, stood);
  }
  return { ...forces, value: sample };
}
