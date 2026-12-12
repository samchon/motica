import type {
  IAutoMovieCompilePracticalLightMotion,
  IAutoMovieFlameCue,
  IAutoMoviePracticalLightBinding,
  IAutoMovieSceneNode,
} from "@automovie/interface";

/** A practical light binding admitted against the staged scene. */
export interface IPracticalLightPlan {
  success: true;

  /** The binding's index in the shot's practical lights. */
  index: number;

  /** The binding. */
  binding: IAutoMoviePracticalLightBinding;

  /** Binding path, `$input.practicalLights[<index>]`. */
  path: string;

  /** The light compile input without its prop and object clips. */
  input: Omit<IAutoMovieCompilePracticalLightMotion, "prop" | "objectMotions">;

  /** The staged prop the emitter rides. */
  prop: IAutoMovieSceneNode;

  /** Admitted cue whose area drives this practical light when present. */
  flame?: IAutoMovieFlameCue;
}
