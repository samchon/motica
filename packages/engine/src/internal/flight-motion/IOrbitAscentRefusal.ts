import type { AutoMovieEngineMotionOrbit } from "../../motion/AutoMovieEngineMotionOrbit";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";

export type IOrbitAscentRefusal =
  IKernelRefusal<AutoMovieEngineMotionOrbit.RefusalKind>;
