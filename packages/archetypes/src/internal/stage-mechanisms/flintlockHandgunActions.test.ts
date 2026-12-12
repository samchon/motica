import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieQuaternion } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeHandgun } from "../../weapons/AutoMovieArchetypeHandgun";
import { createHandgunArchetype } from "./createHandgunArchetype";
import { flintlockHandgunActions } from "./flintlockHandgunActions";
import { HANDGUN_UNITS } from "./HANDGUN_UNITS";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function flintlock(model: "seaService" | "lightDragoon") {
  const builder: AutoMovieArchetypeBuilder<AutoMovieArchetypeHandgun.Affordance, AutoMovieArchetypeHandgun.Dimension> =
    new AutoMovieArchetypeBuilder({
      name: "flintlock",
      material: "composite",
      draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeHandgun.Dimension>("handgun", HANDGUN_UNITS, undefined),
    });
  flintlockHandgunActions(builder, requireArchetypeFixture(createHandgunArchetype({ frame: "flintlock", model })).dimensions);
  return builder.build(1);
}

/** The z component of a shape's rotated local axis. */
function along(rotation: IAutoMovieQuaternion, axis: "x" | "y" | "z"): number {
  return Math.abs(
    AutoMovieEngineQuaternion.rotateVector(rotation, { x: axis === "x" ? 1 : 0, y: axis === "y" ? 1 : 0, z: axis === "z" ? 1 : 0 }).z,
  );
}

/** The least z any of the gun's collision shapes reaches. */
function rearmost(gun: ReturnType<typeof flintlock>): number {
  let least: number = Infinity;
  for (const shape of gun.shapes()) {
    const { position, rotation } = shape.transform;
    const reach: number =
      shape.kind === "box"
        ? along(rotation, "x") * shape.halfExtents.x + along(rotation, "y") * shape.halfExtents.y + along(rotation, "z") * shape.halfExtents.z
        : shape.kind === "capsule"
          ? along(rotation, "y") * shape.halfLength + shape.radius
          : shape.kind === "sphere"
            ? shape.radius
            : NaN;
    assert.ok(reach >= 0, `${shape.id} is a ${shape.kind}`);
    least = Math.min(least, position.z - reach);
  }
  return least;
}

test("spans a flintlock pistol from its butt to its muzzle over the read overall length", (): void => {
  // Royal Museums Greenwich AAA2441, the Sea Service pistol: "Overall: 180 x 500 x 40 mm"
  // (https://rmg.co.uk/collections/objects/rmgc-object-2440); Museums Victoria ST 21852, the Light
  // Dragoon pistol, 39.7 cm long (https://collections.museumsvictoria.com.au/items/373561).
  for (const [model, length] of [
    ["seaService", 0.5],
    ["lightDragoon", 0.397],
  ] satisfies ["seaService" | "lightDragoon", number][]) {
    const gun = flintlock(model);
    const muzzle: number = gun.affordance("muzzle").frame.translation.z;
    assert.ok(Math.abs(muzzle - rearmost(gun) - length) <= 1e-12, `${model}: ${muzzle - rearmost(gun)} m, ${length} m read`);
  }
});
