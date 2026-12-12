import { locateHumanFrameFailure } from "./locateHumanFrameFailure";
import type { IReferencePlacedBody } from "./IReferencePlacedBody";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  AutoMovieHumanoidBone,
  IAutoMovieCurlChainUntilContact,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePhysicalShape,
} from "@automovie/interface";

import type { IHumanColliderPlacementPlaced } from "../collider-placement/IHumanColliderPlacementPlaced";
import { prepareHumanColliderPlacement } from "../collider-placement/prepareHumanColliderPlacement";
import { prepareReferencePlacedBody } from "./prepareReferencePlacedBody";

/** Prepare the selected subject's body colliders for action-local reads. */
export function prepareReferenceBodyColliders(
  context: IAutoMovieMotionHumanActionContext,
  props: {
    entity?: string;
    before?: (t: number) => IAutoMovieMotionHumanPosture;
    delay?: number;
    without?: readonly AutoMovieHumanoidBone[];
  },
): (t: number) => IAutoMovieResult<IAutoMovieCurlChainUntilContact.ICollider[], IAutoMovieMotionError, null> {
  type IBodyColliders = IAutoMovieResult<IAutoMovieCurlChainUntilContact.ICollider[], IAutoMovieMotionError, null>;
  const bound: ReturnType<typeof prepareReferencePlacedBody> = prepareReferencePlacedBody(context, props);
  if (!bound.success)
    return (t: number): IBodyColliders =>
      locateHumanFrameFailure(bound, context.subject, context.offset + t - (props.delay ?? 0));
  const { body, bones }: IReferencePlacedBody = bound.value;
  const place: ReturnType<typeof prepareHumanColliderPlacement> =
    prepareHumanColliderPlacement(body);
  return (t: number): IBodyColliders => ({
    ...bound,
    value: place(bones(t))
      .filter(
        (part: IHumanColliderPlacementPlaced): boolean =>
          props.without?.includes(part.bone) !== true,
      )
      .flatMap((part: IHumanColliderPlacementPlaced) =>
        part.shapes.map(
          (
            shape: IAutoMoviePhysicalShape,
          ): IAutoMovieCurlChainUntilContact.ICollider => ({
            shape,
            frame: part.pose,
          }),
        ),
      ),
  });
}
