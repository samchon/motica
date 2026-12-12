import assert from "node:assert/strict";
import { test } from "vitest";
import { createSiegeEngineArchetype } from "./createSiegeEngineArchetype";
import { launchSiegeEngineArchetype } from "./launchSiegeEngineArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("throws from the pouch at release with the long end's tangential speed ω·L", (): void => {
  for (const kind of ["trebuchet", "mangonel"] satisfies ("trebuchet" | "mangonel")[]) {
    const engine = requireArchetypeFixture(createSiegeEngineArchetype({ kind }, 5));
    const rate: number = 180;
    const launch = launchSiegeEngineArchetype(engine, rate);
    const { armLength: length, release } = engine.dimensions;
    assert.ok(length !== undefined && release !== undefined, kind);
    const angle: number = (release * Math.PI) / 180;
    const { x, y, z } = launch.velocity;
    // π rad/s at the long end.
    assert.ok(Math.abs(Math.hypot(x, y, z) - Math.PI * length) <= 1e-9, kind);
    // Square to the arm's radius (0, sin a, cos a) and turning its long end up.
    assert.ok(Math.abs(y * Math.sin(angle) + z * Math.cos(angle)) <= 1e-9, kind);
    assert.ok(y * Math.cos(angle) - z * Math.sin(angle) > 0, kind);
    assert.deepEqual(launch.origin, requireArchetypeFixture(engine.articulate({ arm: release })).affordance("pouch").frame.translation);
  }
});
