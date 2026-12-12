import type {
  IAutoMovieFont,
  IAutoMovieSurfaceGraphic,
  IAutoMovieSurfaceGraphicLayerFeed,
} from "@automovie/interface";
import type * as THREE from "three";

import type { ISurfaceGraphicResource } from "./ISurfaceGraphicResource";
import type { ISurfaceOutlinePoint } from "./ISurfaceOutlinePoint";

/** What one surface graphic key is built from and where its meshes go. */
export interface IBuildSurfaceGraphicKeyProps {
  /**
   * The key's graphic.
   */
  graphic: IAutoMovieSurfaceGraphic;

  /** Source address of the authored graphic. */
  path: string;

  /**
   * Face width along the frame's `+X`, metres.
   */
  width: number;

  /**
   * Face depth along the frame's `Z`, metres.
   */
  depth: number;

  /**
   * The surface's outline in the frame's XZ plane, metres; absent, the whole
   * face rectangle.
   */
  outline?: readonly ISurfaceOutlinePoint[];

  /**
   * The decoded texture for an image layer's asset.
   */
  image: (asset: string) => THREE.Texture;

  /**
   * The decoded font for a text layer's explicit font id.
   */
  font: (id: string) => IAutoMovieFont | undefined;

  /**
   * The colour texture of a feed layer's own render target.
   */
  feed: (layer: IAutoMovieSurfaceGraphicLayerFeed) => THREE.Texture;

  /**
   * Receives each feed layer's mesh, in layer order.
   */
  feeds?: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[];

  /**
   * Receives every geometry, material and system-font texture made.
   */
  owned: ISurfaceGraphicResource[];
}
