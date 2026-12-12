import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import type { IEquineStirrupProps } from "./IEquineStirrupProps";
import { layEquineStirrup } from "./layEquineStirrup";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A round barrel along +Z with its axis 1.25 m up, the saddle edge above its
// flank and the tread hanging below and outside it.
const LEFT: IEquineStirrupProps = {
  side: "left",
  tread: { x: 0.375, y: 0.625, z: 0 },
  width: 0.125,
  drop: 0.5,
  leathers: [0.375, 0.75],
  saddle: { x: 0.25, y: 1.625 },
  barrel: {
    from: { x: 0, y: 1.25, z: -0.5 },
    to: { x: 0, y: 1.25, z: 0.5 },
    section: { halfWidth: 0.3, halfDepth: 0.3 },
  },
  color: "#5a3a22",
};

function lay(
  ...stirrups: readonly IEquineStirrupProps[]
): AutoMovieArchetype<
  AutoMovieArchetypeEquine.Affordance,
  AutoMovieArchetypeEquine.Dimension
> {
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeEquine.Affordance,
    AutoMovieArchetypeEquine.Dimension
  > = new AutoMovieArchetypeBuilder({
    name: "stirrup",
    material: "leather",
    draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeEquine.Dimension>(
      "stirrup",
      AutoMovieArchetypeEquine.UNITS,
      undefined,
      {},
    ),
  });
  builder.rod(
    "barrel",
    LEFT.barrel.section.halfWidth,
    LEFT.barrel.from,
    LEFT.barrel.to,
    { color: "#7a5c3c" },
  );
  for (const props of stirrups) layEquineStirrup(builder, props);
  return builder.build(1);
}

describe("layEquineStirrup", (): void => {
  test("lets the leather run from the shortest to the longest drop of its range", (): void => {
    const leather: IAutoMovieAffordance = lay(LEFT).affordance(
      "leftStirrupLeather",
    );
    assert.equal(leather.kind, "slider");
    assert.equal(leather.travel, 0.25);
    assert.equal(leather.reverse, 0.125);
  });

  test("widens the range to an authored drop outside it", (): void => {
    const longest: IAutoMovieAffordance = lay({
      ...LEFT,
      drop: 0.75,
    }).affordance("leftStirrupLeather");
    assert.equal(longest.travel, 0);
    assert.equal(longest.reverse, 0.375);
    const shorter: IAutoMovieAffordance = lay({
      ...LEFT,
      drop: 0.25,
    }).affordance("leftStirrupLeather");
    assert.equal(shorter.travel, 0.5);
    assert.equal(shorter.reverse, undefined);
  });

  test("hangs the stirrup at its tread with the tread's width, depth and drop", (): void => {
    const stirrup: IAutoMovieAffordance = lay(LEFT).affordance("leftStirrup");
    assert.deepEqual(stirrup.frame.translation, LEFT.tread);
    assert.equal(stirrup.width, LEFT.width);
    assert.equal(stirrup.length, LEFT.drop);
    assert.equal(stirrup.rides, "leftStirrupLevel");
  });

  test("carries the tread down the free run by the leather's travel", (): void => {
    const model: AutoMovieArchetype<
      AutoMovieArchetypeEquine.Affordance,
      AutoMovieArchetypeEquine.Dimension
    > = lay(LEFT, {
      ...LEFT,
      side: "right",
      tread: { ...LEFT.tread, x: -LEFT.tread.x },
    });
    const rest: IAutoMovieVector3 =
      model.affordance("leftStirrup").frame.translation;
    const leather: IAutoMovieAffordance =
      model.affordance("leftStirrupLeather");
    const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      leather.frame.rotation,
      { x: 1, y: 0, z: 0 },
    );
    // The slider's +X points from where the leather leaves the barrel down to
    // the iron.
    assert.ok(
      AutoMovieEngineVector3.dot(
        along,
        AutoMovieEngineVector3.subtract(rest, leather.frame.translation),
      ) > 0,
    );
    for (const travel of [0.25, -0.125]) {
      const moved: AutoMovieArchetype<
        AutoMovieArchetypeEquine.Affordance,
        AutoMovieArchetypeEquine.Dimension
      > = requireArchetypeFixture(model.articulate({ leftStirrupLeather: travel }));
      const shift: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        moved.affordance("leftStirrup").frame.translation,
        AutoMovieEngineVector3.addScaled(rest, along, travel),
      );
      assert.ok(AutoMovieEngineVector3.length(shift) < 1e-12);
      assert.deepEqual(
        moved.affordance("rightStirrup").frame,
        model.affordance("rightStirrup").frame,
      );
    }
    assert.deepEqual(
      requireArchetypeFixture(model.articulate({ leftStirrupLeather: 0 })).parts,
      model.parts,
    );
  });

  test("stretches only the free runs between the barrel and the moved iron", (): void => {
    const model: AutoMovieArchetype<
      AutoMovieArchetypeEquine.Affordance,
      AutoMovieArchetypeEquine.Dimension
    > = lay(LEFT);
    const ids: string[] = model.spans
      .map((span: { id: string }): string => span.id)
      .filter((id: string): boolean => id.startsWith("leather-left"));
    assert.equal(ids.length, 2);
    const moved: AutoMovieArchetype<
      AutoMovieArchetypeEquine.Affordance,
      AutoMovieArchetypeEquine.Dimension
    > = requireArchetypeFixture(model.articulate({ leftStirrupLeather: 0.25 }));
    for (const id of ids) {
      const before: AutoMovieArchetypeSpan.IState = requireArchetypeFixture(model.span(id));
      const after: AutoMovieArchetypeSpan.IState = requireArchetypeFixture(moved.span(id));
      assert.ok(AutoMovieEngineVector3.distance(after.from, before.from) < 1e-12);
      const grown: number =
        AutoMovieEngineVector3.distance(after.from, after.to) -
        AutoMovieEngineVector3.distance(before.from, before.to);
      // Each run is offset sideways from the slider's line by the eye's wrap,
      // so it grows by at most the travel.
      assert.ok(grown > 0.2 && grown <= 0.25 + 1e-12, `grew ${grown} m`);
    }
  });
});
