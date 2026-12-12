import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { towedRideArchetype } from "../towing-geometry/towedRideArchetype";
import { prepareDriverTowedCartDriverArchetype } from "./prepareDriverTowedCartDriverArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3, label: string): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-9,
    `${label}: ${JSON.stringify(actual)}, ${JSON.stringify(expected)} expected`,
  );
}

// A cart drawn 12 m straight from rest, towing a second cart by its coupling.
const CART = requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "cart" }));
const LEADER = readArchetypeOperation(AutoMovieArchetypeRide.along(requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "cart" })), {
  start: { x: 0, z: 0, heading: 0 },
  startSpeed: 0,
  cruise: 2,
  endSpeed: 0,
  acceleration: 1,
  deceleration: 1,
  legs: [{ kind: "straight", length: 12 }],
}));
const LINES: AutoMovieArchetypeRide.ILine[] = ["left", "right"].map(
  (side: string): AutoMovieArchetypeRide.ILine => ({
    id: `line-${side}`,
    radius: AutoMovieArchetypeCart.LINE / 2,
    points: [
      { type: "leader", leader: { type: "affordance", affordance: "coupling" } },
      { type: "trailer", trailer: { type: "affordance", affordance: `${side}LineEnd` } },
    ],
  }),
);
type CartRide = AutoMovieArchetypeRide.ITowedRide<AutoMovieArchetypeCart.Affordance, AutoMovieArchetypeCart.Dimension>;
const RIDE: CartRide = requireArchetypeFixture(
  towedRideArchetype(LEADER, "coupling", CART, "coupling", { lines: LINES }),
);

test("moves the driver's carrier with the towed cart's placement", (): void => {
  const binding = prepareDriverTowedCartDriverArchetype(CART, RIDE);
  for (const t of [0, RIDE.duration / 2, RIDE.duration]) {
    const placement = RIDE.geometry(t).placement;
    near(binding.motion(t).position, placement.translation, `${t} s`);
  }
});

test("reads the seat and footboard at the towed cart's frames", (): void => {
  const withoutLines: CartRide = requireArchetypeFixture(
    towedRideArchetype(LEADER, "coupling", CART, "coupling"),
  );
  const binding = prepareDriverTowedCartDriverArchetype(CART, withoutLines);
  const t: number = withoutLines.duration / 2;
  for (const id of ["seat", "footboard"] satisfies AutoMovieArchetypeCart.Affordance[])
    near(requireArchetypeFixture(requireArchetypeFixture(binding.point(id))(t, {})).translation, withoutLines.geometry(t).frame(id).translation, id);
});

test("refuses a contact the cart cannot have and a line grip on a tow without lines", (): void => {
  const binding = prepareDriverTowedCartDriverArchetype(CART, RIDE);
  assertArchetypeRefused(binding.point("mast"), { axis: "affordance", value: "mast" });
  const withoutLines: CartRide = requireArchetypeFixture(
    towedRideArchetype(LEADER, "coupling", CART, "coupling"),
  );
  const seated = prepareDriverTowedCartDriverArchetype(CART, withoutLines);
  assertArchetypeRefused(seated.point("leftLineGrip"), { axis: "lines", value: "line-left" });
  assertArchetypeRefused(seated.point("rightLineGrip"), { axis: "lines", value: "line-right" });
});

test("reports a lost coupling at the grip sample and recovers on the next tow key", (): void => {
  const trolley: typeof CART = requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "trolley" }));
  const ride: CartRide = requireArchetypeFixture(
    towedRideArchetype(LEADER, "coupling", CART, "coupling", {
      lines: LINES,
      pose: (state: AutoMovieArchetypeTrajectory.IState): typeof CART =>
        state.distance === 0 ? trolley : CART,
    }),
  );
  const binding: ReturnType<typeof prepareDriverTowedCartDriverArchetype> =
    prepareDriverTowedCartDriverArchetype(CART, ride);
  const grip: NonNullable<ReturnType<typeof binding.point>["value"]> =
    requireArchetypeFixture(binding.point("leftLineGrip"));
  const lost: ReturnType<typeof grip> = grip(0, {});
  assert.ok(!lost.success);
  assert.equal(lost.value, null);
  assert.equal(lost.errors[0]!.value, "coupling");
  assert.equal(lost.errors[0]!.location?.filmTime, 0);
  const recovered: ReturnType<typeof grip> = grip(1, {});
  assert.ok(recovered.success);
  const current: ReturnType<typeof ride.geometry> = ride.geometry(1);
  const line: ReturnType<typeof current.tail> = current.tail("line-left");
  assert.ok(line.success && line.value !== undefined);
  const { from, to }: typeof line.value = line.value;
  const grasp: IAutoMovieVector3 = recovered.value.translation;
  function distance(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  }
  assert.ok(Math.abs(distance(from, grasp) + distance(grasp, to) - distance(from, to)) <= 1e-9);
});

test("refuses a collapsed driving segment instead of displaying a fictitious grip", (): void => {
  const ride: CartRide = requireArchetypeFixture(
    towedRideArchetype(LEADER, "coupling", CART, "coupling", {
      lines: [{ id: "line-left", radius: 0.01, points: [
        { type: "trailer", trailer: { type: "affordance", affordance: "leftLineEnd" } },
        { type: "trailer", trailer: { type: "affordance", affordance: "leftLineEnd" } },
      ] }],
    }),
  );
  const binding: ReturnType<typeof prepareDriverTowedCartDriverArchetype> =
    prepareDriverTowedCartDriverArchetype(CART, ride);
  const grip: NonNullable<ReturnType<typeof binding.point>["value"]> =
    requireArchetypeFixture(binding.point("leftLineGrip"));
  const lost: ReturnType<typeof grip> = grip(1, {});
  assert.ok(!lost.success);
  assert.equal(lost.value, null);
  assert.equal(lost.errors[0]!.axis, "lines");
  assert.equal(lost.errors[0]!.value, "line-left");
  assert.equal(lost.errors[0]!.location?.filmTime, 1);
});

test("uses the actual lead direction on a vertical driving segment", (): void => {
  const ride: CartRide = requireArchetypeFixture(
    towedRideArchetype(LEADER, "coupling", CART, "coupling", {
      lines: [{ id: "line-left", radius: 0.01, points: [
        { type: "held", held: (): IAutoMovieVector3 => ({ x: 0.1, y: 2, z: 0.2 }) },
        { type: "held", held: (): IAutoMovieVector3 => ({ x: 0.1, y: 0, z: 0.2 }) },
      ] }],
    }),
  );
  const binding: ReturnType<typeof prepareDriverTowedCartDriverArchetype> =
    prepareDriverTowedCartDriverArchetype(CART, ride);
  const grip: NonNullable<ReturnType<typeof binding.point>["value"]> =
    requireArchetypeFixture(binding.point("leftLineGrip"));
  const sample: ReturnType<typeof grip> = grip(1, {});
  assert.ok(sample.success);
  near(AutoMovieArchetypeFrame.axis(sample.value, "x"), { x: 0, y: 1, z: 0 }, "line tangent");
  assert.equal(sample.value.translation.x, 0.1);
  assert.equal(sample.value.translation.z, 0.2);
  assert.ok(sample.value.translation.y >= 0 && sample.value.translation.y <= 2);
});
