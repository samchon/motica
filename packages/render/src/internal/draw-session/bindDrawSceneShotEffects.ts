import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import { restoreRenderModeState } from "../render-modes/restoreRenderModeState";
import { restoreSceneRenderModeOnce } from "../render-modes/restoreSceneRenderModeOnce";
import type { ISceneShotEffects } from "../shot-effects/ISceneShotEffects";
import type { IShotEffectPlacement } from "../shot-effects/IShotEffectPlacement";

/**
 * Sample a draw subject's shot effects right after each placement, through
 * the camera it just placed. `seekShot` names the placed shot and its second;
 * `seek` and `place` read them from `placedAt` at the output second.
 */
export function bindDrawSceneShotEffects(
  subject: IAutoMovieRenderDrawScene,
  effects: ISceneShotEffects,
  placedAt: (seconds: number) => readonly IShotEffectPlacement[],
): IAutoMovieRenderDrawScene {
  let closed: boolean = false;
  function open(): void {
    if (closed) throw new Error("The shot effect draw subject is closed.");
  }
  const place: IAutoMovieRenderDrawScene["place"] =
    subject.place?.bind(subject);
  const seekShot: IAutoMovieRenderDrawScene["seekShot"] =
    subject.seekShot?.bind(subject);
  return {
    ...subject,
    seek: async (seconds: number): Promise<void> => {
      open();
      await subject.seek(seconds);
      open();
      effects.update(subject.camera, placedAt(seconds));
    },
    ...(place === undefined
      ? {}
      : {
          place: (seconds: number): void => {
            open();
            place(seconds);
            effects.update(subject.camera, placedAt(seconds));
          },
        }),
    ...(seekShot === undefined
      ? {}
      : {
          seekShot: async (
            shot: string,
            time: number,
            seconds: number,
          ): Promise<void> => {
            open();
            await seekShot(shot, time, seconds);
            open();
            effects.update(subject.camera, [{ shot, time }]);
          },
        }),
    dispose: restoreSceneRenderModeOnce((): void => {
      closed = true;
      restoreRenderModeState([
        effects.dispose,
        (): void => subject.dispose(),
      ]);
    }),
  };
}
