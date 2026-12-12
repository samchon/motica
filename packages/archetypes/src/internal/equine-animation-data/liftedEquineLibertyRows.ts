import {
  AutoMovieEngineIllinois,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { partEquineModel } from "../equine-body-placement/partEquineModel";
import { pointEquineBodyPose } from "../equine-body-placement/pointEquineBodyPose";
import { radiusEquineBar } from "../equine-body-placement/radiusEquineBar";
import { barEquineLibertyRows } from "./barEquineLibertyRows";

/**
 * The least whole tail turn, degrees, that rests the tip on the floor once the
 * trunk has moved from one motion to another; zero when the tip clears it.
 *
 * The turn curls the caudal chain as `curlQuadrupedTail` does: in the heading's
 * sagittal plane the k-th of n bars turns by k/n of it, so the tip's height is
 * the sum of each bar's length times the cosine of its turned angle. Turning
 * the tip up, each term rises until its bar points straight up, so the height
 * is monotone on that bracket and the Illinois rule finds its one root.
 * @throws {RangeError} When the curl cannot lift the tip onto the floor before
 * a caudal bar points straight up.
 */
export function liftedEquineLibertyRows<Id extends string, D extends string>(
  standing: AutoMovieArchetype<Id, D>,
  from: AutoMovieArchetypeFrame.IMotion,
  to: AutoMovieArchetypeFrame.IMotion,
  forward: IAutoMovieVector3,
  floor: number,
): number {
  function carry(point: IAutoMovieVector3): IAutoMovieVector3 {
    return pointEquineBodyPose(
      to,
      AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.inverse(from.rotation),
        AutoMovieEngineVector3.subtract(point, from.translation),
      ),
    );
  }
  const caudal: readonly AutoMovieArchetypeQuadrupedBody.Bone[] =
    AutoMovieArchetypeQuadrupedBody.TAIL;
  const ends: readonly (readonly IAutoMovieVector3[])[] = caudal.map(
    (bone: AutoMovieArchetypeQuadrupedBody.Bone): readonly IAutoMovieVector3[] =>
      barEquineLibertyRows(partEquineModel(standing, bone)).map(carry),
  );
  const root: IAutoMovieVector3 = ends[0]![0]!;
  const tip: IAutoMovieVector3 = ends[ends.length - 1]![1]!;
  // The tip is a capsule's round end, one radius below its far end whatever its turn.
  const radius: number = radiusEquineBar(
    partEquineModel(standing, caudal[caudal.length - 1]!),
  );
  if (tip.y - radius >= floor) return 0;

  // Each bar's sagittal length and its angle from up toward the heading.
  const bars: readonly { length: number; angle: number }[] = ends.map(
    (bar: readonly IAutoMovieVector3[]): { length: number; angle: number } => {
      const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        bar[1]!,
        bar[0]!,
      );
      const z: number = AutoMovieEngineVector3.dot(offset, forward);
      return { length: Math.hypot(z, offset.y), angle: Math.atan2(z, offset.y) };
    },
  );
  const height: number = floor + radius - root.y;
  // The tip rises toward up: a turn of the angle's opposite sign.
  const sign: number = bars[bars.length - 1]!.angle < 0 ? 1 : -1;
  const n: number = bars.length;
  const end: number = Math.min(
    ...bars.map(
      (bar: { angle: number }, k: number): number =>
        (Math.abs(bar.angle) * n) / (k + 1),
    ),
  );
  function above(turn: number): number {
    return bars.reduce(
      (sum: number, bar: { length: number; angle: number }, k: number): number =>
        sum + bar.length * Math.cos(bar.angle + (sign * turn * (k + 1)) / n),
      -height,
    );
  }
  const scale: number = Math.max(
    1,
    Math.abs(height),
    ...bars.map((bar: { length: number }): number => bar.length),
  );
  const turn: number | null = AutoMovieEngineIllinois.root(
    above,
    0,
    end,
    256 * Number.EPSILON * scale,
    200,
  );
  if (turn === null)
    throw new RangeError(
      "The tail cannot curl its tip up onto the floor before a caudal bar points straight up",
    );
  return (sign * turn * 180) / Math.PI;
}
