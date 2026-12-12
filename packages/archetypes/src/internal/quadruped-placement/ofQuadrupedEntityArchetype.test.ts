import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineEntity, AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieQuadrupedLink,
  IAutoMovieEffector,
  IAutoMovieEntity,
  IAutoMovieMotionSlot,
  IAutoMovieRigidTransform,
  IAutoMovieSite,
} from "@automovie/interface";

import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeOx } from "../../animals/AutoMovieArchetypeOx";
import { QUADRUPED_ENTITY_IDENTITY } from "./QUADRUPED_ENTITY_IDENTITY";
import { ofQuadrupedEntityArchetype } from "./ofQuadrupedEntityArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("ofQuadrupedEntityArchetype", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));
  const entity: IAutoMovieEntity<AutoMovieQuadrupedLink> = ofQuadrupedEntityArchetype(horse);
  const posed = AutoMovieEngineEntity.prepare(entity).pose({ root: QUADRUPED_ENTITY_IDENTITY, links: {}, travels: {} });

  test("stands on one foot per limb, each chain from the shoulder blade or femur to the pastern", (): void => {
    assert.deepEqual(
      entity.effectors.map((e: IAutoMovieEffector<AutoMovieQuadrupedLink>) => [e.id, e.kind, e.link, e.side]),
      [
        ["leftFore", "hoof", "leftForePastern", "left"],
        ["rightFore", "hoof", "rightForePastern", "right"],
        ["leftHind", "hoof", "leftHindPastern", "left"],
        ["rightHind", "hoof", "rightHindPastern", "right"],
      ],
    );
    const [fore, , hind] = entity.effectors;
    assert.ok(fore !== undefined && hind !== undefined);
    assert.deepEqual(fore.chain, ["leftForeScapula", "leftForeHumerus", "leftForeRadius", "leftForeCannon", "leftForePastern"]);
    assert.deepEqual(hind.chain, ["leftHindFemur", "leftHindTibia", "leftHindCannon", "leftHindPastern"]);
    // The carpus folds forward of the fore's cannon, the hock backward of the hind's.
    assert.deepEqual(fore.swingFold, { link: "leftForeCannon", direction: 1 });
    assert.deepEqual(hind.swingFold, { link: "leftHindCannon", direction: -1 });
  });

  test("puts every sole on the floor at rest, its +Y down", (): void => {
    // A floor-standing producer's origin is on the floor.
    for (const effector of entity.effectors) {
      const sole: IAutoMovieRigidTransform | undefined = posed.effectors[effector.id];
      assert.ok(sole !== undefined, effector.id);
      assert.ok(Math.abs(sole.position.y) < 1e-9, `${effector.id} sole at ${sole.position.y}`);
      assert.ok(vclose(AutoMovieEngineQuaternion.rotateVector(sole.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: -1, z: 0 }, 1e-9));
    }
  });

  test("keeps each root contact at its affordance frame, and only its slots", (): void => {
    assert.ok(entity.sites.length > 0);
    for (const site of entity.sites) {
      const affordance = horse.affordances.find((each) => each.id === site.id);
      const placed: IAutoMovieRigidTransform | undefined = posed.sites[site.id];
      assert.ok(affordance !== undefined && placed !== undefined, site.id);
      assert.ok(vclose(placed.position, affordance.frame.translation, 1e-9), site.id);
    }
    const ids: ReadonlySet<string> = new Set(entity.sites.map((site: IAutoMovieSite<AutoMovieQuadrupedLink>): string => site.id));
    assert.ok(entity.slots.every((slot: IAutoMovieMotionSlot.ISlot): boolean => ids.has(slot.site)));
  });

  test("puts each contact on the link that carries it in every ride", (): void => {
    // The roper's head and horns targets ride the head; the heel target between the hocks the trunk.
    const ox = requireArchetypeFixture(AutoMovieArchetypeOx.create({ ...AutoMovieArchetypeOx.REFERENCE }, 1));
    const sites: ReadonlyMap<string, AutoMovieQuadrupedLink> = new Map(
      ofQuadrupedEntityArchetype(ox).sites.map(
        (site: IAutoMovieSite<AutoMovieQuadrupedLink>): [string, AutoMovieQuadrupedLink] => [site.id, site.link],
      ),
    );
    assert.equal(sites.get("head"), "head");
    assert.equal(sites.get("horns"), "head");
    assert.equal(sites.get("hind"), "trunk");
  });

  test("adds a pelvis contact only when asked", (): void => {
    const dog = requireArchetypeFixture(AutoMovieArchetypeDog.create({ ...AutoMovieArchetypeDog.REFERENCE }, 1));
    const ids = (options?: { pelvis: boolean }): string[] =>
      ofQuadrupedEntityArchetype(dog, options).effectors.map((e: IAutoMovieEffector<AutoMovieQuadrupedLink>): string => e.id);
    assert.deepEqual(ids(), ["leftFore", "rightFore", "leftHind", "rightHind"]);
    assert.deepEqual(ids({ pelvis: true }), ["leftFore", "rightFore", "leftHind", "rightHind", "haunches"]);
  });
});
