import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieBuiltEnvironment,
  IAutoMovieConstraintValidation,
  IAutoMovieSubjectContribution,
} from "@automovie/interface";

import { validateBuiltEnvironment } from "../built-environment-validation/validateBuiltEnvironment";

import { builtConnectorOperationTestRuns } from "../test/engine/builtConnectorOperationTestRuns";
import { canonicalRectangularBuilding } from "../test/engine/canonicalRectangularBuilding";

import { lowerBuiltEnvironment } from "./lowerBuiltEnvironment";

void test("lowers every modelled element to a set piece at its world placement", (): void => {
  const environment: IAutoMovieBuiltEnvironment = builtConnectorOperationTestRuns();
  const result: ReturnType<typeof lowerBuiltEnvironment> = lowerBuiltEnvironment(environment);
  assert.equal(result.success, true);
  const lowered: IAutoMovieSubjectContribution = result.value;
  assert.deepEqual(
    lowered.set!.map(({ node, model, position }) => [node, model, position.x + 0, position.y + 0, position.z + 0]),
    [
      ["runs/shaft", "box", 0, 0, 0],
      ["runs/car", "box", 0, 0.5, 0],
      ["runs/counterweight", "box", 1.2, 6.5, 0],
      ["runs/band", "box", 6, 0, -6],
      ["runs/gate-drum", "box", 2, 0, 2],
      ["runs/gate-wing", "box", 2, 0, 2],
    ],
  );
  assert.equal(lowered.models, environment.models);
  assert.deepEqual(lowered.builtEnvironments, [environment]);
  assert.deepEqual(
    lowered.spaces!.map(({ id }): string => id),
    ["runs/whole", "runs/level-0", "runs/level-1", "runs/level-2", "runs/lobby", "runs/plant"],
  );
  assert.equal("instanceSets" in lowered, false);
});

void test("refuses an unresolved building space on its own", (): void => {
  const record: IAutoMovieBuiltEnvironment = canonicalRectangularBuilding();
  const missingSpace: IAutoMovieBuiltEnvironment = {
    ...record,
    buildings: [{ ...record.buildings[0]!, space: "ghost" }],
  };
  const missingSpaceResult: ReturnType<typeof lowerBuiltEnvironment> =
    lowerBuiltEnvironment(missingSpace);
  assert.equal(missingSpaceResult.success, false);
  assert.equal(missingSpaceResult.value, null);
  assert.deepEqual(
    missingSpaceResult.errors
      .filter(({ path }) => path === "$input.buildings[0].space")
      .map(({ domain, kind, path, value }) => ({ domain, kind, path, value })),
    [{
      domain: "constraint",
      kind: "type",
      path: "$input.buildings[0].space",
      value: "ghost",
    }],
  );
});

void test("keeps both building and walkable reference failures", (): void => {
  const record: IAutoMovieBuiltEnvironment = canonicalRectangularBuilding();
  const environment: IAutoMovieBuiltEnvironment = {
    ...record,
    buildings: [{ ...record.buildings[0]!, space: "ghost" }],
    walkable: [...record.walkable, "missing-floor"],
  };
  const admitted: IAutoMovieConstraintValidation = validateBuiltEnvironment({ environment });
  assert.equal(admitted.success, false);
  assert.ok(admitted.errors.some(({ path, value }) => path === "$input.buildings[0].space" && value === "ghost"));
  assert.ok(admitted.errors.some(({ path, value }) => path.startsWith("$input.walkable") && value === "missing-floor"));
  const refused: ReturnType<typeof lowerBuiltEnvironment> = lowerBuiltEnvironment(environment);
  assert.equal(refused.success, false);
  assert.equal(refused.value, null);
  assert.deepEqual(refused.errors, admitted.errors);
  assert.deepEqual(refused.warnings, admitted.warnings);
});
