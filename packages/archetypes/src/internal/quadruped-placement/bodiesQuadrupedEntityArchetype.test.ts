import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineEntity } from "@automovie/engine";
import type {
  AutoMovieQuadrupedLink,
  IAutoMovieLinkBody,
  IAutoMovieModelPart,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { QUADRUPED_SKELETON_BONES } from "../quadruped-anatomy/QUADRUPED_SKELETON_BONES";
import { QUADRUPED_ENTITY_IDENTITY } from "./QUADRUPED_ENTITY_IDENTITY";
import { QuadrupedRecord } from "./QuadrupedRecord";
import { bodiesQuadrupedEntityArchetype } from "./bodiesQuadrupedEntityArchetype";
import { rigQuadrupedEntityArchetype } from "./rigQuadrupedEntityArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const BONES: ReadonlySet<string> = new Set(QUADRUPED_SKELETON_BONES);

// The animal's link bodies, carried from its own rig at rest.
function bodiesOf<Affordance extends string, Dimension extends string>(
  animal: AutoMovieArchetype<Affordance, Dimension>,
): IAutoMovieLinkBody<AutoMovieQuadrupedLink>[] {
  const rig = rigQuadrupedEntityArchetype(animal);
  const rest: Readonly<Record<AutoMovieQuadrupedLink, IAutoMovieRigidTransform>> = AutoMovieEngineEntity.prepare<
    AutoMovieQuadrupedLink,
    string
  >({ id: animal.id, profile: "quadruped", rig, bodies: [], sites: [], slots: [], effectors: [] }).pose({
    root: QUADRUPED_ENTITY_IDENTITY,
    links: {},
    travels: {},
  }).links;
  return bodiesQuadrupedEntityArchetype(animal, QuadrupedRecord(animal).species, rig, rest);
}

describe("bodiesQuadrupedEntityArchetype", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));
  const bodies: IAutoMovieLinkBody<AutoMovieQuadrupedLink>[] = bodiesOf(horse);

  test("gives every part but the skin to exactly one link, each bar to its own, and the skin, which its bars deform, to none", (): void => {
    const carried: string[] = bodies.flatMap((body: IAutoMovieLinkBody<AutoMovieQuadrupedLink>): string[] => body.parts);
    assert.ok(horse.parts.some((part: IAutoMovieModelPart): boolean => part.id === "skin"), "the horse lays its skin");
    assert.deepEqual(
      [...carried].sort(),
      horse.parts
        .map((part: IAutoMovieModelPart): string => part.id)
        .filter((id: string): boolean => id !== "skin")
        .sort(),
    );
    for (const body of bodies)
      if (BONES.has(body.link)) assert.equal(body.parts[0], body.link);
  });

  test("rides the headed tack on the head, the other nodding tack on the neck, the quartered on the hindquarters and every other accessory on the trunk", (): void => {
    const harnessed = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "harness" }, 1));
    const collared = requireArchetypeFixture(AutoMovieArchetypeDog.create(
      { ...AutoMovieArchetypeDog.REFERENCE, collar: { width: 0.02, thickness: 0.003, leadLength: 0.6, leadRadius: 0.004 } },
      1,
    ));
    function expectCarried<Affordance extends string, Dimension extends string>(
      animal: AutoMovieArchetype<Affordance, Dimension>,
    ): void {
      const tacked = QuadrupedRecord(animal).species;
      const carried: IAutoMovieLinkBody<AutoMovieQuadrupedLink>[] = bodiesOf(animal);
      const owner = (link: AutoMovieQuadrupedLink): IAutoMovieLinkBody<AutoMovieQuadrupedLink> => {
        const body: IAutoMovieLinkBody<AutoMovieQuadrupedLink> | undefined = carried.find((each) => each.link === link);
        assert.ok(body !== undefined, link);
        return body;
      };
      for (const part of animal.parts) {
        if (BONES.has(part.id)) continue;
        if (
          part.geometry.type === "mesh" &&
          part.geometry.mesh.partSkin !== undefined
        ) {
          assert.ok(
            carried.every((body) => !body.parts.includes(part.id)),
            `${animal.archetype} ${part.id} has no rigid carrier`,
          );
          continue;
        }
        const link: AutoMovieQuadrupedLink = (tacked.headed ?? []).includes(part.id)
          ? "head"
          : tacked.nodding.includes(part.id)
            ? "neck"
            : (tacked.quartered ?? []).includes(part.id)
              ? "hindquarters"
              : "trunk";
        assert.ok(owner(link).parts.includes(part.id), `${animal.archetype} ${part.id} on ${link}`);
      }
    }
    expectCarried(harnessed);
    expectCarried(collared);
    assert.ok(bodiesOf(harnessed).some((body) => body.link === "hindquarters" && body.parts.includes("crupper") && body.parts.includes("breeching-1")));
    // The collar and its lead stay on the neck where the head turns on it.
    const neck = bodiesOf(collared).find((body) => body.link === "neck");
    assert.ok(neck !== undefined && neck.parts.includes("lead") && neck.parts.some((id: string): boolean => id.startsWith("collar")));
  });

  test("weighs the whole animal, each link the sum of its parts' masses", (): void => {
    const total: number = Object.values(horse.masses).reduce((sum: number, mass: number): number => sum + mass, 0);
    const weighed: number = bodies.reduce((sum: number, body): number => sum + body.body.mass, 0);
    assert.ok(Math.abs(weighed - total) < 1e-9 * total, `${weighed} vs ${total}`);
    for (const body of bodies) {
      const own: number = body.parts.reduce((sum: number, id: string): number => sum + (horse.masses[id] ?? 0), 0);
      assert.ok(Math.abs(body.body.mass - own) < 1e-12, body.link);
      assert.equal(body.body.centerOfMass === null, body.body.mass === 0, body.link);
    }
  });
});
