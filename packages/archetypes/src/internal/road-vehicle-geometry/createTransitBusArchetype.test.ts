import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieResult, IAutoMovieAffordance, IAutoMovieBody, IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";
import { createTransitBusArchetype } from "./createTransitBusArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieEngineModelValidation } from "@automovie/engine";
import { vclose } from "@automovie/config";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// The New Flyer Xcelsior 40-foot figures the bus is drawn from, in inches:
// 102 wide, 482 long over the body, a 14-inch floor, 95 inches of headroom,
// a 283.75-inch wheelbase with the front axle 3.5 m ahead of centre, and
// 305/70R22.5 tyres.
const INCH: number = 0.0254;
const HALF_WIDTH: number = 51 * INCH;
const END: number = 241 * INCH;
const FLOOR: number = 14 * INCH;
const CEILING: number = FLOOR + 95 * INCH;
const AXLES: readonly number[] = [3.5, 3.5 - 283.75 * INCH];
const RADIUS: number = 11.25 * INCH + 0.305 * 0.7;

function near(actual: number, expected: number, label: string): void {
  assert.ok(
    Math.abs(actual - expected) <= 1e-9,
    `${label}: ${actual} is not ${expected}`,
  );
}

function nearVector(
  actual: IAutoMovieVector3,
  expected: IAutoMovieVector3,
  label: string,
): void {
  near(actual.x, expected.x, `${label} x`);
  near(actual.y, expected.y, `${label} y`);
  near(actual.z, expected.z, `${label} z`);
}

interface IBoxPart {
  depth: number;
  at: IAutoMovieVector3;
}

function boxPart(part: IAutoMovieModelPart): IBoxPart {
  const geometry: IAutoMovieModelPart["geometry"] = part.geometry;
  assert.ok(
    geometry.type === "primitive" && geometry.shape.type === "box",
    `${part.id} is a box`,
  );
  assert.ok(part.transform !== null, `${part.id} is placed`);
  return { depth: geometry.shape.depth, at: part.transform.translation };
}

describe("createTransitBusArchetype", (): void => {
  test("weighs 27,750 lb and, unseeded, lays the 0.59 m aisle the length of the floor", (): void => {
    const bus = requireArchetypeFixture(createTransitBusArchetype());
    const body: IAutoMovieBody | null = bus.body;
    assert.ok(body !== null, "the bus has a body");
    near(body.mass, 27_750 * 0.45359237, "mass");
    const aisle: IAutoMovieAffordance = bus.affordance("aisle");
    assert.equal(aisle.kind, "surface");
    assert.equal(aisle.width, 0.59);
    const depth: number | undefined = aisle.depth;
    assert.ok(depth !== undefined, "the aisle states its depth");
    // The floor between the two 70 mm end walls.
    near(depth, 2 * END - 0.14, "aisle depth");
    nearVector(aisle.frame.translation, { x: 0, y: FLOOR, z: 0 }, "aisle");
  });

  test("draws a seeded aisle within the brochure's 559 to 610 mm and publishes it", (): void => {
    for (let seed: number = 1; seed <= 24; ++seed) {
      const bus = requireArchetypeFixture(createTransitBusArchetype({}, seed));
      const width: number | undefined = bus.affordance("aisle").width;
      assert.ok(width !== undefined, `seed ${seed} aisle width`);
      assert.ok(width >= 0.559 && width <= 0.61, `seed ${seed}: ${width}`);
      assert.equal(bus.dimensions.aisleWidth, width, `seed ${seed}`);
    }
  });

  test("opens both curbside doorways 0.9 m by 2.06 m, each follower leaf coupled one to one", (): void => {
    const bus = requireArchetypeFixture(createTransitBusArchetype());
    for (const [door, z] of [
      ["front", 5.05],
      ["rear", -1.35],
    ] satisfies ["front" | "rear", number][]) {
      const doorway: IAutoMovieAffordance = bus.affordance(`${door}Doorway`);
      assert.equal(doorway.kind, "aperture");
      assert.equal(doorway.width, 0.9);
      assert.equal(doorway.height, 2.06);
      nearVector(
        doorway.frame.translation,
        { x: -HALF_WIDTH, y: FLOOR, z },
        `${door} doorway`,
      );
      const leader: IAutoMovieAffordance = bus.affordance(`${door}Door`);
      assert.equal(leader.kind, "slider");
      assert.equal(leader.travel, 0.45);
      assert.equal(leader.follows, undefined);
      const follower: IAutoMovieAffordance = bus.affordance(
        `${door}DoorFollower`,
      );
      assert.equal(follower.travel, 0.45);
      assert.deepEqual(follower.follows, {
        type: "ratio",
        id: `${door}Door`,
        ratio: 1,
      });
    }
  });

  test("stands each 1 3/8 in grab pole floor to ceiling, 0.63 m beyond its doorway into the vestibule", (): void => {
    const bus = requireArchetypeFixture(createTransitBusArchetype());
    for (const [door, z] of [
      ["front", 5.05 - 0.63],
      ["rear", -1.35 + 0.63],
    ] satisfies ["front" | "rear", number][]) {
      const rail: IAutoMovieAffordance = bus.affordance(`${door}GrabRail`);
      assert.equal(rail.kind, "bar");
      assert.equal(rail.grip, "power");
      const aperture: number | undefined = rail.aperture;
      const length: number | undefined = rail.length;
      assert.ok(aperture !== undefined && length !== undefined, door);
      near(aperture, 1.375 * INCH, `${door} pole diameter`);
      near(length, 95 * INCH, `${door} pole length`);
      nearVector(
        rail.frame.translation,
        { x: -0.63, y: (FLOOR + CEILING) / 2, z },
        `${door} pole`,
      );
    }
  });

  test("keeps every outer deck strip clear of the tyres while the centre deck runs end to end", (): void => {
    const bus = requireArchetypeFixture(createTransitBusArchetype());
    const strips: IBoxPart[] = bus.parts
      .filter((part: IAutoMovieModelPart): boolean =>
        part.id.startsWith("deck-edge-"),
      )
      .map(boxPart);
    // Three runs, aft, between the axles and fore, on each side.
    assert.equal(strips.length, 6);
    for (const strip of strips)
      for (const axle of AXLES)
        assert.ok(
          strip.at.z + strip.depth / 2 <= axle - RADIUS ||
            strip.at.z - strip.depth / 2 >= axle + RADIUS,
          `strip at ${strip.at.z} clears the tyre at ${axle}`,
        );
    const deck: IAutoMovieModelPart | undefined = bus.parts.find(
      (part: IAutoMovieModelPart): boolean => part.id === "deck",
    );
    assert.ok(deck !== undefined, "the centre deck is laid");
    near(boxPart(deck).depth, 2 * END, "centre deck length");
  });

  test("divides the street wall into the fewest window bays of at most 1.45 m", (): void => {
    const bus = requireArchetypeFixture(createTransitBusArchetype());
    const windows: number = bus.parts.filter(
      (part: IAutoMovieModelPart): boolean =>
        /^street-window-\d+$/.test(part.id),
    ).length;
    // 12.243 m of body: eight bays would be 1.53 m each, nine are 1.36 m.
    assert.equal(windows, 9);
  });
});

describe("createTransitBusArchetype passenger routes", (): void => {
  type Bus = Extract<ReturnType<typeof createTransitBusArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"];
  const DOORS = ["front", "rear"] as const;

  /** A placed box part's size and centre. */
  function box(bus: Bus, id: string): { width: number; height: number; depth: number; x: number; y: number; z: number } {
    const found: IAutoMovieModelPart | undefined = bus.parts.find((candidate) => candidate.id === id);
    assert.ok(found !== undefined && found.transform !== null && found.geometry.type === "primitive" && found.geometry.shape.type === "box", id);
    const { width, height, depth } = found.geometry.shape;
    return { width, height, depth, ...found.transform.translation };
  }

  /** A placed part's centre. */
  function centre(bus: Bus, id: string): IAutoMovieVector3 {
    const found: IAutoMovieModelPart | undefined = bus.parts.find((candidate) => candidate.id === id);
    assert.ok(found?.transform, id);
    return found.transform.translation;
  }

  /** The physical space between opposing cushion edges at a station with seats on both sides. */
  function aisleClearance(bus: Bus): number {
    const street = box(bus, "street-0.98-cushion--1");
    const curb = box(bus, "curb-0.98-cushion-1");
    return street.x - street.width / 2 - (curb.x + curb.width / 2);
  }

  function same(actual: IAutoMovieVector3, expected: IAutoMovieVector3, label: string): void {
    assert.ok(vclose(actual, expected, 1e-9), `${label}: ${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`);
  }

  test("faces the seat forward 0.46 m over the floor, outside the aisle", (): void => {
    const bus = requireArchetypeFixture(createTransitBusArchetype());
    const aisle: IAutoMovieAffordance = bus.affordance("aisle");
    const seat: IAutoMovieAffordance = bus.affordance("seat");
    assert.equal(seat.kind, "seat");
    assert.ok(seat.frame.translation.x - seat.width! / 2 >= aisle.width! / 2 - 1e-6, "outside the aisle");
    near(seat.frame.translation.y, FLOOR + 0.46, "seat height");
    same(AutoMovieArchetypeFrame.axis(seat.frame, "z"), { x: 0, y: 0, z: 1 }, "seat faces forward");
  });

  test("boards ahead of the front axle and alights between the axles, over a threshold on the curbside deck edge", (): void => {
    const bus = requireArchetypeFixture(createTransitBusArchetype());
    const deck = box(bus, "deck");
    const front: number = centre(bus, "tyre-front-1").z;
    const rear: number = centre(bus, "tyre-rear-1").z;
    assert.ok(bus.affordance("frontDoorway").frame.translation.z > front);
    assert.ok(bus.affordance("rearDoorway").frame.translation.z < front && bus.affordance("rearDoorway").frame.translation.z > rear);
    for (const door of DOORS) {
      const doorway: IAutoMovieAffordance = bus.affordance(`${door}Doorway`);
      const threshold: IAutoMovieAffordance = bus.affordance(`${door}Threshold`);
      const edge = box(bus, door === "front" ? "deck-edge-fore--1" : "deck-edge-mid--1");
      const z: number = doorway.frame.translation.z;
      same(AutoMovieArchetypeFrame.axis(doorway.frame, "z"), { x: -1, y: 0, z: 0 }, `${door} doorway faces the curb`);
      assert.equal(threshold.kind, "surface");
      assert.ok(threshold.width! >= 0.32, `${door} threshold width`);
      near(threshold.depth!, 0.9, `${door} threshold depth`);
      same(threshold.frame.translation, { x: edge.x - edge.width / 2 + threshold.width! / 2, y: FLOOR, z }, `${door} threshold`);
      near(edge.x + edge.width / 2, -deck.width / 2, `${door} edge meets the deck`);
      near(edge.y + edge.height / 2, FLOOR, `${door} edge top`);
      assert.ok(Math.abs(edge.z - z) + 0.45 < edge.depth / 2, `${door} edge under the doorway`);
    }
  });

  test("keeps each grab pole clear of the aisle and of the route through its doorway", (): void => {
    const bus = requireArchetypeFixture(createTransitBusArchetype());
    const aisle: number = bus.affordance("aisle").width!;
    for (const door of DOORS) {
      const rail: IAutoMovieAffordance = bus.affordance(`${door}GrabRail`);
      const z: number = bus.affordance(`${door}Doorway`).frame.translation.z;
      assert.ok(-rail.frame.translation.x - rail.aperture! / 2 > aisle / 2, `${door} pole clears the aisle`);
      assert.ok(Math.abs(rail.frame.translation.z - z) - rail.aperture! / 2 > 0.45, `${door} pole clears the doorway`);
      same(AutoMovieArchetypeFrame.axis(rail.frame, "x"), { x: 0, y: 1, z: 0 }, `${door} pole upright`);
    }
  });

  test("opens each pair of leaves symmetrically while the other pair, the seat, the threshold and the axles stay", (): void => {
    const bus = requireArchetypeFixture(createTransitBusArchetype());
    for (const door of DOORS) {
      const other = door === "front" ? "rear" : "front";
      const z: number = bus.affordance(`${door}Doorway`).frame.translation.z;
      const parked: number = bus.affordance(`${other}Doorway`).frame.translation.z;
      for (const travel of [0, 0.225, 0.45]) {
        const posed = requireArchetypeFixture(bus.articulate(door === "front" ? { frontDoor: travel } : { rearDoor: travel }));
        const label: string = `${door} at ${travel}`;
        assert.ok(AutoMovieEngineModelValidation.validateModel({ model: posed }).success, label);
        near(box(posed, `${door}Door-panel`).z - box(posed, `${door}Door-panel`).depth / 2, z + travel, `${label} leader`);
        near(box(posed, `${door}DoorFollower-panel`).z + box(posed, `${door}DoorFollower-panel`).depth / 2, z - travel, `${label} follower`);
        near(box(posed, `${other}Door-panel`).z - box(posed, `${other}Door-panel`).depth / 2, parked, `${label} parked leader`);
        near(box(posed, `${other}DoorFollower-panel`).z + box(posed, `${other}DoorFollower-panel`).depth / 2, parked, `${label} parked follower`);
        same(posed.affordance("seat").frame.translation, bus.affordance("seat").frame.translation, `${label} seat`);
        same(posed.affordance(`${door}Threshold`).frame.translation, bus.affordance(`${door}Threshold`).frame.translation, `${label} threshold`);
        for (const tyre of ["tyre-front-1", "tyre-rear-1"]) same(centre(posed, tyre), centre(bus, tyre), `${label} ${tyre}`);
      }
    }
  });

  test("measures the drawn aisle between the cushions, replays it per seed and keeps the boarding contacts at every fit", (): void => {
    const neutral = requireArchetypeFixture(createTransitBusArchetype());
    near(aisleClearance(neutral), 0.59, "unseeded clearance");
    assert.equal(aisleClearance(requireArchetypeFixture(createTransitBusArchetype({}, 0))), aisleClearance(requireArchetypeFixture(createTransitBusArchetype({}, 0))));
    assert.notEqual(aisleClearance(requireArchetypeFixture(createTransitBusArchetype({}, 0))), aisleClearance(requireArchetypeFixture(createTransitBusArchetype({}, 1014))));
    for (const bus of [neutral, requireArchetypeFixture(createTransitBusArchetype({}, 0)), requireArchetypeFixture(createTransitBusArchetype({}, 1014))]) {
      const width: number = aisleClearance(bus);
      const band = bus.provenance.bands.aisleWidth;
      assert.equal(band?.minimum, 0.559);
      assert.equal(band?.maximum, 0.61);
      assert.equal(bus.provenance.units.aisleWidth, "m");
      near(width, bus.dimensions.aisleWidth!, "dimension");
      near(width, bus.affordance("aisle").width!, "aisle");
      near(bus.affordance("seat").frame.translation.x, box(bus, "street-0.98-cushion--1").x, "seat on the street cushion");
      const opened = requireArchetypeFixture(bus.articulate({ frontDoor: 0.45, rearDoor: 0.45 }));
      assert.ok(AutoMovieEngineModelValidation.validateModel({ model: opened }).success);
      near(aisleClearance(opened), width, "opened clearance");
      for (const door of DOORS)
        for (const contact of ["Doorway", "Threshold", "GrabRail"] as const)
          same(opened.affordance(`${door}${contact}`).frame.translation, neutral.affordance(`${door}${contact}`).frame.translation, `${door}${contact}`);
    }
  });
});
