import type {
  IAutoMovieResolveCameraAt,
  IAutoMovieResolvedCamera,
  IAutoMovieSampledChannel,
  IAutoMovieShot,
} from "@automovie/interface";

import { ISampleClip } from "../keyframes/clip-playback/ISampleClip";
import { prepareSampleClip } from "../keyframes/clip-playback/prepareSampleClip";
import { channelKey } from "../scene-graph/resolve/channelKey";

export function prepareResolveCameraAt(
  base: IAutoMovieResolveCameraAt.IBase,
  cameraMotion: IAutoMovieShot["cameraMotion"],
  cameraId: string,
  clipPath?: string,
): (time: number) => IAutoMovieResolvedCamera {
  if (cameraMotion === null)
    return (): IAutoMovieResolvedCamera => ({
      position: base.translation,
      rotation: base.rotation,
    });
  const clip: ISampleClip =
    prepareSampleClip(cameraMotion, clipPath);
  const positionAt: number = clip.keys.indexOf(
    channelKey({
      kind: "node",
      node: cameraId,
      path: "translation",
    }),
  );
  const rotationAt: number = clip.keys.indexOf(
    channelKey({
      kind: "node",
      node: cameraId,
      path: "rotation",
    }),
  );
  return (time: number): IAutoMovieResolvedCamera => {
    const sampled: IAutoMovieSampledChannel[] = clip.sample(time);
    const position: number[] | undefined = sampled[positionAt]?.value;
    const rotation: number[] | undefined = sampled[rotationAt]?.value;
    return {
      position:
        position === undefined
          ? base.translation
          : { x: position[0]!, y: position[1]!, z: position[2]! },
      rotation:
        rotation === undefined
          ? base.rotation
          : {
              x: rotation[0]!,
              y: rotation[1]!,
              z: rotation[2]!,
              w: rotation[3]!,
            },
    };
  };
}
