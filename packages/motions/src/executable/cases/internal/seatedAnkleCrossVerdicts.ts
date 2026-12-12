import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { prepareSeatedAnkleCrossDistances } from "../../../internal/seated-ankle-cross/prepareSeatedAnkleCrossDistances";
import { prepareSeatedAnkleCrossShapes } from "../../../internal/seated-ankle-cross/prepareSeatedAnkleCrossShapes";
import type { IMotionCaptureCase } from "../../internal/IMotionCaptureCase";

/** Measure the displayed bearing, chart limits, and solid clearance through the chair cross. */
export function seatedAnkleCrossVerdicts(
  performance: IAutoMovieMotionHumanPerformance.IView,
  subject: string,
  chair: IAutoMovieMotionHumanProp,
  side: AutoMovieHumanSide,
): IMotionCaptureCase.IVerdict[] {
  const segment = performance.segments(subject).find(({ name }) => name === "crossAnkleOverKnee")!;
  const body = segment.context.body;
  const other = side === "left" ? "right" : "left";
  const hip = `${side}UpperLeg` as const;
  const ankle = `${side}Foot` as const;
  const shin = `${side}LowerLeg` as const;
  const thigh = `${other}UpperLeg` as const;
  const knee = `${other}LowerLeg` as const;
  const movable = prepareSeatedAnkleCrossShapes(body, [hip, shin, ankle, `${side}Toes`]);
  const bearing = prepareSeatedAnkleCrossShapes(body, [thigh, knee, `${other}Foot`, `${other}Toes`]);
  const legs = prepareSeatedAnkleCrossDistances(bearing.shapes, movable.shapes);
  const furniture = (chair.shapes ?? []).map((fixed) => movable.shapes.map((moving) =>
    AutoMovieEnginePhysics.preparePhysicalShapePairDistance(fixed, moving)));
  const pose = performance.pose(subject);
  const bones = performance.bones(subject);
  const chairAt = performance.prop(chair.subject);
  const clamp = AutoMovieEngineKinematics.prepareClampPose(body.skeleton).joints;
  const contact = segment.offset + segment.motion.events.find(({ name }) => name === "ankleContact")!.time;
  const release = segment.offset + segment.motion.events.find(({ name }) => name === "ankleRelease")!.time;
  const times = new Set([segment.offset, segment.end, contact, (contact + release) / 2, release]);
  // Sample the whole sweep, plus the exact contact and return cues.
  for (let tick = Math.ceil(segment.offset * 120); tick / 120 < segment.end; ++tick)
    times.add(tick / 120);
  let legGap: number = Infinity;
  let chairGap: number = Infinity;
  let holdGap: number = 0;
  let bearingMiss: number = 0;
  let rom: number = 0;
  for (const time of times) {
    const frames = bones(time);
    const shape = movable.read(frames);
    const fixed = bearing.read(frames);
    const chairFrame = chairAt(time);
    let contactGap: number = Infinity;
    for (const moving of shape) {
      for (const support of fixed) {
        if (moving.bone === hip && support.bone === thigh) continue;
        const gap = legs[support.slot]![moving.slot]!(support.pose, moving.pose);
        legGap = Math.min(legGap, gap);
        if (support.bone === thigh && (moving.bone === ankle || moving.bone === shin))
          contactGap = Math.min(contactGap, gap);
      }
      for (const pair of furniture)
        chairGap = Math.min(chairGap, pair[moving.slot]!(chairFrame, moving.pose));
    }
    if (contact <= time && time <= release) {
      holdGap = Math.max(holdGap, Math.abs(contactGap));
      const point = frames[AutoMovieEngineBoneIndex[ankle]]!.worldPosition;
      const station = frames[AutoMovieEngineBoneIndex[knee]]!.worldPosition;
      bearingMiss = Math.max(bearingMiss, Math.hypot(point.x - station.x, point.z - station.z));
    }
    const activeHip = pose(time).joints.find(({ bone }) => bone === hip)!;
    const bounded = clamp(activeHip);
    for (const angle of ["flexion", "abduction", "twist"] as const)
      rom = Math.max(rom, Math.abs((activeHip[angle] ?? 0) - (bounded[angle] ?? 0)));
  }
  const mm = (distance: number): string => `${(distance * 1000).toFixed(2)} mm`;
  return [
    {
      name: "the ankle bears on the thigh by the knee throughout the hold",
      passed: holdGap <= AutoMovieEngineFilmTolerance.SITE && bearingMiss <= AutoMovieEngineFilmTolerance.SITE,
      detail: `largest contact gap ${mm(holdGap)}, farthest from the knee in plan ${mm(bearingMiss)}`,
    },
    {
      name: "the crossed leg clears the chair and the other leg",
      passed: furniture.length > 0 && chairGap >= -AutoMovieEngineFilmTolerance.RIGID && legGap >= -AutoMovieEngineFilmTolerance.SELF,
      detail: `minimum chair gap ${mm(chairGap)}, other-leg gap ${mm(legGap)}`,
    },
    {
      name: "the displayed raised hip stays in its clinical range",
      passed: rom <= 1e-8,
      detail: `largest clamp difference ${rom.toFixed(8)}°`,
    },
  ];
}
