import { Material } from "three";

/**
 * One drawn index range of a mesh and the material it is drawn with.
 */
export interface IDrawnMaterialRange {
  /**
   * First index or vertex, inclusive.
   */
  start: number;

  /**
   * Last index or vertex, exclusive.
   */
  end: number;

  /**
   * Material Three binds for the range.
   */
  material: Material;
}
