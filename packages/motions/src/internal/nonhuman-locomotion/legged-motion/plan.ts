import type {
  IAutoMovieMotionLegged,
} from "@automovie/interface";
import type { ILeggedRefusal } from "../ILeggedRefusal";
import type { ILeggedPlanAdmitted } from "../ILeggedPlanAdmitted";

import { prepareLeggedTableReading } from "../leggedTable-operations/prepareLeggedTableReading";
import { planFootfalls } from "./planFootfalls";

/** Plan the footfalls of a legged entity along a trajectory. */
export function plan<Gait extends string, Effector extends string>(
  props: IAutoMovieMotionLegged.IProps<Gait, Effector, string>,
):
  | ILeggedPlanAdmitted<Gait, Effector>
  | ILeggedRefusal {
  return planFootfalls(props, prepareLeggedTableReading(props));
}
