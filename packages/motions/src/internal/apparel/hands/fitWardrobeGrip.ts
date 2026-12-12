import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IWardrobePropParams } from "./IWardrobePropParams";
import { WARDROBE_GRIP_MISS } from "./WARDROBE_GRIP_MISS";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { prepareWardrobeArmGrip } from "./prepareWardrobeArmGrip";
import { prepareWardrobeGrip } from "./prepareWardrobeGrip";
import { wardrobeFinding } from "./wardrobeFinding";

/**
 * Choose a hand roll that reaches both endpoints of a fully defined path.
 */
export function fitWardrobeGrip(
  context: IAutoMovieMotionHumanActionContext<IWardrobePropParams>,
  side: AutoMovieHumanSide,
  a: IAutoMovieVector3,
  b: IAutoMovieVector3,
  rotations: readonly IAutoMovieRigidTransform["rotation"][],
  reason: string,
): IAutoMovieResult<IAutoMovieQuaternion, IAutoMovieMotionError, null> {
  const { body, entry }: typeof context = context;
  const place: ReturnType<typeof prepareWardrobeArmGrip> = prepareWardrobeArmGrip(
    body,
    side,
  );
  const read: ReturnType<typeof prepareWardrobeGrip> = prepareWardrobeGrip(
    body,
    side,
  );
  const positions: readonly IAutoMovieVector3[] = a === b ? [a] : [a, b];
  let best: number = Infinity;
  let answer: IAutoMovieRigidTransform["rotation"] = rotations[0]!;
  for (const rotation of rotations) {
    const miss: number = Math.max(
      ...positions.map((position: IAutoMovieVector3): number => {
        const shown: IAutoMovieRigidTransform = read(
          place(entry.posture, { position, rotation }),
        );
        return AutoMovieEngineVector3.distance(shown.position, position);
      }),
    );
    if (miss < best) {
      best = miss;
      answer = rotation;
    }
    if (best < WARDROBE_GRIP_MISS / 2) break;
  }
  if (best > WARDROBE_GRIP_MISS)
    return refuseHumanMotion(wardrobeFinding("reach", best, reason), entry.time);
  return { success: true, value: answer };
}
