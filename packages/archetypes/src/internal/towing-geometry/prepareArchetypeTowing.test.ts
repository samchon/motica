import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieArchetypeError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeCart } from "../../index";
import type { IArchetypeTowingPlane } from "./IArchetypeTowingPlane";
import type { IArchetypeTowingPrepared } from "./IArchetypeTowingPrepared";
import { prepareArchetypeTowing } from "./prepareArchetypeTowing";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

type Cart = Extract<ReturnType<typeof AutoMovieArchetypeCart.create>, IAutoMovieResult.ISuccess<unknown>>["value"];
type Id = AutoMovieArchetypeCart.Affordance;

/** Level ground at height zero, read wherever the axle stands. */
function ground(x: number, z: number): IArchetypeTowingPlane {
  return { point: { x, y: 0, z }, normal: { x: 0, y: 1, z: 0 } };
}

describe("ArchetypeTowing.prepare", (): void => {
  test("returns every unavailable contact of a pushed trolley before solving the tow", (): void => {
    const trolley: Cart = requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "trolley" }));
    const result: ReturnType<typeof prepareArchetypeTowing> =
      prepareArchetypeTowing(trolley, "coupling", {
        type: "fixedGround",
        support: {
          kind: "fixedGround",
          axle: { x: 0, y: 0.3, z: 0 },
          front: { turn: "frontAxle", pivot: { x: 0, y: 0.3, z: 1 } },
          pitch: "drawbarPitch",
        },
      });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map((issue: IAutoMovieArchetypeError): unknown => issue.value), [
      "coupling", "frontAxle", "drawbarPitch",
    ]);
    for (const issue of result.errors) assert.equal(issue.axis, "affordance");
  });

  test("reads authored terrain instead of the trajectory datum under a single axle", (): void => {
    const gig: Cart = requireArchetypeFixture(AutoMovieArchetypeCart.create({
      kind: "cart",
      model: "dennettGig",
    }));
    const support =
      readArchetypeOperation(AutoMovieArchetypeCart.towing(gig));
    assert.ok(support.kind === "singleAxle");
    const hitch: IAutoMovieVector3 = gig.affordance("coupling").frame.translation;
    const datum: number = 2;

    const neutral: IArchetypeTowingPrepared<Id> = requireArchetypeFixture(prepareArchetypeTowing(gig, "coupling", {
      type: "singleAxle",
      support,
    }));
    const terrain: IArchetypeTowingPrepared<Id> = requireArchetypeFixture(prepareArchetypeTowing(gig, "coupling", {
      type: "terrain",
      support,
      ground,
    }));

    assert.equal(requireArchetypeFixture(neutral.ground(hitch, 0, datum)), datum);
    assert.ok(Math.abs(requireArchetypeFixture(terrain.ground(hitch, 0, datum))) <= 1e-12);
  });

  test("retains the front steering pivot on a level four-wheel carriage", (): void => {
    const carriage: Cart = requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "carriage" }));
    const support =
      readArchetypeOperation(AutoMovieArchetypeCart.towing(carriage));
    assert.ok(support.kind === "fixedGround");

    const level: IArchetypeTowingPrepared<Id> = requireArchetypeFixture(prepareArchetypeTowing(carriage, "coupling", {
      type: "fixedGround",
      support,
    }));

    assert.equal(level.front?.turn, "frontAxle");
    assert.deepEqual(
      level.front?.pivot,
      carriage.affordance("frontAxle").frame.translation,
    );
  });
});
