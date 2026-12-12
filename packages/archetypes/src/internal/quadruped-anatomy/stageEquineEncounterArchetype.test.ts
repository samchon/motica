import { qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { equineExpressionObservation } from "../test/archetypes/equineExpressionObservation";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { stageEquineEncounterArchetype } from "./stageEquineEncounterArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

describe("stageEquineEncounterArchetype", (): void => {
  const biter = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare", tempo: 0 }, 43));
  const bitten = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare", tempo: 0 }, 61));
  /** A walk from rest to rest along the +z heading. */
  function walk(animal: typeof biter, x: number, z: number, length: number, cruise: number) {
    return readArchetypeOperation(AutoMovieArchetypeRide.along(animal, {
      start: { x, z, heading: 0 },
      startSpeed: 0,
      cruise,
      endSpeed: 0,
      acceleration: 2,
      deceleration: 2,
      legs: [{ kind: "straight", length }],
    }));
  }
  const front = walk(biter, 0, 0, 0.05, 0.2);
  const mate = walk(bitten, 0.8, 0.8, 0.05, 0.2);
  const halt: IAutoMovieVector3 = mate.at(mate.duration).placement.translation;
  const away = walk(bitten, halt.x, halt.z, 0.8, 0.35);
  const bite = { horse: 0, kind: "bite", region: "neck", from: 1, to: 3, ease: 0.5 } as const;
  const still = requireArchetypeFixture(stageEquineEncounterArchetype([biter, bitten], [{ ride: front }, { ride: mate }], [bite]));
  const leaving = requireArchetypeFixture(stageEquineEncounterArchetype(
    [biter, bitten],
    [{ ride: front }, { ride: mate, retreat: { from: 1.2, ride: away } }],
    [bite],
  ));

  test("leaves the reach before a later retreat as it was without one", (): void => {
    const before = equineExpressionObservation.frame(still[0].at(1.15), "head");
    const after = equineExpressionObservation.frame(leaving[0].at(1.15), "head");
    assert.ok(vclose(after.translation, before.translation) && qclose(after.rotation, before.rotation));
  });

  test("meets the retreating neck where it is shown, not where it halted", (): void => {
    const shown = leaving[1].at(2);
    assert.ok(shown.placement.translation.z - halt.z > 0.2, "the bitten horse has left its halt");
    const head = equineExpressionObservation.bar(leaving[0].at(2), "head");
    const muzzle: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      head.to,
      AutoMovieEngineVector3.normalize(AutoMovieEngineVector3.subtract(head.to, head.from)),
      head.radius,
    );
    const gap: number = equineExpressionObservation.surface(equineExpressionObservation.bar(shown, "neck"), muzzle);
    assert.ok(Math.abs(gap) <= 1e-9, `${gap} m`);
  });
});
