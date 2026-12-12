import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieActingRhythmError,
  AutoMovieHumanSide,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanVerdicts,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareFindSettledHumanSegment } from "../action-placement/prepareFindSettledHumanSegment";
import { prepareHumanAuditLattice } from "../motion-audit-timing/prepareHumanAuditLattice";
import { FORWARD } from "../reference-frames/FORWARD";
import type { IMeasuredFocusSpan } from "./IMeasuredFocusSpan";
import type { IMeasuredRhythmSpan } from "./IMeasuredRhythmSpan";
import { prepareHumanRhythmBearing } from "./prepareHumanRhythmBearing";
import { HumanMotionBound } from "../human-refusal-diagnostics/HumanMotionBound";

/** Sample authored beats and pose continuity once in film order. */
export function readHumanActingRhythm(
  performance: IAutoMovieMotionHumanVerdicts.IActingRhythmView,
  options: IAutoMovieMotionHumanVerdicts.IActingRhythmOptions,
  start: number = 0,
): IAutoMovieResult<
  IAutoMovieMotionHumanVerdicts.IActingRhythmReport,
  IAutoMovieActingRhythmError
> {
  const rate: number = HumanMotionBound.above(
    "rate", options.rate ?? 24, 0, "frames/s",
  );
  const lattice = prepareHumanAuditLattice(0, performance.end - start, rate);
  // Review limits specified by the staging campaign, in metres and seconds.
  const stopSpeed: number = 0.03;
  const burstLength: number = 1.5;
  const frozenLength: number = 1;
  const freezeSpeed: number = Math.PI / 180;
  const pitch: number = Math.sin(Math.PI / 9);
  const attention: number = Math.cos(Math.PI / 3);
  const warnings: IAutoMovieActingRhythmError[] = [];
  const subjects: string[] = [];
  for (const { subject } of performance.performers) {
    subjects.push(subject);
    const bones: (t: number) => IAutoMovieResolvedBones =
      performance.bones(subject);
    const segments: readonly IAutoMovieMotionHumanVerdicts.ISegment[] =
      performance.segments(subject);
    const at = prepareFindSettledHumanSegment(segments);
    const travels: Set<IAutoMovieMotionHumanVerdicts.ISegment> = new Set(segments.filter((segment): boolean => {
      const family: string = segment.motion.family ?? segment.name;
      return family === "walk" || family === "run" ||
        segment.motion.events.some(({ name }) => name === "lastFootfall");
    }));
    const bearing: ReturnType<typeof prepareHumanRhythmBearing> =
      performance.prepareRhythmBearing?.(subject) ?? prepareHumanRhythmBearing(segments);
    const holds: readonly IAutoMovieMotionHumanVerdicts.IActingSpan[] =
      (options.holds ?? []).filter((span) => span.subject === subject)
        .sort((a, b) => a.start - b.start);
    // A declared beat owns its exact interval even between film ticks. Merge
    // its endpoints into the lattice before measuring rates or frozen spans.
    const holdEdges: readonly number[] = [...new Set(holds.flatMap(
      (span: IAutoMovieMotionHumanVerdicts.IActingSpan): number[] => [span.start, span.end],
    ))].filter((time: number): boolean => start < time && time < performance.end)
      .sort((a: number, b: number): number => a - b);
    const focus: readonly IAutoMovieMotionHumanVerdicts.IActingFocus[] =
      (options.focus ?? []).filter((span) => span.subject === subject)
        .sort((a, b) => a.start - b.start);
    let holdIndex: number = 0;
    let focusIndex: number = 0;
    let previous: IAutoMovieResolvedBones = bones(start);
    let previousTime: number = start;
    let burst: number | undefined;
    let rest: number | undefined;
    let series: IMeasuredRhythmSpan | undefined;
    let shortStops: number = 0;
    const frozen: Partial<Record<keyof IAutoMovieMotionHumanPerformance.IRhythmBearing, IMeasuredRhythmSpan>> = {};
    let away: IMeasuredFocusSpan | undefined;
    for (let tick: number = 1, edge: number = 0; tick < lattice.length;) {
      const frameTime: number = start + lattice.at(tick);
      const holdTime: number = holdEdges[edge] ?? Infinity;
      const time: number = Math.min(frameTime, holdTime);
      if (time === frameTime) ++tick;
      if (time === holdTime) ++edge;
      const shown: IAutoMovieResolvedBones = bones(time);
      const elapsed: number = time - previousTime;
      const middle: number = (previousTime + time) / 2;
      while (holds[holdIndex] !== undefined && holds[holdIndex]!.end <= middle)
        ++holdIndex;
      while (focus[focusIndex] !== undefined && focus[focusIndex]!.end <= previousTime)
        ++focusIndex;
      const held: boolean = (holds[holdIndex]?.start ?? Infinity) <= middle;
      const root: IAutoMovieResolvedBone = shown[AutoMovieEngineBoneIndex.hips]!;
      const oldRoot: IAutoMovieResolvedBone = previous[AutoMovieEngineBoneIndex.hips]!;
      const carrier: IAutoMovieMotionHumanVerdicts.ISegment | undefined = at(middle);
      const speed: number = carrier === undefined || carrier.end <= middle || !travels.has(carrier)
        ? 0
        : Math.hypot(root.worldPosition.x - oldRoot.worldPosition.x, root.worldPosition.z - oldRoot.worldPosition.z) / elapsed;
      if (held) {
        closeStops();
        burst = undefined;
        rest = undefined;
      } else if (speed < stopSpeed) {
        if (burst !== undefined) {
          if (previousTime - burst < burstLength) {
            series ??= { start: burst, end: previousTime, value: speed, point: root.worldPosition };
            series.end = previousTime;
            series.value = speed;
            series.point = root.worldPosition;
          } else closeStops();
          rest = previousTime;
          burst = undefined;
        }
        if (rest !== undefined && time - rest >= burstLength) closeStops();
      } else if (burst === undefined) {
        if (rest !== undefined && series !== undefined && previousTime - rest < burstLength) ++shortStops;
        burst = previousTime;
        rest = undefined;
      }

      const chest: IAutoMovieResolvedBone | undefined =
        shown[AutoMovieEngineBoneIndex.upperChest] ??
        shown[AutoMovieEngineBoneIndex.chest];
      const oldChest: IAutoMovieResolvedBone | undefined =
        previous[AutoMovieEngineBoneIndex.upperChest] ??
        previous[AutoMovieEngineBoneIndex.chest];
      const forward: IAutoMovieVector3 | undefined =
        chest === undefined
          ? undefined
          : AutoMovieEngineQuaternion.rotateVector(chest.worldRotation, FORWARD);
      const active: IAutoMovieMotionHumanPerformance.IRhythmBearing = bearing(middle);
      const angularStep: number = elapsed * freezeSpeed;
      const leaned: boolean =
        forward !== undefined && oldChest !== undefined && chest !== undefined &&
        Math.abs(forward.y) > pitch &&
        AutoMovieEngineQuaternion.angle(chest.worldRotation, oldChest.worldRotation) < angularStep;
      for (const [region, still, bone] of [
        ["leftArm", raisedStill(shown, previous, "left", angularStep), shown[AutoMovieEngineBoneIndex.leftHand]],
        ["rightArm", raisedStill(shown, previous, "right", angularStep), shown[AutoMovieEngineBoneIndex.rightHand]],
        ["trunk", leaned, chest],
      ] as const) {
        if (held || active[region] || !still) closeHold(region);
        else {
          const span: IMeasuredRhythmSpan = frozen[region] ??=
            { start: previousTime, end: time, value: 0, point: bone?.worldPosition ?? root.worldPosition };
          span.end = time;
          span.value = time - span.start;
          span.point = bone?.worldPosition ?? root.worldPosition;
        }
      }

      for (let watch = focus[focusIndex]; watch !== undefined && watch.start < time;) {
        if (away !== undefined && away.focus !== watch) closeFocus();
        const begin: number = Math.max(previousTime, watch.start);
        const end: number = Math.min(time, watch.end);
        if (begin < end) {
          // The interaction owns its half-open interval even when its end
          // falls inside a displayed frame or a new pose starts at the cut.
          const sample: number = end === watch.end
            ? AutoMovieEngineMath.adjacentFloat64(end, false)
            : time;
          const frame: IAutoMovieResolvedBones = sample === time ? shown : bones(sample);
          readFocus(watch, begin, end, sample, frame);
        }
        if (watch.end > time) break;
        closeFocus();
        watch = focus[++focusIndex];
      }
      previousTime = time;
      previous = shown;
    }
    closeStops();
    for (const region of ["leftArm", "rightArm", "trunk"] as const) closeHold(region);
    closeFocus();

    function readFocus(
      watch: IAutoMovieMotionHumanVerdicts.IActingFocus,
      begin: number,
      end: number,
      sample: number,
      frame: IAutoMovieResolvedBones,
    ): void {
      const chest: IAutoMovieResolvedBone | undefined =
        frame[AutoMovieEngineBoneIndex.upperChest] ??
        frame[AutoMovieEngineBoneIndex.chest];
      const head: IAutoMovieResolvedBone | undefined =
        frame[AutoMovieEngineBoneIndex.head];
      if (chest === undefined || head === undefined) return closeFocus();
      const target: IAutoMovieVector3 = watch.point(sample);
      const agreement: number = Math.max(
        facing(
          AutoMovieEngineQuaternion.rotateVector(chest.worldRotation, FORWARD),
          AutoMovieEngineVector3.subtract(target, chest.worldPosition),
        ),
        facing(
          AutoMovieEngineQuaternion.rotateVector(head.worldRotation, FORWARD),
          AutoMovieEngineVector3.subtract(target, head.worldPosition),
        ),
      );
      if (agreement >= attention) return closeFocus();
      const separation: number = Math.acos(Math.max(-1, agreement)) * 180 / Math.PI;
      away ??= { focus: watch, start: begin, end, value: separation, point: head.worldPosition };
      away.end = end;
      away.value = Math.max(away.value, separation);
      away.point = head.worldPosition;
    }

    function closeStops(): void {
      if (series !== undefined && shortStops >= 2)
        warn("stop-start", series,
          "full stops interrupt short successive moves",
          "carry the approach across the cut or mark an intentional beat");
      series = undefined;
      shortStops = 0;
    }

    function closeHold(region: keyof IAutoMovieMotionHumanPerformance.IRhythmBearing): void {
      const span: IMeasuredRhythmSpan | undefined = frozen[region];
      if (span !== undefined && span.value > frozenLength)
        warn("frozen-hold", span,
          "an unsupported raised arm or tilted chest holds without visible motion",
          "let the limb settle or give the hold moving support");
      delete frozen[region];
    }

    function closeFocus(): void {
      if (away !== undefined)
        warn("facing-drift", away,
          "the head and chest both face away from the interaction's focus",
          "track the interaction target with the head and chest");
      away = undefined;
    }

    function warn(
      kind: IAutoMovieActingRhythmError["kind"],
      { start, end, value, point }: IMeasuredRhythmSpan,
      reason: string,
      fix: string,
    ): void {
      warnings.push({
        domain: "rhythm",
        kind,
        severity: "warning",
        path: subject,
        value,
        expected: fix,
        reason,
        fix,
        span: { start, end },
        location: { subject, filmTime: end, point },
      });
    }
  }
  return {
    success: true,
    value: { subjects, end: performance.end },
    ...(warnings.length === 0 ? {} : { warnings }),
  };
}

/** The angle from a displayed forward axis to a noncoincident focus. */
function facing(forward: IAutoMovieVector3, delta: IAutoMovieVector3): number {
  const distance: number = Math.hypot(delta.x, delta.y, delta.z);
  return distance === 0 ? 1 : AutoMovieEngineVector3.dot(forward, delta) / distance;
}

/** Compare an elevated arm's displayed joint attitudes across the interval. */
function raisedStill(
  shown: IAutoMovieResolvedBones,
  previous: IAutoMovieResolvedBones,
  side: AutoMovieHumanSide,
  angularStep: number,
): boolean {
  const hand = shown[AutoMovieEngineBoneIndex[`${side}Hand`]];
  const shoulder = shown[AutoMovieEngineBoneIndex[`${side}UpperArm`]];
  if (hand === undefined || shoulder === undefined || hand.worldPosition.y <= shoulder.worldPosition.y)
    return false;
  return (["UpperArm", "LowerArm", "Hand"] as const).every((part): boolean => {
    const index: number = AutoMovieEngineBoneIndex[`${side}${part}`];
    const from: IAutoMovieResolvedBone | undefined = previous[index];
    const to: IAutoMovieResolvedBone | undefined = shown[index];
    return from !== undefined && to !== undefined &&
      AutoMovieEngineQuaternion.angle(from.worldRotation, to.worldRotation) < angularStep;
  });
}
