import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeManoeuvre } from "../../core/AutoMovieArchetypeManoeuvre";
import type { AutoMovieArchetypeOval } from "../../core/AutoMovieArchetypeOval";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { placeOnOvalCourse } from "./placeOnOvalCourse";

/**
 * Admit ordered pace marks, account for the longer turns of an outer lane and include its terminal film sample.
 */
export function sampleOvalLaneOvalCourse(
  archetype: string,
  oval: AutoMovieArchetypeOval.IOval,
  marks: readonly AutoMovieArchetypeOval.IMark[],
  start: number,
  step: number,
  range: AutoMovieArchetypeManoeuvre.ISpeedRange,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.ISample[]> {
  if (marks.length < 2)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: "marks",
      value: marks.length,
      reason: "a timed path needs at least two marks",
      fix: "give at least two marks at different distances",
    });
  if (!Number.isFinite(start) || !Number.isFinite(step) || !(step > 0) || start + step <= start)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: Number.isFinite(start) ? "step" : "start",
      value: Number.isFinite(start) ? step : start,
      reason: "the path needs a finite start and a positive representable sample interval",
      fix: "give a finite start and an interval that advances the film clock",
    });
  for (const [i, mark] of marks.entries()) {
    if (![mark.distance, mark.offset, mark.speed].every(Number.isFinite))
      return refuseArchetypeOperation({
        kind: "parameter",
        archetype,
        axis: `marks[${i}]`,
        value: mark,
        reason: "the mark needs a finite distance, lane offset and pace",
        fix: "give the distance, lane offset and pace as finite numbers",
      });
    const widest: number = (oval.radius + mark.offset) / oval.radius;
    function refuse(reason: string): ReturnType<typeof refuseArchetypeOperation> {
      return refuseArchetypeOperation({
        kind: "parameter",
        archetype,
        axis: `marks[${i}]`,
        value: mark,
        feasible: {
          kind: "range",
          minimum: range.minimum,
          maximum: range.maximum / widest,
          unit: "m/s",
        },
        reason,
        fix: "keep each mark after the one before, on or outside the rail, at a pace the gallop keeps",
      });
    }
    if (i > 0 && mark.distance <= marks[i - 1]!.distance)
      return refuse(`mark ${i} at ${mark.distance} m is not after the one before`);
    if (mark.offset < 0)
      return refuse(`an offset of ${mark.offset} m is inside the rail`);
    if (!(mark.speed > 0) || mark.speed < range.minimum || mark.speed * widest > range.maximum)
      return refuse(
        `a pace of ${mark.speed} m/s at ${mark.offset} m out runs ${mark.speed * widest} m/s on a turn, outside the gallop's ${range.minimum} to ${range.maximum} m/s`,
      );
  }

  // The film second each mark is reached.
  const reach: number[] = [start];
  for (let i: number = 1; i < marks.length; ++i) {
    const a: AutoMovieArchetypeOval.IMark = marks[i - 1]!;
    const b: AutoMovieArchetypeOval.IMark = marks[i]!;
    const span: number = b.distance - a.distance;
    reach.push(
      reach[i - 1]! +
        (b.speed === a.speed
          ? span / a.speed
          : (span * Math.log(b.speed / a.speed)) / (b.speed - a.speed)),
    );
  }
  const end: number = reach[reach.length - 1]!;
  if (!Number.isFinite(end) || !Number.isSafeInteger(Math.ceil((end - start) / step)))
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: "step",
      value: step,
      reason: "the pace marks and interval do not produce a representable sample count",
      fix: "use a shorter path or a larger sample interval",
    });
  function at(seconds: number): AutoMovieArchetypeTrajectory.ISample {
    let i: number = 0;
    while (i + 2 < reach.length && reach[i + 1]! <= seconds) ++i;
    const a: AutoMovieArchetypeOval.IMark = marks[i]!;
    const b: AutoMovieArchetypeOval.IMark = marks[i + 1]!;
    const t: number = seconds - reach[i]!;
    const k: number = (b.speed - a.speed) / (b.distance - a.distance);
    const along: number =
      k === 0 ? a.speed * t : (a.speed * (Math.exp(k * t) - 1)) / k;
    const u: number = Math.min(1, along / (b.distance - a.distance));
    const placed: IAutoMovieVector3 = placeOnOvalCourse(
      oval,
      a.distance + along,
      a.offset + (b.offset - a.offset) * u,
    );
    return { time: seconds, x: placed.x, y: placed.y, z: placed.z };
  }
  const samples: AutoMovieArchetypeTrajectory.ISample[] = [];
  for (let k: number = 0; start + k * step < end; ++k)
    samples.push(at(start + k * step));
  samples.push(at(end));
  return { success: true, value: samples };
}
