import type {
  IAutoMovieFormationBlock,
  IAutoMovieFormationDesign,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieMotionHumanFormation,
  IAutoMovieMotionHumanPopulation,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { count as humanFormationCount } from "../human-formation/count";
import { create as prepareFormation } from "../human-formation/create";
import type { IDesignOrigin } from "./IDesignOrigin";
import type { IDesignResult } from "./IDesignResult";

/**
 * An ensemble's formation as one formation design: its blocks as the design's
 * blocks (`IAutoMovieFormationBlock`), its frame at a film second as the
 * design's anchor and facing turned about (the engine lays a layout's depth
 * ahead, the formation behind), and every member that is performed as a hero
 * override, so the population layer draws the others.
 *
 * @param ensemble The ensemble, standing in a formation.
 * @param props The design's id and model group, and the film second its frame
 * is read at.
 * @returns The design, or a finding when the ensemble has no formation or no population
 * member.
 */
export function design(
  ensemble: IAutoMovieMotionHumanEnsemble.IEnsemble,
  props: IAutoMovieMotionHumanPopulation.IDesignProps,
): IAutoMovieResult<IAutoMovieFormationDesign, IAutoMovieMotionError, IAutoMovieFormationDesign | null> {
  const formation: IAutoMovieMotionHumanFormation | undefined =
    ensemble.input.formation;
  const population: number = ensemble.members.filter(
    (m: IAutoMovieMotionHumanEnsemble.IMember): boolean =>
      m.detail === "population",
  ).length;
  if (formation === undefined || population === 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: `${ensemble.input.id}.detail`,
      value: population,
      reason:
        formation === undefined
          ? "a population is laid by the ensemble's formation, and it has none"
          : "the ensemble has no population member",
      fix: "give the ensemble a formation and declare its background members `population`",
    });
  const prepared: ReturnType<typeof prepareFormation> = prepareFormation(formation);
  const time: number = props.time ?? 0;
  if (!prepared.success && (prepared.value === null || prepared.value.end === null || time > prepared.value.end))
    return { ...prepared, value: null };
  const origin: IDesignOrigin = prepared.value!.frame(time);
  const value: IAutoMovieFormationDesign = {
    id: props.id,
    model: props.model,
    count: humanFormationCount(formation),
    layout: formation.blocks[0]!.layout,
    blocks: formation.blocks.map(
      (
        block: IAutoMovieMotionHumanFormation.IBlock,
      ): IAutoMovieFormationBlock => ({
        layout: block.layout,
        count: block.count,
        ...(block.offset === undefined ? {} : { offset: block.offset }),
        ...(block.facing === undefined ? {} : { facing: block.facing }),
        seed: block.seed ?? 0,
      }),
    ),
    anchor: origin.at,
    facingDeg: origin.heading + 180,
    seed: formation.blocks[0]!.seed ?? 0,
    capabilities: [],
    heroOverrides: ensemble.members
      .filter(
        (m: IAutoMovieMotionHumanEnsemble.IMember): boolean =>
          m.detail !== "population",
      )
      .map(
        (m: IAutoMovieMotionHumanEnsemble.IMember): IDesignResult => ({
          slot: m.index,
          actor: m.subject,
        }),
      ),
  };
  return { ...prepared, value };
}
