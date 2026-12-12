import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import type { IEquineFootworkInstant } from "./IEquineFootworkInstant";
import type { IEquineFootworkPlan } from "./IEquineFootworkPlan";
import type { IEquineFootworkSlideStop } from "./IEquineFootworkSlideStop";
import { prepareEquineFootwork } from "./prepareEquineFootwork";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const HOOVES: Readonly<
  Record<AutoMovieArchetypeQuadrupedBody.Limb, IAutoMovieVector3>
> = {
  leftFore: { x: 0.25, y: 0, z: 0.625 },
  rightFore: { x: -0.25, y: 0, z: 0.625 },
  leftHind: { x: 0.25, y: 0, z: -0.625 },
  rightHind: { x: -0.25, y: 0, z: -0.625 },
};

/** One 10 m leg at 2 m/s, gaining and shedding 1 m/s each second. */
function ride(
  legs: readonly AutoMovieArchetypeQuadruped.IRideLeg[],
): AutoMovieArchetypeQuadruped.IRideTrajectory {
  return {
    start: { x: 0, z: 0, heading: 0 },
    legs,
    cruise: 2,
    acceleration: 1,
    deceleration: 1,
  };
}

function prepare(
  trajectory: AutoMovieArchetypeQuadruped.IRideTrajectory,
  archetype: string = "horse",
): AutoMovieArchetype.IAdmission<IEquineFootworkPlan> {
  return prepareEquineFootwork(
    archetype,
    trajectory,
    readArchetypeOperation(AutoMovieArchetypeTrajectory.plan("horse", trajectory)),
    undefined,
    HOOVES,
    HOOVES,
    1.25,
    { end: { x: 0, y: 0.8, z: -1 }, radius: 0.05 },
  );
}

/** The refusal of the first leg's footwork for the reason given. */
function refused(result: AutoMovieArchetype.IAdmission<IEquineFootworkPlan>, reason: RegExp): void {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.ok(result.errors.some((error) =>
    error.domain === "archetype" &&
    error.axis === "legs[0].equineFootwork" &&
    reason.test(error.reason),
  ));
}

const SLIDE: IEquineFootworkSlideStop = {
  kind: "slide-stop",
  duration: 1.5,
  entry: 0.5,
  advance: 0.3,
};

describe("prepareEquineFootwork", (): void => {
  test("registers nothing for a ride without footwork", (): void => {
    const plan: IEquineFootworkPlan = requireArchetypeFixture(
      prepare(ride([{ kind: "straight", length: 10 }])),
    );
    assert.equal(plan.backing.size, 0);
    assert.deepEqual(plan.instants, []);
    assert.equal(plan.slide, undefined);
  });

  test("registers a rein-back on a backward walk from rest to rest", (): void => {
    const plan: IEquineFootworkPlan = requireArchetypeFixture(
      prepare(ride([
        { kind: "straight", length: 2, reverse: true, equineFootwork: { kind: "rein-back" } },
      ])),
    );
    assert.deepEqual([...plan.backing], [0]);
  });

  test("refuses a rein-back that walks forward or turns", (): void => {
    refused(
      prepare(
        ride([{ kind: "straight", length: 2, equineFootwork: { kind: "rein-back" } }]),
      ),
      /backward walk/,
    );
    refused(
      prepare(
        ride([
          {
            kind: "turn",
            radius: 5,
            angle: 90,
            reverse: true,
            equineFootwork: { kind: "rein-back" },
          },
        ]),
      ),
      /level straight/,
    );
  });

  test("refuses footwork for an animal that is no horse or pony", (): void => {
    refused(
      prepare(
        ride([{ kind: "straight", length: 2, reverse: true, equineFootwork: { kind: "rein-back" } }]),
        "dog",
      ),
      /horse or pony/,
    );
  });

  test("times a slide stop's entry, contact and end inside the terminal deceleration", (): void => {
    const trajectory: AutoMovieArchetypeQuadruped.IRideTrajectory = ride([
      { kind: "straight", length: 10, equineFootwork: SLIDE },
    ]);
    const end: number = readArchetypeOperation(AutoMovieArchetypeTrajectory.plan("horse", trajectory)).end;
    const plan: IEquineFootworkPlan = requireArchetypeFixture(prepare(trajectory));
    assert.deepEqual(plan.slide, { from: end - 1.5, contact: end - 1, advance: 0.3 });
    assert.deepEqual(
      plan.instants.map(
        (instant: IEquineFootworkInstant): [string, number] => [instant.label, instant.time],
      ),
      [
        ["slideStopEntry", end - 1.5],
        ["slideStopContact", end - 1],
        ["leftHindOn", end - 1],
        ["rightHindOn", end - 1],
        ["slideStopEnd", end],
      ],
    );
  });

  test("refuses a slide stop that is not the last leg or has no stance", (): void => {
    refused(
      prepare(
        ride([
          { kind: "straight", length: 10, equineFootwork: SLIDE },
          { kind: "straight", length: 10 },
        ]),
      ),
      /terminal deceleration/,
    );
    refused(
      prepare(
        ride([
          {
            kind: "straight",
            length: 10,
            equineFootwork: { ...SLIDE, entry: 1.5 },
          },
        ]),
      ),
      /terminal deceleration/,
    );
  });
});
