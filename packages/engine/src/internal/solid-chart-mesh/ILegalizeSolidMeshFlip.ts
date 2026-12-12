import type { IAutoMovieSolidMeshPlan } from "@automovie/interface";

/** Two incident triangles after choosing the alternative diagonal. */
export interface ILegalizeSolidMeshFlip {
  first: IAutoMovieSolidMeshPlan.ITriangle;
  second: IAutoMovieSolidMeshPlan.ITriangle;
}
