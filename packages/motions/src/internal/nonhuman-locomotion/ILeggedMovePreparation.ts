import type { IAutoMovieMotionLeggedMoved } from "@automovie/interface";

import type { ILeggedRefusal } from "./ILeggedRefusal";

/** The native outcome of placing footfalls on an entity's rig. */
export type ILeggedMovePreparation<Gait extends string, Effector extends string, Link extends string> =
  | ({ success: true } & IAutoMovieMotionLeggedMoved<Gait, Effector, Link>)
  | ILeggedRefusal;
