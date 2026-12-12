import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieArchetypeError, IAutoMovieTransform } from "@automovie/interface";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { towedCartArchetype } from "./towedCartArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} is not ${expected}`);
}

describe("towedCartArchetype", (): void => {
  test("trails a two-wheeled cart from its coupling on one axle whose wheels roll on their radius", (): void => {
    const cart: AutoMovieArchetype<AutoMovieArchetypeCart.Affordance, AutoMovieArchetypeCart.Dimension> = requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "cart" }));
    const sheet: NonNullable<ReturnType<typeof towedCartArchetype>["value"]> = requireArchetypeFixture(towedCartArchetype(cart));
    assert.equal(sheet.type, "towed");
    const coupling = cart.affordance("coupling").frame.translation;
    assert.deepEqual(sheet.coupling, coupling);
    assert.notEqual(sheet.coupling, coupling);
    near(sheet.axle.x, 0);
    near(sheet.axle.z, 0);
    assert.deepEqual(
      sheet.wheels.map((wheel) => wheel.spin),
      ["leftSpin", "rightSpin"],
    );
    for (const wheel of sheet.wheels) near(wheel.radius, sheet.axle.y);
    assert.equal(sheet.front, undefined);
  });

  test("gives a wagon a turning front axle with its lock and wheels", (): void => {
    const wagon: AutoMovieArchetype<AutoMovieArchetypeCart.Affordance, AutoMovieArchetypeCart.Dimension> = requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "wagon" }));
    const sheet: NonNullable<ReturnType<typeof towedCartArchetype>["value"]> = requireArchetypeFixture(towedCartArchetype(wagon));
    assert.deepEqual(
      sheet.wheels.map((wheel) => wheel.spin),
      ["rearLeftSpin", "rearRightSpin"],
    );
    const front = sheet.front;
    assert.ok(front !== undefined, "a wagon steers its front axle");
    assert.equal(front.turn, "frontAxle");
    assert.equal(front.lock, wagon.affordance("frontAxle").travel);
    near(front.pivot.x, 0);
    assert.ok(front.pivot.z > sheet.axle.z);
    assert.deepEqual(
      front.wheels.map((wheel) => wheel.spin),
      ["frontLeftSpin", "frontRightSpin"],
    );
    for (const wheel of front.wheels) near(wheel.radius, front.pivot.y);
    const pitched = wagon.affordances.some((site) => site.id === "drawbarPitch");
    assert.equal(front.pitch, pitched ? "drawbarPitch" : undefined);
  });

  test("refuses a pushed kind, which has no coupling", (): void => {
    const trolley: AutoMovieArchetype<AutoMovieArchetypeCart.Affordance, AutoMovieArchetypeCart.Dimension> =
      requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "trolley" }));
    const result: ReturnType<typeof AutoMovieArchetypeCart.towed> = AutoMovieArchetypeCart.towed(trolley);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    for (const issue of result.errors) {
      assert.equal(issue.domain, "archetype");
      assert.equal(issue.axis, "affordance");
      assert.equal(issue.feasible?.kind, "alternatives");
    }
    assert.deepEqual(result.errors.map((issue: IAutoMovieArchetypeError): unknown => issue.value), ["coupling", "leftSpin", "rightSpin"]);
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
    const result: ReturnType<typeof AutoMovieArchetypeCart.towed> =
      AutoMovieArchetypeCart.towed(wagon.reposed([...wagon.parts], frames));
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map((issue: IAutoMovieArchetypeError): string => issue.path), [
      "frontRightSpin", "rearRightSpin",
    ]);
    for (const issue of result.errors) assert.match(issue.reason, /share one transverse axle/);
  });
});
