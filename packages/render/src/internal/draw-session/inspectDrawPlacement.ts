import type {
  IAutoMovieConstraintError,
  IAutoMovieInspectionRequest,
  IAutoMovieInspectionTrail,
  IAutoMovieMark,
  IAutoMoviePlaybackLayer,
} from "@automovie/interface";

import type { IAutoMovieRenderInspectionHandle } from "../../scene/IAutoMovieRenderInspectionHandle";
import type { IDrawPlacement } from "./IDrawPlacement";
import type { IPlanDrawPictureResult } from "./IPlanDrawPictureResult";
import { placeDrawPlacementSecond } from "./placeDrawPlacementSecond";
import { replaceDrawInspection } from "./replaceDrawInspection";

/**
 * Place the shot the picture at `seconds` shows, its trails included, and
 * bind a fresh inspection of `request`, calling `onPlaced` on the settled
 * scene with its placed entry before the inspection changes it.
 *
 * The current inspection ends before placement, so a subject may replace its
 * objects during a seek. An observer that visits other seconds can clear
 * their mouth reads before restoring this placement. `onTrails` receives the
 * samples used for the marks when the request finds a trail. Pass the
 * picture's admitted `preparedPlacement` when a compositor has already
 * planned this second; otherwise a refused plan rejects before placement.
 */
export async function inspectDrawPlacement(
  placement: IDrawPlacement,
  request: IAutoMovieInspectionRequest,
  seconds: number,
  onPlaced?: (
    placed: Pick<IAutoMoviePlaybackLayer, "entry" | "shot"> | null,
    clearMouths: () => void,
  ) => void,
  onTrails?: (trails: readonly IAutoMovieInspectionTrail[]) => void,
  preparedPlacement?: IPlanDrawPictureResult["placed"],
  onMarkFindings?: (findings: readonly IAutoMovieConstraintError[]) => void,
): Promise<IAutoMovieRenderInspectionHandle> {
  const previous: IAutoMovieRenderInspectionHandle | null = placement.applied;
  placement.applied = null;
  const handle: IAutoMovieRenderInspectionHandle = await replaceDrawInspection({
    previous,
    scene: placement.scene.scene,
    request,
    renderer: placement.renderer,
    markKinds: placement.scene.markKinds,
    references: placement.scene.references,
    place: (): Promise<IAutoMovieMark[]> =>
      placeDrawPlacementSecond(
        placement,
        request,
        seconds,
        preparedPlacement,
        onPlaced,
        onTrails,
        onMarkFindings,
      ),
  });
  placement.applied = handle;
  return handle;
}
