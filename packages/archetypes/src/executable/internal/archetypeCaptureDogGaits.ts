import type { IAutoMovieResult } from "@automovie/interface";

import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { ArchetypeCaptureSubjectFactory } from "./capture-subjects/ArchetypeCaptureSubjectFactory";
import type { IArchetypeCaptureSubject } from "./capture-subjects/IArchetypeCaptureSubject";
import { createMovingArchetypeCaptureSubject } from "./capture-subjects/createMovingArchetypeCaptureSubject";
import { requireArchetypeFixture } from "../../internal/seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../../internal/seeded-parameters/readArchetypeOperation";

/**
 * Inspect the coarse dog rides at their faster experimental point speeds.
 *
 * @returns Trot and transverse-gallop subjects from the canonical pet cohort.
 */
export function archetypeCaptureDogGaits(): Readonly<
  Record<string, ArchetypeCaptureSubjectFactory>
> {
  const subjects: Record<string, ArchetypeCaptureSubjectFactory> = {};
  for (const [gait, speed] of [
    ["trot", 2.69],
    ["gallop", 4.34],
  ] as const)
    subjects[`ride-dog-${gait}`] = (): IArchetypeCaptureSubject => {
      const dog: Extract<ReturnType<typeof AutoMovieArchetypeDog.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
        requireArchetypeFixture(AutoMovieArchetypeDog.create(
          {
            ...AutoMovieArchetypeDog.REFERENCE,
            cohort: "pet",
            tempo: 0,
            collar: {
              width: 0.02,
              thickness: 0.003,
              leadLength: 0.6,
              leadRadius: 0.004,
            },
          },
          43,
        ));
      return createMovingArchetypeCaptureSubject(
        "dog",
        readArchetypeOperation(AutoMovieArchetypeQuadruped.ride(
          dog,
          {
            start: { x: 0, z: 0, heading: 0 },
            legs: [{ kind: "straight", length: 20 }],
            cruise: speed,
            startSpeed: speed,
            endSpeed: speed,
          },
          gait,
        )),
        dog,
      );
    };
  return subjects;
}
