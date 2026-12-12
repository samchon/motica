import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createIceSkateArchetype } from "./createIceSkateArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** CCM's 2016 size guide, men's 6: the foot and the runner's lengths, metres. */
const FOOT: number = 0.252;
const BLADE: number = 0.263;

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

describe("createIceSkateArchetype", (): void => {
  test("runs the boot and the runner at the size guide's lengths, centred on Z", (): void => {
    const skate = requireArchetypeFixture(createIceSkateArchetype({}, 1));
    const boot = archetypeExtent(skate, "z", ["boot"]);
    const runner = archetypeExtent(skate, "z", ["runner"]);
    near(boot.size, FOOT, "foot");
    near(runner.size, BLADE, "runner");
    near(boot.low + boot.high, 0, "boot centred");
    near(runner.low + runner.high, 0, "runner centred");
  });

  test("stands on the runner's edge, the holders carrying the boot above it without gaps", (): void => {
    const skate = requireArchetypeFixture(createIceSkateArchetype({}, 1));
    near(archetypeExtent(skate, "y").low, 0, "ice");
    near(archetypeExtent(skate, "y", ["runner"]).low, 0, "runner on ice");
    for (const holder of ["holder-front", "holder-rear"]) {
      const y = archetypeExtent(skate, "y", [holder]);
      near(y.low, archetypeExtent(skate, "y", ["runner"]).high, `${holder} on runner`);
      near(y.high, archetypeExtent(skate, "y", ["boot"]).low, `${holder} under boot`);
    }
    near(archetypeExtent(skate, "y", ["ankle-shell"]).low, archetypeExtent(skate, "y", ["boot"]).high, "shell on boot");
  });

  test("raises the ankle shell over the heel half, toward -Z", (): void => {
    const skate = requireArchetypeFixture(createIceSkateArchetype({}, 1));
    const shell = archetypeExtent(skate, "z", ["ankle-shell"]);
    const boot = archetypeExtent(skate, "z", ["boot"]);
    near(shell.low, boot.low, "shell at the heel");
    near(shell.size, FOOT / 2, "shell over half the foot");
  });

  test("sets the foot's socket on the boot's footbed above the heel half's middle", (): void => {
    const skate = requireArchetypeFixture(createIceSkateArchetype({}, 1));
    const socket = skate.affordance("boot").frame.translation;
    near(socket.y, archetypeExtent(skate, "y", ["boot"]).high, "footbed");
    near(socket.z, -FOOT / 4, "heel half");
  });

  test("puts the blade's middle and its two edges on the ice, the edges the runner's thickness apart", (): void => {
    const skate = requireArchetypeFixture(createIceSkateArchetype({}, 1));
    const left = skate.affordance("leftEdge").frame.translation;
    const right = skate.affordance("rightEdge").frame.translation;
    assert.deepEqual(skate.affordance("blade").frame.translation, { x: 0, y: 0, z: 0 });
    assert.equal(left.y, 0);
    near(left.x - right.x, archetypeExtent(skate, "x", ["runner"]).size, "edges");
  });

  test("draws the mass inside its band and refuses one outside it", (): void => {
    for (let seed: number = 0; seed < 40; ++seed) {
      const mass: number = requireArchetypeFixture(createIceSkateArchetype({}, seed)).body.mass;
      assert(mass >= 0.7 && mass <= 1.1);
    }
    assertArchetypeRefused(createIceSkateArchetype({ mass: 1.2 }, 1));
  });
});
