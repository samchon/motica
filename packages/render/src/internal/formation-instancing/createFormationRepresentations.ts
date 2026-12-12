import type {
  IAutoMovieCompiledFormationLod,
  IAutoMovieConstraintError,
  IAutoMovieModel,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IAutoMovieRenderFormationCycle } from "../../scene/IAutoMovieRenderFormationCycle";
import { reportSceneRetirement } from "../scene-assembly/reportSceneRetirement";
import type { IBuildInstancedFormationProps } from "./IBuildInstancedFormationProps";
import type { IFormationTierRepresentation } from "./IFormationTierRepresentation";
import type { IInstancedModelRepresentation } from "./IInstancedModelRepresentation";
import { applyFormationCycleMaterial } from "./applyFormationCycleMaterial";
import { createFormationCycleShadowMaterials } from "./createFormationCycleShadowMaterials";
import { disposeFormationRepresentations } from "./disposeFormationRepresentations";
import { flattenInstancedModel } from "./flattenInstancedModel";

/**
 * Construct the tier resources and bind their declared repertoire once. A
 * rejected model or cue releases tiers already constructed before refusing;
 * chunk instances are created only after this boundary succeeds.
 */
export function createFormationRepresentations(
  input: IBuildInstancedFormationProps,
): IAutoMovieResult<Map<IAutoMovieCompiledFormationLod["tier"], IFormationTierRepresentation>, IAutoMovieConstraintError, null> {
  const representations: Map<
    "hero" | "near" | "far",
    IFormationTierRepresentation
  > = new Map<
    IAutoMovieCompiledFormationLod["tier"],
    IFormationTierRepresentation
  >();
  const errors: IAutoMovieConstraintError[] = [];
  try {
    for (const [index, lod] of input.formation.lod.entries()) {
      const model: IAutoMovieModel | undefined = input.models.get(
        lod.runtimeModel,
      );
      if (model === undefined) {
        errors.push({
          domain: "constraint", kind: "type", severity: "error",
          path: `$input.formation.lod[${index}].runtimeModel`, value: lod.runtimeModel,
          expected: "A declared runtime model for the formation tier",
          reason: `Formation "${input.formation.id}" LOD "${lod.tier}" references missing runtime model "${lod.runtimeModel}".`,
          fix: "Supply a runtime model for this tier or name a different supplied model.",
        });
        continue;
      }
      const flattened: ReturnType<typeof flattenInstancedModel> =
        flattenInstancedModel(
          model,
          `Formation "${input.formation.id}" LOD "${lod.tier}"`,
          {},
          `$input.formation.lod[${index}].runtimeModel.parts`,
        );
      if (!flattened.success) errors.push(...flattened.errors);
      if (flattened.value === null) continue;
      const representation: IInstancedModelRepresentation<IAutoMovieRenderFormationCycle | null> = flattened.value;
      const cycle: IAutoMovieRenderFormationCycle | null = representation.cycle;
      const tier: IFormationTierRepresentation = {
        ...representation,
        shadows: null,
      };
      representations.set(lod.tier, tier);
      if (cycle !== null)
        tier.shadows =
          createFormationCycleShadowMaterials(
            cycle,
            representation.materials,
          );
      if (cycle !== null)
        for (const material of new Set(tier.materials))
          applyFormationCycleMaterial(material, cycle);
    }
    const repertoire: Set<string> = new Set(
      [...representations.values()].flatMap(
        (tier: IFormationTierRepresentation): string[] =>
          tier.cycle === null ? [] : [...tier.cycle.takes.keys()],
      ),
    );
    if (errors.length === 0 && repertoire.size !== 0)
      for (const [index, cue] of (input.motions ?? []).entries())
        if (
          cue.formation === input.formation.id &&
          cue.gait !== undefined &&
          repertoire.has(cue.gait) === false
        )
          errors.push({
            domain: "constraint", kind: "coverage", severity: "error",
            path: `$input.motions[${index}].gait`, value: cue.gait,
            expected: "A gait in the formation's runtime repertoire",
            reason: `Formation "${input.formation.id}" cue "${cue.id}" calls for gait "${cue.gait}", which no runtime model of this unit declares.`,
            fix: "Use a gait declared by the formation's models.",
          });
  } catch (error) {
    reportSceneRetirement(
      [(): void => disposeFormationRepresentations(representations.values())],
      { error },
    );
    throw error;
  }
  if (errors.length === 0) return { success: true, value: representations };
  disposeFormationRepresentations(representations.values());
  return { success: false, value: null, errors };
}
