import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieResult,
  IAutoMovieMotionTrajectory,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineKeyframeSearch } from "../../math/AutoMovieEngineKeyframeSearch";
import type { AutoMovieEngineMotionBrachiation } from "../../motion/AutoMovieEngineMotionBrachiation";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { FILM_REFINEMENT } from "../film-tolerance/FILM_REFINEMENT";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { STANDARD_GRAVITY } from "../physical-gravity/STANDARD_GRAVITY";
import type { ICoursePhase } from "./ICoursePhase";
import type { ICourseSample } from "./ICourseSample";
import type { ISegment } from "./ISegment";
import { copyFrame } from "./copyFrame";
import { displacementRoundoff } from "./displacementRoundoff";
import { prepareCourseFrame } from "./prepareCourseFrame";
import { prepareFlight } from "./prepareFlight";
import { prepareSegment } from "./prepareSegment";
import { prepareSwing } from "./prepareSwing";

/**
 * Prepare a straight, level course with equally spaced holds.
 */
export function brachiationPrepare(
  props: AutoMovieEngineMotionBrachiation.IProps,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionBrachiation.IPlan, never>
  | IKernelRefusal<AutoMovieEngineMotionBrachiation.RefusalKind> {
  const { holds, arm, angle, mode }: AutoMovieEngineMotionBrachiation.IProps = props;
  if (holds.length < 2)
    return refuseKernel(
      "holds",
      "holds",
      holds.length,
      "give at least two holds",
      { minimum: 2, unit: "" },
    );
  if (arm <= 0)
    return refuseKernel("arm", "arm", arm, "give a positive arm length");
  if (angle <= 0 || angle >= 90)
    return refuseKernel(
      "angle",
      "angle",
      angle,
      "choose an angle strictly between 0 and 90 degrees",
    );
  const first: IAutoMovieVector3 = holds[0]!;
  const second: IAutoMovieVector3 = holds[1]!;
  const stepX: number = second.x - first.x;
  const stepZ: number = second.z - first.z;
  const spacing: number = Math.hypot(stepX, stepZ);
  const radians: number = angle * (Math.PI / 180);
  const sine: number = Math.sin(radians);
  const cosine: number = Math.cos(radians);
  const reach: number = arm * sine;
  const swingSpan: number = 2 * reach;
  const flightGap: number = spacing - swingSpan;
  const reachFix: string =
    "space the holds farther than " + swingSpan + " m or reduce the angle";
  if (mode === "ricochetal" && flightGap <= 0)
    return refuseKernel("reach", "holds[1]", spacing, reachFix);
  const stepRoundoffX: number = displacementRoundoff(first.x, second.x, stepX);
  const stepRoundoffZ: number = displacementRoundoff(first.z, second.z, stepZ);
  if (mode === "continuous") {
    if (spacing <= 0 || spacing >= 2 * arm)
      return refuseKernel(
        "mode",
        "holds[1]",
        spacing,
        "give distinct holds less than twice the arm length apart",
      );
    const gap: number = Math.abs(flightGap);
    const roundoff: number =
      Math.hypot(stepRoundoffX, stepRoundoffZ) +
      displacementRoundoff(swingSpan, spacing, flightGap);
    if (
      gap > FILM_REFINEMENT ||
      gap > roundoff
    )
      return refuseKernel(
        "mode",
        "holds[1]",
        spacing,
        "match the spacing to twice the horizontal arm reach at the endpoint angle",
      );
  }
  const horizontal: IAutoMovieVector3 = {
    x: stepX / spacing,
    y: 0,
    z: stepZ / spacing,
  };
  const offsetX: number = reach * horizontal.x;
  const offsetZ: number = reach * horizontal.z;
  let previous: IAutoMovieVector3 = first;
  for (let index: number = 1; index < holds.length; ++index) {
    const hold: IAutoMovieVector3 = holds[index]!;
    if (hold.y !== first.y)
      return refuseKernel(
        "holds",
        "holds[" + index + "]",
        Math.abs(hold.y - first.y),
        "give level holds",
        { maximum: 0, unit: "m" },
      );
    if (index > 1) {
      const x: number = hold.x - previous.x;
      const z: number = hold.z - previous.z;
      const errorX: number = Math.abs(x - stepX);
      const errorZ: number = Math.abs(z - stepZ);
      if (errorX !== 0 || errorZ !== 0) {
        const error: number = Math.hypot(errorX, errorZ);
        const across: number = x * horizontal.x + z * horizontal.z;
        if (
          (mode === "continuous" && across <= 0) ||
          error > FILM_REFINEMENT ||
          errorX > stepRoundoffX + displacementRoundoff(previous.x, hold.x, x) ||
          errorZ > stepRoundoffZ + displacementRoundoff(previous.z, hold.z, z)
        )
          return refuseKernel(
            "holds",
            "holds[" + index + "]",
            error,
            "give collinear holds with equal spacing",
          );
        if (mode === "ricochetal" && across <= swingSpan)
          return refuseKernel(
            "reach",
            "holds[" + index + "]",
            across,
            reachFix,
          );
      }
    }
    const placedX: number = hold.x - offsetX - (previous.x + offsetX);
    const placedZ: number = hold.z - offsetZ - (previous.z + offsetZ);
    if (mode === "ricochetal") {
      const placedGap: number =
        placedX * horizontal.x + placedZ * horizontal.z;
      if (placedGap <= 0)
        return refuseKernel(
          "holds",
          "holds[" + index + "]",
          placedGap,
          "place the course nearer the world origin or increase the flight span",
        );
    } else {
      const error: number = Math.hypot(placedX, placedZ);
      if (error > FILM_REFINEMENT)
        return refuseKernel(
          "holds",
          "holds[" + index + "]",
          error,
          "place the course nearer the world origin or match the spacing to the swing",
          { maximum: FILM_REFINEMENT, unit: "m" },
        );
    }
    previous = hold;
  }

  const verticalDrop: number = arm * cosine;
  // Equal-height endpoints are separated by D - 2 L sin(angle). Newtonian
  // flight over that distance fixes the tangent speed (Bertram Fig. 1B).
  const flightSpeed: number =
    mode === "continuous"
      ? 0
      : Math.sqrt((STANDARD_GRAVITY * flightGap) / (2 * sine * cosine));
  const swing: ICoursePhase = prepareSwing(arm, radians, flightSpeed / arm);
  const flight: ICoursePhase | null =
    mode === "continuous"
      ? null
      : prepareFlight(
          reach,
          verticalDrop,
          flightSpeed * cosine,
          flightSpeed * sine,
        );
  const place: ReturnType<typeof prepareCourseFrame> =
    prepareCourseFrame(horizontal);
  const segments: ISegment[] = [];
  const spans: AutoMovieEngineMotionBrachiation.IHold[] = [];
  const flights: AutoMovieEngineMotionBrachiation.IFlight[] = [];
  const instants: IAutoMovieMotionTrajectory.IPlanInstant[] = [];
  let start: number = 0;
  for (let index: number = 0; index < holds.length - 1; ++index) {
    const release: number = start + swing.end;
    const frame: ReturnType<typeof place> = place(holds[index]!);
    segments.push(prepareSegment(start, frame, swing.at));
    spans.push({ hold: index, start, end: release });
    instants.push(
      { time: start, label: "grasp" + (index + 1) },
      { time: release, label: "release" + (index + 1) },
    );
    start = release;
    if (flight !== null) {
      segments.push(prepareSegment(release, frame, flight.at));
      start += flight.end;
      flights.push({ start: release, end: start });
    }
  }
  const end: number = start;
  spans.push({ hold: holds.length - 1, start: end, end: Infinity });
  instants.push({ time: end, label: "grasp" + holds.length });
  const initial: ReturnType<typeof place> = place(first);
  const final: ReturnType<typeof place> = place(holds[holds.length - 1]!);
  const incoming: ICourseSample = swing.at(0);
  const held: ICourseSample = {
    x: -reach,
    y: -verticalDrop,
    vx: 0,
    vy: 0,
    ax: 0,
    ay: 0,
  };
  const before: IAutoMovieMotionFrameSample = initial(held);
  const after: IAutoMovieMotionFrameSample = final(held);
  const terminal: IAutoMovieMotionFrameSample = final(incoming);
  const firstAfter: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      segments.length,
      (index: number): number => segments[index]!.start,
    );
  return {
    success: true,
    value: {
      start: 0,
      end,
      holds: spans,
      flights,
      instants,
      at: (t: number): IAutoMovieMotionFrameSample => {
        if (t < 0) return copyFrame(before);
        if (t > end) return copyFrame(after);
        if (t === end) return copyFrame(terminal);
        return segments[firstAfter(t) - 1]!.at(t);
      },
    },
  };
}
