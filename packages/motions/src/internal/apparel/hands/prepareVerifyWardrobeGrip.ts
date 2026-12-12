import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { prepareWardrobeGrip } from "./prepareWardrobeGrip";
import { wardrobeFinding } from "./wardrobeFinding";

/**
 * Prepare the proof that the posed hand reached its geometric goal before
 * publishing custody.
 * Parameter context: The context, read for its body.
 * Parameter side: The hand.
 * Parameter tolerance: The most the grip may miss, metres.
 * Returns: The proof for a posture and the expected grip.
 */
export function prepareVerifyWardrobeGrip(
  context: Pick<IAutoMovieMotionHumanActionContext, "body">,
  side: AutoMovieHumanSide,
  tolerance: number,
): (
  posture: IAutoMovieMotionHumanPosture,
  expected: IAutoMovieRigidTransform,
  film?: number,
) => IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined {
  const read: ReturnType<typeof prepareWardrobeGrip> = prepareWardrobeGrip(
    context.body,
    side,
  );
  return (
    posture: IAutoMovieMotionHumanPosture,
    expected: IAutoMovieRigidTransform,
    film?: number,
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined => {
    const shown: IAutoMovieRigidTransform = read(posture);
    const miss: number = AutoMovieEngineVector3.distance(
      shown.position,
      expected.position,
    );
    if (miss > tolerance)
      return refuseHumanMotion(wardrobeFinding(
        "reach",
        miss,
        "the posed grip misses the requested wearable contact",
      ), film, shown.position);
    return undefined;
  };
}
