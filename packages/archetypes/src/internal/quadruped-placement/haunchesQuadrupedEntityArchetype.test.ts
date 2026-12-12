import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineEntity, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieQuadrupedLink,
  IAutoMovieEffector,
  IAutoMovieEntity,
  IAutoMovieModelPart,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import { QUADRUPED_ENTITY_IDENTITY } from "./QUADRUPED_ENTITY_IDENTITY";
import { QUADRUPED_ENTITY_SOLE } from "./QUADRUPED_ENTITY_SOLE";
import { haunchesQuadrupedEntityArchetype } from "./haunchesQuadrupedEntityArchetype";
import { ofQuadrupedEntityArchetype } from "./ofQuadrupedEntityArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("haunchesQuadrupedEntityArchetype", (): void => {
  const dog = requireArchetypeFixture(AutoMovieArchetypeDog.create({ ...AutoMovieArchetypeDog.REFERENCE }, 1));
  const entity: IAutoMovieEntity<AutoMovieQuadrupedLink> = ofQuadrupedEntityArchetype(dog);
  const rest: Readonly<Record<AutoMovieQuadrupedLink, IAutoMovieRigidTransform>> = AutoMovieEngineEntity.prepare(
    entity,
  ).pose({ root: QUADRUPED_ENTITY_IDENTITY, links: {}, travels: {} }).links;
  const pivot: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    AutoMovieEngineVector3.add(rest.leftForeScapula.position, rest.rightForeScapula.position),
    0.5,
  );

  /** How far a point drops below the pivot once the body turns back by an angle about the foreleg roots. */
  function drop(point: IAutoMovieVector3, angle: number): number {
    return (pivot.y - point.y) * Math.cos(angle) + (pivot.z - point.z) * Math.sin(angle);
  }

  test("finds the hindquarters' first point to reach the standing plane, and no hull point drops further", (): void => {
    const haunches: IAutoMovieEffector<AutoMovieQuadrupedLink> | null = haunchesQuadrupedEntityArchetype(
      dog,
      rest,
      entity.effectors,
    );
    assert.ok(haunches !== null, "a standing dog can sit");
    assert.deepEqual([haunches.id, haunches.kind, haunches.link, haunches.chain], ["haunches", "pelvis", "hindquarters", []]);

    // The soles stand on the floor at rest, so the plane lies at height 0.
    const height: number = pivot.y;
    const frame: IAutoMovieRigidTransform = rest.hindquarters;
    const contact: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      frame.position,
      AutoMovieEngineQuaternion.rotateVector(frame.rotation, haunches.contact.position),
    );
    // Its attitude is the sole's, pitched by the touch angle about model X.
    const pitch: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      AutoMovieEngineQuaternion.multiply(frame.rotation, haunches.contact.rotation),
      AutoMovieEngineQuaternion.inverse(QUADRUPED_ENTITY_SOLE),
    );
    assert.ok(Math.abs(pitch.y) < 1e-9 && Math.abs(pitch.z) < 1e-9, "a pitch about X alone");
    const angle: number = 2 * Math.atan2(pitch.x, pitch.w);
    assert.ok(angle > 0 && angle < Math.PI / 2, String(angle));
    assert.ok(Math.abs(drop(contact, angle) - height) < 1e-9, "the contact reaches the plane");

    const part: IAutoMovieModelPart | undefined = dog.parts.find((each: IAutoMovieModelPart): boolean => each.id === "hindquarters");
    const cell = dog.convexCells.get("hindquarters");
    assert.ok(part?.transform !== undefined && part.transform !== null && cell !== undefined, "the hindquarters have a hull");
    const placed = part.transform;
    for (const vertex of cell.points) {
      const point: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        placed.translation,
        AutoMovieEngineQuaternion.rotateVector(placed.rotation, vertex),
      );
      if (pivot.y - point.y >= height || pivot.z - point.z <= 0) continue;
      assert.ok(drop(point, angle) <= height + 1e-9, "no hull point passes below the plane first");
    }
  });

  test("finds none when no hull point reaches the plane before a quarter turn", (): void => {
    // A standing plane a hundred metres down lies beyond every point's reach.
    const deep: IAutoMovieEffector<AutoMovieQuadrupedLink>[] = entity.effectors.map(
      (foot: IAutoMovieEffector<AutoMovieQuadrupedLink>): IAutoMovieEffector<AutoMovieQuadrupedLink> => ({
        ...foot,
        contact: { ...foot.contact, position: { ...foot.contact.position, y: foot.contact.position.y - 100 } },
      }),
    );
    assert.equal(haunchesQuadrupedEntityArchetype(dog, rest, deep), null);
  });
});
