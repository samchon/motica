import type { IAutoMovieStage } from "../authoring/IAutoMovieStage";
import type { IAutoMovieCamera } from "./IAutoMovieCamera";
import type { IAutoMovieFog } from "./IAutoMovieFog";
import type { IAutoMovieLight } from "./IAutoMovieLight";
import type { IAutoMovieMedium } from "./IAutoMovieMedium";
import type { IAutoMovieSceneEnvironment } from "./IAutoMovieSceneEnvironment";
import type { IAutoMovieSceneNode } from "./IAutoMovieSceneNode";
import type { IAutoMovieSpace } from "./IAutoMovieSpace";

/**
 * A scene: placed characters, cameras, and lights, the top-level container the
 * viewer plays and the renderer bakes frames from.
 *
 * The scene is the composition layer above individual rigs. It says where
 * characters stand, which motion or pose they perform, and how the frame is lit
 * and framed. A structured building owns rooms and lowers the world transforms
 * of its visible elements here. Actors and props remain ordinary scene nodes in
 * that same frame.
 */
export interface IAutoMovieScene {
  /** Stable id. */
  id: string;

  /** Human / LLM readable name. Null if unnamed. */
  name: string | null;

  /** Placed characters and what each is doing. */
  nodes: IAutoMovieSceneNode[];

  /** Cameras; the first is the default render viewpoint when unspecified. */
  cameras: IAutoMovieCamera[];

  /** Scene lights. */
  lights: IAutoMovieLight[];

  /**
   * Physical render environment. Omitted or null, the scene declares no image
   * lighting, and its beauty pass draws on the delivery tone curve at exposure
   * one with no shadow map.
   */
  environment?: IAutoMovieSceneEnvironment | null;

  /**
   * The scene's space: standable surfaces and walkability. Absent or `null`
   * means no declared space, and the engine uses the scalar ground plane.
   *
   * Staging authors it ({@link IAutoMovieStage.space}); the low-level viewer
   * builder tessellates each nondegenerate patch for structural passes. Its
   * ordinary material writes no beauty colour or depth, because semantic
   * support does not establish that an authored physical floor exists.
   * Heightfield interiors are planar triangle approximations of the bilinear
   * height law.
   */
  space?: IAutoMovieSpace | null;

  /**
   * The scene's atmosphere: exponential distance fog ({@link IAutoMovieFog}),
   * the depth cue an exterior needs and the only one that costs no particles.
   *
   * Absent or `null` means no atmosphere. The viewer then leaves `scene.fog`
   * unset, and every offline consumer derives a transmittance of one.
   *
   * ApplySceneFog constructs FogExp2 from this declaration;
   * sceneFogTransmittance predicts the same squared camera-depth law in
   * binary64. Shader precision, rasterization and appearance processing can
   * differ, so the shared formula does not certify identical rendered pixels or
   * numbers. Structural guide passes suspend fog to preserve their geometry
   * channels.
   */
  fog?: IAutoMovieFog | null;

  /**
   * The scene's physical haze ({@link IAutoMovieMedium}), which dims what lies
   * behind it and scatters the scene's lights toward the camera. Absent or
   * `null` means none. A scene carries a fog or a medium, never both; staging
   * refuses both. `applySceneMedium` attaches it to a built scene. A directly
   * rendered film draws it in its linear beauty target, so a draw scene with a
   * medium must supply `optics`. `AutoMovieRenderScenePass.render` has no
   * linear target and refuses it.
   */
  medium?: IAutoMovieMedium | null;
}
