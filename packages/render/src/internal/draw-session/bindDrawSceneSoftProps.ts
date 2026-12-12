import type { IAutoMovieRenderSoftPropFrame } from "@automovie/interface";

import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import type { IAutoMovieRenderSceneSoftProps } from "../../scene/IAutoMovieRenderSceneSoftProps";
import { restoreRenderModeState } from "../render-modes/restoreRenderModeState";
import { restoreSceneRenderModeOnce } from "../render-modes/restoreSceneRenderModeOnce";
import { buildSceneSoftProps } from "../soft-surface/buildSceneSoftProps";

/**
 * Route soft prop surfaces from a producer into the draw subject's scene. The
 * producer is read right after the subject has placed its other objects, by
 * `seek`, `place` or `seekShot`, with the output second, and describes that
 * placement, as every reader of a draw subject does: after `seekShot`, the
 * placed shot at its own shot-local time.
 */
export function bindDrawSceneSoftProps(
  subject: IAutoMovieRenderDrawScene,
  read: (seconds: number) => readonly IAutoMovieRenderSoftPropFrame[],
): IAutoMovieRenderDrawScene {
  const props: IAutoMovieRenderSceneSoftProps = buildSceneSoftProps(
    subject.scene,
  );
  let closed: boolean = false;
  const place: IAutoMovieRenderDrawScene["place"] =
    subject.place?.bind(subject);
  const seekShot: IAutoMovieRenderDrawScene["seekShot"] =
    subject.seekShot?.bind(subject);
  return {
    ...subject,
    seek: async (seconds: number): Promise<void> => {
      if (closed) throw new Error("The soft prop draw subject is closed.");
      await subject.seek(seconds);
      if (closed) throw new Error("The soft prop draw subject is closed.");
      props.update(read(seconds));
    },
    ...(place === undefined
      ? {}
      : {
          place: (seconds: number): void => {
            if (closed)
              throw new Error("The soft prop draw subject is closed.");
            place(seconds);
            props.update(read(seconds));
          },
        }),

    // A shot placement reads the producer right after it, with the output
    // second, so the producer describes the shot just placed.
    ...(seekShot === undefined
      ? {}
      : {
          seekShot: async (
            shot: string,
            time: number,
            seconds: number,
          ): Promise<void> => {
            if (closed)
              throw new Error("The soft prop draw subject is closed.");
            await seekShot(shot, time, seconds);
            if (closed)
              throw new Error("The soft prop draw subject is closed.");
            props.update(read(seconds));
          },
        }),
    dispose: restoreSceneRenderModeOnce((): void => {
      closed = true;
      restoreRenderModeState([
        props.dispose,
        (): void => subject.dispose(),
      ]);
    }),
  };
}
