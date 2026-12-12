import {
  AutoMovieArchetypeCart,
  AutoMovieArchetypeOx,
  AutoMovieArchetypeQuadruped,
  AutoMovieArchetypeQuadrupedEntity,
} from "@automovie/archetypes";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineEntity,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionTrajectoryPlanner,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import assert from "node:assert/strict";
import { test } from "vitest";

import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { AutoMovieMotionAnimalDraft } from "./AutoMovieMotionAnimalDraft";

/**
 * Pose a yoked ox and its cart on the ox's placed route.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The case names the legged plan, its hitch and the stock cart's coupling, and exercises an absent hitch.
 * @evidence contracts/development/testing.md#behavioral-verification The public draft operator returns both plans on success and preserves the independently prepared animal pose when the hitch is missing.
 * @evidence contracts/development/testing.md#independent-expectations The model's coupling and hitch are the material points that have to coincide on the same film clock.
 */
test("a draft cart uses the animal's posed hitch and film span", () => {
  const ox = requireArchetypeFixture(AutoMovieArchetypeOx.create({
    ...AutoMovieArchetypeOx.REFERENCE,
    equipment: {
      yoke: {
        width: 0.9, radius: 0.03, neckAt: 0.22, clearance: 0.012,
        hook: { radius: 0.01, opening: 0.06, depth: 0.05 },
      },
    },
  }, 73));
  const entity = AutoMovieArchetypeQuadrupedEntity.of(ox);
  const rest = AutoMovieEngineEntity.prepare(entity).pose({
    root: {
      position: { x: 0, y: 0, z: 0 },
      rotation: AutoMovieEngineQuaternion.identity(),
    },
    links: {},
    travels: {},
  });
  const course = AutoMovieEngineMotionTrajectoryPlanner.plan({
    start: { x: 0, z: 0, heading: 0 },
    legs: [{ kind: "straight", length: 4 }],
    cruise: 0.9,
    startSpeed: 0.9,
    endSpeed: 0.9,
  });
  if (!course.success) assert.fail(course.errors[0]!.reason);
  const cart = requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "cart" }, 73));
  const tow = {
    entity: AutoMovieEngineEntity.fromModel(cart),
    vehicle: requireArchetypeFixture(AutoMovieArchetypeCart.towed(cart)),
    site: "hitch",
  };
  const animal = {
    entity,
    table: AutoMovieArchetypeQuadruped.species(ox).table,
    body: {
      withers: ox.dimensions.withersHeight!,
      hip: rest.links.leftHindFemur.position.y,
      mass: ox.properties.mass,
    },
    seed: "draft",
    trajectory: course.value,
  };
  const result = AutoMovieMotionAnimalDraft.prepare({
    animal: { ...animal, neck: "neck", tail: "tail" },
    cart: tow,
  });
  if (!result.success) assert.fail(result.errors.map(({ reason }) => reason).join("\n"));
  const { animal: { plan }, cart: drawn } = result.value;
  assert.ok(nclose(drawn.start, plan.start));
  assert.ok(nclose(drawn.end, plan.end));
  const hitch = AutoMovieEngineEntity.prepareReader(plan).site("hitch");
  for (const time of [plan.start, (plan.start + plan.end) / 2, plan.end]) {
    const coupling = AutoMovieEngineRigidTransform.preparePoint(
      drawn.pose(time).root,
    )(tow.vehicle.coupling);
    assert.ok(vclose(coupling, hitch(time).position, AutoMovieEngineFilmTolerance.SITE));
  }
  const absent = AutoMovieMotionAnimalDraft.prepare({
    animal: { ...animal, neck: "neck", tail: "tail" },
    cart: { ...tow, site: "missing" },
  });
  assert.equal(absent.success, false);
  assert.ok(absent.errors.some(({ path }) => path === "$input.cart.site"));
  assert.ok(absent.value !== null);
  assert.equal(absent.value.cart, null);
  const midpoint = (plan.start + plan.end) / 2;
  assert.deepEqual(absent.value.animal.plan.pose(midpoint).root, plan.pose(midpoint).root);
});
