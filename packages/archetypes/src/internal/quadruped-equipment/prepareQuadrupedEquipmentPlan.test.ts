import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieArchetypeError } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { isArchetypeError } from "../seeded-parameters/isArchetypeError";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedEquipment } from "../../animals/AutoMovieArchetypeQuadrupedEquipment";
import { DOG_RECIPE_UNITS } from "../quadruped-anatomy/DOG_RECIPE_UNITS";
import type { IQuadrupedEquipmentPlan } from "./IQuadrupedEquipmentPlan";
import { prepareQuadrupedEquipmentPlan } from "./prepareQuadrupedEquipmentPlan";

const HOOK: AutoMovieArchetypeQuadrupedEquipment.IHook = {
  radius: 0.01,
  opening: 0.06,
  depth: 0.08,
};

function builder(): AutoMovieArchetypeBuilder<
  AutoMovieArchetypeQuadrupedEquipment.Affordance,
  AutoMovieArchetypeQuadrupedBody.Dimension
> {
  return new AutoMovieArchetypeBuilder({
    material: "wood",
    name: "equipment",
    draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeQuadrupedBody.Dimension>(
      "equipment",
      DOG_RECIPE_UNITS,
      undefined,
    ),
  });
}

function assertRefused(plan: IQuadrupedEquipmentPlan, axis: string): void {
  const error: IAutoMovieArchetypeError | undefined = plan.findings.at(-1);
  assert.ok(
    isArchetypeError(error) &&
    error.archetype === "ox" &&
    error.axis === axis &&
    error.feasible === null,
  );
}

describe("prepareQuadrupedEquipmentPlan", (): void => {
  test("plans a U hook as a base bar, two uprights and a bearing contact on the base's top", (): void => {
    const plan: IQuadrupedEquipmentPlan = prepareQuadrupedEquipmentPlan("ox");
    plan.hook("yoke-hook", "hitch", { x: 0, y: 1, z: 0.5 }, HOOK, "#000000");
    const b = builder();
    plan.box("yoke-pad", { x: 0.1, y: 0.1, z: 0.1 }, { x: 0, y: 0, z: 0 }, "#111111");
    plan.emit(b);
    const model = b.build(10);
    assert.deepEqual(
      model.parts.map((part: { id: string }): string => part.id),
      ["yoke-hook-base", "yoke-hook-upright--1", "yoke-hook-upright-1", "yoke-pad"],
    );
    const hitch: IAutoMovieAffordance = model.affordance("hitch");
    assert.equal(hitch.kind, "hook");
    assert.deepEqual(hitch.frame.translation, { x: 0, y: 1.01, z: 0.5 });
  });

  test("emits the same plan into independent builders", (): void => {
    const plan: IQuadrupedEquipmentPlan = prepareQuadrupedEquipmentPlan("ox");
    plan.hook("h", "hitch", { x: 0, y: 1, z: 0 }, HOOK, "#000000");
    const first = builder();
    const second = builder();
    plan.emit(first);
    plan.emit(second);
    const a = first.build(1);
    const b = second.build(1);
    assert.deepEqual(a.affordances, b.affordances);
    assert.equal(a.parts.length, 3);
    assert.equal(b.parts.length, 3);
  });

  test("refuses nonpositive lengths, negative clearance and lengths above their fit", (): void => {
    const plan: IQuadrupedEquipmentPlan = prepareQuadrupedEquipmentPlan("ox");
    assert.equal(plan.positive("yoke.width", 0), false);
    assertRefused(plan, "yoke.width");
    assert.equal(plan.nonnegative("yoke.clearance", 0), true);
    assert.equal(plan.nonnegative("yoke.clearance", -1e-9), false);
    assertRefused(plan, "yoke.clearance");
    assert.equal(plan.atMost("yoke.width", 0.5, 0.5), true);
    assert.equal(plan.atMost("yoke.width", 0.5000001, 0.5), false);
    assertRefused(plan, "yoke.width");
    assert.equal(plan.atMost("yoke.width", 0, 0), false);
    assertRefused(plan, "yoke.width");
    plan.admitHook("pack.hook", { ...HOOK, depth: 0 });
    assertRefused(plan, "pack.hook.depth");
    assert.equal(plan.rod("bar", 0.01, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, "#000000"), false);
    assertRefused(plan, "bar.length");
  });

  test("refuses a hook whose top overflows above its bearing", (): void => {
    const plan: IQuadrupedEquipmentPlan = prepareQuadrupedEquipmentPlan("ox");
    assert.equal(
        plan.hook(
          "h",
          "leftLoad",
          { x: 0, y: Number.MAX_VALUE, z: 0 },
          { ...HOOK, depth: Number.MAX_VALUE },
          "#000000",
        ),
      false,
    );
    assertRefused(plan, "pack.hook.depth");
    assert.equal(
        plan.hook(
          "h",
          "hitch",
          { x: 0, y: Number.MAX_VALUE, z: 0 },
          { ...HOOK, depth: Number.MAX_VALUE },
          "#000000",
        ),
      false,
    );
    assertRefused(plan, "yoke.hook.depth");
  });

  test("admits each bar and pad against the copied body spheres", (): void => {
    const centre = { x: 0, y: 0.5, z: 0 };
    const plan: IQuadrupedEquipmentPlan = prepareQuadrupedEquipmentPlan("ox", [
      { id: "hump", radius: 0.2, centre },
    ]);
    centre.y = 100;
    // The bar passes 0.5 below the hump's centre: a 0.3 - 0.01 gap.
    assert.equal(plan.rod("bar", 0.01, { x: -1, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, "#000000", 0.28), true);
    assert.equal(plan.rod("bar2", 0.01, { x: -1, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, "#000000", 0.3), false);
    assertRefused(plan, "equipment.bar2");
    assert.equal(plan.box("pad", { x: 0.2, y: 0.2, z: 0.2 }, { x: 0, y: 0.5, z: 0 }, "#000000"), false);
    assertRefused(plan, "equipment.pad");
  });

  test("admits the bridge inputs before lifting it over a met sphere", (): void => {
    const plan: IQuadrupedEquipmentPlan = prepareQuadrupedEquipmentPlan("ox", [
      { id: "hump", radius: 0.2, centre: { x: 0, y: 1, z: 0 } },
    ]);
    const raised: number | null = plan.bridgeHeight(0.5, 0.3, 0, 0.01, 0);
    assert.ok(raised !== null && raised > 1.21);
    assert.equal(plan.bridgeHeight(0.5, 0.3, 5, 0.01, 0), 0.5);
    assert.equal(plan.bridgeHeight(0, 0.3, 0, 0.01, 0), null);
    assertRefused(plan, "pack.bridge.height");
    assert.equal(plan.bridgeHeight(0.5, 0, 0, 0.01, 0), null);
    assertRefused(plan, "pack.bridge.halfSpan");
    assert.equal(plan.bridgeHeight(0.5, 0.3, 0, 0, 0), null);
    assertRefused(plan, "pack.bridge.radius");
    assert.equal(plan.bridgeHeight(0.5, 0.3, 0, 0.01, -1), null);
    assertRefused(plan, "pack.clearance");
  });
});
