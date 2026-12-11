import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieMotionHumanColliders } from "@automovie/interface";

import { HUMAN_BODY_FIT_TOLERANCE } from "../../body-fit/HUMAN_BODY_FIT_TOLERANCE";
import type { IHumanFitExteriorPair } from "../../body-fit/exterior/IHumanFitExteriorPair";
import { humanFitExteriorPrepare } from "../../body-fit/exterior/humanFitExteriorPrepare";

export function legOverlap(
  parts: readonly IAutoMovieMotionHumanColliders.IPlaced[],
): IAutoMovieResult<boolean, IAutoMovieMotionError> {
  const right: IAutoMovieMotionHumanColliders.IExternal[] = parts
    .filter((part: IAutoMovieMotionHumanColliders.IPlaced): boolean => part.bone.startsWith("right"))
    .map((part: IAutoMovieMotionHumanColliders.IPlaced): IAutoMovieMotionHumanColliders.IExternal =>
      ({ ...part, subject: "rider", part: part.bone }));
  const left: IAutoMovieMotionHumanColliders.IPlaced[] = parts.filter((part: IAutoMovieMotionHumanColliders.IPlaced): boolean => part.bone.startsWith("left"));
  const overlap: ReturnType<ReturnType<typeof humanFitExteriorPrepare>> =
    humanFitExteriorPrepare(right, HUMAN_BODY_FIT_TOLERANCE)(left);
  // No named contact is requested, so the query only tests ordinary pairs.
  const value: boolean = overlap.value(left).some(
    (pair: IHumanFitExteriorPair): boolean => pair.contact.distance < -HUMAN_BODY_FIT_TOLERANCE,
  );
  return { ...overlap, value };
}
