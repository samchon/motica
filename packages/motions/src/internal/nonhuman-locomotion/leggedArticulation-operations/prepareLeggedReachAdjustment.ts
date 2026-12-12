import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieFitDigitDescent,
  IAutoMovieMotionChain,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { RADIANS } from "../../angle-units/RADIANS";
import { prepareAdvance } from "./prepareAdvance";
import { prepareLeggedArticulationProjection } from "./prepareLeggedArticulationProjection";
import { readLeggedArticulationExp } from "./readLeggedArticulationExp";
import { readLeggedArticulationLog } from "./readLeggedArticulationLog";

/** Refine a constrained foot key against the actual forward chain. */
export function prepareLeggedReachAdjustment(
  chain: readonly IAutoMovieMotionChain.ILink[],
  point: IAutoMovieVector3,
): (
  parent: IAutoMovieRigidTransform,
  target: IAutoMovieRigidTransform,
  base: readonly IAutoMovieQuaternion[],
) => IAutoMovieQuaternion[] {
  const advance: ReturnType<typeof prepareAdvance>[] = chain.map(({ rest }) => prepareAdvance(rest));
  const project: ReturnType<typeof prepareLeggedArticulationProjection> =
    prepareLeggedArticulationProjection(chain);
  // Convert angular residuals to displacement over the modeled chain.
  const lever: number = chain.slice(1).reduce(
    (length, { rest }): number => length + AutoMovieEngineVector3.length(rest.position),
    AutoMovieEngineVector3.length(point),
  );
  const { REFINEMENT, REFINEMENT_ANGLE } = AutoMovieEngineFilmTolerance;
  function rotations(coordinates: readonly number[]): IAutoMovieQuaternion[] {
    return project.map((limit, i): IAutoMovieQuaternion => limit(readLeggedArticulationExp({
      x: coordinates[3 * i]!,
      y: coordinates[3 * i + 1]!,
      z: coordinates[3 * i + 2]!,
    })));
  }
  function values(turns: readonly IAutoMovieQuaternion[]): number[] {
    return turns.flatMap((turn): number[] => {
      const { x, y, z } = readLeggedArticulationLog(turn);
      return [x, y, z];
    });
  }
  return (parent, target, base): IAutoMovieQuaternion[] => {
    const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(target.rotation);
    const fit: ReturnType<typeof AutoMovieEngineKinematics.prepareFitDigitDescent> =
      AutoMovieEngineKinematics.prepareFitDigitDescent(3 * chain.length, {
        project: (coordinates: readonly number[]): number[] => values(rotations(coordinates)),
        step: Math.min(REFINEMENT / lever, REFINEMENT_ANGLE * RADIANS),
        tolerance: (): number => REFINEMENT,
        read(coordinates: readonly number[]): IAutoMovieFitDigitDescent.IReading {
          const turns: IAutoMovieQuaternion[] = rotations(coordinates);
          let frame: IAutoMovieRigidTransform = parent;
          for (const [i, link] of advance.entries()) frame = link(frame, turns[i]!);
          const position: IAutoMovieVector3 = AutoMovieEngineVector3.add(
            frame.position,
            AutoMovieEngineQuaternion.rotateVector(frame.rotation, point),
          );
          const error: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(position, target.position);
          const angle: IAutoMovieVector3 = readLeggedArticulationLog(
            AutoMovieEngineQuaternion.multiply(inverse, frame.rotation),
          );
          return {
            primary: [error.x, error.y, error.z],
            secondary: [angle.x * lever, angle.y * lever, angle.z * lever],
          };
        },
      });
    return rotations(fit(values(base)));
  };
}
