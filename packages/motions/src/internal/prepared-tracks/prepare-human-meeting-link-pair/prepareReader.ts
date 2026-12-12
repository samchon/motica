import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import {
  prepareAssembleHumanPosture,
} from "../../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareHumanBeneathObservation } from "../../reference-frames/prepareHumanBeneathObservation";
import { readAdmittedHumanPosture } from "../../reference-frames/readAdmittedHumanPosture";

interface ILeaderReader extends IAutoMovieMotionHumanPerformerReader {
  observe(film: number): ReturnType<ReturnType<typeof prepareHumanBeneathObservation>>;
  prepareObservedBones(requested: readonly AutoMovieHumanoidBone[]): (film: number) =>
    IAutoMovieResult<IAutoMovieResolvedBones, IAutoMovieMotionError, null>;
}

/** Read the paired leader's actual authored tracks while fitting the follower. */
export function prepareReader(
  context: IAutoMovieMotionHumanActionContext,
  part: IAutoMovieMotionHumanPreparedPart,
  end: number,
): ILeaderReader {
  const placed: IAutoMovieMotionHumanActionContext = { ...context, beneath: [part] };
  const checked: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(placed, end);
  const read: ReturnType<typeof readAdmittedHumanPosture> = readAdmittedHumanPosture(checked);
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> = prepareAssembleHumanPosture(context.body);
  function observe(film: number): ReturnType<typeof checked> {
    return checked(film - context.offset);
  }
  function posture(film: number): IAutoMovieMotionHumanPosture {
    return read(film - context.offset);
  }
  return {
    body: context.body,
    posture,
    observe,
    prepareObservedBones(requested: readonly AutoMovieHumanoidBone[]): ReturnType<ILeaderReader["prepareObservedBones"]> {
      const bones: ReturnType<typeof preparePoseBones> = preparePoseBones(context.body, requested);
      return (film: number): IAutoMovieResult<IAutoMovieResolvedBones, IAutoMovieMotionError, null> => {
        const sampled: ReturnType<typeof observe> = observe(film);
        return sampled.success ? { ...sampled, value: bones(assemble(sampled.value).pose) } : sampled;
      };
    },
    root(film: number): IAutoMovieMotionHumanActionContext.IRoot {
      const { root, yaw } = posture(film);
      return { position: root, yaw };
    },
    prepareBones(requested?: readonly AutoMovieHumanoidBone[]): (film: number) => IAutoMovieResolvedBones {
      const bones = preparePoseBones(context.body, requested);
      return (film: number): IAutoMovieResolvedBones =>
        bones(assemble(posture(film)).pose);
    },
  };
}
