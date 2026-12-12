import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanHand,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IWardrobeFootHandEnvelope } from "./prepare-wardrobe-foot-hand-envelope/IWardrobeFootHandEnvelope";
import type { IWardrobeFootPinchSector } from "./IWardrobeFootPinchSector";

/**
 * Prepare a floor-clear heel-wall contact sector on the wrist's roll circle.
 * The fixed contact and bounded axial rotation form the pose region sampled
 * together with the elbow swivel.
 * @see https://doi.org/10.1177/0278364910396389
 */
export function prepareWardrobeFootPinchSector(
  wrist: IAutoMovieMotionHumanHand.IWrist,
  contact: IAutoMovieVector3,
  normal: IAutoMovieVector3,
  groundY: number,
  envelope: Pick<IWardrobeFootHandEnvelope, "lowest">,
): IWardrobeFootPinchSector | undefined {
  const pivot = AutoMovieEngineVector3.add(
    wrist.point,
    AutoMovieEngineQuaternion.rotateVector(wrist.rotation, contact),
  );
  const up = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(wrist.rotation),
    { x: 0, y: 1, z: 0 },
  );
  const outward = AutoMovieEngineVector3.scale(contact, -1);
  const radial = AutoMovieEngineVector3.addScaled(
    outward, normal, -AutoMovieEngineVector3.dot(outward, normal),
  );
  const towardUp = AutoMovieEngineVector3.addScaled(
    up, normal, -AutoMovieEngineVector3.dot(up, normal),
  );
  const zenith = (180 / Math.PI) * Math.atan2(
    AutoMovieEngineVector3.dot(normal, AutoMovieEngineVector3.cross(radial, towardUp)),
    AutoMovieEngineVector3.dot(radial, towardUp),
  );
  const floor = groundY + AutoMovieEngineFilmTolerance.RIGID;
  const spin = AutoMovieEngineQuaternion.prepareAxisAngle(normal);
  function at(degrees: number): IAutoMovieMotionHumanHand.IWrist {
    if (degrees === 0) return wrist;
    const rotation = AutoMovieEngineQuaternion.multiply(wrist.rotation, spin(degrees));
    return {
      point: AutoMovieEngineVector3.subtract(
        pivot, AutoMovieEngineQuaternion.rotateVector(rotation, contact),
      ),
      rotation,
    };
  }
  function clears(degrees: number): boolean {
    const candidate = at(degrees);
    return candidate.point.y + envelope.lowest(candidate.rotation) >= floor;
  }
  if (AutoMovieEngineVector3.length(towardUp) <= 1e-9)
    return clears(0) ? { wrist, turn: { from: -180, to: 180 } } : undefined;

  // Keep the anatomical upper sector around zenith. The extra five degrees
  // at each horizon admit shallow outward grips when the exact envelope clears.
  const below = zenith - 95;
  const above = zenith + 95;
  const preferred = Math.min(above, Math.max(below, 0));
  const seed = [preferred, zenith, (below + zenith) / 2, (above + zenith) / 2, below, above]
    .find(clears);
  if (seed === undefined) return undefined;
  function edge(endpoint: number): number {
    if (clears(endpoint)) return endpoint;
    return AutoMovieEngineMath.bracketedBisection(
      clears, seed!, endpoint, AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE, "lower",
    );
  }
  return {
    wrist: at(seed),
    turn: {
      from: Math.max(-180, edge(below) - seed),
      to: Math.min(180, edge(above) - seed),
    },
  };
}
