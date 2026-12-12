import type {
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieMotionHumanFormation,
} from "@automovie/interface";

import { HUMAN_ATTRIBUTE_EFFECT_READERS } from "../HUMAN_ATTRIBUTE_EFFECT_READERS";
import { stream as humanAttributeStream } from "../human-attribute/stream";
import { DRESS as HUMAN_ENSEMBLE_DRESS } from "./DRESS";

/**
 * A member's station in a formation, for the walk family's `station`: its
 * slot, and its slow dress deviation, whose bound is `DRESS` scaled by its
 * discipline (`HUMAN_ATTRIBUTE_EFFECTS.discipline.dress`, the neutral 0.5
 * when absent) and whose draws are the member's own.
 *
 * @param ensemble The ensemble.
 * @param member The member.
 * @param formation The formation it keeps.
 * @param end The film second the station ends; the frame's rest when
 * absent.
 * @returns The station.
 */
export function station(
  ensemble: IAutoMovieMotionHumanEnsemble.IEnsemble,
  member: IAutoMovieMotionHumanEnsemble.IMember,
  formation: IAutoMovieMotionHumanFormation,
  end?: number,
): IAutoMovieMotionHumanFormation.IStation {
  return {
    formation,
    slot: member.index,
    ...(end === undefined ? {} : { end }),
    dress: {
      bound:
        HUMAN_ENSEMBLE_DRESS *
        HUMAN_ATTRIBUTE_EFFECT_READERS.dress(
          member.attributes.discipline,
          0.5,
        ),
      seed: humanAttributeStream(
        ensemble.input.seed,
        ensemble.input.id,
        member.index,
        "dress",
      ).seed,
    },
  };
}
