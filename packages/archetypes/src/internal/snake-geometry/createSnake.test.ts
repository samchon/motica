import { AutoMovieEngineEntity } from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieEntity,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { createSnake } from "./createSnake";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The model's own placement. */
const ROOT: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};

test("lays the corn snake's band middle straight along -Z on eleven hinges a twelfth of its length apart", (): void => {
  const snake = requireArchetypeFixture(createSnake({}));
  // Florida Museum: most adults 0.76 to 1.22 m.
  assert.ok(Math.abs((snake.dimensions.length ?? Number.NaN) - 0.99) <= 1e-12);
  assert.ok((snake.dimensions.mass ?? Number.NaN) > 0);
  const hinges = snake.affordances.filter(({ kind }) => kind === "hinge");
  assert.deepEqual(
    hinges.map(({ id }) => id),
    Array.from({ length: 11 }, (_, i) => `segment${i + 1}`),
  );
  hinges.forEach(({ frame }, i) => {
    assert.ok(Math.abs(frame.translation.z + ((i + 1) * 0.99) / 12) <= 1e-12);
    assert.equal(frame.translation.x, 0);
  });
});

test("is an entity whose links chain head to tail and bend 90 degrees either way", (): void => {
  const entity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(requireArchetypeFixture(createSnake({})));
  const bone = (id: string): IAutoMovieArticulatedRig.IBone<string> =>
    entity.rig.bones.find(({ bone }) => bone === id)!;
  for (let k: number = 1; k <= 11; k++) {
    const link = bone(`segment${k}`);
    assert.equal(link.parent, k === 1 ? "root" : `segment${k - 1}`);
    assert.deepEqual(
      link.joint.type === "revolute" ? link.joint.limit : null,
      { type: "range", min: -90, max: 90 },
    );
  }
});

test("swings the body behind a bent neck sideways and leaves the head in place", (): void => {
  const prepared = AutoMovieEngineEntity.prepare(AutoMovieEngineEntity.fromModel(requireArchetypeFixture(createSnake({}))));
  const rest = prepared.pose({ root: ROOT, links: {}, travels: {} }).links;
  const bent = prepared.pose({ root: ROOT, links: {}, travels: { segment1: 30 } }).links;
  assert.deepEqual(bent.segment1!.position, rest.segment1!.position);
  // The last joint sits 10 twelfths of the length behind the bend.
  const lateral: number = Math.abs(bent.segment11!.position.x);
  assert.ok(Math.abs(lateral - ((10 * 0.99) / 12) * Math.sin(Math.PI / 6)) <= 1e-9, `${lateral}`);
});
