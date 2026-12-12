import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieMotionEntityPlan } from "./IAutoMovieMotionEntityPlan";
import type { IAutoMovieMotionLegged } from "./IAutoMovieMotionLegged";
import type { IAutoMovieMotionLeggedMoved } from "./IAutoMovieMotionLeggedMoved";
import type { IAutoMovieMotionVehicleDrive } from "./IAutoMovieMotionVehicleDrive";

/** One legged entity drawing one vehicle from a posed hitch. */
export namespace IAutoMovieMotionAnimalDraft {
  /** The tow's stock or authored vehicle and the animal's hitch site. */
  export type ICart<Link extends string> = Omit<
    IAutoMovieMotionVehicleDrive.ITowProps<Link>, "leader" | "start" | "end"
  >;

  /** The moving animal and the vehicle to follow its film clock. */
  export interface IProps<
    Gait extends string,
    Effector extends string,
    Animal extends string,
    Cart extends string,
  > {
    /** The legged subject, authored trajectory, gait data and ground. */
    animal: IAutoMovieMotionLegged.IMove<Gait, Effector, Animal, string>;

    /** The vehicle and the animal's named material hitch. */
    cart: ICart<Cart>;
  }

  /** Both plans on the same film clock. */
  export interface IPlans<
    Gait extends string,
    Effector extends string,
    Animal extends string,
    Cart extends string,
  > {
    /** The displayed animal and its footfall course. */
    animal: IAutoMovieMotionLeggedMoved<Gait, Effector, Animal>;

    /** The vehicle following the animal's actual posed hitch. */
    cart: IAutoMovieMotionEntityPlan<Cart>;
  }

  /** A realized pair, or findings with the prepared animal motion when available. */
  export type IResult<
    Gait extends string,
    Effector extends string,
    Animal extends string,
    Cart extends string,
  > = IAutoMovieResult<
    IPlans<Gait, Effector, Animal, Cart>,
    IAutoMovieMotionError | IAutoMovieMotionVehicleDrive.IError,
    (Pick<IPlans<Gait, Effector, Animal, Cart>, "animal"> & { cart: null }) | null
  >;
}
