import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { AutoMovieArchetypeQuadrupedLead } from "../../animals/AutoMovieArchetypeQuadrupedLead";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { DOG_RECIPE_MODELS } from "../quadruped-anatomy/DOG_RECIPE_MODELS";
import { DOG_RECIPE_UNITS } from "../quadruped-anatomy/DOG_RECIPE_UNITS";
import { buildDogBody } from "../quadruped-anatomy/buildDogBody";
import { rigQuadrupedBodyArchetype } from "../quadruped-anatomy/rigQuadrupedBodyArchetype";
import type { IQuadrupedLeadPlan } from "./IQuadrupedLeadPlan";
import { prepareQuadrupedLeadPlan } from "./prepareQuadrupedLeadPlan";

const RIG: Parameters<typeof prepareQuadrupedLeadPlan>[0] = {
  neck: { x: 0, y: 1, z: 0.4 },
  poll: { x: 0, y: 1.6, z: 1.2 },
  neckRadius: 0.12,
};

const TACK: AutoMovieArchetypeQuadrupedLead.IParams = {
  width: 0.05,
  thickness: 0.006,
  leadLength: 1.5,
  leadRadius: 0.007,
};

function refusal(
  result: ReturnType<typeof prepareQuadrupedLeadPlan>,
  axis: string,
): IAutoMovieArchetypeError {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  const issue: IAutoMovieArchetypeError = result.errors[0]!;
  assert.equal(issue.domain, "archetype");
  assert.equal(issue.archetype, "dog");
  assert.equal(issue.axis, axis);
  assert.equal(issue.kind, "parameter");
  return issue;
}

describe("prepareQuadrupedLeadPlan", (): void => {
  test("centres the collar on the neck's midpoint along its axis, as wide as authored", (): void => {
    const plan: IQuadrupedLeadPlan = requireArchetypeFixture(prepareQuadrupedLeadPlan(RIG, TACK, "dog"));
    // The neck runs (0, 0.6, 0.8), length 1; its midpoint is (0, 1.3, 0.8).
    function near(a: number, b: number): boolean {
      return Math.abs(a - b) <= 1e-15;
    }
    assert.ok(near(plan.from.y, 1.3 - 0.015) && near(plan.from.z, 0.8 - 0.02));
    assert.ok(near(plan.to.y, 1.3 + 0.015) && near(plan.to.z, 0.8 + 0.02));
    assert.ok(
      near(
        Math.hypot(plan.to.x - plan.from.x, plan.to.y - plan.from.y, plan.to.z - plan.from.z),
        TACK.width,
      ),
    );
  });

  test("hangs the lead straight along +X from the collar's outer face", (): void => {
    const plan: IQuadrupedLeadPlan = requireArchetypeFixture(prepareQuadrupedLeadPlan(RIG, TACK, "dog"));
    assert.equal(plan.attached.x, 0.12 + 0.006);
    assert.equal(plan.end.x, 0.12 + 0.006 + 1.5);
    assert.equal(plan.end.y, plan.attached.y);
    assert.equal(plan.end.z, plan.attached.z);
    assert.equal(plan.radius, 0.007);
    assert.equal(plan.length, 1.5);
    assert.equal(plan.aperture, 0.014);
    // The grasp sits at the lead's middle.
    assert.equal(plan.frame.translation.x, (plan.attached.x + plan.end.x) / 2);
  });

  test("refuses each nonpositive tack length and a collar wider than the neck is long", (): void => {
    for (const key of ["width", "thickness", "leadLength", "leadRadius"] as const)
      refusal(prepareQuadrupedLeadPlan(RIG, { ...TACK, [key]: 0 }, "dog"), "collar." + key);
    assert.ok(prepareQuadrupedLeadPlan(RIG, { ...TACK, width: 1 }, "dog").success);
    refusal(prepareQuadrupedLeadPlan(RIG, { ...TACK, width: 1.0000001 }, "dog"), "collar.width");
  });

  test("refuses a lead whose diameter overflows", (): void => {
    const issue: IAutoMovieArchetypeError = refusal(
      prepareQuadrupedLeadPlan(RIG, { ...TACK, leadRadius: Number.MAX_VALUE }, "dog"),
      "collar.leadRadius",
    );
    assert.equal(issue.feasible, null);
    assert.equal(issue.value, Number.MAX_VALUE);
  });

  test("rejects a degenerate neck", (): void => {
    refusal(prepareQuadrupedLeadPlan({ ...RIG, poll: RIG.neck }, TACK, "dog"), "neck");
    refusal(prepareQuadrupedLeadPlan({ ...RIG, neckRadius: 0 }, TACK, "dog"), "neckRadius");
  });

  test("admits every dimension before committing any part to the builder", (): void => {
    const rig: AutoMovieArchetypeQuadrupedBody.IRig =
      rigQuadrupedBodyArchetype(buildDogBody("pet"), DOG_RECIPE_MODELS.pet);
    type Dimension = AutoMovieArchetypeQuadrupedBody.Dimension;
    const builder: AutoMovieArchetypeBuilder<"lead", Dimension> = new AutoMovieArchetypeBuilder({
      material: "wood",
      name: "collar",
      draw: new AutoMovieArchetypeDrawSession<Dimension>("dog", DOG_RECIPE_UNITS, undefined),
    });
    const declined: ReturnType<typeof AutoMovieArchetypeQuadrupedLead.lay> =
      AutoMovieArchetypeQuadrupedLead.lay(builder, rig, "lead", {
        width: 0, thickness: -1, leadLength: 0, leadRadius: Number.MAX_VALUE,
      }, "dog");
    assert.ok(!declined.success);
    assert.equal(declined.value, null);
    assert.deepEqual(declined.errors.map((issue: IAutoMovieArchetypeError): string => issue.path), [
      "$input.collar.width", "$input.collar.thickness", "$input.collar.leadLength", "$input.collar.leadRadius",
    ]);
    const laid: ReturnType<typeof AutoMovieArchetypeQuadrupedLead.lay> =
      AutoMovieArchetypeQuadrupedLead.lay(builder, rig, "lead", TACK, "dog");
    assert.ok(laid.success);
    assert.equal(laid.value, undefined);
    const model: ReturnType<typeof builder.build> = builder.build(1);
    assert.equal(model.parts.length, 33);
    assert.equal(model.affordances.length, 1);
    assert.equal(model.affordances[0]!.aperture, 0.014);
  });
});
