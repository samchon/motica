import { locateHumanFrameFailure } from "./locateHumanFrameFailure";
import type { IReferencePlacedBody } from "./IReferencePlacedBody";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanCollidersCast } from "../collider-distance/prepareHumanCollidersCast";
import { prepareReferenceOnlyBodyBones } from "./prepareReferenceOnlyBodyBones";
import { prepareReferencePlacedBody } from "./prepareReferencePlacedBody";

/** Cast against the selected placed body at an action-local second. */
export function prepareReferenceBodyCast(
  context: IAutoMovieMotionHumanActionContext,
  props: {
    entity?: string;
    before?: (t: number) => IAutoMovieMotionHumanPosture;
    delay?: number;
    reach: number;
    links?: readonly AutoMovieHumanoidBone[];
  },
): (
  t: number,
  from: IAutoMovieVector3,
  direction: IAutoMovieVector3,
) => IAutoMovieResult<IAutoMovieMotionHumanColliders.IHit | undefined, IAutoMovieMotionError, null> {
  type IBodyCast = IAutoMovieResult<IAutoMovieMotionHumanColliders.IHit | undefined, IAutoMovieMotionError, null>;
  const bound: ReturnType<typeof prepareReferencePlacedBody> = prepareReferencePlacedBody(context, props);
  if (!bound.success)
    return (t: number): IBodyCast =>
      locateHumanFrameFailure(bound, context.subject, context.offset + t - (props.delay ?? 0));
  const { body, bones }: IReferencePlacedBody = bound.value;
  const tested: (bones: IAutoMovieResolvedBones) => IAutoMovieResolvedBones =
    props.links === undefined
      ? (bones: IAutoMovieResolvedBones): IAutoMovieResolvedBones => bones
      : prepareReferenceOnlyBodyBones(
          props.links.map(
            (link: AutoMovieHumanoidBone): number =>
              AutoMovieEngineBoneIndex[link],
          ),
        );
  const cast: ReturnType<typeof prepareHumanCollidersCast> =
    prepareHumanCollidersCast(body);
  return (
    t: number,
    from: IAutoMovieVector3,
    direction: IAutoMovieVector3,
  ): IBodyCast => ({
    ...bound,
    value: cast(tested(bones(t)))(from, direction, props.reach),
  });
}
