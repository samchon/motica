import { AutoMovieArchetypeCamel } from "../../animals/AutoMovieArchetypeCamel";
import { AutoMovieArchetypeDeer } from "../../animals/AutoMovieArchetypeDeer";
import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import { AutoMovieArchetypeDonkey } from "../../animals/AutoMovieArchetypeDonkey";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeMule } from "../../animals/AutoMovieArchetypeMule";
import { AutoMovieArchetypeOx } from "../../animals/AutoMovieArchetypeOx";
import { AutoMovieArchetypePony } from "../../animals/AutoMovieArchetypePony";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { ArchetypeCaptureSubjectFactory } from "./capture-subjects/ArchetypeCaptureSubjectFactory";
import type { IArchetypeCaptureSubject } from "./capture-subjects/IArchetypeCaptureSubject";
import { createMovingArchetypeCaptureSubject } from "./capture-subjects/createMovingArchetypeCaptureSubject";
import { createStillArchetypeCaptureSubject } from "./capture-subjects/createStillArchetypeCaptureSubject";
import { requireArchetypeFixture } from "../../internal/seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../../internal/seeded-parameters/readArchetypeOperation";

/**
 * The eight canonical coarse quadrupeds and the missing smaller-equid walks.
 *
 * @returns A named eight-kind panel and pony/donkey/mule walk consumers.
 */
export function archetypeCaptureQuadrupeds(): Readonly<
  Record<string, ArchetypeCaptureSubjectFactory>
> {
  const animals: Record<string, () => AutoMovieArchetype> = {
    horse: (): AutoMovieArchetype => requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "both" })),
    pony: (): AutoMovieArchetype => requireArchetypeFixture(AutoMovieArchetypePony.create({ tack: "both" })),
    donkey: (): AutoMovieArchetype => requireArchetypeFixture(AutoMovieArchetypeDonkey.create({ tack: "both" })),
    mule: (): AutoMovieArchetype => requireArchetypeFixture(AutoMovieArchetypeMule.create({ tack: "both" })),
    dog: (): AutoMovieArchetype => requireArchetypeFixture(AutoMovieArchetypeDog.create({
      ...AutoMovieArchetypeDog.REFERENCE,
      cohort: "pet",
      tempo: 0,
    })),
    ox: (): AutoMovieArchetype => requireArchetypeFixture(AutoMovieArchetypeOx.create(AutoMovieArchetypeOx.REFERENCE)),
    camel: (): AutoMovieArchetype => requireArchetypeFixture(AutoMovieArchetypeCamel.create(AutoMovieArchetypeCamel.REFERENCE)),
    deer: (): AutoMovieArchetype => requireArchetypeFixture(AutoMovieArchetypeDeer.create(AutoMovieArchetypeDeer.REFERENCE)),
  };
  const entries: Record<string, ArchetypeCaptureSubjectFactory> = {
    "canonical-quadrupeds": (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject(Object.fromEntries(
        Object.entries(animals).map(([model, create]): [string, AutoMovieArchetype] => [model, create()]),
      )),
  };
  for (const name of ["pony", "donkey", "mule"] as const)
    entries[`ride-${name}-walk`] = (): IArchetypeCaptureSubject => {
      const animal: AutoMovieArchetype = animals[name]!();
      return createMovingArchetypeCaptureSubject(
        name,
        readArchetypeOperation(AutoMovieArchetypeQuadruped.ride(
          animal,
          {
            start: { x: 0, z: 0, heading: 0 },
            legs: [{ kind: "straight", length: 8 }],
            cruise: 1.2,
            startSpeed: 1.2,
            endSpeed: 1.2,
          },
          "walk",
        )),
        animal,
      );
    };
  return entries;
}
