import type {
  AutoMovieEngineMotionCrowd,
  AutoMovieEngineMotionFlight,
  AutoMovieEngineMotionPath,
  AutoMovieEngineMotionTraffic,
} from "@automovie/engine";
import type { IAutoMovieMotionTrajectory, IAutoMovieVector3 } from "@automovie/interface";
import type { AutoMovieMotionRail } from "@automovie/motions";

type Flock = Omit<AutoMovieEngineMotionCrowd.IFlock, "goal" | "obstacles">;

/** A public group law and the subjects that play its plans in input order. */
export type IPlaygroundEntityGroupLaw = {
  [Name in keyof IInputs]: IGroupLaw<Name>;
}[keyof IInputs];

interface IInputs {
  "AutoMovieMotionFlock.plan": Flock & IFlockGoal;
  "AutoMovieMotionFlock.birds": Omit<Flock, "start" | "end"> & IBirdFlockGuide;
  "AutoMovieMotionFlock.school": Omit<Flock, "floor" | "ceiling"> & IFishSchoolWaterline;
  "AutoMovieMotionFlock.swarm": Omit<Flock, "orientation">;
  "AutoMovieMotionRail.train": ITrain;
  "AutoMovieMotionTraffic.street": Omit<AutoMovieEngineMotionTraffic.IProps, "lanes" | "signals"> & ITrafficLanes;
  "AutoMovieMotionVehicle.tow": ITowTrajectory;
}

interface IGroupLaw<Name extends keyof IInputs> {
  name: Name;
  subjects: string[];
  params: IInputs[Name];
}

interface IFlockGoal {
  goal?: IAutoMovieVector3;
}

interface IBirdFlockGuide {
  guide: AutoMovieEngineMotionFlight.IProps;
}

interface IFishSchoolWaterline {
  bottom: number;
  surface: number;
}

interface ITrainCar {
  length: number;
  gap?: number;
}

interface ITrain {
  path: AutoMovieEngineMotionPath.IProps;
  run: AutoMovieMotionRail.ITrip["run"];
  cars: readonly ITrainCar[];
}

interface ITrafficLane {
  trajectory: IAutoMovieMotionTrajectory.ITrajectory;
}

interface ITrafficLanes {
  lanes: readonly (Omit<AutoMovieEngineMotionTraffic.ILane, "path"> & ITrafficLane)[];
}

interface ITowTrajectory {
  trajectory: IAutoMovieMotionTrajectory.ITrajectory;
}
