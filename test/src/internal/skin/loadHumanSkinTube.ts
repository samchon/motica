import type { IAutoMovieHumanPreparedSkin } from "@automovie/interface";

import { loadHumanCaptureSkin } from "../../../../packages/human/src/capture/loadHumanCaptureSkin";
import { createHumanSkinTubeFace } from "../../../../packages/human/src/internal/test/skin-rig/createHumanSkinTubeFace";
import { createHumanSkinTubeFrames } from "../../../../packages/human/src/internal/test/skin-rig/createHumanSkinTubeFrames";
import { createHumanSkinTubeMesh } from "../../../../packages/human/src/internal/test/skin-rig/createHumanSkinTubeMesh";

/** Prepare a named synthetic skin through the browser's capture host. */
export async function loadHumanSkinTube(revision: string): Promise<[number, number]> {
  let stages: number = 0;
  const skin: IAutoMovieHumanPreparedSkin = await loadHumanCaptureSkin(
    createHumanSkinTubeMesh(),
    createHumanSkinTubeFrames(),
    {
      ...createHumanSkinTubeFace(),
      revision,
      onStage: (): void => { ++stages; },
    },
  );
  return [skin.coordinates.length, stages];
}
