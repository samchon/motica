import assert from "node:assert/strict";
import { test } from "vitest";
import { buildCartConstruction } from "./buildCartConstruction";
import { buildCartHorseCart } from "./buildCartHorseCart";
import { buildCartTrolley } from "./buildCartTrolley";
import { fitCartHarness } from "./fitCartHarness";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("keeps a requested model of the kind and weighs the carrier at its drawn mass", (): void => {
  const cart = requireArchetypeFixture(buildCartConstruction("cart", { model: "dennettGig" }, 1, buildCartHorseCart, fitCartHarness));
  assert.equal(cart.provenance.models["model"], "dennettGig");
  assert.equal(cart.body.mass, cart.dimensions.mass);
});

test("derives the harness figures only when a fit is given", (): void => {
  const fitted = requireArchetypeFixture(buildCartConstruction("cart", { model: "dennettGig" }, 1, buildCartHorseCart, fitCartHarness));
  assert.ok(fitted.dimensions.girth !== undefined && fitted.dimensions.shaftLength !== undefined);
  const trolley = requireArchetypeFixture(buildCartConstruction("trolley", {}, 1, buildCartTrolley));
  assert.equal(trolley.dimensions.girth, undefined);
});

test("draws a trolley's castor on its own axis, recorded with the model", (): void => {
  for (const seed of [0, 1, 2]) {
    const trolley = requireArchetypeFixture(buildCartConstruction("trolley", {}, seed, buildCartTrolley));
    assert.ok(trolley.provenance.models["castor"] !== undefined, `${seed}`);
  }
});
