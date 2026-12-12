import assert from "node:assert/strict";
import { test } from "vitest";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCannon } from "../../weapons/AutoMovieArchetypeCannon";
import { CANNON_UNITS } from "./CANNON_UNITS";
import { createCannonArchetype } from "./createCannonArchetype";
import { launchCannonArchetype } from "./launchCannonArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const INCH: number = 0.0254;
const FOOT: number = 0.3048;

test("launches the 6-pdr's 3.58 in shot from the muzzle along the bore at 1439 ft/s", (): void => {
  const gun = requireArchetypeFixture(createCannonArchetype({ kind: "fieldGun" }, 3));
  const launch = requireArchetypeFixture(launchCannonArchetype(gun));
  assert.ok(Math.abs(launch.speed - 1439 * FOOT) <= 1e-9);
  assert.ok(Math.abs(launch.calibre - 3.58 * INCH) <= 1e-12);
  assert.deepEqual(launch.origin, gun.affordance("muzzle").frame.translation);
  const { x, y, z } = launch.direction;
  assert.ok(Math.abs(Math.hypot(x, y, z) - 1) <= 1e-12);
});

test("aims along the bore of the posed gun and leaves the gun at rest", (): void => {
  const gun = requireArchetypeFixture(createCannonArchetype({ kind: "fieldGun" }, 3));
  const level = requireArchetypeFixture(launchCannonArchetype(gun)).direction;
  const raised = requireArchetypeFixture(launchCannonArchetype(gun, { elevation: 5 })).direction;
  // Five degrees of elevation turns the bore by five degrees.
  const cosine: number = level.x * raised.x + level.y * raised.y + level.z * raised.z;
  assert.ok(Math.abs(Math.acos(Math.min(1, cosine)) - (5 * Math.PI) / 180) <= 1e-9);
  assert.deepEqual(requireArchetypeFixture(launchCannonArchetype(gun)).direction, level);
});

test("refuses a gun that publishes no muzzle velocity", (): void => {
  assertArchetypeRefused(launchCannonArchetype(requireArchetypeFixture(createCannonArchetype({ kind: "mortar" }))), {
    domain: "archetype",
    archetype: "cannon",
    axis: "kind",
    feasible: { kind: "alternatives", values: ["fieldGun", "navalGun"] },
  });
});

test("launches at every elevation from 8 down to 12 up from the posed muzzle, rising by the elevation's sine", (): void => {
  const gun = requireArchetypeFixture(createCannonArchetype({ kind: "fieldGun" }, 1));
  for (const elevation of [-8, 0, 5, 12]) {
    const shot = requireArchetypeFixture(launchCannonArchetype(gun, { elevation }));
    const muzzle = requireArchetypeFixture(gun.articulate({ elevation })).affordance("muzzle").frame.translation;
    assert.ok(Math.hypot(shot.origin.x - muzzle.x, shot.origin.y - muzzle.y, shot.origin.z - muzzle.z) <= 1e-9, `${elevation} origin`);
    assert.ok(Math.abs(shot.direction.y - Math.sin((elevation * Math.PI) / 180)) <= 1e-9, `${elevation} direction`);
  }
});

test("returns a fresh origin, so mutating one launch leaves the gun and later launches unchanged", (): void => {
  const gun = requireArchetypeFixture(createCannonArchetype({ kind: "fieldGun" }, 1));
  const original = { ...gun.affordance("muzzle").frame.translation };
  requireArchetypeFixture(launchCannonArchetype(gun)).origin.x += 1;
  assert.deepEqual(gun.affordance("muzzle").frame.translation, original);
  assert.deepEqual(requireArchetypeFixture(launchCannonArchetype(gun)).origin, original);
});

test("launches a naval gun's authored shot gauge inside its bore, never the bore itself", (): void => {
  // Griffiths' 32-pounder: 6.14 and 6.20 in shot gauges in a 6.41 in bore.
  for (const diameter of [6.14, 6.2]) {
    const shot = requireArchetypeFixture(launchCannonArchetype(requireArchetypeFixture(createCannonArchetype({ kind: "navalGun", ball: diameter * INCH }))));
    assert.ok(Math.abs(shot.calibre - diameter * INCH) <= 1e-12, `${diameter} in`);
    assert.ok(shot.calibre < 6.41 * INCH, `${diameter} in inside the bore`);
  }
});

test("refuses an unknown or nonpositive shot, a nonpositive speed and a bore without clearance on their axes", (): void => {
  /** Authored metadata isolate launch admission without altering a producer. */
  function metadata(
    ball: number | undefined,
    speed: number = 1,
    bore: number = 2,
  ): AutoMovieArchetype<AutoMovieArchetypeCannon.Affordance, AutoMovieArchetypeCannon.Dimension> {
    const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeCannon.Dimension> = new AutoMovieArchetypeDrawSession("cannon", CANNON_UNITS, undefined, {});
    draw.derive("muzzleVelocity", speed);
    draw.derive("bore", bore);
    if (ball !== undefined) draw.derive("ball", ball);
    return new AutoMovieArchetypeBuilder<AutoMovieArchetypeCannon.Affordance, AutoMovieArchetypeCannon.Dimension>({ name: "launch metadata fixture", material: "steel", draw })
      .box("body", { x: 1, y: 1, z: 1 }, { x: 0, y: 0, z: 0 })
      .affordance({ id: "muzzle", kind: "socket", direction: "along", extent: null, frame: AutoMovieArchetypeFrame.upright({ x: 0, y: 0, z: 0 }) })
      .build(1);
  }
  for (const ball of [undefined, 0, -1])
    assertArchetypeRefused(launchCannonArchetype(metadata(ball)), { domain: "archetype", axis: "ball" }, `ball ${ball}`);
  for (const speed of [0, -1])
    assertArchetypeRefused(launchCannonArchetype(metadata(1, speed)), { domain: "archetype", axis: "muzzleVelocity" }, `speed ${speed}`);
  for (const bore of [0, -1, 1, 0.5])
    assertArchetypeRefused(launchCannonArchetype(metadata(1, 1, bore)), { domain: "archetype", axis: "bore" }, `bore ${bore}`);
  const authored = requireArchetypeFixture(launchCannonArchetype(metadata(1)));
  assert.equal(authored.calibre, 1);
  assert.equal(authored.speed, 1);
});
