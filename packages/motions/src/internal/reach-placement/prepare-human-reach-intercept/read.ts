import {
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanIntercept,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionPropLaunch,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { readHumanFrameProp } from "../../reference-frames/readHumanFrameProp";
import { HUMAN_PERFORMANCE_PROP_FLIGHT } from "../../prop-flight/HUMAN_PERFORMANCE_PROP_FLIGHT";
import type { HumanPropLaunchRead } from "../../prop-flight/HumanPropLaunchRead";
import type { IHumanPerformancePropFlightReader } from "../../prop-flight/IHumanPerformancePropFlightReader";
import type { IHumanPropFlightOwnership } from "../../prop-flight/IHumanPropFlightOwnership";
import type { IFlight } from "./IFlight";
import type { IFlightWindow } from "./IFlightWindow";
import { STEP } from "./STEP";
import { TOLERANCE } from "./TOLERANCE";
import { launched } from "./launched";
import { sameWindow } from "./sameWindow";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Bind the admitted launch and the flight interval the receiver can observe. */
export function read(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanIntercept.ISolve,
): IAutoMovieResult<IFlight, IAutoMovieMotionError, null> {
  const bound: IHumanPerformancePropFlightReader | undefined = readHumanFrameProp(context, props.prop);
  if (bound === undefined)
    return refuseHumanMotion({
      performer: context.subject,
      kind: "affordance", axis: "prop", value: props.prop,
      reason: "the prop to intercept is absent from the performance",
      fix: "name a prop launched by the partner",
    }, context.offset + props.start);
  const reader: IHumanPerformancePropFlightReader = bound;
  if (
    reader.prop.fixed === true ||
    reader.prop.worn !== undefined ||
    reader.prop.motion !== undefined
  )
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: props.prop,
      reason: "only a portable prop moved by its launch can be met in flight",
      fix: "intercept a thrown, kicked or struck prop",
    });
  const launchAt: IAutoMovieMotionHumanPropReader["launchAt"] = reader.launchAt;
  if (launchAt === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: props.prop,
      reason: "the prop's reader tracks no flights",
      fix: "intercept the prop inside a performance that places its launches",
    });
  function film(t: number): number {
    return context.offset + t;
  }
  const lo: number = Math.min(props.start, props.time ?? props.start);
  const hi: number = Math.max(props.end, props.time ?? props.end);
  const source: ReturnType<typeof launched> = launched(context, props);
  if (!source.success) return source;
  const launch: IAutoMovieMotionPropLaunch = source.value;
  const count: number = Math.ceil((hi - lo) / STEP);
  function grid(i: number): number {
    return Math.min(hi, lo + i * STEP);
  }
  function window(owner: HumanPropLaunchRead): IFlightWindow | undefined {
    function owns(t: number): boolean {
      return owner(film(t)) === launch;
    }
    // Close the first owned grid second and the first later loss by
    // bisection on the reader's custody.
    let first: number = -1;
    for (let i: number = 0; i <= count && first < 0; ++i)
      if (owns(grid(i))) first = i;
    if (first < 0) return undefined;
    let last: number = first;
    while (last < count && owns(grid(last + 1))) ++last;
    return {
      start:
        first === 0
          ? lo
          : AutoMovieEngineMath.bracketedBisection(
              owns,
              grid(first),
              grid(first - 1),
              TOLERANCE,
            ) + TOLERANCE,
      end:
        last === count
          ? hi
          : AutoMovieEngineMath.bracketedBisection(
              owns,
              grid(last),
              grid(last + 1),
              TOLERANCE,
            ) - TOLERANCE,
      through: grid(Math.min(last + 1, count)),
    };
  }
  const warnings: IAutoMovieMotionError[] = [...(source.warnings ?? [])];
  type IApproach = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["flightApproach"]>>;
  function approachOf({
    start,
    end,
  }: IFlightWindow): IApproach {
    return reader.flightApproach?.(film(end), film(start)) ?? { success: true, value: undefined };
  }
  const ownership: IHumanPropFlightOwnership | undefined =
    reader[HUMAN_PERFORMANCE_PROP_FLIGHT]?.();
  const prospective: IFlightWindow | undefined =
    ownership === undefined ? undefined : window(ownership.launchAt);
  let selected: IFlightWindow | undefined;
  let approach: IAutoMovieMotionHumanPropReader.IFlightApproach | undefined;
  if (ownership !== undefined && prospective !== undefined) {
    const through: number = film(prospective.through);
    const admitted: HumanPropLaunchRead = ownership.admit(through);
    const confirmed: IFlightWindow | undefined = window(
      (t: number): IAutoMovieMotionPropLaunch | undefined =>
        t <= through ? admitted(t) : undefined,
    );
    if (sameWindow(confirmed, prospective)) {
      const observed: IApproach = approachOf(confirmed);
      if (!observed.success) return withContactWarnings(observed, { warnings });
      warnings.push(...(observed.warnings ?? []));
      approach = observed.value;
      // Demanding the approach can place more actions. Check that the
      // publication still owns the same window after that placement.
      const current: IHumanPropFlightOwnership | undefined =
        reader[HUMAN_PERFORMANCE_PROP_FLIGHT]?.();
      if (
        approach?.launch === launch &&
        current !== undefined &&
        sameWindow(window(current.launchAt), confirmed)
      )
        selected = confirmed;
    }
  }
  if (selected === undefined) {
    selected = window(launchAt);
    if (selected === undefined)
      return withContactWarnings(refuseHumanMotion({
        kind: "reach",
        axis: "from",
        value: props.start,
        reason: `the launch read never carries ${props.prop} between ${lo.toFixed(3)} and ${hi.toFixed(3)} s`,
        fix: "place the window over the prop's flight from the partner's release",
      }), { warnings });
    const observed: IApproach = approachOf(selected);
    if (!observed.success) return withContactWarnings(observed, { warnings });
    warnings.push(...(observed.warnings ?? []));
    approach = observed.value;
  }
  if (reader.flightApproach !== undefined && approach?.launch !== launch)
    return withContactWarnings(refuseHumanMotion({
      performer: context.subject,
      kind: "reach", axis: "from", value: props.start,
      reason: "the approach is no longer on the anchored launch",
      fix: "place the meeting on the partner's active flight",
    }, film(selected.start)), { warnings });
  const { start, end }: IFlightWindow = selected;
  const confirmedApproach: typeof approach = approach;
  const sample: (t: number) => IAutoMovieRigidTransform =
    confirmedApproach !== undefined && confirmedApproach.launch === launch
      ? (t: number): IAutoMovieRigidTransform => t === end
        ? confirmedApproach.frame
        : t === start ? confirmedApproach.before : confirmedApproach.sample(film(t))
      : (t: number): IAutoMovieRigidTransform => reader.frame(film(t));
  const sphere: IAutoMovieMotionPropLaunch.ISphere | undefined = launch.sphere;
  const value: IFlight = {
    launch,
    start,
    end,
    width:
      sphere !== undefined
        ? 2 * sphere.radius
        : (reader.prop.affordances?.find(
            (affordance: IAutoMovieAffordance): boolean =>
              affordance.aperture !== undefined,
          )?.aperture ?? 0),
    point: (t: number): IAutoMovieVector3 => {
      const frame: IAutoMovieRigidTransform = sample(t);
      return sphere === undefined
        ? frame.position
        : AutoMovieEngineVector3.add(
            frame.position,
            AutoMovieEngineQuaternion.rotateVector(
              frame.rotation,
              sphere.centre,
            ),
          );
    },
  };
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
