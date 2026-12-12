import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieAssessRenderBudgetProps,
  IAutoMovieRenderBudgetAssessment,
  IAutoMovieRenderTargetSettings,
  IAutoMovieScene,
} from "@automovie/interface";

import { createCompiledShotSourceFixture } from "../test/render/createCompiledShotSourceFixture";
import { AutoMovieRenderBudgetPreflight } from "../../renderBudgetPreflight/AutoMovieRenderBudgetPreflight";
import { assessRenderBudget } from "./assessRenderBudget";

const SETTINGS: IAutoMovieRenderTargetSettings = {
  width: 640,
  height: 360,
  pixelRatio: 1,
  shadows: false,
  shadowType: "none",
  toneMapping: "neutral",
  exposure: 1,
};

function props(extra: Partial<IAutoMovieAssessRenderBudgetProps> = {}): IAutoMovieAssessRenderBudgetProps {
  return {
    compiled: createCompiledShotSourceFixture(),
    shot: "shot:fixture",
    budget: { version: 1, tier: "final", limits: { drawCalls: 0, lights: 0 } },
    renderer: { api: "webgl2", vendor: "fixture", device: "fixture" },
    settings: SETTINGS,
    assets: [],
    ...extra,
  };
}

describe("assessRenderBudget", (): void => {
  function assessment(input: IAutoMovieAssessRenderBudgetProps): IAutoMovieRenderBudgetAssessment {
    const result = assessRenderBudget(input);
    assert.ok(result.success, JSON.stringify(result));
    return result.value;
  }

  test("answers not-run with nothing measured when the host reported no graphics identity", (): void => {
    const measured: IAutoMovieRenderBudgetAssessment = assessment(props({ renderer: null }));
    assert.deepEqual(
      [measured.shot, measured.status, measured.report, measured.inventory, measured.mask, measured.target],
      ["shot:fixture", "not-run", null, null, null, null],
    );
    assert.match(measured.reason ?? "", /no graphics identity/);
  });

  test("measures the shot, seals the target it was measured for and carries the report's verdict", (): void => {
    const measured: IAutoMovieRenderBudgetAssessment = assessment(props());
    assert.ok(measured.report !== null && measured.target !== null && measured.inventory !== null);
    assert.equal(measured.reason, null);
    assert.equal(measured.status, measured.report.status);
    // An empty scene draws nothing, so it is within a zero draw-call limit.
    assert.equal(measured.status, "within");
    assert.equal(measured.report.target, measured.target);
    assert.equal(measured.report.tier, "final");
    assert.deepEqual(measured.target.renderer, { api: "webgl2", vendor: "fixture", device: "fixture" });
    assert.equal(measured.target.settings.width, 640);
    assert.equal(typeof measured.target.textureDigest, "string");
    assert.equal(measured.inventory.totals.drawCalls, 0);
  });

  test("seals the same target and report for the same inputs", (): void => {
    const first: IAutoMovieRenderBudgetAssessment = assessment(props());
    const second: IAutoMovieRenderBudgetAssessment = assessment(props());
    assert.equal(first.target?.digest, second.target?.digest);
    assert.equal(first.report?.digest, second.report?.digest);
    const resized: IAutoMovieRenderBudgetAssessment = assessment(props({ settings: { ...SETTINGS, width: 1280 } }));
    assert.notEqual(resized.target?.digest, first.target?.digest);
  });

  test("preserves the measured subject when an authored budget limit is refused", (): void => {
    const result = AutoMovieRenderBudgetPreflight.assessBudget(props({
      budget: { version: 1, tier: "final", limits: { drawCalls: -1 } },
    }));
    assert.ok(!result.success);
    assert.deepEqual(result.errors.map(({ path, value }) => [path, value]), [
      ["$input.budget.limits.drawCalls", -1],
    ]);
    assert.equal(result.value.status, "not-run");
    assert.equal(result.value.report, null);
    assert.equal(result.value.reason, result.errors[0]!.reason);
    assert.equal(result.value.inventory?.totals.drawCalls, 0);
    assert.equal(result.value.target?.renderer.device, "fixture");
    assert.ok(result.value.mask);
  });

  test("keeps a refused semantic mask attached to its unmeasured shot", (): void => {
    const input: IAutoMovieAssessRenderBudgetProps = props();
    const node: IAutoMovieScene["nodes"][number] = {
      id: "fixture",
      model: "fixture",
      transform: {
        translation: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
      motion: null,
      pose: null,
    };
    input.compiled.scene.nodes = [node, { ...node }];
    const result = AutoMovieRenderBudgetPreflight.assessBudget(input);
    assert.ok(!result.success);
    const finding = result.errors[0];
    assert.ok(finding?.kind === "duplicate-identity");
    assert.equal(finding.semanticId, "node:fixture");
    assert.deepEqual(result.value, {
      shot: input.shot,
      status: "not-run",
      reason: finding.reason,
      report: null,
      inventory: null,
      mask: null,
      target: null,
    });
  });

  test("names the shot and keeps the engine's error as the cause when measurement fails", (): void => {
    assert.throws(
      () => assessRenderBudget(props({ shot: "s:bad", settings: { ...SETTINGS, width: 0 } })),
      (error: unknown): boolean => {
        assert.ok(error instanceof Error);
        assert.match(error.message, /^render budget preflight could not measure shot "s:bad": /);
        assert.ok(error.cause instanceof Error);
        assert.ok(error.message.endsWith(String(error.cause)));
        return true;
      },
    );
  });

  test("retains independent inventory when two supplied compositor records contradict", (): void => {
    const result: ReturnType<typeof assessRenderBudget> = assessRenderBudget(props({
      textureResidency: {
        owner: "shot:fixture",
        residents: [],
        dfgRetained: false,
        pmremRetained: null,
        displayCompositors: [
          { owner: "ambiguous", width: 320, height: 180 },
          { owner: "ambiguous", width: 640, height: 360 },
          { owner: "other", width: 2, height: 3 },
        ],
      },
    }));
    assert.equal(result.success, false);
    assert.equal(result.errors[0]?.path, "$input.residency.displayCompositors[1].owner");
    assert.equal(result.value.target, null);
    assert.equal(result.value.report, null);
    assert.equal(result.value.status, "not-run");
    const inventory: IAutoMovieRenderBudgetAssessment["inventory"] = result.value.inventory;
    assert.ok(inventory !== null);
    assert.equal(inventory.totals.textureBytes, null);
    assert.equal(inventory.totals.drawCalls, 0);
    assert.deepEqual(inventory.textures
      .filter(({ variant }) => variant.startsWith("display-compositor:other:"))
      .map(({ bytes }) => bytes), [24, 24, 24]);
  });
});
