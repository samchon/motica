import type {
  IAutoMovieHumanOralAnatomy,
  IAutoMovieHumanPreparedSkin,
} from "@automovie/interface";
import type { IAutoMovieRenderModelInstance } from "@automovie/render";
import type * as THREE from "three";

/** A prepared subject and the mouth used to construct its skin. */
export interface IHumanVisemeScene {
  person: string;
  prepared: IAutoMovieHumanPreparedSkin;
  mouth: IAutoMovieHumanOralAnatomy;
  instance: IAutoMovieRenderModelInstance;
  root: THREE.Group;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  raster: number;
  dispose: () => void;
}
