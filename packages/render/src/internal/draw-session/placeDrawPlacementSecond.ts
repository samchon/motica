import type {
  IAutoMovieConstraintError,
  IAutoMovieInspectionRequest,
  IAutoMovieInspectionTrail,
  IAutoMovieMark,
  IAutoMoviePlaybackLayer,
} from "@automovie/interface";

import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import { clearDialogueMouthRecord } from "../dialogue-audio/clearDialogueMouthRecord";
import { markInspectionTrails } from "../inspection-identity/markInspectionTrails";
import type { IDrawPlacement } from "./IDrawPlacement";
import type { IPlanDrawPictureResult } from "./IPlanDrawPictureResult";
import { placeDrawLayer } from "./placeDrawLayer";
import { planDrawPicture } from "./planDrawPicture";
import { prepareDrawInspectionMarks } from "./prepareDrawInspectionMarks";
import { samplePlayedTrails } from "./samplePlayedTrails";

/**
 * Place the subject at a second as the shot its picture shows, after sampling
 * the trails the request asks for there, and return its own marks with those
 * trails' marks.
 *
 * The mouth record is cleared right before the second is placed, and
 * `onPlaced` observes the settled scene with its placed entry. A placement
 * that reuses its standing seek (`IDrawPlacement.reusesPlacement`) keeps it
 * for a later pass at the same second and shot when no placement ran since.
 */
export async function placeDrawPlacementSecond(
  placement: IDrawPlacement,
  request: IAutoMovieInspectionRequest,
  seconds: number,
  preparedPlacement: IPlanDrawPictureResult["placed"] | undefined,
  onPlaced?: (
    placed: Pick<IAutoMoviePlaybackLayer, "entry" | "shot"> | null,
    clearMouths: () => void,
  ) => void,
  onTrails?: (trails: readonly IAutoMovieInspectionTrail[]) => void,
  onMarkFindings?: (findings: readonly IAutoMovieConstraintError[]) => void,
): Promise<IAutoMovieMark[]> {
  const { name, scene }: IDrawPlacement = placement;
  const readMarks: IAutoMovieRenderDrawScene["marks"] =
    prepareDrawInspectionMarks(scene, request, onMarkFindings);
  const placed: IPlanDrawPictureResult["placed"] =
    preparedPlacement === undefined
      ? planDrawPicture(name, scene, seconds).placed
      : preparedPlacement;
  const trails: IAutoMovieInspectionTrail[] =
    request.trail.length === 0
      ? []
      : await samplePlayedTrails(name, scene, request, seconds);

  function clearMouths(): void {
    placement.settled = null;
    if (placement.spoken !== null) clearDialogueMouthRecord(placement.spoken);
  }
  // A pass at the second and shot already standing keeps that placement when
  // no placement ran since: the subject, its mouth record and its soft props
  // are exactly as the standing seek left them, so the receipts are unchanged.
  const entry: number | null = placed?.entry ?? null;
  const shot: string | null = placed?.shot ?? null;
  const settled: IDrawPlacement["settled"] = placement.settled;
  if (
    !placement.reusesPlacement ||
    settled === null ||
    settled.seeks !== placement.seeks ||
    !Object.is(settled.seconds, seconds) ||
    settled.entry !== entry ||
    settled.shot !== shot
  ) {
    placement.settled = null;
    clearMouths();
    await placeDrawLayer(name, scene, placed, seconds);
    if (placement.reusesPlacement)
      placement.settled = { seconds, entry, shot, seeks: placement.seeks };
  }
  onPlaced?.(placed, clearMouths);
  const marks: IAutoMovieMark[] = [
    ...(readMarks?.(seconds) ?? []),
    ...markInspectionTrails(trails, seconds),
  ];
  if (trails.length !== 0) onTrails?.(trails);
  return marks;
}
