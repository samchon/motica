import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanReach,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanGloveMaterialKey } from "../IHumanGloveMaterialKey";
import type { IHumanGloveProbe } from "../IHumanGloveProbe";

export interface IProps {
  readonly offset: number;
  /** The clear second whose cloth vertices define the cavities. */
  readonly clear: number;
  stalls: IAutoMovieMotionHumanReach.IThreadGloveStalls;
  side: AutoMovieHumanSide;
  body: IAutoMovieMotionHumanBody;
  indices: readonly number[];
  clearance: readonly IAutoMovieVector3[];
  samples: readonly IHumanGloveMaterialKey[];
  probes: readonly IHumanGloveProbe[];

  /**
   * Every probe bone's displayed frame at one posture, by slot, composed once
   * down each chain as ozz-animation's `LocalToModelJob::Run` consumes a
   * parent's frame within one pose (744eb9d,
   * src/animation/runtime/local_to_model_job.cc, MIT).
   */
  place: (posture: IAutoMovieMotionHumanPosture) => IAutoMovieRigidTransform[];
  palm: IAutoMovieVector3;
  axis: IAutoMovieVector3;
}
