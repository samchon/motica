import type {
  IAutoMoviePlantingBudget,
  IAutoMoviePlantingChild,
  IAutoMoviePlantingStructure,
  IAutoMovieValidatePlantingDomain,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { plantingBudget } from "../planting-budget/plantingBudget";
import { PLANTING_MAX_BRANCHES } from "../planting-limits/PLANTING_MAX_BRANCHES";
import { PLANTING_MAX_CHILDREN } from "../planting-limits/PLANTING_MAX_CHILDREN";
import { PLANTING_MAX_LEAVES } from "../planting-limits/PLANTING_MAX_LEAVES";
import { PLANTING_MAX_LEVELS } from "../planting-limits/PLANTING_MAX_LEVELS";
import { validateSoftIdentity } from "../soft-body-validation/validateSoftIdentity";
import { validateSoftInteger } from "../soft-body-validation/validateSoftInteger";
import { validateSoftNumeric } from "../soft-body-validation/validateSoftNumeric";
import { validateSoftVector } from "../soft-body-validation/validateSoftVector";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { direction } from "./direction";

/**
 * Validate a typed planting recipe's scalar law, child identities, pruning
 * and emission budgets.
 */
export function validatePlantingDomain(
  props: IAutoMovieValidatePlantingDomain.IProps,
): IAutoMovieConstraintValidation {
  const { domain }: typeof props = props;
  const out: IAutoMovieViolationCollector = new AutoMovieEngineViolationCollector();
  const root: string = "$input";

  if (domain.version !== 1)
    out.push(
      "type",
      `${root}.version`,
      `planting schema version must be 1, but was ${String(domain.version)}`,
      domain.version,
    );
  if (domain.units !== "meter")
    out.push(
      "type",
      `${root}.units`,
      `planting units must be "meter", but was ${String(domain.units)}`,
      domain.units,
    );

  const seed: number = Math.trunc(domain.seed);
  if (seed !== domain.seed || Math.abs(seed) > Number.MAX_SAFE_INTEGER)
    out.push(
      "type",
      `${root}.seed`,
      "planting seed must be a safe integer",
      domain.seed,
    );

  const structure: IAutoMoviePlantingStructure = domain.structure;
  validateSoftInteger(
    out,
    `${root}.structure.levels`,
    "branching levels",
    structure.levels,
    1,
    PLANTING_MAX_LEVELS,
  );
  direction(out, `${root}.structure.axis`, "trunk axis", structure.axis);
  validateSoftNumeric(
    out,
    `${root}.structure.length`,
    "trunk length",
    structure.length,
    0,
    true,
    Infinity,
  );
  validateSoftNumeric(
    out,
    `${root}.structure.radius`,
    "trunk radius",
    structure.radius,
    0,
    true,
    Infinity,
  );
  validateSoftNumeric(
    out,
    `${root}.structure.lengthRatio`,
    "length ratio",
    structure.lengthRatio,
    0,
    true,
    1,
  );
  validateSoftNumeric(
    out,
    `${root}.structure.radiusRatio`,
    "radius ratio",
    structure.radiusRatio,
    0,
    true,
    1,
  );
  validateSoftNumeric(
    out,
    `${root}.structure.directionJitter`,
    "direction jitter",
    structure.directionJitter,
    0,
    false,
    1,
  );
  validateSoftNumeric(
    out,
    `${root}.structure.lengthJitter`,
    "length jitter",
    structure.lengthJitter,
    0,
    false,
    1,
  );
  validateSoftNumeric(
    out,
    `${root}.structure.gravitropism`,
    "gravitropism",
    structure.gravitropism,
    -1,
    false,
    1,
  );
  if (structure.children.length === 0)
    out.push(
      "type",
      `${root}.structure.children`,
      "a branching law must declare at least one child, or the recursion has nothing to do",
      structure.children.length,
    );
  if (structure.children.length > PLANTING_MAX_CHILDREN)
    out.push(
      "range",
      `${root}.structure.children`,
      `a branch may bear at most ${PLANTING_MAX_CHILDREN} children, but declared ${structure.children.length}`,
      structure.children.length,
      structure.children.length - PLANTING_MAX_CHILDREN,
    );
  const childIds: string[] = structure.children.map(
    (child: IAutoMoviePlantingChild): string => child.id,
  );
  structure.children.forEach(
    (child: IAutoMoviePlantingChild, index: number): void => {
      const path: string = `${root}.structure.children[${index}]`;
      validateSoftIdentity(
        out,
        path,
        "child",
        child.id,
        childIds.slice(0, index),
      );
      direction(out, `${path}.direction`, "child direction", child.direction);
      validateSoftNumeric(
        out,
        `${path}.offset`,
        "child offset",
        child.offset,
        0,
        false,
        1,
      );
    },
  );

  validateSoftNumeric(
    out,
    `${root}.growth.stage`,
    "growth stage",
    domain.growth.stage,
    0,
    false,
    1,
  );
  validateSoftNumeric(
    out,
    `${root}.growth.onset`,
    "growth onset",
    domain.growth.onset,
    0,
    false,
    1,
  );
  const spanned: number = domain.growth.onset * (structure.levels - 1);
  if (spanned >= 1)
    out.push(
      "range",
      `${root}.growth.onset`,
      `onset * (levels - 1) must stay below 1, or the deepest level could never emerge, but it is ${spanned}`,
      domain.growth.onset,
      spanned - 1,
    );

  if (domain.pruning.kind === "box") {
    validateSoftVector(out, `${root}.pruning.min`, domain.pruning.min);
    validateSoftVector(out, `${root}.pruning.max`, domain.pruning.max);
    for (const axis of ["x", "y", "z"] as const)
      if (domain.pruning.max[axis] <= domain.pruning.min[axis])
        out.push(
          "range",
          `${root}.pruning.max.${axis}`,
          `pruning box max ${axis} must be strictly above its min (${domain.pruning.min[axis]})`,
          domain.pruning.max[axis],
        );
  } else if (domain.pruning.kind === "sphere") {
    validateSoftVector(out, `${root}.pruning.center`, domain.pruning.center);
    validateSoftNumeric(
      out,
      `${root}.pruning.radius`,
      "pruning radius",
      domain.pruning.radius,
      0,
      true,
      Infinity,
    );
  }

  if (domain.foliage !== null) {
    validateSoftNumeric(
      out,
      `${root}.foliage.density`,
      "foliage density",
      domain.foliage.density,
      0,
      true,
      Infinity,
    );
    validateSoftInteger(
      out,
      `${root}.foliage.minLevel`,
      "foliage minimum level",
      domain.foliage.minLevel,
      0,
      PLANTING_MAX_LEVELS,
    );
    for (const axis of ["x", "y", "z"] as const)
      validateSoftNumeric(
        out,
        `${root}.foliage.size.${axis}`,
        `leaf size ${axis}`,
        domain.foliage.size[axis],
        0,
        true,
        Infinity,
      );
    validateSoftNumeric(
      out,
      `${root}.foliage.scaleJitter`,
      "leaf scale jitter",
      domain.foliage.scaleJitter,
      0,
      false,
      1,
    );
    validateSoftNumeric(
      out,
      `${root}.foliage.rollJitter`,
      "leaf roll jitter",
      domain.foliage.rollJitter,
      0,
      false,
      1,
    );
  }

  validateSoftInteger(
    out,
    `${root}.budget.maxBranches`,
    "branch cap",
    domain.budget.maxBranches,
    1,
    PLANTING_MAX_BRANCHES,
  );
  validateSoftInteger(
    out,
    `${root}.budget.maxLeaves`,
    "leaf cap",
    domain.budget.maxLeaves,
    0,
    PLANTING_MAX_LEAVES,
  );
  // Guarded by the level range above: the worst case is counted by walking the
  // levels, so an out-of-range depth is refused before anything walks it.
  if (
    structure.levels >= 1 &&
    structure.levels <= PLANTING_MAX_LEVELS &&
    Math.floor(structure.levels) === structure.levels
  ) {
    const budget: IAutoMoviePlantingBudget = plantingBudget({ domain });
    const branchCap: number = domain.budget.maxBranches;
    if (
      Math.floor(branchCap) === branchCap &&
      Math.abs(branchCap) <= Number.MAX_SAFE_INTEGER &&
      budget.worstCaseBranches > branchCap
    )
      out.push(
        "range",
        `${root}.budget.maxBranches`,
        `the declared branching law grows ${budget.worstCaseBranches} segments unpruned, which its own cap of ${domain.budget.maxBranches} refuses`,
        branchCap,
        budget.worstCaseBranches - branchCap,
      );
    // The leaf cap is refused here for the same reason the branch cap is: it is
    // enforced by throwing while blades are emitted, and a derivation that
    // throws inside a binding's own validation is a crash where a violation was
    // asked for. A recipe with no foliage rule bears nothing, so there is no
    // emission to bound and the cap is only its own range check's business.
    if (
      domain.foliage !== null &&
      budget.worstCaseLeaves > domain.budget.maxLeaves
    )
      out.push(
        "range",
        `${root}.budget.maxLeaves`,
        `the declared foliage rule bears ${budget.worstCaseLeaves} blades on an unpruned structure, which its own cap of ${domain.budget.maxLeaves} refuses`,
        domain.budget.maxLeaves,
        budget.worstCaseLeaves - domain.budget.maxLeaves,
      );
  }

  return out.toValidation();
}
