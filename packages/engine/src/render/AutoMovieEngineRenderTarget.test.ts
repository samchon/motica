import assert from "node:assert/strict";
import type { IAutoMovieRenderFinding, IAutoMovieRenderInventory, IAutoMovieRenderReport } from "@automovie/interface";
import { describe, test } from "vitest";
import { BOX_TRIANGLES } from "../internal/test/engine/BOX_TRIANGLES";
import { evaluateRenderBudgetFixture } from "../internal/test/engine/evaluateRenderBudgetFixture";
import { measureRenderBudgetSubject } from "../internal/test/engine/measureRenderBudgetSubject";
import { renderBudgetSubjectFixture } from "../internal/test/engine/renderBudgetSubjectFixture";
import { renderBudgetTargetFixture } from "../internal/test/engine/renderBudgetTargetFixture";
import { renderReportBudgetFixture } from "../internal/test/engine/renderReportBudgetFixture";

/**
 * The staged triangles: five boxes and twelve instances, drawn twice. The scene
 * has no environment, so it draws no shadow map, and with no shadow caster the
 * outline pass draws the opaque geometry once more.
 */
const TRIANGLES: number = 2 * (5 + 12) * BOX_TRIANGLES;

/** A triangle limit the staged scene exceeds by four triangles. */
const TIGHT: number = TRIANGLES - 4;

/** The finding of a metric. */
function finding(
  report: IAutoMovieRenderReport,
  metric: IAutoMovieRenderFinding["metric"],
): IAutoMovieRenderFinding {
  return report.findings.find(
    (entry: IAutoMovieRenderFinding): boolean => entry.metric === metric,
  )!;
}

describe("AutoMovieEngineRenderTarget", (): void => {
  /**
   * `evaluateRenderBudget` sets a measured inventory against a budget's limits,
   * one finding for each metric.
   *
   * Scenarios, on the staged tower (five boxes and twelve instanced windows,
   * and a shadow-casting light in a scene with no environment, which draws no
   * shadow map, so the outline pass draws the opaque geometry again:
   * 2 x (5 + 12) x 12 = 408 triangles):
   *
   * 1. Under the generous review budget the report is "within", the triangle finding
   *    measures 408 against the limit 1000 with no excess, and the report carries
   *    the budget's tier.
   * 2. A triangle limit of 404 is "over" by 4, so the whole report is "over".
   * 3. With no budget the tier is "unbudgeted" and every finding has no limit.
   * 4. The same inputs give the same digest; a different limit another one.
   * 5. A negative limit and a contributor bound of zero are refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names within and over limits, unbudgeted reporting, stable and varied digests, and malformed limit and contributor requests.
   * @evidence contracts/development/testing.md#behavioral-verification Measures an authored render subject through the inventory fixture and passes it to the budget evaluator with two limits and an absent budget.
   * @evidence contracts/development/testing.md#independent-expectations Five boxes and twelve instances have twelve triangles each, drawn once by the beauty pass and once by the outline pass a scene with no shadow map draws: 408. Limits 1000 and 404 give zero and four excess, respectively.
   */
  test("evaluateRenderBudget sets a measured inventory against a budget's limits, one finding for each metric", (): void => {
    const inventory: IAutoMovieRenderInventory = measureRenderBudgetSubject(
      renderBudgetSubjectFixture(),
    );
    const budget = renderReportBudgetFixture();
    const target = renderBudgetTargetFixture();
    const within = evaluateRenderBudgetFixture(
      inventory,
      budget,
      target,
    );
    assert.ok(within.success);
    const triangles: IAutoMovieRenderFinding = finding(within.value, "triangles");
    assert.deepEqual([
        within.value.status,
        within.value.tier,
        triangles.measured,
        triangles.limit,
        triangles.excess,
      ], ["within", "review", TRIANGLES, 1000, 0], "within the generous budget");
    const over = evaluateRenderBudgetFixture(
      inventory,
      { ...budget, limits: { ...budget.limits, triangles: TIGHT } },
      target,
    );
    assert.ok(over.success);
    assert.deepEqual([
        over.value.status,
        finding(over.value, "triangles").status,
        finding(over.value, "triangles").excess,
      ], ["over", "over", 4], "over a tight triangle limit");
    const open = evaluateRenderBudgetFixture(
      inventory,
      null,
      target,
    );
    assert.ok(open.success);
    assert.ok(open.value.tier === "unbudgeted" &&
        open.value.findings.every(
          (entry: IAutoMovieRenderFinding): boolean => entry.limit === null,
        ), "no budget");
    const repeated = evaluateRenderBudgetFixture(inventory, budget, target);
    assert.ok(repeated.success);
    assert.equal(repeated.value.digest, within.value.digest);
    assert.notEqual(within.value.digest, over.value.digest);

    const refused = evaluateRenderBudgetFixture(
      inventory, { ...budget, limits: { triangles: -1 } }, target, 0,
    );
    assert.ok(!refused.success);
    assert.equal(refused.value, null);
    assert.deepEqual(refused.errors.map(({ path, value }) => [path, value]), [
      ["$input.maxContributors", 0],
      ["$input.budget.limits.triangles", -1],
    ]);
    assert.match(refused.errors[0]!.reason, /contributor bound/);
    assert.match(refused.errors[1]!.reason, /at or above zero/);
  });
});
