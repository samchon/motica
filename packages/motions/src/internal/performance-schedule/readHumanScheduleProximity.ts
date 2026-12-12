import { recordHumanMotionFinding } from "../human-refusal-diagnostics/recordHumanMotionFinding";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieIntent,
  IAutoMovieMotionHumanSegment,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  prepareHumanPerformanceBones,
} from "../human-performance-reading/prepareHumanPerformanceBones";
import {
  readHumanPerformancePerson,
} from "../human-performance-reading/readHumanPerformancePerson";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { HUMAN_SCHEDULE_CUT_TOLERANCE } from "./HUMAN_SCHEDULE_CUT_TOLERANCE";
import type { IHumanScheduleActiveSpan } from "./IHumanScheduleActiveSpan";
import { prepareHumanProximityImpact } from "./prepareHumanProximityImpact";

/**
 * Find the first reached share using certified display paths or measured
 * 24 Hz brackets. Read the closing endpoint separately when required.
 */
export function readHumanScheduleProximity(
  self: IHumanPerformanceState,
  intent: IAutoMovieIntent,
  placed: IHumanScheduleActiveSpan,
  additionalDisplay: (subject: string) => boolean,
  certifiedStops: Map<IAutoMovieIntent, IAutoMovieMotionHumanSegment>,
): number | undefined {
  const until: IAutoMovieIntent.IUntil | undefined = intent.until;
  if (until?.type !== "proximity") return undefined;
  // Bound after narrowing: the hoisted `gap` below reads it.
  const cut: IAutoMovieIntent.IProximity = until.proximity;
  const person: IAutoMovieMotionHumanSegment.IPerson =
    readHumanPerformancePerson(self, intent.subject);

  // A proximity cut reads the carrier's reach; an overlay's is not found.
  if (intent.parameters?.over === true) return undefined;
  const segment: IAutoMovieMotionHumanSegment = person.segments.at(-1)!;
  const frame = person.performer.body.surfaces.regions[cut.effector];

  // Resolve the effector's bone from each required displayed posture.
  const demanded: readonly AutoMovieHumanoidBone[] = [frame.bone];
  const bones: ReturnType<typeof prepareHumanPerformanceBones> =
    prepareHumanPerformanceBones(self, intent.subject, demanded);
  const index: number = AutoMovieEngineBoneIndex[frame.bone];
  const place: ReturnType<
    typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace
  > =
    AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
      frame,
    );
  const aimCut: ReturnType<typeof segment.context.prepareAim> =
    segment.context.prepareAim(cut.target);
  function effector(t: number): IAutoMovieVector3 {
    return place(bones(t)[index]!).point;
  }
  function target(t: number): IAutoMovieVector3 | undefined {
    const aimed: ReturnType<typeof aimCut> = aimCut(t);
    for (const warning of aimed.warnings ?? []) recordHumanMotionFinding(self, warning);
    if (aimed.success) return aimed.value.point;
    for (const error of aimed.errors) recordHumanMotionFinding(self, error);
    return undefined;
  }
  const initial: IAutoMovieVector3 | undefined = target(placed.start);
  if (initial === undefined) return undefined;
  function gap(t: number): number | undefined {
    const point: IAutoMovieVector3 | undefined = t === placed.start ? initial : target(t);
    if (point === undefined) return undefined;
    return AutoMovieEngineVector3.length(AutoMovieEngineVector3.subtract(effector(t), point)) - cut.distance;
  }
  const end: number = placed.start + placed.duration;
  const precise: ReturnType<typeof prepareHumanProximityImpact> =
    prepareHumanProximityImpact(
      self,
      person,
      segment,
      cut,
      { start: placed.start, end },
      additionalDisplay,
      HUMAN_SCHEDULE_CUT_TOLERANCE,
    );
  const impact: ReturnType<NonNullable<typeof precise>> = precise?.(effector, (): IAutoMovieVector3 => initial);
  if (impact?.success === true) {
    const crossing = impact.value;
    // The engine searches [start, end). At the closing time an authored
    // track can leave the display, so measure that endpoint independently.
    if (crossing.type === "clear") {
      const final: number | undefined = gap(end);
      if (final === undefined || !(final <= 0)) return undefined;
      certifiedStops.set(intent, segment);
      return 1;
    }
    if (crossing.type === "hits") {
      certifiedStops.set(intent, segment);
      return (crossing.time - placed.start) / placed.duration;
    }
  }

  const step: number = 1 / 24;
  let previous: number = placed.start;
  let clear: number | undefined = gap(previous);
  if (clear === undefined) return undefined;
  if (clear <= 0) return 0;
  // The grid's last sample is the span's own end, so a gap that closes
  // inside the final partial step is still found.
  for (let k: number = 1; previous < end; k++) {
    const t: number = Math.min(end, placed.start + k * step);
    const reached: number | undefined = gap(t);
    if (reached === undefined) return undefined;
    if (reached <= 0) {
      // The cut is the latest second measured within the distance, the
      // bracket's near end, so the action is never cut while still short
      // of it. The two ends are the scan's own readings.
      const ends: readonly [number, number, number, number] = [
        previous,
        clear,
        t,
        reached,
      ];
      let within: number = t;
      let refused: boolean = false;
      AutoMovieEngineMath.bracketedRoot(
        (time: number): number => {
          if (time === ends[0]) return ends[1];
          if (time === ends[2]) return ends[3];
          const apart: number | undefined = gap(time);
          if (apart === undefined) {
            refused = true;
            return 0;
          }
          if (apart <= 0) within = time;
          return apart;
        },
        ends[0],
        ends[2],
        HUMAN_SCHEDULE_CUT_TOLERANCE,
      );
      if (refused) return undefined;
      return placed.duration === 0
        ? 0
        : (within - placed.start) / placed.duration;
    }
    previous = t;
    clear = reached;
  }
  return undefined;
}
