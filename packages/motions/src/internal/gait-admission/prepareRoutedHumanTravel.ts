import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanWalkGait,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { planHumanAction } from "../action-preparation/planHumanAction";
import { prepareStoodHumanTravel as prepareStood } from "../body-kinematics/prepareStoodHumanTravel";
import { runningHumanTravel as running } from "../locomotion/runningHumanTravel";
import { walkWalking } from "../locomotion/walkWalking";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { WALK_FROUDE } from "./WALK_FROUDE";
import { planHumanGait } from "./planHumanGait";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { runGait } from "./runGait";

/**
 * A route's walk or run as the gait law plans it from the entry, or from the
 * stance a measured route states, its target read at `t` since the action's
 * start.
 */
export function prepareRoutedHumanTravel(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IRoute &
    Pick<IAutoMovieMotionHumanBase.IRouteMeasure, "stance">,
): (t: number) => IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, IHumanPlan | null> {
  const pace: IAutoMovieMotionHumanBase.IRoute["pace"] = props.pace;
  const gait: IAutoMovieMotionHumanWalkGait =
    pace !== undefined && running(pace)
      ? runGait(pace)
      : walkWalking(
          pace === "slow"
            ? WALK_FROUDE.slow
            : pace === "fast"
              ? WALK_FROUDE.fast
              : WALK_FROUDE.normal,
        );
  const stance: IAutoMovieMotionHumanActionContext["entry"] | undefined =
    props.stance === undefined
      ? undefined
      : prepareStood(context)(props.stance);
  type Reader = ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>;
  function prepareRead(
    target: IAutoMovieMotionFrameTarget,
  ): Reader {
    return AutoMovieMotionHumanFrame.prepareAt(context, { target });
  }
  const arrivalAt: Reader = prepareRead(
    props.target,
  );
  const viaAt: readonly Reader[] | undefined =
    props.via?.map(prepareRead);
  const toward: Reader | undefined =
    props.facing === undefined ||
    props.facing === "path" ||
    props.facing.type === "yaw"
      ? undefined
      : prepareRead(props.facing);
  const held: IAutoMovieMotionHumanWalkParams["facing"] =
    typeof props.facing === "object" && props.facing.type === "yaw"
      ? props.facing
      : undefined;
  return (t: number): IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, IHumanPlan | null> => {
    const arrived: ReturnType<Reader> = arrivalAt(t);
    if (!arrived.success) return arrived;
    const warnings: IAutoMovieMotionError[] = [...(arrived.warnings ?? [])];
    const arrival: IAutoMovieRigidTransform = arrived.value;
    const ahead: IAutoMovieVector3 | undefined =
      props.arrivalFacing === "path"
        ? undefined
        : AutoMovieEngineQuaternion.rotateVector(arrival.rotation, {
            x: 0,
            y: 0,
            z: 1,
          });
    const via: IAutoMovieVector3[] | undefined = viaAt === undefined ? undefined : [];
    if (viaAt !== undefined && via !== undefined)
      for (const read of viaAt) {
        const waypoint: ReturnType<Reader> = read(t);
        if (!waypoint.success) return withContactWarnings(waypoint, { warnings });
        warnings.push(...(waypoint.warnings ?? []));
        via.push(waypoint.value.position);
      }
    const target: ReturnType<Reader> | undefined = toward?.(t);
    if (target?.success === false) return withContactWarnings(target, { warnings });
    warnings.push(...(target?.warnings ?? []));
    const facing: IAutoMovieMotionHumanWalkParams["facing"] =
      target === undefined
        ? held
        : { type: "toward", toward: target.value.position };
    const common: Omit<IAutoMovieMotionHumanWalkParams, "pace" | "facing"> = {
      to: arrival.position,
      ...(ahead === undefined
        ? {}
        : { face: (Math.atan2(ahead.x, ahead.z) * 180) / Math.PI }),
      ...(via === undefined ? {} : { via }),
      ...(props.manner === undefined ? {} : { manner: props.manner }),
      ...(props.station === undefined ? {} : { station: props.station }),
      ...(props.cadence === undefined ? {} : { cadence: props.cadence }),
      ...(props.on === undefined ? {} : { on: props.on }),
      ...(props.elbows === undefined ? {} : { elbows: props.elbows }),
      ...(props.stride === undefined ? {} : { stride: props.stride }),
      ...(props.armSwing === undefined ? {} : { armSwing: props.armSwing }),
    };
    // Styling overlays the chosen walking or running gait.
    const params: Omit<IAutoMovieMotionHumanWalkParams, "pace"> = {
      ...common,
      ...(facing === undefined || (pace !== undefined && running(pace))
        ? {}
        : { facing }),
    };
    const planned: ReturnType<typeof planHumanGait> = planHumanGait(
      {
        ...context,
        ...(stance === undefined ? {} : { entry: stance }),
        offset: context.offset + t,
        params,
      },
      {
        gait: { ...gait, ...props.gait },
        ...(props.on === undefined ? {} : { on: props.on }),
      },
    );
    if (!planned.success && planned.value === null)
      return withContactWarnings({ ...planned, value: null }, { warnings });
    const lowered: IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, null> = readHumanValidation(context, (): IHumanPlan => planHumanAction(planned.value!, context), t);
    if (lowered.success) return withContactWarnings({ ...planned, value: lowered.value }, { warnings });
    return withContactWarnings({
      ...lowered,
      errors: planned.success ? lowered.errors : [...planned.errors, ...lowered.errors],
    }, { warnings }, planned);
  };
}
