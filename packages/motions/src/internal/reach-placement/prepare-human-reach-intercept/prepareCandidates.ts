import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanIntercept,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanPostureHeading } from "../../body-kinematics/humanPostureHeading";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../../reference-frames/prepareHumanBeneathObservation";
import type { IArm } from "./IArm";
import type { ICandidate } from "./ICandidate";
import type { IFlight } from "./IFlight";

/** Measure every candidate hand on the same flight point and carried posture. */
export function prepareCandidates(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanIntercept.ISolve,
  flight: IFlight,
  arms: readonly IArm[],
): (t: number) => IAutoMovieResult<readonly ICandidate[], IAutoMovieMotionError, null> {
  const placed: readonly IAutoMovieMotionHumanPreparedPart[] = context.beneath ?? [];
  const beneath: readonly IAutoMovieMotionHumanPreparedPart[] =
    props.beneath === undefined || placed.includes(props.beneath)
      ? placed
      : [...placed, props.beneath];
  const posture: ReturnType<typeof prepareHumanBeneathObservation> | undefined =
    beneath.length === 0 ? undefined : prepareHumanBeneathObservation({ ...context, beneath });
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const toEntry: ReturnType<typeof AutoMovieEngineRigidTransform.preparePoint> | undefined =
    posture === undefined && context.carrier === undefined
      ? undefined
      : AutoMovieEngineRigidTransform.preparePoint({
          position: entry.root,
          rotation: humanPostureHeading(entry),
        });
  return (t: number): IAutoMovieResult<readonly ICandidate[], IAutoMovieMotionError, null> => {
    const observed: ReturnType<NonNullable<typeof posture>> | undefined = posture?.(t);
    if (observed?.success === false) return observed;
    const carried: IAutoMovieMotionHumanPosture | undefined =
      observed?.value ?? context.carrier?.posture(t);
    const point: IAutoMovieVector3 = flight.point(t);
    const relative: IAutoMovieVector3 = carried === undefined ? point : toEntry!(
      AutoMovieEngineRigidTransform.prepareLocalPoint({
        position: carried.root,
        rotation: humanPostureHeading(carried),
      })(point),
    );
    const warnings: IAutoMovieMotionError[] = [...(observed?.warnings ?? [])];
    const candidates: ICandidate[] = [];
    for (const arm of arms) {
      const sample: ReturnType<IArm["read"]> = arm.read(point, relative, carried);
      if (!sample.success) return withContactWarnings(sample, { warnings });
      warnings.push(...(sample.warnings ?? []));
      candidates.push({ arm, time: t, point, reading: sample.value });
    }
    return { success: true, value: candidates, ...(warnings.length === 0 ? {} : { warnings }) };
  };
}
