import type { IAutoMovieEngineKernelError, IAutoMovieEngineMotionPlan } from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieErrorLocation,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionProp,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieTrajectoryIntegrationError,
} from "@automovie/interface";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import { bindEntityRootMotion } from "../../nonhuman-transport/bindEntityRootMotion";
import { describePropMotionFinding } from "./describePropMotionFinding";
import { holdEntityPlan } from "../../nonhuman-transport/holdEntityPlan";

/** Bind the motion actually available, retaining all preparation findings. */
export function bindPropResult<Link extends string, Cause extends string>(
  entity: IAutoMovieEntity<Link>,
  act: string,
  motion: IAutoMovieResult<IAutoMovieEngineMotionPlan | null, IAutoMovieEngineKernelError<Cause>>,
  time: number,
  origin: IAutoMovieErrorLocation,
  placement?: IAutoMovieRigidTransform,
): AutoMovieMotionProp.IRootResult<Link, Cause>;
export function bindPropResult<Link extends string, Cause extends string>(
  entity: IAutoMovieEntity<Link>,
  act: string,
  motion: IAutoMovieResult<
    IAutoMovieEngineMotionPlan | null,
    IAutoMovieEngineKernelError<Cause> | IAutoMovieTrajectoryIntegrationError
  >,
  time: number,
  origin: IAutoMovieErrorLocation,
  placement?: IAutoMovieRigidTransform,
): IAutoMovieResult<
  IAutoMovieMotionEntityPlan<Link> | null,
  IAutoMovieMotionProp.IError<Cause> | IAutoMovieTrajectoryIntegrationError
>;
export function bindPropResult<Link extends string, Cause extends string>(
  entity: IAutoMovieEntity<Link>,
  act: string,
  motion: IAutoMovieResult<
    IAutoMovieEngineMotionPlan | null,
    IAutoMovieEngineKernelError<Cause> | IAutoMovieTrajectoryIntegrationError
  >,
  time: number,
  origin: IAutoMovieErrorLocation,
  placement?: IAutoMovieRigidTransform,
): IAutoMovieResult<
  IAutoMovieMotionEntityPlan<Link> | null,
  IAutoMovieMotionProp.IError<Cause> | IAutoMovieTrajectoryIntegrationError
> {
  function finding(
    error: IAutoMovieEngineKernelError<Cause> | IAutoMovieTrajectoryIntegrationError,
  ): IAutoMovieMotionProp.IError<Cause> | IAutoMovieTrajectoryIntegrationError {
    return error.domain === "trajectory-integration"
      ? { ...error, location: { subject: entity.id, ...origin, ...error.location } }
      : describePropMotionFinding(entity.id, act, error.cause, error, origin, error.severity);
  }
  const warnings = motion.warnings?.map((warning) =>
    finding(warning),
  );
  const notices = warnings === undefined ? {} : { warnings };
  const value = motion.value !== null ? bindEntityRootMotion(entity, motion.value).value
    : placement === undefined ? null : holdEntityPlan(entity, placement, time);
  if (motion.success) return { success: true, value, ...notices };
  return {
    success: false,
    value,
    errors: motion.errors.map(finding),
    ...notices,
  };
}
