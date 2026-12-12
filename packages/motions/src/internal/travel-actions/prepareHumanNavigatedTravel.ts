import { AutoMovieEngineBoneIndex, AutoMovieEngineFilmTolerance, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { DISPLAY_ON_REFUSAL } from "../performance-cues/DISPLAY_ON_REFUSAL";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import {
  AutoMovieMotionHumanNavigation,
} from "../../authoring/AutoMovieMotionHumanNavigation";
import { AutoMovieMotionHumanMeasure } from "../../body/AutoMovieMotionHumanMeasure";
import type {
  AutoMovieMotionHumanLocomotion,
} from "../../locomotion/AutoMovieMotionHumanLocomotion";
import { ZERO } from "../reference-frames/ZERO";
import { prepareHumanFramePoint } from "../reference-frames/prepareHumanFramePoint";
import { prepareLocomotion } from "../step/prepareLocomotion";
import { ankleMiddle } from "../walk-footprints/plan-human-walk/ankleMiddle";
import type { HumanTravelClock } from "./HumanTravelClock";
import { TRAVEL_STAND_AT_END } from "./TRAVEL_STAND_AT_END";
import { prepareHumanTravelClock } from "./prepareHumanTravelClock";
import { prepareNavigationPrefix } from "./prepareNavigationPrefix";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Query the prepared floor mesh and walk its one continuous route. */
export function prepareHumanNavigatedTravel(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLocomotion.INavigate>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { mesh, from, to, ...window }: AutoMovieMotionHumanLocomotion.INavigate = context.params;
  const clock: ReturnType<typeof prepareHumanTravelClock> = prepareHumanTravelClock(context, window);
  if (!clock.success) return clock;
  const phases: HumanTravelClock = clock.value;
  const read: AutoMovieMotionHumanNavigation.IWalkPathResult = AutoMovieMotionHumanNavigation.walkPath({ mesh, from, to });
  const opening: number = phases.time("move");
  const closing: number = phases.time("hold");
  const filmTime: number = context.offset + opening;
  const { body, entry }: IAutoMovieMotionHumanActionContext = context;
  const restMiddle: IAutoMovieVector3 = ankleMiddle(
    body.rest[AutoMovieEngineBoneIndex.leftFoot]!,
    body.rest[AutoMovieEngineBoneIndex.rightFoot]!,
  );
  // The authored floor mark places the stance's rest feet. Recover it from
  // the entered ankles before comparing it with the mesh route's origin.
  const stanceOffset: IAutoMovieVector3 = prepareHumanFramePoint({
    origin: ZERO,
    yaw: entry.posture.yaw,
  })(restMiddle);
  const floor: IAutoMovieVector3 = {
    ...AutoMovieEngineVector3.subtract(
      ankleMiddle(entry.feet.left.ankle, entry.feet.right.ankle),
      stanceOffset,
    ),
    y: AutoMovieMotionHumanMeasure.prepareFloor(body)(entry.feet),
  };
  const path: AutoMovieMotionHumanNavigation.IPath | undefined =
    read.value === null || read.value.type === "unavailable" ? undefined : read.value.route;
  function report(error: AutoMovieMotionHumanNavigation.PathError): IAutoMovieMotionError {
    const axis: string = error.path.replace(/^\$input\./, "");
    return {
      ...toHumanMotionError({
        kind: error.domain === "constraint" || axis === "path" || axis === "links" ? "parameter" : "reach",
        axis,
        value: error.value,
        reason: error.reason,
        fix: error.fix,
      }, error.location?.filmTime ?? filmTime, error.location?.point ?? floor, error.severity),
      source: error,
    };
  }
  const warnings: IAutoMovieMotionError[] = [
    ...(clock.warnings ?? []),
    ...(read.warnings?.map(report) ?? []),
  ];
  const errors: IAutoMovieMotionError[] = read.success ? [] : read.errors.map(report);
  if (path === undefined) return failed(holdEntry());
  if (AutoMovieEngineVector3.distance(floor, path.origin) > AutoMovieEngineFilmTolerance.SITE) {
    errors.push(toHumanMotionError({
      kind: "reach",
      axis: "from",
      value: path.origin,
      reason: "The accepted route begins away from the performer's entered floor point.",
      fix: "Plan from the performer's actual floor point.",
    }, filmTime, path.origin));
    return failed(holdEntry());
  }
  function prepareWalk(
    path: AutoMovieMotionHumanNavigation.IPath["waypoints"],
    source: IAutoMovieMotionHumanActionContext = context,
  ): ReturnType<typeof prepareLocomotion> {
    const [first, ...remaining] = path;
    if (first === undefined) throw new Error("A planned walk must retain its first waypoint.");
    return prepareLocomotion(source, { ...window, mode: "walk", path: [first, ...remaining] }, opening);
  }
  const planned: ReturnType<typeof prepareLocomotion> = prepareWalk(path.waypoints);
  if (!planned.success) errors.push(...planned.errors);
  warnings.push(...(planned.warnings ?? []));
  if (planned.value === null) return failed(holdEntry());
  const complete: IAutoMovieMotionHumanStep.IPreparedLocomotion = planned.value;
  const limited: boolean = opening + complete.end > closing;
  if (limited)
    errors.push(toHumanMotionError({
        kind: "parameter",
        axis: "seconds",
        value: closing - opening,
        feasible: { kind: "range", minimum: complete.end, maximum: null, unit: "s" },
        reason: "The walking route does not fit the authored movement window.",
        fix: "Allow at least the measured walking time or shorten the route.",
      }, filmTime, path.waypoints.at(-1)!));
  const prefix: ReturnType<typeof prepareNavigationPrefix> = limited
    ? prepareNavigationPrefix(path, closing - opening, (waypoints) => prepareWalk(waypoints, { ...context, notice: undefined }))
    : undefined;
  warnings.push(...(prefix?.warnings ?? []));
  const walk: IAutoMovieMotionHumanStep.IPreparedLocomotion | undefined = limited ? prefix?.value : complete;
  if (walk === undefined) return failed(holdEntry());
  const placed: ReturnType<IAutoMovieMotionHumanStep.IPreparedLocomotion["place"]> =
    walk.place({ phases, start: "move", end: "hold" });
  if (!placed.success) errors.push(...placed.errors);
  warnings.push(...(placed.warnings ?? []));
  if (placed.value === null) return failed(holdEntry());
  const motion: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    ...(errors.length === 0 ? { interrupts: TRAVEL_STAND_AT_END } : {}),
    phases: errors.length === 0 ? phases : { ...phases, events: () => [] },
    base: placed.value,
    parts: [],
  });
  warnings.push(...(motion.warnings ?? []));
  if (!motion.success) errors.push(...motion.errors);
  if (motion.success && errors.length === 0)
    return { success: true, value: motion.value, ...(warnings.length === 0 ? {} : { warnings }) };
  if (motion.value === null) return failed(null);
  const value: IAutoMovieMotionHumanPrepared = motion.value;
  return failed({
    ...value,
    ...(value.decisive === "arrive" ? { decisive: "routeLimit" } : {}),
    events: value.events.map((event: IAutoMovieMotionEvent): IAutoMovieMotionEvent & { [DISPLAY_ON_REFUSAL]?: true } =>
      event.name === "arrive" ? { ...event, name: "routeLimit", [DISPLAY_ON_REFUSAL]: true } : event,
    ),
  });

  function failed(
    value: IAutoMovieMotionHumanPrepared | null,
  ): IAutoMovieResult.IFailure<IAutoMovieMotionHumanPrepared | null, IAutoMovieMotionError> {
    return { success: false, value, errors, ...(warnings.length === 0 ? {} : { warnings }) };
  }

  function holdEntry(): IAutoMovieMotionHumanPrepared | null {
    const held: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
      interrupts: TRAVEL_STAND_AT_END,
      phases: { ...phases, events: () => [] },
      base: AutoMovieMotionHumanBase.entered(context, { phases, standing: true }),
      parts: [],
    });
    warnings.push(...(held.warnings ?? []));
    if (!held.success) errors.push(...held.errors);
    return held.value;
  }
}
