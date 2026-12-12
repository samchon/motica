import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionClock,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { SprintStartFlexedBone } from "./SprintStartFlexedBone";
import type { ISprintSetFit } from "./ISprintSetFit";

/** The clock and placement readers for the sprint set primitives. */
export interface ISprintStartPrimitives {
  /**
   * The `clock` `athletics.plan` prepared.
   */
  clock: IAutoMovieMotionClock;

  /**
   * The `into` `athletics.plan` prepared.
   */
  into: (t: number) => number;

  /**
   * The `drive` `athletics.plan` prepared.
   */
  drive: (t: number) => number;

  /**
   * The `pitchDelta` `athletics.plan` prepared.
   */
  pitchDelta: number;

  /**
   * The `target` `athletics.plan` prepared.
   */
  target: ISprintSetFit;

  /**
   * The `flexed` `athletics.plan` prepared, by trunk joint.
   */
  flexed: Readonly<
    Record<
      SprintStartFlexedBone,
      (
        joints: IAutoMovieMotionHumanPosture["joints"],
        ratio: number,
      ) => readonly [number, number, number]
    >
  >;

  /**
   * The `hipsAt` `athletics.plan` prepared.
   */
  hipsAt: ReturnType<typeof AutoMovieEngineVector3.prepareLerp>;

  /**
   * The `push` `athletics.plan` prepared: the hips' travel over the drive,
   * already sized by the manner's extent.
   */
  push: IAutoMovieVector3;

  /**
   * The manner's extent, the factor on the drive's excursions off the set
   * (the trunk's rise as well as the hips' push).
   */
  extent: number;

  /**
   * The `hipsRest` `athletics.plan` prepared.
   */
  hipsRest: IAutoMovieVector3;
}
