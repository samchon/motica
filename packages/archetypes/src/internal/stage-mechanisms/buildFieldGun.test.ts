import assert from "node:assert/strict";
import { AutoMovieEngineModelValidation } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCannon } from "../../weapons/AutoMovieArchetypeCannon";
import { buildFieldGun } from "./buildFieldGun";
import { CANNON_UNITS } from "./CANNON_UNITS";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createCannonArchetype } from "./createCannonArchetype";
import { launchCannonArchetype } from "./launchCannonArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const INCH: number = 0.0254;
const FOOT: number = 12 * INCH;

type Gun = AutoMovieArchetype<AutoMovieArchetypeCannon.Affordance, AutoMovieArchetypeCannon.Dimension>;

function build(recoil: number, mass: number): Gun {
  const builder: AutoMovieArchetypeBuilder<AutoMovieArchetypeCannon.Affordance, AutoMovieArchetypeCannon.Dimension> =
    new AutoMovieArchetypeBuilder({
      name: "fieldGun",
      material: "composite",
      draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeCannon.Dimension>("cannon", CANNON_UNITS, undefined),
    });
  buildFieldGun(builder, recoil);
  return builder.build(mass);
}

const GUN: Gun = build(1.5, 800);

test("gives the parts read shares of the weight that make up the whole", (): void => {
  const sum: number = Object.values(GUN.masses).reduce((total: number, part: number): number => total + part, 0);
  assert.ok(Math.abs(sum - 800) <= 1e-9);
  for (const [id, mass] of Object.entries(GUN.masses)) assert.ok(mass >= 0, id);
});

test("stands the carriage on its wheels: the axle a wheel's radius up, the trunnions 43.1 in up and 0.5 in behind it", (): void => {
  const axle = GUN.affordance("axle").frame.translation;
  const elevation = GUN.affordance("elevation");
  assert.ok(Math.abs(axle.y - GUN.affordance("recoil").frame.translation.y) <= 1e-15);
  assert.ok(Math.abs(elevation.frame.translation.y - 43.1 * INCH) <= 1e-12);
  assert.ok(Math.abs(elevation.frame.translation.z + 0.5 * INCH) <= 1e-12);
  assert.equal(elevation.travel, 12);
  assert.equal(elevation.reverse, 8);
});

test("puts the muzzle's face the tube's trunnion-to-face length ahead of the trunnions, on their axis", (): void => {
  const muzzle = GUN.affordance("muzzle").frame.translation;
  const trunnions = GUN.affordance("elevation").frame.translation;
  assert.ok(muzzle.y === trunnions.y && muzzle.z > trunnions.z);
});

test("runs the carriage back by the given recoil and draws the lanyard 12 ft behind the primer", (): void => {
  assert.equal(GUN.affordance("recoil").travel, 1.5);
  assert.equal(build(1.83, 800).affordance("recoil").travel, 1.83);
  const primer = GUN.affordance("primer").frame.translation;
  const lanyard = GUN.affordance("lanyard").frame.translation;
  assert.ok(Math.abs(primer.z - lanyard.z - 12 * FOOT) <= 1e-9);
  assert.equal(lanyard.y, primer.y);
});

const IN: number = INCH;

/**
 * The 6-pdr's base ring behind its trunnions: 60 in from the base ring's rear
 * to the muzzle's face, less the 34.91 in from the trunnions to the face (1862
 * Ordnance Manual, p. 19).
 */
const BEHIND: number = (60 - 34.91) * IN;

/** The base ring's radius: half its 10.3 in diameter (same table). */
const RING: number = 10.3 * 0.5 * IN;

/**
 * The screw's pitch: ten threads to the inch, Mordecai's mountain howitzer
 * screw, "finished in the same manner as the screw for a field carriage" (1849,
 * borrowed, provisional).
 */
const PITCH: number = IN / 10;

/** The base ring's fall at an elevation: its distance behind times the sine, less its radius times one less the cosine. */
function sinking(degrees: number): number {
  const turn: number = (degrees * Math.PI) / 180;
  return BEHIND * Math.sin(turn) - RING * (1 - Math.cos(turn));
}

describe("buildFieldGun", (): void => {
  test("couples the elevation screw to the base ring's fall at every whole degree from 8 down to 12 up", (): void => {
    const gun: Gun = requireArchetypeFixture(createCannonArchetype({ kind: "fieldGun" }));
    const findings: string[] = [];
    const top0: number = archetypeExtent(gun, "y", ["screw"]).high;
    let last: number = -Infinity;
    for (let degrees: number = -8; degrees <= 12; degrees++) {
      // Exercise the advertised endpoints exactly; their physical values are
      // checked independently below, without assuming identical roundoff order.
      const screw: number =
        degrees === -8
          ? -gun.affordance("screw").reverse!
          : degrees === 12
            ? gun.affordance("screw").travel!
            : (sinking(degrees) / PITCH) * 360;
      const posed: Gun = requireArchetypeFixture(gun.articulate({ screw }));
      const byElevation: Gun = requireArchetypeFixture(gun.articulate({ elevation: degrees }));
      if (!(Math.abs(requireArchetypeFixture(posed.travel("elevation")) - degrees) <= 1e-9 && Math.abs(requireArchetypeFixture(byElevation.travel("screw")) - screw) <= 1e-6))
        findings.push(`at ${degrees} the two inputs do not describe one coupling`);
      const launch: AutoMovieArchetypeCannon.ILaunch = requireArchetypeFixture(launchCannonArchetype(gun, { screw }));
      if (!(Math.abs(launch.direction.y - Math.sin((degrees * Math.PI) / 180)) <= 1e-9))
        findings.push(`at ${degrees} the screw-driven launch has the wrong direction`);
      const sunk: number = requireArchetypeFixture(posed.travel("screwRise"));
      const turned: number = requireArchetypeFixture(posed.travel("screw"));
      if (!(Math.abs(sunk - sinking(degrees)) <= 1e-9))
        findings.push(`at ${degrees} the screw sinks ${sunk}, not ${sinking(degrees)}`);
      // A tenth of an inch of fall turns the handle a whole turn.
      if (!(Math.abs(turned - (sinking(degrees) / PITCH) * 360) <= 1e-6))
        findings.push(`at ${degrees} the handle turns ${turned} degrees`);
      // The screw's head takes the rotating ring's reference height; this checks
      // vertical coupling, not contact along the fixed screw axis.
      const top: number = archetypeExtent(posed, "y", ["screw"]).high;
      if (!(Math.abs(top0 - top - sinking(degrees)) <= 1e-6))
        findings.push(`at ${degrees} the screw's head misses the ring reference height`);
      if (!(Math.abs(posed.affordance("screw").frame.translation.y - (gun.affordance("screw").frame.translation.y - sinking(degrees))) <= 1e-9))
        findings.push(`at ${degrees} the handle does not ride the screw's head`);
      const rise: IAutoMovieVector3 = AutoMovieArchetypeFrame.axis(posed.affordance("muzzle").frame, "y");
      if (!(rise.y > last)) findings.push(`at ${degrees} the muzzle does not rise with the screw`);
      last = rise.y;
      if (!AutoMovieEngineModelValidation.validateModel({ model: posed }).success)
        findings.push(`the pose at ${degrees} degrees is refused`);
    }
    assert.deepEqual(findings, []);
  });

  test("bounds the handle by its turns at 12 up and 8 down and leads the elevation from the screw", (): void => {
    const gun: Gun = requireArchetypeFixture(createCannonArchetype({ kind: "fieldGun" }));
    const handle = gun.affordance("screw");
    assert.ok(Math.abs(handle.travel! - (sinking(12) / PITCH) * 360) <= 1e-6, "travel");
    assert.ok(Math.abs(handle.reverse! + (sinking(-8) / PITCH) * 360) <= 1e-6, "reverse");
    assert.equal(handle.follows, undefined);
    assert.equal(gun.affordance("elevation").follows?.id, "screw");
  });

  test("refuses driving the screw and the elevation together", (): void => {
    const gun: Gun = requireArchetypeFixture(createCannonArchetype({ kind: "fieldGun" }));
    assertArchetypeRefused(gun.articulate({ screw: 0, elevation: 1 }), {});
  });
});

describe("buildFieldGun against the 1862 Ordnance Manual", (): void => {
  /** Its 6-pdr tube is 34.91 in from the trunnions to the muzzle's face (p. 19). */
  const TUBE: number = 34.91 * IN;

  function near(actual: number, expected: number, label: string): void {
    assert.ok(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
  }

  test("stands the trunnions 43.1 in up and 0.5 in behind the axle on 57 in wheels 60 in apart, weighing piece and carriage", (): void => {
    const gun: Gun = requireArchetypeFixture(createCannonArchetype({ kind: "fieldGun" }));
    const trunnions = gun.affordance("elevation").frame.translation;
    near(trunnions.y, 43.1 * IN, "trunnions' height");
    near(trunnions.z, -0.5 * IN, "trunnions behind the axle");
    near(archetypeExtent(gun, "y", ["wheel-left"]).size, 57 * IN, "wheel height");
    near(gun.affordance("leftSpin").frame.translation.x - gun.affordance("rightSpin").frame.translation.x, 60 * IN, "track");
    near(gun.body.mass, (884 + 900) * 0.45359237, "weight");
  });

  test("agrees with the carriage's table and the tube's on where the muzzle stands, the trail behind on the ground", (): void => {
    const gun: Gun = requireArchetypeFixture(createCannonArchetype({ kind: "fieldGun" }));
    const front: number = archetypeExtent(gun, "z", ["wheel-left"]).high;
    const muzzle: number = gun.affordance("muzzle").frame.translation.z;
    near(muzzle - front, 5.91 * IN, "muzzle ahead of the wheels (p. 74)");
    near(muzzle, TUBE - 0.5 * IN, "muzzle by the tube's table");
    near(front - archetypeExtent(gun, "z", ["trail"]).low, 116.6 * IN, "trail's end");
    near(archetypeExtent(gun, "y", ["stock"]).low, 0, "stock on the ground");
  });

  test("bores the vent through the breech's top at 80 degrees to the axis, a quarter bore above the bore's bottom", (): void => {
    const vent = requireArchetypeFixture(createCannonArchetype({ kind: "fieldGun" })).affordance("vent");
    const lean: number = (80 * Math.PI) / 180;
    near(vent.frame.translation.y, (43.1 + 10.3 / 2) * IN, "on the breech's top");
    near(vent.frame.translation.z, (34.91 - 0.5 - 57.5 + 3.67 / 4 - (10.3 / 2 - 3.67 / 2) / Math.tan(lean)) * IN, "orifice");
    const out: IAutoMovieVector3 = AutoMovieArchetypeFrame.axis(vent.frame, "y");
    near(out.y, Math.sin(lean), "leans up");
    near(out.z, -Math.cos(lean), "leans to the rear");
  });

  test("raises the muzzle about the trunnions from 8 degrees down to 12 up, and no further (p. 74)", (): void => {
    const gun: Gun = requireArchetypeFixture(createCannonArchetype({ kind: "fieldGun" }));
    const level: number = gun.affordance("muzzle").frame.translation.y;
    near(requireArchetypeFixture(gun.articulate({ elevation: 12 })).affordance("muzzle").frame.translation.y - level, TUBE * Math.sin((12 * Math.PI) / 180), "raised");
    near(level - requireArchetypeFixture(gun.articulate({ elevation: -8 })).affordance("muzzle").frame.translation.y, TUBE * Math.sin((8 * Math.PI) / 180), "lowered");
    for (const beyond of [13, -9]) assertArchetypeRefused(gun.articulate({ elevation: beyond }), {}, `${beyond}`);
  });
});
