import type {
  IAutoMovieMotionHumanSkill,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import { motionHumanVariation } from "../../seeded-variation/motionHumanVariation";
import { resolve as humanSkillResolve } from "../../striking-timing/human-skill/resolve";
import { series as humanSkillSeries } from "../../striking-timing/human-skill/series";
import { requireMotionValue } from "./requireMotionValue";

/**
 * Build the variation source of one action instance from real seeded streams,
 * as a performance builds it: the skill resolved from one overall value and
 * each slot's series keyed by the seed, the subject and the action's id, with
 * the instance as the index. Every member has a default, so a test states only
 * the key it changes. The variation must be positive; the result is fresh and
 * nothing persists between calls.
 */
export function motionVariationSource(
  props: {
    seed?: string;
    subject?: string;
    action?: string;
    index?: number;
    skill?: number;
    variation?: number;
  } = {},
): IAutoMovieMotionHumanVariation.ISource {
  const skill: IAutoMovieMotionHumanSkill = humanSkillResolve(
    { type: "continuous", p: props.skill ?? 0 },
    props.seed ?? "film",
  );
  return requireMotionValue(motionHumanVariation(
    {
      skill,
      series: (channel: string) => ({
        random: humanSkillSeries(
          skill,
          props.subject ?? "a",
          props.action ?? "wave",
          channel,
        ),
        index: props.index ?? 0,
      }),
    },
    { variation: props.variation ?? 1 },
  ))!;
}
