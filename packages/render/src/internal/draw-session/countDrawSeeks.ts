import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";

/**
 * The same draw subject with every placement it performs (`seek`, `place` and
 * `seekShot`) counted before it runs, so a failed placement counts too.
 *
 * @param scene The created subject.
 * @param onSeek Called once before each placement.
 * @returns The counting subject, sharing every other member.
 */
export function countDrawSeeks(
  scene: IAutoMovieRenderDrawScene,
  onSeek: () => void,
): IAutoMovieRenderDrawScene {
  const place: IAutoMovieRenderDrawScene["place"] = scene.place?.bind(scene);
  const seekShot: IAutoMovieRenderDrawScene["seekShot"] =
    scene.seekShot?.bind(scene);
  return {
    ...scene,
    seek: (seconds: number): Promise<void> => {
      onSeek();
      return scene.seek(seconds);
    },
    ...(place === undefined
      ? {}
      : {
          place: (seconds: number): void => {
            onSeek();
            place(seconds);
          },
        }),
    ...(seekShot === undefined
      ? {}
      : {
          seekShot: (
            shot: string,
            time: number,
            seconds: number,
          ): Promise<void> => {
            onSeek();
            return seekShot(shot, time, seconds);
          },
        }),
  };
}
