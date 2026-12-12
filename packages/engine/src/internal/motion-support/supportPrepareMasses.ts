import type {
  IAutoMovieConstraintError,
  IAutoMovieLinkBody,
  IAutoMovieMotionSupport,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoint as spatialFramePreparePoint } from "../motion-frame/spatial-frame/preparePoint";
import type { ILinkMass } from "./ILinkMass";

/**
 * Prepare the placement of link mass centres in world space.
 */
export function supportPrepareMasses<Link extends string>(
  bodies: readonly IAutoMovieLinkBody<Link>[],
): (
  frame: (link: Link) => IAutoMovieTransform,
) => IAutoMovieMotionSupport.IResult<IAutoMovieMotionSupport.IMass[]> {
  const placed: ILinkMass<Link>[] = [];
  const errors: IAutoMovieConstraintError[] = [];
  for (const [index, body] of bodies.entries()) {
    if (body.body.mass === 0) continue;
    const centre: IAutoMovieVector3 | null = body.body.centerOfMass;
    if (centre === null) {
      errors.push({
        domain: "constraint",
        kind: "type",
        severity: "error",
        path: `$input[${index}].body.centerOfMass`,
        value: centre,
        expected: "a local centre of mass",
        reason: `the body of link ${body.link} declares no centre of mass`,
        fix: `give link ${body.link} a centre for its declared mass`,
      });
      continue;
    }
    placed.push({
      link: body.link,
      mass: body.body.mass,
      centre: { ...centre },
    });
  }
  if (errors.length !== 0)
    return (): IAutoMovieMotionSupport.IResult<IAutoMovieMotionSupport.IMass[]> => ({ success: false, value: null, errors });
  return (
    frame: (link: Link) => IAutoMovieTransform,
  ): IAutoMovieMotionSupport.IResult<IAutoMovieMotionSupport.IMass[]> => {
    const data: IAutoMovieMotionSupport.IMass[] = placed.map(
      ({ link, mass, centre }): IAutoMovieMotionSupport.IMass => ({
        mass,
        centre: spatialFramePreparePoint(frame(link))(centre),
      }),
    );
    return { success: true, value: data };
  };
}
