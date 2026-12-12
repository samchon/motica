import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMath,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { measureHumanThreadOpening } from "../../overhead/measureHumanThreadOpening";
import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";
import { wardrobeFinding } from "../wardrobeFinding";
import type { IMaterialTimes } from "./IMaterialTimes";
import type { IRimKey } from "./IRimKey";
import type { IRimPassage } from "./IRimPassage";
import { transverse } from "./transverse";

/** Place the centres on the material's own linear sample intervals. */
export function prepareRimPassage(
  read: (t: number) => readonly IAutoMovieVector3[],
  offset: number,
  dt: number,
  { ready, opening, clear }: IMaterialTimes,
  radius: number,
): IAutoMovieResult<IRimPassage, IAutoMovieMotionError, null> {
  const times: number[] = [ready, opening, clear];
  const after: number = offset + clear;
  for (
    let step: number = Math.floor((offset + ready) / dt) + 1;
    step * dt < after;
    ++step
  ) {
    const time: number = step * dt - offset;
    if (time > ready && time < clear && time !== opening) times.push(time);
  }
  times.sort((a: number, b: number): number => a - b);
  const crossing: readonly IAutoMovieVector3[] = read(offset + opening);
  const atOpening = measureHumanThreadOpening(crossing);
  if (!atOpening.success) return locate(atOpening, opening);
  const placed = atOpening.value;
  const { normal } = placed;
  const edge: IAutoMovieVector3 = transverse(
    crossing[1]!,
    crossing[0]!,
    normal,
  );
  const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  const centres: IAutoMovieVector3[] = [];
  let prior: IRimKey | undefined;
  for (const time of times) {
    const rim: readonly IAutoMovieVector3[] =
      time === opening ? crossing : read(offset + time);
    const measured = time === opening ? atOpening : measureHumanThreadOpening(rim);
    if (!measured.success) return locate(measured, time);
    const geometry = measured.value;
    if (
      rim.length !== crossing.length ||
      AutoMovieEngineVector3.dot(geometry.normal, normal) <= 0
    )
      return refuseHumanMotion(wardrobeFinding(
        "opening",
        time,
        "keep the same winding and particles throughout the material passage",
      ), offset + time, geometry.centre);
    const relative: IAutoMovieVector3[] = rim.map(
      (point: IAutoMovieVector3): IAutoMovieVector3 =>
        transverse(point, geometry.centre, normal),
    );
    let margin: number = Infinity;
    let travel: number = 0;
    for (const [i, point] of relative.entries()) {
      const next: IAutoMovieVector3 = relative[(i + 1) % relative.length]!;
      margin = Math.min(
        margin,
        AutoMovieEngineMath.preparePointSegmentDistance(point, next)(origin),
      );
      if (prior !== undefined)
        travel = Math.max(
          travel,
          AutoMovieEngineVector3.distance(point, prior.relative[i]!),
        );
    }
    // Conservative advancement: no point on an interpolated edge can move
    // farther from either observation than its farther vertex (FCL motion bounds).
    const clearance: number =
      Math.min(margin, prior?.margin ?? margin) - travel / 2;
    if (clearance < radius)
      return refuseHumanMotion(wardrobeFinding(
        "opening",
        clearance,
        `the material rim needs ${radius} m of radial clearance at film second ${offset + time}`,
      ), offset + time, geometry.centre);
    centres.push(geometry.centre);
    prior = { relative, margin };
  }
  const reads: ((t: number) => IAutoMovieVector3)[] = centres.slice(1).map(
    (centre: IAutoMovieVector3, index: number): ((t: number) => IAutoMovieVector3) => {
      const first: number = times[index]!;
      const length: number = times[index + 1]! - first;
      const move = AutoMovieEngineVector3.prepareLerp(centres[index]!, centre);
      return (t: number): IAutoMovieVector3 => move((t - first) / length);
    },
  );
  const segment = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
    times.length - 1,
    (index: number): number => times[index + 1]!,
  );
  const value: IRimPassage = {
    normal,
    edge,
    centre: (t: number): IAutoMovieVector3 => {
      if (t <= ready) return centres[0]!;
      if (t >= clear) return centres[centres.length - 1]!;
      return reads[segment(t)]!(t);
    },
  };
  return { success: true, value };

  function locate(result: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>, time: number): typeof result {
    const filmTime = offset + time;
    return { ...result, errors: result.errors.map((finding) => ({
      ...finding,
      location: { ...finding.location, filmTime: finding.location?.filmTime ?? filmTime },
    })) };
  }
}
