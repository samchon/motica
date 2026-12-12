import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeHandgun } from "../../weapons/AutoMovieArchetypeHandgun";
import { createHandgunArchetype } from "./createHandgunArchetype";
import { HANDGUN_UNITS } from "./HANDGUN_UNITS";
import { revolverHandgunActions } from "./revolverHandgunActions";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
const CHAMBERS = ["chamber1", "chamber2", "chamber3", "chamber4", "chamber5", "chamber6"] satisfies `chamber${number}`[];

function revolver(d: Readonly<Partial<Record<AutoMovieArchetypeHandgun.Dimension, number>>>) {
  const builder: AutoMovieArchetypeBuilder<AutoMovieArchetypeHandgun.Affordance, AutoMovieArchetypeHandgun.Dimension> =
    new AutoMovieArchetypeBuilder({
      name: "revolver",
      material: "composite",
      draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeHandgun.Dimension>("handgun", HANDGUN_UNITS, undefined),
    });
  revolverHandgunActions(builder, d);
  return builder.build(1);
}

const SAA = revolver(requireArchetypeFixture(createHandgunArchetype({ frame: "revolver", model: "saa75" })).dimensions);

test("runs a Single Action Army from its hammer spur to its muzzle over Gun Tests' 13.0 in", (): void => {
  // The spur's tip stands 15 mm behind the backstrap at z = 0.
  assert.ok(Math.abs(SAA.affordance("muzzle").frame.translation.z + 0.015 - 13 * INCH) <= 1e-12);
});

test("lines the top chamber up with the barrel and indexes one chamber per full cock", (): void => {
  const muzzle: IAutoMovieVector3 = SAA.affordance("muzzle").frame.translation;
  const rest: IAutoMovieVector3[] = CHAMBERS.map((id) => SAA.affordance(id).frame.translation);
  const top: IAutoMovieVector3 = SAA.affordance("chamber1").frame.translation;
  assert.ok(Math.hypot(top.x, top.y - muzzle.y) <= 1e-12);
  const cocked = requireArchetypeFixture(SAA.articulate({ hammer: SAA.affordance("hammer").travel ?? Number.NaN }));
  // A sixth of a turn carries every chamber onto its neighbour's rest place, all the same way.
  const shifts: Set<number> = new Set();
  CHAMBERS.forEach((id, k): void => {
    const at: IAutoMovieVector3 = cocked.affordance(id).frame.translation;
    const gaps: number[] = rest.map((place) => Math.hypot(at.x - place.x, at.y - place.y, at.z - place.z));
    const nearest: number = Math.min(...gaps);
    assert.ok(nearest <= 1e-9, `${id} lands on a rest place`);
    shifts.add((gaps.indexOf(nearest) - k + 6) % 6);
  });
  assert.ok(shifts.size === 1 && (shifts.has(1) || shifts.has(5)), `shifts ${[...shifts]}`);
});
