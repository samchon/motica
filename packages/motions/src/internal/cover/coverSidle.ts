import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCover,
  IAutoMovieMotionHumanCoverSidle,
  IAutoMovieMotionHumanDefault,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import type { ICoverFace } from "./ICoverFace";
import { coverLane } from "./coverLane";
import { coverTravel } from "./coverTravel";
import { readCoverWall } from "./readCoverWall";
import { refuseCoverWall } from "./refuseCoverWall";

/**
 * Sidle along a wall's face. The ordinary walk steps sideways on a lane
 * parallel to the face, the back or chest a set gap from it.
 *
 * Refuses a stop beyond the face's ends.
 */
export function coverSidle(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCover.IParams>,
  p: IAutoMovieMotionHumanCoverSidle,
): ReturnType<typeof coverTravel> {
  const wall: ReturnType<typeof readCoverWall> = readCoverWall(context, p.wall, p.face);
  if (!wall.success) return wall;
  const face: ICoverFace = wall.value;
  if (Math.abs(p.along) > face.half)
    return refuseCoverWall(
      "along",
      p.along,
      "the stop is beyond the wall's ends",
      context.offset,
    );
  const offset: IAutoMovieMotionHumanDefault.INumbered | undefined =
    p.offset === undefined
      ? AutoMovieMotionHumanDefaults.number(context, { key: "cover.offset" })
      : undefined;
  const gap: number =
    (p.offset ?? offset!.value) + context.body.measure.chestDepth / 2;
  // The walk sidles straight from where the body stands to the stop on
  // the lane: a leg onto the lane first would be a step of a few
  // centimetres, too short to step.
  const away: number = yawOf(face.normal);
  const yaw: number = p.against === "chest" ? away + 180 : away;
  return coverTravel(
    context,
    {
      target: coverLane(face, gap, p.along),
      facing: { type: "yaw", yaw },
      arrivalFacing: "path",
      pace: "slow",
    },
    offset === undefined ? [] : [offset.use],
  );
}

/** The heading, degrees, of a horizontal direction; 0 faces `+Z`. */
function yawOf(direction: IAutoMovieVector3): number {
  return (Math.atan2(direction.x, direction.z) * 180) / Math.PI;
}
