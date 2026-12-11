import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanSettle } from "../../posture-settle/IHumanSettle";
import { prepareHumanFrame } from "../../reference-frames/prepareHumanFrame";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareMixHumanPosture } from "../../rider-placement/equestrian/prepareMixHumanPosture";
import type { IHumanMinimumJerkSplineDerivatives } from "../IHumanMinimumJerkSplineDerivatives";
import { humanMinimumJerkSplineDerivatives } from "../humanMinimumJerkSplineDerivatives";
import type { IPrepareHumanSettlePiece as IPiece } from "./IPrepareHumanSettlePiece";
import type { IPrepareHumanSettleStop as IStop } from "./IPrepareHumanSettleStop";
import { humanQuinticSegmentPrepare } from "./humanQuinticSegmentPrepare";
import { prepareHumanQuinticSegmentPosition } from "./prepareHumanQuinticSegmentPosition";
import { prepareHumanSettleCoordinates as coordinates } from "./prepareHumanSettleCoordinates";
import { prepareHumanSettleExpressed as prepareExpressed } from "./prepareHumanSettleExpressed";

/**
 * A body settling from a moving posture into one held in a frame that may move.
 * The root's path is prepared once, on the via points at their own seconds and
 * the target where the frame holds it as the window closes, a minimum-jerk
 * spline (Flash and Hogan 1985). A second reads both ends live: the leaving
 * posture's movement since the window opened fades out as the target's movement
 * since it closes fades in.
 * Parameter context: The occurrence's context.
 * Parameter props: The posture left, the posture reached, its frame, the way
 * and the window.
 * Returns: The posture at a second.
 */
export function prepareHumanSettle(
  context: IAutoMovieMotionHumanActionContext,
  props: IHumanSettle,
): IAutoMovieResult<(t: number) => IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null> {
  const { before, ratio, start, end }: IHumanSettle = props;
  const left: IAutoMovieVector3 = before(start).root;
  const frame: ReturnType<ReturnType<typeof prepareHumanFrame>> = prepareHumanFrame(
    context,
    props.frame,
  )();
  const expressed: (
    frame: IAutoMovieRigidTransform,
  ) => IAutoMovieMotionHumanPosture = prepareExpressed(props.posture);
  const landing: ReturnType<typeof frame.at> = frame.at(end);
  if (!landing.success) return landing;
  const warnings: IAutoMovieMotionError[] = [...(landing.warnings ?? [])];
  const terminal: IAutoMovieMotionHumanPosture = expressed(landing.value);
  const landed: IAutoMovieVector3 = terminal.root;
  const stops: IStop[] = [{ time: start, at: coordinates(left) }];
  for (const [i, point] of props.via.entries()) {
    const time: number = start + ((i + 1) * (end - start)) / (props.via.length + 1);
    const reading: ReturnType<typeof frame.at> = prepareHumanFrame(context, point)().at(time);
    if (!reading.success) return withContactWarnings(reading, { warnings });
    warnings.push(...(reading.warnings ?? []));
    stops.push({ time, at: coordinates(reading.value.position) });
  }
  stops.push({ time: end, at: coordinates(landed) });
  const slopes: readonly IHumanMinimumJerkSplineDerivatives[] =
    humanMinimumJerkSplineDerivatives(
      stops.map(({ time }: IStop): number => time),
      stops.map(({ at }: IStop): number[] => at),
    );
  const pieces: readonly IPiece[] = stops
    .slice(1)
    .map((next: IStop, i: number): IPiece => {
      const last: IStop = stops[i]!;
      return {
        time: last.time,
        along: prepareHumanQuinticSegmentPosition(
          humanQuinticSegmentPrepare(
            {
              position: last.at,
              velocity: slopes[i]!.velocity,
              acceleration: slopes[i]!.acceleration,
            },
            {
              position: next.at,
              velocity: slopes[i + 1]!.velocity,
              acceleration: slopes[i + 1]!.acceleration,
            },
            next.time - last.time,
          ),
        ),
      };
    });
  const after: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      pieces.length,
      (k: number): number => pieces[k]!.time,
    );
  function posture(t: number): IAutoMovieMotionHumanPosture {
    if (t <= start) return before(t);
    if (t === end) return terminal;
    const now: IAutoMovieMotionHumanPosture = expressed(frame.pose(t));
    if (t >= end) return now;
    const weight: number = ratio(t);
    const piece: IPiece = pieces[after(t) - 1]!;
    const along: number[] = piece.along(t - piece.time);
    const leaving: IAutoMovieMotionHumanPosture = before(t);
    const fade: number = 1 - weight;
    return {
      ...prepareMixHumanPosture(leaving, now)(weight),
      root: {
        x:
          along[0]! +
          fade * (leaving.root.x - left.x) +
          weight * (now.root.x - landed.x),
        y:
          along[1]! +
          fade * (leaving.root.y - left.y) +
          weight * (now.root.y - landed.y),
        z:
          along[2]! +
          fade * (leaving.root.z - left.z) +
          weight * (now.root.z - landed.z),
      },
    };
  }
  return withContactWarnings({ success: true, value: posture }, { warnings });
}
