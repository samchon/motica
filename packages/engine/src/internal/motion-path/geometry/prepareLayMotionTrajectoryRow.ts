import type { IAutoMovieMotionTrajectory, IAutoMovieResult } from "@automovie/interface";

import { refuseTrajectory } from "../timing/refuseTrajectory";
import type { IMotionTrajectoryPathCursor } from "./IMotionTrajectoryPathCursor";
import type { IMotionTrajectoryPathLaid } from "./IMotionTrajectoryPathLaid";
import type { IMotionTrajectoryPathLaidCurve } from "./IMotionTrajectoryPathLaidCurve";
import type { IMotionTrajectoryPathLay } from "./IMotionTrajectoryPathLay";
import type { IMotionTrajectoryPathRow } from "./IMotionTrajectoryPathRow";
import type { IMotionTrajectoryPathStraight } from "./IMotionTrajectoryPathStraight";
import type { IMotionTrajectoryPathTurn } from "./IMotionTrajectoryPathTurn";
import { placeMotionTrajectoryPieces } from "./placeMotionTrajectoryPieces";
import { prepareAdvanceMotionTrajectoryPath } from "./prepareAdvanceMotionTrajectoryPath";

/**
 * Lay one row of a leg over `run` of its horizontal length from the cursor, and
 * return the cursor at its end. A row is the whole leg unless a transition cut it, and
 * takes the leg's grade, so its rise is the leg's in proportion. A clothoid
 * row's pieces are placed from the cursor here, before the row is read.
 */
export function prepareLayMotionTrajectoryRow(
  index: number,
  leg: IAutoMovieMotionTrajectory.ILeg,
  legRun: number,
): IMotionTrajectoryPathLay {
  const legRise: number = leg.rise ?? 0;
  const reverse: boolean = leg.reverse === true;
  return (
    cursor: IMotionTrajectoryPathCursor,
    run: number,
    shape:
      | IMotionTrajectoryPathStraight
      | IMotionTrajectoryPathTurn
      | IMotionTrajectoryPathLaidCurve,
  ): IAutoMovieResult<IMotionTrajectoryPathLaid, IAutoMovieMotionTrajectory.IError, null> => {
    const rise: number =
      legRise === 0 ? 0 : run === legRun ? legRise : (legRise * run) / legRun;
    const grade: number = rise === 0 ? 0 : rise / run;
    const ordinary: number =
      rise === 0 ? run : run * Math.sqrt(1 + grade * grade);
    const span: number =
      Math.abs(ordinary) === Infinity ? Math.hypot(run, rise) : ordinary;
    const next: number = cursor.length + span;
    if (next <= cursor.length || Math.abs(next) === Infinity)
      return refuseTrajectory(
        `trajectory.legs[${index}]`,
        span,
        "the trajectory must gain a representable distance along each leg",
        "give the trajectory a start, positive lengths, radii, speeds and rates, and nonzero turns",
      );
    const placed: Omit<IMotionTrajectoryPathRow, "advance"> = {
      index,
      leg,
      shape:
        shape.type === "clothoid"
          ? {
              ...shape,
              pieces: placeMotionTrajectoryPieces(shape, cursor, run, reverse),
            }
          : shape,
      from: cursor.length,
      span,
      run,
      rise,
      reverse,
      progress: cursor.progress,
      x: cursor.x,
      y: cursor.y,
      z: cursor.z,
      heading: cursor.heading,
    };
    const row: IMotionTrajectoryPathRow = {
      ...placed,
      advance: prepareAdvanceMotionTrajectoryPath(placed),
    };
    const { x, y, z, heading } = row.advance(span);
    return {
      success: true,
      value: {
        row,
        cursor: {
          x,
          y,
          z,
          heading,
          length: next,
          progress: cursor.progress + (reverse ? -span : span),
        },
      },
    };
  };
}
