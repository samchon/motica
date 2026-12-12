import type {
  AutoMovieHumanoidBone,
  IAutoMovieExpression,
  IAutoMovieHumanVisemeWeights,
  IAutoMovieJointAxes,
  IAutoMovieMotion,
  IAutoMovieRestFrame,
  IAutoMovieSkeleton,
} from "@automovie/interface";

import type { IPlayer } from "../internal/skeletal-pose/IPlayer";
import { createPlayer } from "../internal/skeletal-pose/createPlayer";
import { readPlayerExpression } from "../internal/skeletal-pose/readPlayerExpression";
import { setPlayerMotion } from "../internal/skeletal-pose/setPlayerMotion";
import { updatePlayer } from "../internal/skeletal-pose/updatePlayer";
import type { IAutoMovieRenderModelObject } from "./IAutoMovieRenderModelObject";

/**
 * Drives a motion clip onto a built model: given an elapsed time it samples the
 * clip (via the engine's interpolation) and applies the resulting pose to the
 * model's bones.
 *
 * Call {@link AutoMovieRenderPlayer.update} with elapsed seconds. The host owns
 * rendering and the animation loop (see {@link mountViewer}). The pose depends
 * only on clip time.
 *
 * Expression output is sampled on the same frame clock and applied to morph
 * targets or imported-runtime expression sinks when the target provides them;
 * when the target's `lookAt` is `"bone"`, its gaze channels turn the eye bones
 * instead (`resolveLookAt`).
 */
export class AutoMovieRenderPlayer {
  /** The bound clip, its prepared readers and the last sample. */
  private readonly player_: IPlayer;

  /**
   * Bind a clip to a built model and its rig.
   *
   * @param target The built model whose bones and expression sinks are posed.
   * @param skeleton The model's rig, whose ROM `clampToRom` applies.
   * @param motion The clip to play; `setMotion` swaps it.
   * @param jointAxes Optional clinical axes per bone, used to articulate the
   *   sampled joint angles.
   * @param clampToRom Whether each sampled pose is clamped into the skeleton's
   *   ROM before it is applied; false by default.
   * @param restFrames Optional per-bone rest frames that map clinical angles
   *   into the rig's rest-relative space; without them, angles are raw
   *   rig-space.
   */
  public constructor(
    target: IAutoMovieRenderModelObject,
    skeleton: IAutoMovieSkeleton,
    motion: IAutoMovieMotion,
    jointAxes?: Partial<
      Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>
    >,
    clampToRom: boolean = false,
    restFrames?: Partial<
      Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>
    >,
  ) {
    this.player_ = createPlayer(
      target,
      skeleton,
      motion,
      jointAxes,
      clampToRom,
      restFrames,
    );
  }

  /** Swap the clip being played. */
  public setMotion(motion: IAutoMovieMotion): void {
    setPlayerMotion(this.player_, motion);
  }

  /**
   * Sample the clip at local seconds and apply pose and expression.
   *
   * @param t Local seconds.
   * @param visemes The model's dialogue visemes at `t`
   *   (`IAutoMovieDialogueMouths.visemes`). While they speak they move the
   *   model's viseme joints and weigh its viseme targets, or its mouth
   *   presets on a model without them; omitted or `{ sil: 1 }`, the authored
   *   expression shows alone.
   */
  public update(t: number, visemes?: IAutoMovieHumanVisemeWeights): void {
    updatePlayer(this.player_, t, visemes);
  }

  /** The most recently sampled facial expression, or `null`. */
  public get lastExpression(): IAutoMovieExpression | null {
    return readPlayerExpression(this.player_);
  }
}
