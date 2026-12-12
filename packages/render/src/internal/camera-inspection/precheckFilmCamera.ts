import { AutoMovieEnginePlayback } from "@automovie/engine";
import type {
  IAutoMovieCameraError,
  IAutoMoviePlaybackEntry,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import type { IAutoMovieRenderFilm } from "../../film/IAutoMovieRenderFilm";
import type { IAutoMovieRenderFilmProduction } from "../../film/IAutoMovieRenderFilmProduction";
import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import { placeDrawLayer } from "../draw-session/placeDrawLayer";
import { precheckCamera } from "./precheckCamera";
import { prepareFilmCameraTargets } from "./prepareFilmCameraTargets";

/** Sample a mounted production's existing camera and timed focus requirements. */
export async function precheckFilmCamera<Source>(
  name: string,
  film: IAutoMovieRenderFilm<Source>,
  options?: AutoMovieRenderInspectionCamera.IPrecheckOptions,
): Promise<IAutoMovieResult<AutoMovieRenderInspectionCamera.IPrecheckReport, IAutoMovieCameraError>> {
  const production: IAutoMovieRenderFilmProduction<Source> = await film.create();
  try {
    const width: number = film.width ?? 1280;
    const height: number = film.height ?? 720;
    const cut: IAutoMovieRenderDrawScene["cut"] = production.playback?.timeline;
    const seekShot: IAutoMovieRenderFilmProduction<Source>["seekShot"] = production.seekShot?.bind(production);
    const placement: Pick<IAutoMovieRenderDrawScene, "cut" | "seek" | "seekShot"> = {
      ...(cut === undefined ? {} : { cut }),
      seek: async (seconds: number): Promise<void> => production.seek(seconds),
      ...(seekShot === undefined ? {} : {
        seekShot: async (shot: string, local: number, filmTime: number): Promise<void> =>
          seekShot(shot, local, filmTime),
      }),
    };
    let targetsAt: ReturnType<typeof prepareFilmCameraTargets> | undefined;
    const entries: readonly IAutoMoviePlaybackEntry[] = cut?.entries ?? [
      { entry: 0, shot: name, start: 0, played: film.durationSeconds, offset: 0 },
    ];
    const shots: AutoMovieRenderInspectionCamera.IPrecheckShot[] = entries.map(
      (entry: IAutoMoviePlaybackEntry): AutoMovieRenderInspectionCamera.IPrecheckShot => ({
        id: entry.shot,
        from: entry.start,
        to: entry.start + entry.played,
        sample: async (filmTime: number): Promise<AutoMovieRenderInspectionCamera.IPrecheckSample> => {
          await placeDrawLayer(name, placement, entry, filmTime);
          const local: number = AutoMovieEnginePlayback.playbackEntryTime(entry, filmTime);
          const { scene, camera }: IAutoMovieRenderFilmProduction<Source> = production;
          if (camera.aspect !== width / height) {
            camera.aspect = width / height;
            camera.updateProjectionMatrix();
          }
          const sample: IAutoMovieRenderDrawScene.IPlacedSample = {
            scene, camera, width, height, mode: "capture",
            time: { filmTime, shot: { path: entry.shot, time: local } },
          };
          targetsAt ??= prepareFilmCameraTargets(production);
          return { scene, camera, targets: targetsAt(sample) };
        },
      }),
    );
    return await precheckCamera({ ...options, shots });
  } finally {
    production.dispose();
  }
}
