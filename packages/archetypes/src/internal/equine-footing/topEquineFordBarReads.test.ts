import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieModelPart,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { topEquineFordBarReads } from "./topEquineFordBarReads";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const DOG: AutoMovieArchetype = requireArchetypeFixture(AutoMovieArchetypeDog.create(
  { mass: 22, cohort: "pet" },
  43,
));
const TRUNK: AutoMovieArchetypeQuadrupedBody.IBarrelPart =
  AutoMovieArchetypeQuadruped.record(DOG).barrel.trunk;

/** The dog with its trunk centred 1 m up and turned by the rotation. */
function turned(
  rotation: IAutoMovieQuaternion,
): Pick<AutoMovieArchetype, "archetype" | "record" | "parts"> {
  return {
    archetype: DOG.archetype,
    record: DOG.record,
    parts: DOG.parts.map(
      (part: IAutoMovieModelPart): IAutoMovieModelPart =>
        part.id === "trunk"
          ? {
              ...part,
              transform: {
                translation: { x: 0, y: 1, z: 0 },
                rotation,
                scale: { x: 1, y: 1, z: 1 },
              },
            }
          : part,
    ),
  };
}

/** A turn about world X, degrees: the trunk's axis, its own Y, rises toward +Z. */
const pitch: (degrees: number) => IAutoMovieQuaternion =
  AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 });

describe("topEquineFordBarReads", (): void => {
  test("tops a level trunk by its half depth", (): void => {
    assert.ok(
      Math.abs(topEquineFordBarReads(turned(pitch(90))) - (1 + TRUNK.section.halfDepth)) <
        1e-12,
    );
  });

  test("tops a trunk rolled on its side by its half width", (): void => {
    // A quarter roll about its own axis first turns its lateral to −Z, which
    // the pitch then raises to +Y.
    const rolled: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      pitch(90),
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(90),
    );
    assert.ok(
      Math.abs(topEquineFordBarReads(turned(rolled)) - (1 + TRUNK.section.halfWidth)) <
        1e-12,
    );
  });

  test("adds the risen end of a raised trunk", (): void => {
    // Pitched to 60 degrees from upright, the axis's upper end rises a quarter
    // of the length.
    assert.ok(
      Math.abs(
        topEquineFordBarReads(turned(pitch(60))) -
          (1 + TRUNK.length / 4 + TRUNK.section.halfDepth),
      ) < 1e-12,
    );
  });
});
