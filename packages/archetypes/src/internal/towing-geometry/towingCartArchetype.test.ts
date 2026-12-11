import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieArchetypeError, IAutoMovieTransform } from "@automovie/interface";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { towingCartArchetype } from "./towingCartArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} is not ${expected}`);
}

describe("towingCartArchetype", (): void => {
  test("rests a two-wheeled cart on its one axle, under the origin at its wheels' height", (): void => {
    const cart: AutoMovieArchetype<AutoMovieArchetypeCart.Affordance, AutoMovieArchetypeCart.Dimension> = requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "cart" }));
    const support: NonNullable<ReturnType<typeof towingCartArchetype>["value"]> = requireArchetypeFixture(towingCartArchetype(cart));
    assert.equal(support.kind, "singleAxle");
    if (support.kind !== "singleAxle") return;
    near(support.axle.x, 0);
    near(support.axle.z, 0);
    near(support.axle.y, cart.affordance("leftSpin").frame.translation.y);
  });

  test("grounds a wagon on its rear axle and steers it by its front axle's pivot", (): void => {
    const wagon: AutoMovieArchetype<AutoMovieArchetypeCart.Affordance, AutoMovieArchetypeCart.Dimension> = requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "wagon" }));
    const support: NonNullable<ReturnType<typeof towingCartArchetype>["value"]> = requireArchetypeFixture(towingCartArchetype(wagon));
    assert.equal(support.kind, "fixedGround");
    if (support.kind !== "fixedGround") return;
    near(support.axle.x, 0);
    near(support.axle.z, 0);
    const pivot = wagon.affordance("frontAxle").frame.translation;
    assert.deepEqual(support.front.pivot, pivot);
    assert.notEqual(support.front.pivot, pivot);
    assert.equal(support.front.turn, "frontAxle");
    assert.equal(support.pitch, "drawbarPitch");
    // The front axle lies ahead of the rear one along +Z.
    assert.ok(pivot.z > 0);
  });

  test("refuses a pushed kind, which has no drawn axle", (): void => {
    const trolley: AutoMovieArchetype<AutoMovieArchetypeCart.Affordance, AutoMovieArchetypeCart.Dimension> =
      requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "trolley" }));
    const result: ReturnType<typeof AutoMovieArchetypeCart.towing> = AutoMovieArchetypeCart.towing(trolley);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    for (const issue of result.errors) {
      assert.equal(issue.domain, "archetype");
      assert.equal(issue.axis, "affordance");
      assert.equal(issue.feasible?.kind, "alternatives");
    }
    assert.deepEqual(result.errors.map((issue: IAutoMovieArchetypeError): unknown => issue.value), ["leftSpin", "rightSpin"]);
  });

  test("reports both displaced axles of a reposed wagon", (): void => {
    const wagon: AutoMovieArchetype<AutoMovieArchetypeCart.Affordance, AutoMovieArchetypeCart.Dimension> =
      requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "wagon" }));
    const frames: IAutoMovieTransform[] = wagon.affordances.map(
      (contact: (typeof wagon.affordances)[number]): IAutoMovieTransform =>
        contact.id === "frontRightSpin" || contact.id === "rearRightSpin"
          ? { ...contact.frame, translation: { ...contact.frame.translation, z: contact.frame.translation.z + 0.1 } }
          : contact.frame,
    );
    const result: ReturnType<typeof AutoMovieArchetypeCart.towing> =
      AutoMovieArchetypeCart.towing(wagon.reposed([...wagon.parts], frames));
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map((issue: IAutoMovieArchetypeError): string => issue.path), [
      "frontRightSpin", "rearRightSpin",
    ]);
    for (const issue of result.errors) assert.match(issue.reason, /share one transverse axle/);
  });
});
