import type {
  IAutoMovieAngleRange,
  IAutoMovieJointConstraint,
  IAutoMovieRestFrame,
  IAutoMovieSwivelArcs,
} from "@automovie/interface";

import type { ISwivelReadingCone } from "../kinematics/swivel-readings/ISwivelReadingCone";
import { SWIVEL_READING_AXES } from "../kinematics/swivel-readings/SWIVEL_READING_AXES";
import type { SwivelReadInput } from "../kinematics/swivel-readings/SwivelReadInput";
import type { SwivelReadingAxis } from "../kinematics/swivel-readings/SwivelReadingAxis";
import { prepareSwivelConeExceeded } from "../kinematics/swivel-readings/prepareSwivelConeExceeded";
import { prepareSwivelConeWithin } from "../kinematics/swivel-readings/prepareSwivelConeWithin";
import { prepareSwivelReadingBounds } from "../kinematics/swivel-readings/prepareSwivelReadingBounds";
import { swivelReadingInterval } from "../kinematics/swivel-readings/swivelReadingInterval";
import { swivelReadingRig } from "../kinematics/swivel-readings/swivelReadingRig";
import { arcAboveMargin } from "../swivel-arcs/arcAboveMargin";
import { prepareArcsCover } from "../swivel-arcs/prepareArcsCover";
import { unionArcs } from "../swivel-arcs/unionArcs";
import type { IChart } from "./IChart";
import type { IReading } from "./IReading";
import type { IRefused } from "./IRefused";
import { MARGIN } from "./MARGIN";
import { PIECE } from "./PIECE";
import { prepareChartCeilings } from "./prepareChartCeilings";
import { TURN } from "./TURN";

/*
 * Prepare one chart of a box: each limited axis with its bounds.
 */
export function prepareChart(
  constraint: IAutoMovieJointConstraint,
  frame: IAutoMovieRestFrame | undefined,
  alternate: boolean,
): IChart {
  const axes: ((reading: IReading) => IAutoMovieSwivelArcs.ISinusoid[])[] =
    SWIVEL_READING_AXES.flatMap(
      (
        axis: SwivelReadingAxis,
      ): ((reading: IReading) => IAutoMovieSwivelArcs.ISinusoid[])[] => {
        const range: IAutoMovieAngleRange | null =
          swivelReadingInterval(constraint, axis);
        if (range === null) return [];
        const bounds: (
          source: SwivelReadInput,
        ) => IAutoMovieSwivelArcs.ISinusoid[] =
          prepareSwivelReadingBounds(
            swivelReadingRig(range, frame?.[axis]),
            alternate,
          );
        return [
          axis === "flexion"
            ? (reading: IReading): IAutoMovieSwivelArcs.ISinusoid[] =>
                bounds(reading.flexion)
            : axis === "abduction"
              ? (reading: IReading): IAutoMovieSwivelArcs.ISinusoid[] =>
                  bounds(reading.abduction)
              : (reading: IReading): IAutoMovieSwivelArcs.ISinusoid[] =>
                  bounds(reading.twist),
        ];
      },
    );
  // The ceilings that rise with flexion, which the axes' bounds read at their
  // widest.
  const ceilingsOf: ReturnType<typeof prepareChartCeilings> =
    prepareChartCeilings(constraint, frame, alternate);
  return (
    reading: IReading,
    cone: ISwivelReadingCone | null,
  ): IRefused => {
    const arcs: IAutoMovieSwivelArcs.IArc[] = [];
    for (const bounds of axes)
      for (const bound of bounds(reading)) {
        const arc: IAutoMovieSwivelArcs.IArc | "all" | null =
          arcAboveMargin(bound, MARGIN);
        if (arc === "all") return "all";
        if (arc !== null) arcs.push(arc);
      }
    if (cone === null && ceilingsOf === null) return unionArcs(arcs);
    const covered: (low: number, high: number) => boolean =
      prepareArcsCover(unionArcs(arcs));
    const exceeded: (low: number, high: number) => boolean =
      cone === null
        ? (): boolean => false
        : prepareSwivelConeExceeded(cone, alternate, MARGIN);
    const within: (low: number, high: number) => boolean =
      cone === null
        ? (): boolean => true
        : prepareSwivelConeWithin(cone, alternate, MARGIN);
    const ceilings: (low: number, high: number) => -1 | 0 | 1 =
      ceilingsOf === null ? (): -1 => -1 : ceilingsOf(reading);

    // The pieces the cone and the flexed ceilings refuse, by interval
    // bisection on the piece grid (branch and bound, Moore 1966, "Interval
    // Analysis"): an interval the axes refuse already is left, one the cone or
    // a ceiling certainly exceeds is refused whole, one both certainly stay
    // within holds no refused piece, and any other is halved down to single
    // pieces. Every bound over an interval holds over each of its pieces, so
    // the refused pieces are exactly the grid's.
    function refine(low: number, high: number): IAutoMovieSwivelArcs.IArc[] {
      if (covered(low, high)) return [];
      const ceiling: -1 | 0 | 1 = ceilings(low, high);
      if (ceiling === 1 || exceeded(low, high)) return [{ from: low, to: high }];
      if (high - low <= PIECE || (ceiling === -1 && within(low, high)))
        return [];
      const middle: number =
        low + PIECE * Math.floor((high - low) / (2 * PIECE));
      return [...refine(low, middle), ...refine(middle, high)];
    }
    return unionArcs([...arcs, ...refine(0, TURN)]);
  };
}
