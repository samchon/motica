import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { nclose, qclose, throwsError, vclose } from "@automovie/config";
import { IAutoMovieCompiledFormation, IAutoMovieCompiledFormationHero, IAutoMovieCompiledFormationLod, IAutoMovieCompiledInstancePrototype, IAutoMovieCompiledInstanceSet, type IAutoMovieCompiledShotSource, IAutoMovieFormationChunk, IAutoMovieFormationDesign, type IAutoMovieFormationSlot, type IAutoMovieFormationSlotMotion, IAutoMovieInstanceChunk, IAutoMovieInstanceSetDesign, type IAutoMovieInstanceSetPlacement, type IAutoMovieInstanceSlot, IAutoMovieModel, IAutoMovieModelLod, type IAutoMovieQuaternion, type IAutoMovieSelectInstancePrototype, type IAutoMovieVector3, IAutoMovieWorldRoute, IAutoMovieWorldSurface } from "@automovie/interface";
import { describe, it, test } from "vitest";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { createModel } from "../internal/test/engine/createModel";
import { test12ValuesClose } from "../internal/test/engine/test12ValuesClose";
import { createInstanceVariationPlacement as crowd } from "../internal/test/population/createInstanceVariationPlacement";
import { GEOMETRY_FORMATION_TEST_LOOKING_AWAY as LOOKING_AWAY } from "../internal/test/population/GEOMETRY_FORMATION_TEST_LOOKING_AWAY";
import { GEOMETRY_FORMATION_TEST_WORLD as WORLD } from "../internal/test/population/GEOMETRY_FORMATION_TEST_WORLD";
import { geometryFormationTestCompiledShot as compiledShot } from "../internal/test/population/geometryFormationTestCompiledShot";
import { geometryFormationTestContract as contract } from "../internal/test/population/geometryFormationTestContract";
import { geometryFormationTestGroundAt as groundAt } from "../internal/test/population/geometryFormationTestGroundAt";
import { geometryFormationTestMeasure as measure } from "../internal/test/population/geometryFormationTestMeasure";
import { geometryFormationTestRemoveSlotFive as removeSlotFive } from "../internal/test/population/geometryFormationTestRemoveSlotFive";
import { geometryFormationTestUnit as unit } from "../internal/test/population/geometryFormationTestUnit";
import { INSTANCE_SLOT_TEST_ROAD as road } from "../internal/test/population/INSTANCE_SLOT_TEST_ROAD";
import { instanceSlotTestExplicit } from "../internal/test/population/instanceSlotTestExplicit";
import { instanceSlotTestLattice } from "../internal/test/population/instanceSlotTestLattice";
import { instanceSlotTestOnRoad as onRoad } from "../internal/test/population/instanceSlotTestOnRoad";
import { instanceSlotTestPlacement as placement } from "../internal/test/population/instanceSlotTestPlacement";
import { instanceSlotTestScatter as scatter } from "../internal/test/population/instanceSlotTestScatter";
import { sampleInstanceVariationSlots as slots } from "../internal/test/population/sampleInstanceVariationSlots";
import { AutoMovieEngineMath } from "../math/AutoMovieEngineMath";
import { AutoMovieEngineWorld } from "../space/AutoMovieEngineWorld";
import { AutoMovieEngineCanonicalJson } from "../text/AutoMovieEngineCanonicalJson";
import { AutoMovieEngineFormationChunkSize } from "./AutoMovieEngineFormationChunkSize";
import { AutoMovieEngineInstanceChunkSize } from "./AutoMovieEngineInstanceChunkSize";
import { AutoMovieEnginePopulationFormation } from "./AutoMovieEnginePopulationFormation";
import { AutoMovieEnginePopulationRuntime } from "./AutoMovieEnginePopulationRuntime";

describe("prepareCompiledFormationSlot", (): void => {
  it("binds the terrain and promoted slots once for interleaved static reads", (): void => {
    const formation: IAutoMovieCompiledFormation = compiledFormation(23);
    let terrainReads: number = 0;
    let heroReads: number = 0;
    const read = AutoMovieEnginePopulationRuntime.prepareCompiledFormationSlot({
      ...formation,
      get ground(): IAutoMovieWorldSurface[] {
        ++terrainReads;
        return formation.ground;
      },
      get heroes(): IAutoMovieCompiledFormation["heroes"] {
        ++heroReads;
        return formation.heroes;
      },
    });
    const readFlat =
      AutoMovieEnginePopulationRuntime.prepareCompiledFormationSlot({
        ...compiledFormation(23),
        ground: [],
      });

    assert.deepEqual([terrainReads, heroReads], [1, 1]);
    const rear: IAutoMovieFormationSlot = read(2);
    const hero: IAutoMovieFormationSlot = read(1);
    const front: IAutoMovieFormationSlot = read(0);

    // A 90-degree heading turns four metres of rank depth into +X. The bank
    // raises the middle rank by two metres relative to the anchor. The last
    // rank is outside the bank and retains the anchor height.
    assert.ok(vclose(front.position, { x: 4, y: 5, z: 2 }, 1e-12));
    assert.ok(vclose(hero.position, { x: 8, y: 7, z: 2 }, 1e-12));
    assert.ok(vclose(rear.position, { x: 12, y: 5, z: 2 }, 1e-12));
    assert.ok(vclose(readFlat(1).position, { x: 8, y: 5, z: 2 }, 1e-12));
    assert.deepEqual([front.node, front.actor], [
      "formation:line:slot:000000",
      null,
    ]);
    assert.deepEqual([hero.node, hero.actor, hero.model, hero.facingDeg], [
      "guide",
      "guide",
      "member",
      90,
    ]);
    assert.deepEqual(read(2), rear);
    assert.deepEqual(read(1), hero);
    assert.deepEqual([terrainReads, heroReads], [1, 1]);
  });

  it("binds motion phase to the full seed and slot independently of placement", (): void => {
    const seed: number = 23;
    const highWordSeed: number = seed + 2 ** 32;
    // This reader supplies a position already prepared by the caller.
    const position = (slot: number): IAutoMovieVector3 => ({
      x: slot,
      y: 0,
      z: 0,
    });
    const read = AutoMovieEnginePopulationRuntime.prepareCompiledFormationSlot(
      compiledFormation(seed),
      position,
    );
    const readHighWord =
      AutoMovieEnginePopulationRuntime.prepareCompiledFormationSlot(
        compiledFormation(highWordSeed),
        position,
      );
    const hero: IAutoMovieFormationSlot = read(1);
    const otherSeed: IAutoMovieFormationSlot = readHighWord(1);
    const otherSlot: IAutoMovieFormationSlot = read(0);

    const phaseDomain: number = 0x70686173;
    assert.equal(
      hero.motionPhase,
      AutoMovieEngineMath.seededValue(seed, 1, phaseDomain),
    );
    assert.equal(
      otherSeed.motionPhase,
      AutoMovieEngineMath.seededValue(highWordSeed, 1, phaseDomain),
    );
    assert.equal(
      otherSlot.motionPhase,
      AutoMovieEngineMath.seededValue(seed, 0, phaseDomain),
    );
    assert.notEqual(hero.motionPhase, otherSeed.motionPhase);
    assert.notEqual(hero.motionPhase, otherSlot.motionPhase);
    assert.deepEqual(hero.position, { x: 1, y: 0, z: 0 });
    assert.deepEqual(read(1), hero);
  });

  it("refuses values on either side of the slot range without affecting valid reads", (): void => {
    const read = AutoMovieEnginePopulationRuntime.prepareCompiledFormationSlot(
      compiledFormation(23),
    );
    for (const slot of [-1, 3])
      assert.throws((): IAutoMovieFormationSlot => read(slot), {
        name: "RangeError",
        message: `Formation "line" slot ${slot} is outside 0..2.`,
      });
    assert.equal(read(2).node, "formation:line:slot:000002");
  });
});

/** Supply the compact record without invoking the formation compiler. */
function compiledFormation(seed: number): IAutoMovieCompiledFormation {
  const bank: IAutoMovieWorldSurface = {
    id: "bank",
    polygon: [
      { x: 2, z: 0 },
      { x: 9, z: 0 },
      { x: 9, z: 4 },
      { x: 2, z: 4 },
    ],
    height: { kind: "plane", originHeight: 9, slopeX: 0.5, slopeZ: 0 },
    walkable: true,
  };
  return {
    version: 1,
    id: "line",
    count: 3,
    anonymousCount: 2,
    model: "member",
    layout: {
      kind: "line",
      files: 1,
      ranks: 3,
      spacing: { lateral: 1, depth: 4 },
    },
    anchor: { x: 4, y: 5, z: 2 },
    ground: [bank],
    facingDeg: 90,
    seed,
    bounds: { min: { x: 4, y: 5, z: 2 }, max: { x: 12, y: 7, z: 2 } },
    centroid: { x: 8, y: 17 / 3, z: 2 },
    projectionRadius: 0.5,
    chunks: [],
    heroes: [
      {
        slot: 1,
        actor: "guide",
        transform: {
          translation: { x: 8, y: 7, z: 2 },
          rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
          scale: { x: 1, y: 1, z: 1 },
        },
      },
    ],
    lod: [],
    phase: { seed: AutoMovieEngineMath.mixSeed(seed, 0x70686173) },
    digest: "",
  };
}

describe("AutoMovieEnginePopulationRuntime.materializeCompiledFormation", (): void => {
  /**
   * One chunk plus one member, in a single rank one metre apart along x.
   *
   * File `slot` stands at `x = slot - 512`, so the rank spans -512 to 512 and the
   * first chunk ends one metre short of the last member.
   */
  function column(
    overrides: Partial<IAutoMovieFormationDesign> = {},
  ): IAutoMovieFormationDesign {
    return {
      id: "column",
      model: "member",
      count: AutoMovieEngineFormationChunkSize + 1,
      layout: {
        kind: "line",
        files: AutoMovieEngineFormationChunkSize + 1,
        ranks: 1,
        spacing: { lateral: 1, depth: 1 },
      },
      anchor: { x: 0, y: 0, z: 0 },
      facingDeg: 0,
      seed: 11,
      capabilities: [],
      // Out of slot order on purpose: the compiled heroes are ordered by slot.
      heroOverrides: [
        { slot: AutoMovieEngineFormationChunkSize, actor: "rear" },
        { slot: 0, actor: "front" },
      ],
      ...overrides,
    };
  }

  /** One fresh skeletonless box model group carrying the given id. */
  function model(id: string): IAutoMovieModel {
    return {
      ...createModel(null),
      id,
    };
  }

  /**
   * A declared hero tier, a near tier of the base group, and a far tier of a
   * group nobody supplied.
   */
  const TIERS: IAutoMovieModelLod[] = [
    { tier: "hero", maxDistance: 2, model: "member-hero" },
    { tier: "near", maxDistance: 20, model: "member" },
    { tier: "far", maxDistance: null, model: "member-far" },
  ];

  /** The supplied model groups: the base and its hero group, but no far group. */
  function groups(): Map<string, IAutoMovieModel> {
    return new Map([
      ["member", model("member")],
      ["member-hero", model("member-hero")],
    ]);
  }

  /** The Node builder's digest of one value's canonical JSON. */
  function nodeDigest(value: unknown): string {
    return `sha256:${createHash("sha256").update(AutoMovieEngineCanonicalJson.canonicalize(value), "utf8").digest("hex")}`;
  }

  /** A flat rectangle from one ground-plan point to another, `width` across. */
  function strip(
    id: string,
    from: { x: number; z: number },
    to: { x: number; z: number },
    width: number,
  ): IAutoMovieWorldSurface {
    return AutoMovieEngineWorld.ramp({
      id,
      from,
      to,
      width,
      baseHeight: 0,
      rise: 0,
      walkable: true,
    });
  }

  /**
   * A formation compiles to compact placement laws, summaries and repeatable
   * digests.
   *
   * Hand geometry anchors one rank of 1,025 members a metre apart. Node crypto
   * independently hashes bytes from the shared canonicalizer; this checks the
   * engine's digest implementation for these records, not every canonicalization
   * decision or historical compiled identity.
   *
   * Scenarios:
   *
   * 1. One member past a chunk makes two chunks: the first 1,024 members and the
   *    last one, each with its exact bounds and centroid, and each counting its
   *    anonymous members after the hero standing in it is excluded.
   * 2. Heroes compile in slot order at their authored unturned positions, with a
   *    heading quaternion; a quarter heading turns that quaternion a quarter
   *    about +Y.
   * 3. Anonymous tiers drop the design's declared hero tier and keep the rest in
   *    order; a tier whose model group is supplied carries the Node digest of
   *    that group, and every tier carries its runtime model id. A formation
   *    declaring no tiers draws through one unbounded near tier of its base
   *    group.
   * 4. The member radius is the largest tier radius, a tier without one borrowing
   *    the base group's, then half a metre, and never below a centimetre.
   * 5. Only terrain reaching the rank's own footprint is snapshotted, in declared
   *    order; a surface beyond it on each of the four sides is dropped.
   * 6. The record's digest is the Node digest of every other field, identical for
   *    identical input and different for another seed, with and without terrain.
   * 7. Omitted tiers, model groups, radii and terrain compile a record with no
   *    terrain, one near tier and a half-metre radius, and a hero outside the
   *    formation refuses compilation.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Runs materializeCompiledFormation and asserts chunk/whole bounds, hero placement/count, applicable tiers, measured/fallback radii, terrain selection and canonical digest; wrong chunk folds, default tier policy or selected terrain change observable fields.
   * @evidence contracts/development/testing.md#independent-expectations The authored 1025-member rank at x=slot-512 gives first-chunk extrema -512..511 and mean -0.5, last point 512 and whole mean zero. Literal hero quaternions, runtime model ids and terrain rectangle overlap anchor geometry/identity. Node SHA checks the portable hash while canonical text is shared; missing-radius expectations pin policy rather than geometric enclosure, and unencodable-group cases check continuation rather than independently verify the fallback marker digest.
   * @evidence contracts/development/common.md#meaningful-documentation Chunk limits, hero ordering, anonymous tiers, radius selection and terrain snapshots exercise the compiled record. An independent digest and omitted declarations pin its stable data.
   */
  test("A formation compiles to compact placement laws, summaries and repeatable digests", (): void => {
    // 1. Chunks.
    const compiled: IAutoMovieCompiledFormation =
      AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
        formation: column(),
      });
    const [first, last]: IAutoMovieFormationChunk[] = compiled.chunks;
    assert.deepEqual(namedFacts([
        ["two", (): boolean => compiled.chunks.length === 2],
        [
          "firstRange",
          (): boolean =>
            first!.index === 0 && first!.start === 0 && first!.count === 1_024,
        ],
        ["firstAnonymous", (): boolean => first!.anonymousCount === 1_023],
        [
          "firstBounds",
          (): boolean =>
            vclose(first!.bounds.min, { x: -512, y: 0, z: 0 }, 0) &&
            vclose(first!.bounds.max, { x: 511, y: 0, z: 0 }, 0),
        ],
        [
          "firstCentroid",
          (): boolean => vclose(first!.centroid, { x: -0.5, y: 0, z: 0 }, 1e-9),
        ],
        [
          "lastRange",
          (): boolean =>
            last!.index === 1 && last!.start === 1_024 && last!.count === 1,
        ],
        ["lastAnonymous", (): boolean => last!.anonymousCount === 0],
        [
          "lastBounds",
          (): boolean =>
            vclose(last!.bounds.min, { x: 512, y: 0, z: 0 }, 0) &&
            vclose(last!.bounds.max, { x: 512, y: 0, z: 0 }, 0),
        ],
        [
          "lastCentroid",
          (): boolean => vclose(last!.centroid, { x: 512, y: 0, z: 0 }, 0),
        ],
        [
          "total",
          (): boolean =>
            compiled.count === 1_025 && compiled.anonymousCount === 1_023,
        ],
        [
          "totalBounds",
          (): boolean =>
            nclose(compiled.bounds.min.x, -512, 0) &&
            nclose(compiled.bounds.max.x, 512, 0),
        ],
        [
          "totalCentroid",
          (): boolean => vclose(compiled.centroid, { x: 0, y: 0, z: 0 }, 1e-9),
        ],
      ]), {
        two: true,
        firstRange: true,
        firstAnonymous: true,
        firstBounds: true,
        firstCentroid: true,
        lastRange: true,
        lastAnonymous: true,
        lastBounds: true,
        lastCentroid: true,
        total: true,
        totalBounds: true,
        totalCentroid: true,
      }, "one member past a chunk compiles to two exact chunks");

    // 2. Heroes.
    const turned: IAutoMovieCompiledFormation =
      AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
        formation: column({ facingDeg: 90 }),
      });
    assert.deepEqual(namedFacts([
        [
          "order",
          (): boolean =>
            compiled.heroes
              .map((hero: IAutoMovieCompiledFormationHero): string => hero.actor)
              .join(",") === "front,rear",
        ],
        [
          "front",
          (): boolean =>
            vclose(
              compiled.heroes[0]!.transform.translation,
              { x: -512, y: 0, z: 0 },
              0,
            ),
        ],
        [
          "rear",
          (): boolean =>
            vclose(
              compiled.heroes[1]!.transform.translation,
              { x: 512, y: 0, z: 0 },
              0,
            ),
        ],
        [
          "unturned",
          (): boolean =>
            qclose(
              compiled.heroes[0]!.transform.rotation,
              { x: 0, y: 0, z: 0, w: 1 },
              1e-12,
            ),
        ],
        [
          "unitScale",
          (): boolean =>
            vclose(compiled.heroes[0]!.transform.scale, { x: 1, y: 1, z: 1 }, 0),
        ],
        [
          "quarter",
          (): boolean =>
            qclose(
              turned.heroes[0]!.transform.rotation,
              { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
              1e-12,
            ),
        ],
      ]), {
        order: true,
        front: true,
        rear: true,
        unturned: true,
        unitScale: true,
        quarter: true,
      }, "heroes compile in slot order at their slot, turned by the heading");

    // 3. Tiers.
    const models: Map<string, IAutoMovieModel> = groups();
    const withTiers: IAutoMovieCompiledFormation =
      AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
        formation: column({ lod: TIERS }),
        models,
      });
    assert.deepEqual(namedFacts([
        [
          "tiers",
          (): boolean =>
            withTiers.lod
              .map(
                (item: IAutoMovieCompiledFormationLod): "hero" | "near" | "far" =>
                  item.tier,
              )
              .join(",") === "near,far",
        ],
        [
          "nearDigest",
          (): boolean =>
            withTiers.lod[0]!.modelDigest === nodeDigest(models.get("member")),
        ],
        [
          "models",
          (): boolean =>
            withTiers.lod
              .map(
                (item: IAutoMovieCompiledFormationLod): string =>
                  item.runtimeModel,
              )
              .join() === "automovie:model:member,automovie:model:member-far" &&
            withTiers.lod
              .map((item: IAutoMovieCompiledFormationLod): string => item.model)
              .join() === "member,member-far",
        ],
        [
          "defaultTier",
          (): boolean =>
            compiled.lod.length === 1 &&
            compiled.lod[0]!.tier === "near" &&
            compiled.lod[0]!.maxDistance === null &&
            compiled.lod[0]!.model === "member",
        ],
      ]), {
        tiers: true,
        nearDigest: true,
        models: true,
        defaultTier: true,
      }, "anonymous tiers drop the hero tier and bind each model group digest");

    // 4. Radius.
    function radius(
      radii: ReadonlyArray<readonly [string, number]>,
      lod: IAutoMovieModelLod[] = TIERS,
    ): number {
      return AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
        formation: column({ lod }),
        models,
        projectionRadii: new Map(radii),
      }).projectionRadius;
    }
    assert.deepEqual(namedFacts([
        [
          "largest",
          (): boolean =>
            nclose(
              radius([
                ["member", 0.4],
                ["member-far", 1.2],
              ]),
              1.2,
              0,
            ),
        ],
        ["borrowsBase", (): boolean => nclose(radius([["member", 0.4]]), 0.4, 0)],
        ["halfMetre", (): boolean => nclose(radius([]), 0.5, 0)],
        [
          "centimetreFloor",
          (): boolean => nclose(radius([["member", 0.001]], []), 0.01, 0),
        ],
      ]), {
        largest: true,
        borrowsBase: true,
        halfMetre: true,
        centimetreFloor: true,
      }, "the member radius is the largest tier radius with its fallbacks");

    // 5. Terrain snapshot. The rank's footprint is x in [-512, 512] at z = 0.
    const under: IAutoMovieWorldSurface = strip(
      "under",
      { x: -600, z: 0 },
      { x: 600, z: 0 },
      2,
    );
    const alsoUnder: IAutoMovieWorldSurface = strip(
      "also-under",
      { x: -10, z: 0 },
      { x: 10, z: 0 },
      2,
    );
    const grounded: IAutoMovieCompiledFormation =
      AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
        formation: column(),
        surfaces: [
          strip("east", { x: 600, z: 0 }, { x: 700, z: 0 }, 2),
          alsoUnder,
          strip("west", { x: -700, z: 0 }, { x: -600, z: 0 }, 2),
          strip("north", { x: -10, z: 7.5 }, { x: 10, z: 7.5 }, 5),
          under,
          strip("south", { x: -10, z: -7.5 }, { x: 10, z: -7.5 }, 5),
        ],
      });
    assert.deepEqual(namedFacts([
        [
          "reaching",
          (): boolean =>
            grounded.ground
              .map((surface: IAutoMovieWorldSurface): string => surface.id)
              .join(",") === "also-under,under",
        ],
        [
          "levelSummary",
          (): boolean =>
            vclose(grounded.bounds.min, compiled.bounds.min, 0) &&
            vclose(grounded.bounds.max, compiled.bounds.max, 0),
        ],
      ]), { reaching: true, levelSummary: true }, "only terrain reaching the footprint is snapshotted, in declared order");

    // 6. Digest.
    const { digest, ...core }: IAutoMovieCompiledFormation = compiled;
    const {
      digest: groundedDigest,
      ...groundedCore
    }: IAutoMovieCompiledFormation = grounded;
    assert.deepEqual(namedFacts([
        ["node", (): boolean => digest === nodeDigest(core)],
        [
          "nodeGrounded",
          (): boolean => groundedDigest === nodeDigest(groundedCore),
        ],
        [
          "repeatable",
          (): boolean =>
            AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
              formation: column(),
            }).digest === digest,
        ],
        [
          "seed",
          (): boolean =>
            AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
              formation: column({ seed: 12 }),
            }).digest !== digest,
        ],
        ["terrain", (): boolean => groundedDigest !== digest],
      ]), {
        node: true,
        nodeGrounded: true,
        repeatable: true,
        seed: true,
        terrain: true,
      }, "the digest is the Node digest of the record and follows its input");

    // 7. Defaults and refusal.
    assert.deepEqual(namedFacts([
        ["noTerrain", (): boolean => compiled.ground.length === 0],
        ["halfMetre", (): boolean => nclose(compiled.projectionRadius, 0.5, 0)],
        [
          "heroOutside",
          (): boolean =>
            throwsError(
              (): IAutoMovieCompiledFormation =>
                AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
                  formation: column({
                    count: 2,
                    layout: {
                      kind: "line",
                      files: 2,
                      ranks: 1,
                      spacing: { lateral: 1, depth: 1 },
                    },
                    heroOverrides: [{ slot: 5, actor: "outside" }],
                  }),
                }),
              'Formation "column" slot 5 is outside 0..1',
            ),
        ],
      ]), { noTerrain: true, halfMetre: true, heroOutside: true }, "defaults compile a bare record and a hero outside the unit refuses");
  });
});

describe("AutoMovieEnginePopulationRuntime.compiledFormationSlot", (): void => {
  /** Thirty dressed members in five files, two of them promoted to heroes. */
  function unit(): IAutoMovieFormationDesign {
    return {
      id: "levy",
      model: "member",
      count: 30,
      layout: {
        kind: "line",
        files: 5,
        ranks: 6,
        spacing: { lateral: 2, depth: 3 },
        dressing: { lateral: 0.3, depth: 0.2 },
      },
      anchor: { x: 4, y: 1, z: 2 },
      facingDeg: 30,
      seed: 42,
      capabilities: [],
      heroOverrides: [
        { slot: 7, actor: "captain" },
        { slot: 22, actor: "standard" },
      ],
    };
  }

  /** A bank rising half a metre per metre toward +z under the whole unit. */
  const bank: IAutoMovieWorldSurface = AutoMovieEngineWorld.ramp({
    id: "bank",
    from: { x: 0, z: -20 },
    to: { x: 0, z: 40 },
    width: 80,
    baseHeight: 1 - 11,
    rise: 30,
    walkable: true,
  });

  /**
   * A member regenerated from a compiled formation is the member the grounded
   * design places, hero or anonymous.
   *
   * The compiled record spells a hero as a promoted slot and carries its terrain
   * as a snapshot, so the regenerator reads both from the record. The design
   * regenerator is the other spelling of the same identity law; this pins the two
   * equal on every authored slot. Because both paths share their placement and
   * record helpers, parity is supplemented by the independently authored bank
   * equation and literal hero/anonymous identity expectations.
   *
   * Scenarios:
   *
   * 1. Every slot of a dressed, turned unit on a bank regenerates from the compiled
   *    record exactly as the design regenerates it with the same terrain, down to
   *    node, actor, model, position, heading and motion phase.
   * 2. A hero slot is named by its actor and an anonymous slot by the formation id
   *    and six-digit slot, from the compiled record and from the design alike.
   * 3. The design without its terrain places a member up the bank at the anchor's
   *    own height, which is the flat answer a compiled record does not give.
   * 4. A slot outside the formation refuses.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Materializes the existing dressed/turned 30-member design on a ramp, regenerates every compiled slot and compares its full record to the grounded design path, then checks hero/anonymous identity, terrain relief versus an ungrounded twin, and outside-slot refusal.
   * @evidence contracts/development/testing.md#independent-expectations The authored bank rises 30 metres over 60 starting at z=-20,y=-10, giving world height y=z/2 independently of formation helpers; all 30 regenerated points must satisfy it. Explicit captain and formation:levy:slot:000003 identities anchor promotion/naming, while an ungrounded member must retain anchor y=1. Design/compiled record parity alone shares formationSlotPosition/formationSlotRecord and is not an independent oracle for their seed or placement formula.
   * @evidence contracts/development/common.md#meaningful-documentation Terrain-backed slots regenerate from the compiled unit, hero and anonymous IDs differ, and the terrain-free twin uses the anchor height. An outside slot is refused.
   */
  test("A member regenerated from a compiled formation is the member the grounded design places, hero or anonymous", (): void => {
    const design: IAutoMovieFormationDesign = unit();
    const compiled: IAutoMovieCompiledFormation =
      AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
        formation: design,
        surfaces: [bank],
      });
    const regenerated: IAutoMovieFormationSlot[] = Array.from(
      { length: design.count },
      (_: unknown, slot: number): IAutoMovieFormationSlot =>
        AutoMovieEnginePopulationRuntime.compiledFormationSlot(compiled, slot),
    );

    assert.ok(test12ValuesClose(
        regenerated,
        Array.from(
          { length: design.count },
          (_: unknown, slot: number): IAutoMovieFormationSlot =>
            AutoMovieEnginePopulationFormation.formationSlot(
              { ...design, ground: compiled.ground },
              slot,
            ),
        ),
      ), "a compiled member is the member the grounded design places");

    assert.ok(regenerated.length === 30 &&
        regenerated.every((member: IAutoMovieFormationSlot): boolean =>
          nclose(member.position.y, member.position.z / 2, 1e-9),
        ), "every compiled member stands on the independently authored bank y=z/2");
    const upTheBank: IAutoMovieFormationSlot = regenerated.reduce(
      (
        highest: IAutoMovieFormationSlot,
        member: IAutoMovieFormationSlot,
      ): IAutoMovieFormationSlot =>
        member.position.z > highest.position.z ? member : highest,
    );
    assert.deepEqual(namedFacts([
        [
          "hero",
          (): boolean =>
            regenerated[7]!.node === "captain" &&
            regenerated[7]!.actor === "captain",
        ],
        [
          "anonymous",
          (): boolean =>
            regenerated[3]!.node === "formation:levy:slot:000003" &&
            regenerated[3]!.actor === null,
        ],
        [
          "onTheBank",
          (): boolean =>
            compiled.ground.length === 1 &&
            upTheBank.position.y > design.anchor.y + 1,
        ],
        [
          "flatWithoutTerrain",
          (): boolean =>
            nclose(
              AutoMovieEnginePopulationFormation.formationSlot(
                design,
                upTheBank.slot,
              ).position.y,
              design.anchor.y,
              1e-12,
            ),
        ],
        [
          "designHero",
          (): boolean =>
            AutoMovieEnginePopulationFormation.formationSlot(design, 7).node ===
              "captain" &&
            AutoMovieEnginePopulationFormation.formationSlot(design, 7).actor ===
              "captain",
        ],
        [
          "designAnonymous",
          (): boolean =>
            AutoMovieEnginePopulationFormation.formationSlot(design, 3).node ===
              "formation:levy:slot:000003" &&
            AutoMovieEnginePopulationFormation.formationSlot(design, 3).actor ===
              null,
        ],
        [
          "outside",
          (): boolean =>
            throwsError(
              (): IAutoMovieFormationSlot =>
                AutoMovieEnginePopulationRuntime.compiledFormationSlot(
                  compiled,
                  30,
                ),
              'Formation "levy" slot 30 is outside 0..29',
            ),
        ],
      ]), {
        hero: true,
        anonymous: true,
        onTheBank: true,
        flatWithoutTerrain: true,
        designHero: true,
        designAnonymous: true,
        outside: true,
      }, "a compiled member keeps its identity and stands on its terrain");
  });
});

describe("AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSet", (): void => {
  /** One chunk plus one member in a single row, one metre apart along x. */
  function row(
    overrides: Partial<IAutoMovieInstanceSetDesign> = {},
  ): IAutoMovieInstanceSetDesign {
    return {
      id: "hedge",
      model: "tree",
      count: AutoMovieEngineInstanceChunkSize + 1,
      layout: {
        kind: "grid",
        rows: 1,
        columns: AutoMovieEngineInstanceChunkSize + 1,
        spacing: { x: 1, z: 1 },
      },
      anchor: { x: 0, y: 0, z: 0 },
      facingDeg: 0,
      seed: 3,
      variation: { scale: { min: 1, max: 1 }, palette: ["#2f6f2f"], traits: [] },
      ...overrides,
    };
  }

  const lane: IAutoMovieWorldRoute = {
    id: "lane",
    waypoints: [
      { x: 0, z: 0 },
      { x: 20, z: 0 },
    ],
    allowedFormationWidth: 3,
  };

  /** The base tree's declared tiers: a hero tier and a near tier of itself. */
  const TREE_TIERS: IAutoMovieModelLod[] = [
    { tier: "hero", maxDistance: 5, model: "tree-hero" },
    { tier: "near", maxDistance: 20, model: "tree" },
  ];

  /** The shrub prototype's declared tiers: a near tier of itself and a far tier. */
  const SHRUB_TIERS: IAutoMovieModelLod[] = [
    { tier: "near", maxDistance: 10, model: "shrub" },
    { tier: "far", maxDistance: null, model: "shrub-far" },
  ];

  /** The supplied tree model group, hashed into every tier that names it. */
  const models: Map<string, IAutoMovieModel> = new Map<string, IAutoMovieModel>([
    ["tree", { ...createModel(null), id: "tree" }],
  ]);

  function nodeDigest(value: unknown): string {
    return `sha256:${createHash("sha256").update(AutoMovieEngineCanonicalJson.canonicalize(value), "utf8").digest("hex")}`;
  }

  /**
   * An instance set compiles to a compact record that keeps its laws, its route
   * snapshot and one resolved prototype table, with repeatable selected digests.
   *
   * Expectations are hand geometry on one row of 1,025 members a metre apart,
   * declared weights and radii, or the Node builder's digest of canonical JSON.
   *
   * Scenarios:
   *
   * 1. One member past a chunk makes two chunks with exact bounds and centroids.
   * 2. Without a prototype table the record carries the base `default` alone and
   *    takes its radius and the tiers the set declares for its base group,
   *    keeping a declared hero tier that a formation would drop, because an
   *    instance set has no heroes.
   * 3. A table of tall 2 and short 1 compiles with the default first at weight one;
   *    the default keeps the set's tiers, a prototype declaring no tiers draws
   *    through one near tier of its group, a prototype declaring tiers keeps its
   *    own, a supplied group's tier carries its Node digest, each prototype takes
   *    its own radius, and the set's radius is the largest.
   * 4. A route layout snapshots its route as a copy, a local layout records none,
   *    and the laws are copied rather than shared with the design.
   * 5. An unavailable route and a route of no length refuse compilation.
   * 6. The digest is the Node digest of every other field, repeatable, and different
   *    for another seed; omitted tiers, model groups and radii compile one near
   *    tier of the base group at half a metre.
   * 7. Five points are visited once in ascending order, yielding three chunks with
   *    independent centroids and a whole bounds/centroid summary.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Runs materializeCompiledInstanceSet and the actual shared chunk/global summary seam; asserts compact laws, geometry, prototype/radius policy, refusal and canonical digest, while a callback visit log rejects duplicated slot regeneration.
   * @evidence contracts/development/testing.md#independent-expectations The authored 1025-point row spans x=-512..512 with first chunk mean -0.5 and final point 512. The five-point callback has positions (s,2s,-s), hence whole mean (2,4,-2) and chunk means (0.5,1,-0.5),(2.5,5,-2.5),(4,8,-4). Literal prototype order/weights and measured/fallback radii anchor policy. Node SHA independently checks hashing, while canonical text is shared and neither fallback enclosure nor every canonicalization decision is independently certified.
   * @evidence contracts/development/common.md#meaningful-documentation Chunk bounds, prototype defaults and route copies exercise compilation. Missing and empty routes refuse, while an independent digest and a slot-visit trace pin ordering.
   */
  test("an instance set compiles to a compact record that keeps its laws, its route snapshot and one resolved prototype table, with repeatable selected digests", (): void => {
    // 1. Chunks.
    const compiled: IAutoMovieCompiledInstanceSet =
      AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSet({
        instanceSet: row({ lod: TREE_TIERS }),
        world: { routes: [] },
        projectionRadii: new Map([["tree", 1.5]]),
      });
    const [first, last]: IAutoMovieInstanceChunk[] = compiled.chunks;
    assert.deepEqual(namedFacts([
        ["two", (): boolean => compiled.chunks.length === 2],
        [
          "firstRange",
          (): boolean => first!.start === 0 && first!.count === 1_024,
        ],
        [
          "firstBounds",
          (): boolean =>
            vclose(first!.bounds.min, { x: -512, y: 0, z: 0 }, 0) &&
            vclose(first!.bounds.max, { x: 511, y: 0, z: 0 }, 0),
        ],
        [
          "firstCentroid",
          (): boolean => vclose(first!.centroid, { x: -0.5, y: 0, z: 0 }, 1e-9),
        ],
        ["lastRange", (): boolean => last!.start === 1_024 && last!.count === 1],
        [
          "lastBounds",
          (): boolean =>
            vclose(last!.bounds.min, { x: 512, y: 0, z: 0 }, 0) &&
            vclose(last!.bounds.max, { x: 512, y: 0, z: 0 }, 0),
        ],
        [
          "lastCentroid",
          (): boolean => vclose(last!.centroid, { x: 512, y: 0, z: 0 }, 0),
        ],
        [
          "totalCentroid",
          (): boolean => vclose(compiled.centroid, { x: 0, y: 0, z: 0 }, 1e-9),
        ],
      ]), {
        two: true,
        firstRange: true,
        firstBounds: true,
        firstCentroid: true,
        lastRange: true,
        lastBounds: true,
        lastCentroid: true,
        totalCentroid: true,
      }, "one member past a chunk compiles to two exact chunks");

    // 2. No table: the record carries the base `default` alone, so every
    // slot's `prototype` resolves, and keeps its declared base tiers and radius.
    assert.deepEqual(namedFacts([
        [
          "noTable",
          (): boolean =>
            compiled.prototypes !== undefined &&
            compiled.prototypes.length === 1 &&
            compiled.prototypes[0]!.id === "default" &&
            compiled.prototypes[0]!.model === "tree" &&
            compiled.prototypes[0]!.weight === 1,
        ],
        [
          "tiers",
          (): boolean =>
            compiled.lod
              .map(
                (item: IAutoMovieCompiledFormationLod): "hero" | "near" | "far" =>
                  item.tier,
              )
              .join(",") === "hero,near",
        ],
        ["radius", (): boolean => nclose(compiled.projectionRadius, 1.5, 0)],
      ]), { noTable: true, tiers: true, radius: true }, "a set without a table carries the base default alone and keeps its declared base tiers and radius");

    // 3. Table.
    const tabled: IAutoMovieCompiledInstanceSet =
      AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSet({
        instanceSet: row({
          lod: TREE_TIERS,
          prototypes: [
            { id: "tall", model: "tall-tree", weight: 2 },
            { id: "short", model: "shrub", weight: 1, lod: SHRUB_TIERS },
          ],
        }),
        world: { routes: [] },
        models,
        projectionRadii: new Map([
          ["tree", 1.5],
          ["tall-tree", 3],
          ["shrub", 0.25],
        ]),
      });
    const [base, tall, short]: IAutoMovieCompiledInstancePrototype[] =
      tabled.prototypes!;
    assert.deepEqual(namedFacts([
        [
          "order",
          (): boolean =>
            tabled
              .prototypes!.map(
                (prototype: IAutoMovieCompiledInstancePrototype): string =>
                  prototype.id,
              )
              .join(",") === "default,tall,short",
        ],
        [
          "weights",
          (): boolean =>
            nclose(base!.weight, 1, 0) &&
            nclose(tall!.weight, 2, 0) &&
            nclose(short!.weight, 1, 0),
        ],
        [
          "models",
          (): boolean =>
            base!.model === "tree" &&
            tall!.model === "tall-tree" &&
            short!.model === "shrub",
        ],
        [
          "undeclaredDrawsNear",
          (): boolean =>
            tall!.lod.length === 1 &&
            tall!.lod[0]!.tier === "near" &&
            tall!.lod[0]!.model === "tall-tree",
        ],
        [
          "declaredTiersKept",
          (): boolean =>
            short!.lod
              .map(
                (item: IAutoMovieCompiledFormationLod): string =>
                  `${item.tier}:${item.model}`,
              )
              .join(",") === "near:shrub,far:shrub-far",
        ],
        [
          "groupDigest",
          (): boolean =>
            base!.lod[1]!.modelDigest === nodeDigest(models.get("tree")) &&
            short!.lod[0]!.modelDigest !== base!.lod[1]!.modelDigest,
        ],
        [
          "ownRadii",
          (): boolean =>
            nclose(base!.projectionRadius, 1.5, 0) &&
            nclose(tall!.projectionRadius, 3, 0) &&
            nclose(short!.projectionRadius, 0.25, 0),
        ],
        ["largest", (): boolean => nclose(tabled.projectionRadius, 3, 0)],
        [
          "baseTiers",
          (): boolean =>
            tabled.lod
              .map((item: IAutoMovieCompiledFormationLod): string => item.model)
              .join(",") === "tree-hero,tree",
        ],
      ]), {
        order: true,
        weights: true,
        models: true,
        undeclaredDrawsNear: true,
        declaredTiersKept: true,
        groupDigest: true,
        ownRadii: true,
        largest: true,
        baseTiers: true,
      }, "a declared table compiles with the default first at weight one");

    // 4. Route snapshot and copied laws.
    const alongDesign: IAutoMovieInstanceSetDesign = row({
      count: 4,
      layout: { kind: "along-route", route: "lane", lateralJitter: 0.5 },
    });
    const along: IAutoMovieCompiledInstanceSet =
      AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSet({
        instanceSet: alongDesign,
        world: { routes: [lane] },
      });
    assert.deepEqual(namedFacts([
        [
          "snapshot",
          (): boolean =>
            along.route !== null &&
            along.route !== lane &&
            along.route.waypoints !== lane.waypoints &&
            along.route.waypoints.every(
              (point: { x: number; z: number }, index: number): boolean =>
                point !== lane.waypoints[index],
            ) &&
            test12ValuesClose(along.route, lane) &&
            along.route.waypoints.length === 2 &&
            along.route.id === "lane",
        ],
        ["localRecordsNone", (): boolean => compiled.route === null],
        [
          "layoutCopied",
          (): boolean =>
            along.layout !== alongDesign.layout &&
            test12ValuesClose(along.layout, alongDesign.layout) &&
            along.layout.kind === "along-route",
        ],
        [
          "variationCopied",
          (): boolean =>
            along.variation !== alongDesign.variation &&
            along.variation.scale !== alongDesign.variation.scale &&
            along.variation.palette !== alongDesign.variation.palette &&
            along.variation.traits !== alongDesign.variation.traits &&
            test12ValuesClose(along.variation, alongDesign.variation) &&
            along.variation.palette[0] === "#2f6f2f",
        ],
      ]), {
        snapshot: true,
        localRecordsNone: true,
        layoutCopied: true,
        variationCopied: true,
      }, "a route layout snapshots its route and the laws are copies");

    // 5. Refusals.
    assert.deepEqual(namedFacts([
        [
          "unavailable",
          (): boolean =>
            throwsError(
              (): IAutoMovieCompiledInstanceSet =>
                AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSet({
                  instanceSet: alongDesign,
                  world: { routes: [] },
                }),
              'references unavailable route "lane"',
            ),
        ],
        [
          "zeroLength",
          (): boolean =>
            throwsError(
              (): IAutoMovieCompiledInstanceSet =>
                AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSet({
                  instanceSet: alongDesign,
                  world: {
                    routes: [
                      {
                        ...lane,
                        waypoints: [
                          { x: 5, z: 5 },
                          { x: 5, z: 5 },
                        ],
                      },
                    ],
                  },
                }),
              'route "lane" must have non-zero length',
            ),
        ],
      ]), { unavailable: true, zeroLength: true }, "an unavailable or zero-length route refuses compilation");

    // 6. Digest and defaults.
    const { digest, ...core }: IAutoMovieCompiledInstanceSet = compiled;
    const bare: IAutoMovieCompiledInstanceSet =
      AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSet({
        instanceSet: row(),
        world: { routes: [] },
      });
    assert.deepEqual(namedFacts([
        ["node", (): boolean => digest === nodeDigest(core)],
        [
          "repeatable",
          (): boolean =>
            AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSet({
              instanceSet: row({ lod: TREE_TIERS }),
              world: { routes: [] },
              projectionRadii: new Map([["tree", 1.5]]),
            }).digest === digest,
        ],
        [
          "seed",
          (): boolean =>
            AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSet({
              instanceSet: row({ seed: 4, lod: TREE_TIERS }),
              world: { routes: [] },
              projectionRadii: new Map([["tree", 1.5]]),
            }).digest !== digest,
        ],
        [
          "bareTier",
          (): boolean =>
            bare.lod.length === 1 &&
            bare.lod[0]!.tier === "near" &&
            bare.lod[0]!.model === "tree",
        ],
        ["bareRadius", (): boolean => nclose(bare.projectionRadius, 0.5, 0)],
      ]), {
        node: true,
        repeatable: true,
        seed: true,
        bareTier: true,
        bareRadius: true,
      }, "the digest is the Node digest of the record and defaults compile a bare record");
    const visits: number[] = [];
    const folded: ReturnType<
      typeof AutoMovieEnginePopulationRuntime.summarizeCompiledSlotChunks
    > = AutoMovieEnginePopulationRuntime.summarizeCompiledSlotChunks(
      5,
      2,
      (slot: number): { x: number; y: number; z: number } => {
        visits.push(slot);
        return { x: slot, y: 2 * slot, z: -slot };
      },
    );
    assert.deepEqual(visits, [0, 1, 2, 3, 4], "one actual position evaluation per slot in order");
    assert.ok(vclose(folded.summary.bounds.min, { x: 0, y: 0, z: -4 }, 0) &&
        vclose(folded.summary.bounds.max, { x: 4, y: 8, z: 0 }, 0) &&
        vclose(folded.summary.centroid, { x: 2, y: 4, z: -2 }, 1e-12), "whole placement-point summary");
    assert.ok(folded.chunks.length === 3 &&
        folded.chunks[2]!.start === 4 &&
        folded.chunks[2]!.count === 1 &&
        vclose(folded.chunks[0]!.centroid, { x: 0.5, y: 1, z: -0.5 }, 1e-12) &&
        vclose(folded.chunks[1]!.centroid, { x: 2.5, y: 5, z: -2.5 }, 1e-12) &&
        vclose(folded.chunks[2]!.centroid, { x: 4, y: 8, z: -4 }, 1e-12), "partial final chunk and independent chunk means");
  });
});

describe("AutoMovieEnginePopulationRuntime compiled inventories", (): void => {
  function unit(id: string): IAutoMovieFormationDesign {
    return {
      id,
      model: "member",
      count: 4,
      layout: {
        kind: "line",
        files: 2,
        ranks: 2,
        spacing: { lateral: 1, depth: 1 },
      },
      anchor: { x: 0, y: 0, z: 0 },
      facingDeg: 0,
      seed: 1,
      capabilities: [],
      heroOverrides: [],
    };
  }

  function grove(id: string): IAutoMovieInstanceSetDesign {
    return {
      id,
      model: "tree",
      count: 3,
      layout: { kind: "grid", rows: 1, columns: 3, spacing: { x: 2, z: 2 } },
      anchor: { x: 0, y: 0, z: 0 },
      facingDeg: 0,
      seed: 1,
      variation: { scale: { min: 1, max: 1 }, palette: ["#00ff00"], traits: [] },
    };
  }

  const field: IAutoMovieWorldSurface = AutoMovieEngineWorld.ramp({
    id: "field",
    from: { x: -5, z: -5 },
    to: { x: -5, z: 5 },
    width: 20,
    baseHeight: 0,
    rise: 2,
    walkable: true,
  });

  /**
   * A production's compiled populations are keyed by id in code-unit order, and
   * selected records match direct kernel calls with the same inputs.
   *
   * For these ASCII ids, code-unit order puts upper-case before lower-case, which
   * is not the order the designs are listed in here, so a key order that merely
   * followed insertion would fail.
   *
   * Scenarios:
   *
   * 1. Formations listed b, B, a are keyed B, a, b, and the selected B record
   *    matches a direct kernel call with radii, terrain and no model groups.
   * 2. Instance sets declared y, X, x are keyed X, x, y, and X matches the direct
   *    instance-set kernel's output for the same world, radii and no model
   *    groups.
   * 3. No formations, and a world that declares no instance sets or an empty list,
   *    compile to empty inventories.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls both population inventory compilers with deliberately unsorted ids, checks complete own-key order and selected radius/terrain forwarding, compares full B/X records with direct compiler calls, and checks absent/empty inventory inputs.
   * @evidence contracts/development/testing.md#independent-expectations Literal B,a,b and X,x,y key sequences independently distinguish code-unit ordering from declaration order; one retained formation surface and authored radii 0.75/two anchor forwarding. Direct-record parity intentionally shares the underlying compiler and does not independently verify its geometry, canonical digest, seed law or omitted model behavior.
   * @evidence contracts/development/common.md#meaningful-documentation Formations and instance sets appear in code-unit ID order and match their selected direct records. Missing and empty populations exercise empty inventories.
   */
  test("A production's compiled populations are keyed by id in code-unit order, and selected records match direct kernel calls with the same inputs", (): void => {
    const radii: Map<string, number> = new Map([
      ["member", 0.75],
      ["tree", 2],
    ]);
    const formations: Readonly<Record<string, IAutoMovieCompiledFormation>> =
      AutoMovieEnginePopulationRuntime.materializeCompiledFormationInventory({
        formations: new Map([
          ["b", unit("b")],
          ["B", unit("B")],
          ["a", unit("a")],
        ]),
        projectionRadii: radii,
        surfaces: [field],
      });
    const world: {
      routes: never[];
      instanceSets: IAutoMovieInstanceSetDesign[];
    } = {
      routes: [],
      instanceSets: [grove("y"), grove("X"), grove("x")],
    };
    const instanceSets: Readonly<Record<string, IAutoMovieCompiledInstanceSet>> =
      AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSetInventory({
        world,
        projectionRadii: radii,
      });

    assert.deepEqual(namedFacts([
        [
          "formationKeys",
          (): boolean => Object.keys(formations).join(",") === "B,a,b",
        ],
        [
          "instanceSetKeys",
          (): boolean => Object.keys(instanceSets).join(",") === "X,x,y",
        ],
        [
          "terrainPassedThrough",
          (): boolean => formations.a!.ground.length === 1,
        ],
        [
          "radiiPassedThrough",
          (): boolean =>
            nclose(formations.a!.projectionRadius, 0.75, 0) &&
            nclose(instanceSets.x!.projectionRadius, 2, 0),
        ],
      ]), {
        formationKeys: true,
        instanceSetKeys: true,
        terrainPassedThrough: true,
        radiiPassedThrough: true,
      }, "compiled populations are keyed in code-unit order");
    assert.ok(test12ValuesClose(
        formations.B,
        AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
          formation: unit("B"),
          projectionRadii: radii,
          surfaces: [field],
        }),
      ), "an inventory formation is the formation kernel's record");
    assert.ok(test12ValuesClose(
        instanceSets.X,
        AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSet({
          instanceSet: grove("X"),
          world,
          projectionRadii: radii,
        }),
      ), "an inventory instance set is the instance-set kernel's record");
    assert.deepEqual(namedFacts([
        [
          "noFormations",
          (): boolean =>
            Object.keys(
              AutoMovieEnginePopulationRuntime.materializeCompiledFormationInventory(
                { formations: new Map() },
              ),
            ).length === 0,
        ],
        [
          "emptyInstanceSets",
          (): boolean =>
            Object.keys(
              AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSetInventory(
                {
                  world: { routes: [], instanceSets: [] },
                },
              ),
            ).length === 0,
        ],
      ]), { noFormations: true, emptyInstanceSets: true }, "no declared population compiles to an empty inventory");
  });
});

describe("AutoMovieEnginePopulationRuntime formation geometry queries", (): void => {
  /**
   * A formation query reads a unit where its compiled runtime places it, and
   * checks its representative members against the ground under each of them.
   *
   * This pins the defect the query carried while it lived in the production
   * oracle: a representative member was placed from the formation design, which
   * has no terrain, so every member stood at its anchor's height and a unit
   * standing correctly on a rise was reported off its ground. The expected heights
   * come from the rise itself, `(z + 10) / 2`: the front rank at z = 0 stands on
   * 5 m and the rear rank at z = 3 on 6.5 m. The representative members of the one
   * chunk are slots 0, 2 and 5, and slot 5 is in the rear rank.
   *
   * Scenarios:
   *
   * 1. The unit staged on its ground compiles its rear rank at 6.5 m and reports no
   *    ground violation. Placed from the design instead, slot 5 would stand at 5 m
   *    under ground at 6.5 m and be reported.
   * 2. The same unit staged one metre above its ground reports all three
   *    representative members, one staged over ground nobody may stand on reports
   *    all three for walkability alone, and a representative member the shot has
   *    removed is not measured. A shared cue prepares once for two of three
   *    raised representatives, and removes both only at its exact endpoint.
   * 3. The unit's counts, extent, centroid, heading, identity motion, route
   *    clearance and digest are reported; from in front its five anonymous members
   *    are drawn near and its banner is visible, and from behind all five are
   *    culled and the banner is not.
   * 4. A world without routes reports no clearance, a missing world reports no
   *    clearance and all three representative members over no ground, a shot
   *    without the banner's node counts no visible hero, and a second
   *    participating shot whose banner performs a root offset is selectable by
   *    name at an asked time.
   * 5. A missing formation, a unit no current shot fully materializes, a shot the
   *    unit is not in, a time outside the shot, a missing camera, and a missing
   *    production frame format each refuse.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Materializes the actual compiled formation and queries representative ground contacts, bounds/centroid, identity motion, route clearance, analytic LOD/hero visibility and correction-bearing participation/time/camera/frame-format refusals.
   * @evidence contracts/development/testing.md#independent-expectations The authored ramp law, two-by-three layout, literal slots 0/2/5, route width and camera positions supply independent geometry/count expectations. The compiled digest comparison observes propagation, while visibility is the maintained CPU frustum/LOD classification rather than native rendered pixels or exhaustive member contact.
   * @evidence contracts/development/common.md#meaningful-documentation Grounded and raised units exercise support findings and compiled extents. Route and world absence have distinct results, and unresolved formations or shots refuse.
   */
  test("A formation query reads a unit where its compiled runtime places it, and checks its representative members against the ground under each of them", (): void => {
    const grounded: ReturnType<typeof AutoMovieEnginePopulationRuntime.materializeCompiledFormation> =
      AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
        formation: unit(),
        surfaces: WORLD.surfaces,
      });
    const march: Map<string, IAutoMovieCompiledShotSource> = new Map([
      ["march", compiledShot({ id: "march", runtime: grounded })],
    ]);
    const onGround: ReturnType<typeof measure> = measure({ compiled: march });

    assert.deepEqual(namedFacts([
        [
          "frontRankHeight",
          (): boolean => nclose(grounded.bounds.min.y, groundAt(0), 1e-12),
        ],
        [
          "rearRankHeight",
          (): boolean => nclose(grounded.bounds.max.y, groundAt(3), 1e-12),
        ],
        ["representatives", (): boolean => onGround.representativeSlots === 3],
        ["noViolation", (): boolean => onGround.groundViolations === 0],
      ]), {
        frontRankHeight: true,
        rearRankHeight: true,
        representatives: true,
        noViolation: true,
      }, "a unit on its rise stands on it and reports no ground violation");

    const raisedDesign: ReturnType<typeof unit> = unit({
      anchor: { x: 0, y: groundAt(0) + 1, z: 0 },
    });
    const raised: ReturnType<typeof AutoMovieEnginePopulationRuntime.materializeCompiledFormation> =
      AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
        formation: raisedDesign,
        surfaces: WORLD.surfaces,
      });
    const boggedDesign: ReturnType<typeof unit> = unit({
      anchor: { x: 100, y: 0, z: 0 },
    });
    const bogged: ReturnType<typeof AutoMovieEnginePopulationRuntime.materializeCompiledFormation> =
      AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
        formation: boggedDesign,
        surfaces: WORLD.surfaces,
      });
    assert.deepEqual(namedFacts([
        [
          "raised",
          (): boolean =>
            measure({
              compiled: new Map([
                ["march", compiledShot({ id: "march", runtime: raised })],
              ]),
              design: raisedDesign,
            }).groundViolations === 3,
        ],
        [
          "notWalkable",
          (): boolean =>
            measure({
              compiled: new Map([
                ["march", compiledShot({ id: "march", runtime: bogged })],
              ]),
              design: boggedDesign,
            }).groundViolations === 3,
        ],
        [
          "removedNotMeasured",
          (): boolean =>
            measure({
              compiled: new Map([
                [
                  "march",
                  compiledShot({
                    id: "march",
                    runtime: raised,
                    slotMotions: [removeSlotFive],
                  }),
                ],
              ]),
              design: raisedDesign,
            }).groundViolations === 2,
        ],
      ]), { raised: true, notWalkable: true, removedNotMeasured: true }, "a unit off its ground is reported and a removed member is not");

    let slotsRead: number = 0;
    let sharedEasingRead: number = 0;
    let unselectedEasingRead: number = 0;
    const shared: IAutoMovieFormationSlotMotion = {
      ...removeSlotFive,
      id: "remove-front-rank",
      start: 1,
      end: 2,
      from: { ...removeSlotFive.from, present: true },
      get slots(): number[] {
        ++slotsRead;
        return [0, 2];
      },
      get easing(): IAutoMovieFormationSlotMotion["easing"] {
        ++sharedEasingRead;
        return "linear";
      },
    };
    const unselected: IAutoMovieFormationSlotMotion = {
      ...removeSlotFive,
      id: "remove-other-front-member",
      slots: [1],
      get easing(): IAutoMovieFormationSlotMotion["easing"] {
        ++unselectedEasingRead;
        return "easeIn";
      },
    };
    const withShared: Map<string, IAutoMovieCompiledShotSource> = new Map([
      [
        "march",
        compiledShot({
          id: "march",
          runtime: raised,
          slotMotions: [shared, unselected],
        }),
      ],
    ]);
    const queries = [2, 0, 1.5, 2.5].map((time) => {
      slotsRead = 0;
      sharedEasingRead = 0;
      unselectedEasingRead = 0;
      const { groundViolations } = measure({
        compiled: withShared,
        design: raisedDesign,
        time,
      });
      return [groundViolations, slotsRead, sharedEasingRead, unselectedEasingRead];
    });
    assert.deepEqual(queries, [
        [1, 1, 1, 0],
        [3, 1, 1, 0],
        [3, 1, 1, 0],
        [1, 1, 1, 0],
      ], "shared cue prepares once for two measured members");

    const fromBehind: ReturnType<typeof measure> = measure({
      compiled: new Map([
        [
          "march",
          compiledShot({
            id: "march",
            runtime: grounded,
            cameraRotation: LOOKING_AWAY,
          }),
        ],
      ]),
    });
    assert.deepEqual(namedFacts([
        [
          "counts",
          (): boolean =>
            onGround.designCount === 6 &&
            onGround.materializedCount === 6 &&
            onGround.anonymousCount === 5 &&
            onGround.heroCount === 1,
        ],
        [
          "chunks",
          (): boolean =>
            onGround.chunkCount === 1 && onGround.participatingShots === 1,
        ],
        [
          "extent",
          (): boolean =>
            nclose(onGround.width as number, 4, 0) &&
            nclose(onGround.depth as number, 3, 0),
        ],
        [
          "centroid",
          (): boolean =>
            nclose(onGround.centroidX as number, 0, 1e-12) &&
            nclose(
              onGround.centroidY as number,
              (3 * groundAt(0) + 3 * groundAt(3)) / 6,
              1e-9,
            ) &&
            nclose(onGround.centroidZ as number, 1.5, 1e-12),
        ],
        [
          "identityMotion",
          (): boolean =>
            nclose(onGround.sampledTime as number, 0, 0) &&
            nclose(onGround.motionOffsetX as number, 0, 0) &&
            nclose(onGround.motionOffsetY as number, 0, 0) &&
            nclose(onGround.motionOffsetZ as number, 0, 0) &&
            nclose(onGround.motionFacingOffsetDeg as number, 0, 0) &&
            nclose(onGround.lateralSpacingScale as number, 1, 0) &&
            nclose(onGround.depthSpacingScale as number, 1, 0) &&
            nclose(onGround.facingDeg as number, 0, 0),
        ],
        [
          "routeClearance",
          (): boolean => nclose(onGround.routeClearance as number, 10 - 4, 0),
        ],
        [
          "identity",
          (): boolean =>
            onGround.compiledDigest === grounded.digest &&
            onGround.state === "compiled",
        ],
        [
          "distance",
          (): boolean =>
            nclose(
              onGround.nearestDistance as number,
              onGround.farthestDistance as number,
              0,
            ) &&
            nclose(
              onGround.nearestDistance as number,
              Math.hypot(0, 5.75 - 6, 1.5 - 20),
              1e-9,
            ),
        ],
        [
          "drawnNear",
          (): boolean =>
            onGround.nearVisible === 5 &&
            onGround.farVisible === 0 &&
            onGround.culled === 0,
        ],
        ["bannerVisible", (): boolean => onGround.heroVisible === 1],
        [
          "culledFromBehind",
          (): boolean =>
            fromBehind.culled === 5 &&
            fromBehind.nearVisible === 0 &&
            fromBehind.heroVisible === 0,
        ],
      ]), {
        counts: true,
        chunks: true,
        extent: true,
        centroid: true,
        identityMotion: true,
        routeClearance: true,
        identity: true,
        distance: true,
        drawnNear: true,
        bannerVisible: true,
        culledFromBehind: true,
      }, "a formation query reports the unit's compiled measure and resolution");

    const parade: ReturnType<typeof compiledShot> = compiledShot({
      id: "parade",
      runtime: grounded,
      banner: "performed",
    });
    const twoShots: ReturnType<typeof measure> = measure({
      compiled: new Map([
        ["march", compiledShot({ id: "march", runtime: grounded })],
        ["parade", parade],
      ]),
      contracts: new Map([
        ["march", contract(true)],
        ["parade", contract(true)],
      ]),
      shot: "parade",
      time: 1,
    });
    assert.deepEqual(namedFacts([
        [
          "noRoutes",
          (): boolean =>
            nclose(
              measure({ compiled: march, world: { ...WORLD, routes: [] } })
                .routeClearance as number,
              0,
              0,
            ),
        ],
        [
          "noWorld",
          (): boolean => {
            const measured: ReturnType<typeof measure> = measure({
              compiled: march,
              world: null,
            });
            return (
              nclose(measured.routeClearance as number, 0, 0) &&
              measured.groundViolations === 3
            );
          },
        ],
        [
          "noBannerNode",
          (): boolean =>
            measure({
              compiled: new Map([
                [
                  "march",
                  compiledShot({
                    id: "march",
                    runtime: grounded,
                    banner: "absent",
                  }),
                ],
              ]),
            }).heroVisible === 0,
        ],
        [
          "twoParticipating",
          (): boolean =>
            twoShots.participatingShots === 2 &&
            nclose(twoShots.sampledTime as number, 1, 0),
        ],
        ["performedBanner", (): boolean => twoShots.heroVisible === 1],
      ]), {
        noRoutes: true,
        noWorld: true,
        noBannerNode: true,
        twoParticipating: true,
        performedBanner: true,
      }, "a formation query follows the world, the banner node and the named shot");

    const unmaterialized: string =
      'Formation "unit" is not fully materialized in every current participating shot';
    const other: ReturnType<typeof AutoMovieEnginePopulationRuntime.materializeCompiledFormation> =
      AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
        formation: unit({ seed: 2 }),
        surfaces: WORLD.surfaces,
      });
    assert.deepEqual(namedFacts([
        [
          "missing",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> =>
                measure({ compiled: march, formation: "ghost" }),
              'Formation "ghost" does not exist',
            ),
        ],
        [
          "noParticipant",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> =>
                measure({
                  compiled: march,
                  contracts: new Map([["elsewhere", contract(false)]]),
                }),
              unmaterialized,
            ),
        ],
        [
          "noRuntime",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> =>
                measure({
                  compiled: new Map([
                    ["march", compiledShot({ id: "march", runtime: null })],
                  ]),
                }),
              unmaterialized,
            ),
        ],
        [
          "noCompiledShot",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> => measure({ compiled: new Map() }),
              unmaterialized,
            ),
        ],
        [
          "digestsDisagree",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> =>
                measure({
                  compiled: new Map([
                    ["march", compiledShot({ id: "march", runtime: grounded })],
                    ["parade", compiledShot({ id: "parade", runtime: other })],
                  ]),
                  contracts: new Map([
                    ["march", contract(true)],
                    ["parade", contract(true)],
                  ]),
                }),
              unmaterialized,
            ),
        ],
        [
          "countDisagrees",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> =>
                measure({ compiled: march, design: unit({ count: 7 }) }),
              unmaterialized,
            ),
        ],
        [
          "noChunks",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> =>
                measure({
                  compiled: new Map([
                    [
                      "march",
                      compiledShot({
                        id: "march",
                        runtime: { ...grounded, chunks: [] },
                      }),
                    ],
                  ]),
                }),
              unmaterialized,
            ),
        ],
        [
          "notParticipating",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> =>
                measure({ compiled: march, shot: "elsewhere" }),
              'Shot "elsewhere" does not participate in formation "unit". Select one of march.',
            ),
        ],
        [
          "late",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> =>
                measure({ compiled: march, time: 5 }),
              'Formation sample time 5 is outside current shot "march"',
            ),
        ],
        [
          "early",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> =>
                measure({ compiled: march, time: -1 }),
              'Formation sample time -1 is outside current shot "march"',
            ),
        ],
        [
          "noCamera",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> =>
                measure({
                  compiled: new Map([
                    [
                      "march",
                      compiledShot({
                        id: "march",
                        runtime: grounded,
                        cameraId: "gone",
                      }),
                    ],
                  ]),
                }),
              'Shot "march" has no current compiled camera "gone"',
            ),
        ],
        [
          "noProduction",
          (): boolean =>
            throwsError(
              (): ReturnType<typeof measure> =>
                measure({ compiled: march, production: null }),
              "Formation measurement requires current production frame format. Restore production design and compile.",
            ),
        ],
      ]), {
        missing: true,
        noParticipant: true,
        noRuntime: true,
        noCompiledShot: true,
        digestsDisagree: true,
        countDisagrees: true,
        noChunks: true,
        notParticipating: true,
        late: true,
        early: true,
        noCamera: true,
        noProduction: true,
      }, "a formation query refuses what no current shot answers");
  });
});

describe("AutoMovieEnginePopulationRuntime prototype distribution", (): void => {
  const COUNT: number = 2_000;

  /** Share of members that selected each prototype id. */
  function shares(
    members: ReadonlyArray<Pick<IAutoMovieInstanceSlot, "prototype">>,
  ): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const member of members)
      counts[member.prototype] = (counts[member.prototype] ?? 0) + 1;
    return Object.fromEntries(
      Object.entries(counts).map(
        ([id, count]: [string, number]): [string, number] => [
          id,
          count / members.length,
        ],
      ),
    );
  }

  /**
   * A two-thousand-member weighted table accounts for the default once through
   * both direct and compiled instance regeneration. Proportions and model
   * ownership keep the original statistical bounds.
   *
   * Scenarios:
   *
   * 1. Default/tall/short weights 1/2/1 produce 25/50/25 percent within four points.
   * 2. Compilation prepends the default once and retains the same population and
   *    law.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Regenerates all 2000 addressed slots through the actual member owner and repeats through actual compiled instance materialization, observing weighted prototype shares, model linkage and one default entry.
   * @evidence contracts/development/testing.md#independent-expectations Literal weights 1/2/1 imply shares .25/.5/.25, each under the original strict four-percentage-point bound. This is one fixed-seed population witness rather than an exhaustive probability or independence proof; the share counter only summarizes observed choices.
   * @evidence contracts/development/common.md#meaningful-documentation A fixed population samples default, tall and short prototypes in their approximate weighted shares. Compilation adds the default once and retains the authored distribution.
   */
  test("A two-thousand-member weighted table accounts for the default once through both direct and compiled instance regeneration", (): void => {
    // 3. Weighted table with the default first.
    const table: ReturnType<typeof crowd> = crowd({
      prototypes: [
        { id: "default", model: "body", weight: 1 },
        { id: "tall", model: "tall-body", weight: 2 },
        { id: "short", model: "short-body", weight: 1 },
      ],
    });
    const chosen: ReturnType<typeof slots> = slots(table);
    const tableShares: ReturnType<typeof shares> = shares(chosen);
    const modelOf: Record<string, string> = {
      default: "body",
      tall: "tall-body",
      short: "short-body",
    };
    assert.deepEqual(namedFacts([
        [
          "default",
          (): boolean =>
            nclose(tableShares.default!, 0.25, 0.04) &&
            Math.abs(tableShares.default! - 0.25) < 0.04,
        ],
        [
          "tall",
          (): boolean =>
            nclose(tableShares.tall!, 0.5, 0.04) &&
            Math.abs(tableShares.tall! - 0.5) < 0.04,
        ],
        [
          "short",
          (): boolean =>
            nclose(tableShares.short!, 0.25, 0.04) &&
            Math.abs(tableShares.short! - 0.25) < 0.04,
        ],
        [
          "modelFollowsPrototype",
          (): boolean =>
            chosen.every(
              (member: (typeof chosen)[number]): boolean =>
                member.model === modelOf[member.prototype!],
            ),
        ],
      ]), { default: true, tall: true, short: true, modelFollowsPrototype: true }, "a weighted table is chosen in proportion to its weights");

    // 4. The same table from a design compiles the default in once.
    const design: IAutoMovieInstanceSetDesign = {
      id: "crowd",
      model: "body",
      prototypes: [
        { id: "tall", model: "tall-body", weight: 2 },
        { id: "short", model: "short-body", weight: 1 },
      ],
      count: COUNT,
      layout: { kind: "grid", rows: 50, columns: 40, spacing: { x: 1, z: 1 } },
      anchor: { x: 0, y: 0, z: 0 },
      facingDeg: 0,
      seed: 12_345,
      variation: crowd().variation,
    };
    const compiled: ReturnType<
      typeof AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSet
    > = AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSet({
      instanceSet: design,
      world: { routes: [] },
    });
    const compiledShares: ReturnType<typeof shares> = shares(slots(compiled));
    assert.deepEqual(namedFacts([
        [
          "table",
          (): boolean =>
            compiled
              .prototypes!.map(
                (
                  prototype: NonNullable<typeof compiled.prototypes>[number],
                ): string => prototype.id,
              )
              .join(",") === "default,tall,short",
        ],
        [
          "default",
          (): boolean =>
            nclose(compiledShares.default!, 0.25, 0.04) &&
            Math.abs(compiledShares.default! - 0.25) < 0.04,
        ],
        [
          "tall",
          (): boolean =>
            nclose(compiledShares.tall!, 0.5, 0.04) &&
            Math.abs(compiledShares.tall! - 0.5) < 0.04,
        ],
        [
          "short",
          (): boolean =>
            nclose(compiledShares.short!, 0.25, 0.04) &&
            Math.abs(compiledShares.short! - 0.25) < 0.04,
        ],
      ]), { table: true, default: true, tall: true, short: true }, "a compiled table regenerates with the default counted once");
  });
});

describe("AutoMovieEnginePopulationRuntime.prepareInstanceSlot layouts", (): void => {
  /**
   * One instance member stands where its layout law puts it, from the compiled
   * shape alone.
   *
   * The member regenerator is the one law the compiled instance-set kernel and
   * the shot-source oracle share, so every placement below is read against hand
   * geometry rather than against another implementation. A local layout is laid
   * out in the set frame, turned by the heading about the anchor, and raised by
   * the anchor's height; a route member walks the route snapshot by arc length,
   * ignores the heading, and stands at the anchor's height.
   *
   * Scenarios:
   *
   * 1. A grid member at a quarter turn: column -1 of row 0 lands two metres toward
   *    +z of the anchor, and the middle column of row 1 lands three metres toward
   *    +x, which pins the rotation sense of the heading.
   * 2. A lattice member takes its layer, row and column from the slot index, with
   *    the layer rising along local Y.
   * 3. A scatter member stays inside its radius, and turning the heading rotates it
   *    about the anchor without changing its distance.
   * 4. An explicit member takes its authored translation, rotation, scale, palette,
   *    trait value and visibility, while a sibling that states none keeps the
   *    set's own values; a block missing a declared slot refuses that slot and
   *    only that slot.
   * 5. A route member is spaced by arc length on the leg that contains it: the first
   *    leg, the second leg reached after skipping the first, and the final leg
   *    reached after skipping both. The heading changes none of them, and a
   *    lateral jitter pushes a member only across its own leg, never along it.
   * 6. Refusals, each against a twin that is accepted: a slot outside the set, a
   *    missing, renamed or one-point route, a route without positive length, and
   *    an empty palette that an explicit colour then satisfies.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the actual instance member regenerator over original grid/lattice/scatter/explicit/route laws, observing world placement, carried variation, prototype/default values and named slot/route/palette refusals.
   * @evidence contracts/development/testing.md#independent-expectations Hand-authored grid/lattice indices, quarter turns, explicit fields and thirty-metre route midpoints determine expected values independently. Scatter containment/rotation and trait intervals constrain generated values without independently reconstructing the seeded distribution; no rendered model or native scene is observed.
   * @evidence contracts/development/common.md#meaningful-documentation Grid, lattice, scatter, explicit and route slots use their own coordinate rules. Invalid slots and incomplete layout inputs exercise their refusal cases.
   */
  test("one instance member stands where its layout law puts it, from the compiled shape alone", (): void => {
    // 1. Grid at a quarter turn.
    const gridAt =
      AutoMovieEnginePopulationRuntime.prepareInstanceSlot(placement());
    const firstColumn: IAutoMovieInstanceSlot = gridAt(0);
    const secondRowMiddle: IAutoMovieInstanceSlot = gridAt(4);
    assert.deepEqual(namedFacts([
        [
          "firstColumn",
          (): boolean =>
            vclose(firstColumn.position, { x: 10, y: 1, z: -3 }, 1e-12),
        ],
        [
          "secondRowMiddle",
          (): boolean =>
            vclose(secondRowMiddle.position, { x: 13, y: 1, z: -5 }, 1e-12),
        ],
        [
          "node",
          (): boolean =>
            secondRowMiddle.slot === 4 &&
            secondRowMiddle.node === "instance:trees:slot:000004",
        ],
      ]), { firstColumn: true, secondRowMiddle: true, node: true }, "a grid member is laid out in the set frame and turned about the anchor");

    // 2. Lattice layers rise along local Y.
    const latticeAt = AutoMovieEnginePopulationRuntime.prepareInstanceSlot(
      instanceSlotTestLattice(),
    );
    assert.deepEqual(namedFacts([
        [
          "first",
          (): boolean =>
            vclose(latticeAt(0).position, { x: -0.5, y: 0, z: 0 }, 1e-12),
        ],
        [
          "last",
          (): boolean =>
            vclose(latticeAt(7).position, { x: 0.5, y: 2, z: 3 }, 1e-12),
        ],
      ]), { first: true, last: true }, "a lattice member takes its layer, row and column from the slot");

    // 3. Scatter stays in its disk; the heading only rotates it.
    const levelAt = AutoMovieEnginePopulationRuntime.prepareInstanceSlot(
      scatter(0),
    );
    const turnedAt = AutoMovieEnginePopulationRuntime.prepareInstanceSlot(
      scatter(90),
    );
    const level: IAutoMovieVector3[] = Array.from(
      { length: 64 },
      (_: unknown, slot: number): IAutoMovieVector3 => levelAt(slot).position,
    );
    const turned: IAutoMovieVector3[] = Array.from(
      { length: 64 },
      (_: unknown, slot: number): IAutoMovieVector3 => turnedAt(slot).position,
    );
    assert.deepEqual(namedFacts([
        [
          "insideRadius",
          (): boolean =>
            level.every(
              (point: IAutoMovieVector3): boolean =>
                Math.hypot(point.x - 3, point.z - 4) <= 5 + 1e-12,
            ),
        ],
        [
          "quarterTurn",
          (): boolean =>
            level.every((point: IAutoMovieVector3, slot: number): boolean =>
              vclose(
                turned[slot]!,
                { x: 3 + (point.z - 4), y: 0, z: 4 - (point.x - 3) },
                1e-9,
              ),
            ),
        ],
      ]), { insideRadius: true, quarterTurn: true }, "a scatter member stays inside its radius and turns about the anchor");

    // 4. Explicit members.
    const quarterAboutX: IAutoMovieQuaternion = {
      x: Math.SQRT1_2,
      y: 0,
      z: 0,
      w: Math.SQRT1_2,
    };
    const explicitAt = AutoMovieEnginePopulationRuntime.prepareInstanceSlot(
      instanceSlotTestExplicit(quarterAboutX),
    );
    const oak: IAutoMovieInstanceSlot = explicitAt(0);
    const elm: IAutoMovieInstanceSlot = explicitAt(1);
    assert.deepEqual(namedFacts([
        ["node", (): boolean => oak.node === "instance:trees:oak"],
        [
          "position",
          (): boolean => vclose(oak.position, { x: 11, y: 2, z: 3 }, 1e-12),
        ],
        ["rotation", (): boolean => qclose(oak.rotation!, quarterAboutX, 1e-12)],
        ["scale", (): boolean => vclose(oak.scale3!, { x: 2, y: 3, z: 4 }, 0)],
        ["palette", (): boolean => oak.palette === "#aa0000"],
        ["trait", (): boolean => nclose(oak.traits.height!, 9, 0)],
        ["hidden", (): boolean => oak.visible === false],
        ["defaultPrototype", (): boolean => oak.prototype === "default"],
        ["siblingPalette", (): boolean => elm.palette === "#336633"],
        [
          "siblingTrait",
          (): boolean => elm.traits.height! >= 1 && elm.traits.height! <= 2,
        ],
        ["siblingVisible", (): boolean => elm.visible === true],
        [
          "siblingIdentity",
          (): boolean => qclose(elm.rotation!, { x: 0, y: 0, z: 0, w: 1 }, 1e-12),
        ],
        [
          "missingSlot",
          (): boolean =>
            throwsError(
              (): IAutoMovieInstanceSlot => explicitAt(2),
              "slot 2 has no explicit transform",
            ),
        ],
      ]), {
        node: true,
        position: true,
        rotation: true,
        scale: true,
        palette: true,
        trait: true,
        hidden: true,
        defaultPrototype: true,
        siblingPalette: true,
        siblingTrait: true,
        siblingVisible: true,
        siblingIdentity: true,
        missingSlot: true,
      }, "an explicit member keeps what it states and a sibling keeps the set's values");

    // 5. Route members by arc length. Total 30 m, four members at 3.75 m, 11.25
    // m, 18.75 m and 26.25 m along it.
    const routeAt =
      AutoMovieEnginePopulationRuntime.prepareInstanceSlot(onRoad());
    const turnedRouteAt = AutoMovieEnginePopulationRuntime.prepareInstanceSlot(
      onRoad({ facingDeg: 45 }),
    );
    const jitteredAt = AutoMovieEnginePopulationRuntime.prepareInstanceSlot(
      onRoad({
        layout: { kind: "along-route", route: "road", lateralJitter: 1 },
      }),
    );
    assert.deepEqual(namedFacts([
        [
          "firstLeg",
          (): boolean =>
            vclose(routeAt(0).position, { x: 3.75, y: 2, z: 0 }, 1e-12),
        ],
        [
          "secondLeg",
          (): boolean =>
            vclose(routeAt(1).position, { x: 10, y: 2, z: 1.25 }, 1e-12),
        ],
        [
          "secondLegLater",
          (): boolean =>
            vclose(routeAt(2).position, { x: 10, y: 2, z: 8.75 }, 1e-12),
        ],
        [
          "finalLeg",
          (): boolean =>
            vclose(routeAt(3).position, { x: 3.75, y: 2, z: 10 }, 1e-12),
        ],
        [
          "headingIgnored",
          (): boolean =>
            [0, 1, 2, 3].every((slot: number): boolean =>
              vclose(turnedRouteAt(slot).position, routeAt(slot).position, 0),
            ),
        ],
        [
          "jitterAcrossFirstLeg",
          (): boolean => {
            const point: IAutoMovieVector3 = jitteredAt(0).position;
            return nclose(point.x, 3.75, 1e-12) && Math.abs(point.z) <= 1;
          },
        ],
        [
          "jitterAcrossSecondLeg",
          (): boolean => {
            const point: IAutoMovieVector3 = jitteredAt(1).position;
            return nclose(point.z, 1.25, 1e-12) && Math.abs(point.x - 10) <= 1;
          },
        ],
      ]), {
        firstLeg: true,
        secondLeg: true,
        secondLegLater: true,
        finalLeg: true,
        headingIgnored: true,
        jitterAcrossFirstLeg: true,
        jitterAcrossSecondLeg: true,
      }, "a route member is spaced by arc length on the leg that contains it");

    // 6. Refusals against accepted twins.
    const unavailable: string = 'references unavailable route "road"';
    const noLength: string = 'route "road" must have non-zero length';
    const noPalette: string = "has an empty palette";
    assert.deepEqual(namedFacts([
        ["lastSlotAccepted", (): boolean => gridAt(5).slot === 5],
        [
          "pastCount",
          (): boolean =>
            throwsError(
              (): IAutoMovieInstanceSlot => gridAt(6),
              "slot 6 is outside 0..5",
            ),
        ],
        [
          "negative",
          (): boolean =>
            throwsError(
              (): IAutoMovieInstanceSlot => gridAt(-1),
              "slot -1 is outside 0..5",
            ),
        ],
        ["routeAccepted", (): boolean => routeAt(0).slot === 0],
        [
          "routeMissing",
          (): boolean => {
            const read = AutoMovieEnginePopulationRuntime.prepareInstanceSlot(
              onRoad({ route: null }),
            );
            return throwsError(
              (): IAutoMovieInstanceSlot => read(0),
              unavailable,
            );
          },
        ],
        [
          "routeRenamed",
          (): boolean => {
            const read = AutoMovieEnginePopulationRuntime.prepareInstanceSlot(
              onRoad({ route: { ...road, id: "lane" } }),
            );
            return throwsError(
              (): IAutoMovieInstanceSlot => read(0),
              unavailable,
            );
          },
        ],
        [
          "routeOnePoint",
          (): boolean => {
            const read = AutoMovieEnginePopulationRuntime.prepareInstanceSlot(
              onRoad({ route: { ...road, waypoints: [{ x: 0, z: 0 }] } }),
            );
            return throwsError(
              (): IAutoMovieInstanceSlot => read(0),
              unavailable,
            );
          },
        ],
        [
          "routeZeroLength",
          (): boolean => {
            const read = AutoMovieEnginePopulationRuntime.prepareInstanceSlot(
              onRoad({
                route: {
                  ...road,
                  waypoints: [
                    { x: 1, z: 1 },
                    { x: 1, z: 1 },
                  ],
                },
              }),
            );
            return throwsError((): IAutoMovieInstanceSlot => read(0), noLength);
          },
        ],
        [
          "emptyPalette",
          (): boolean => {
            const read = AutoMovieEnginePopulationRuntime.prepareInstanceSlot(
              placement({
                variation: {
                  scale: { min: 1, max: 1 },
                  palette: [],
                  traits: [],
                },
              }),
            );
            return throwsError((): IAutoMovieInstanceSlot => read(0), noPalette);
          },
        ],
        [
          "explicitColourSatisfiesEmptyPalette",
          (): boolean =>
            AutoMovieEnginePopulationRuntime.prepareInstanceSlot(
              placement({
                count: 1,
                variation: { scale: { min: 1, max: 1 }, palette: [], traits: [] },
                layout: {
                  kind: "explicit",
                  transforms: [
                    {
                      id: "only",
                      translation: { x: 0, y: 0, z: 0 },
                      rotation: { x: 0, y: 0, z: 0, w: 1 },
                      scale: { x: 1, y: 1, z: 1 },
                      palette: "#123456",
                    },
                  ],
                },
              }),
            )(0).palette === "#123456",
        ],
      ]), {
        lastSlotAccepted: true,
        pastCount: true,
        negative: true,
        routeAccepted: true,
        routeMissing: true,
        routeRenamed: true,
        routeOnePoint: true,
        routeZeroLength: true,
        emptyPalette: true,
        explicitColourSatisfiesEmptyPalette: true,
      }, "an instance member refuses what it cannot place and accepts its twin");
  });
});

describe("AutoMovieEnginePopulationRuntime.prepareInstanceSlot range seeds", (): void => {
  const COUNT: number = 2_000;

  /**
   * Two thousand seeded member draws preserve scale, trait and palette ranges; changing the seed changes the same slots, while zero-width ranges retain their exact authored values.
   *
   * Scenarios:
   * 1. All 2,000 draws remain in the authored ranges and use every palette entry.
   * 2. A second seed changes more than 90% of scale draws; 64 fixed draws stay exact.
   * 3. The same prepared reader reproduces its full records in reverse slot order.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Regenerates each addressed member through the actual instance-slot owner, observing scale and trait bounds, palette coverage, exact zero-width ranges, changed scales after a seed edit and exact reverse-order replay.
   * @evidence contracts/development/testing.md#independent-expectations Authored .5..1.5 and -1..1 intervals, three palette entries, 1.2/.25 fixed values and the original greater-than-90-percent threshold define the oracle independently. Two selected seeds witness sensitivity without proving all seeds or statistical independence.
   * @evidence contracts/development/common.md#meaningful-documentation Two thousand samples exercise authored bounds and palette coverage. A changed seed changes most scales, while fixed cases replay exactly.
   */
  test("two thousand seeded member draws preserve scale, trait and palette ranges; changing the seed changes the same slots, while zero-width ranges retain their exact authored values", (): void => {
    const read = AutoMovieEnginePopulationRuntime.prepareInstanceSlot(crowd());
    const members: IAutoMovieInstanceSlot[] = Array.from(
      { length: COUNT },
      (_: unknown, slot: number): IAutoMovieInstanceSlot => read(slot),
    );
    const reseeded: ReturnType<typeof slots> = slots(crowd({ seed: 54_321 }));
    const fixed: ReturnType<typeof slots> = slots(
      crowd({
        count: 64,
        layout: { kind: "grid", rows: 8, columns: 8, spacing: { x: 1, z: 1 } },
        variation: {
          scale: { min: 1.2, max: 1.2 },
          palette: ["#111111"],
          traits: [{ name: "lean", min: 0.25, max: 0.25 }],
        },
      }),
    );
    assert.deepEqual(namedFacts([
        [
          "scaleRange",
          (): boolean =>
            members.every(
              (member: (typeof members)[number]): boolean =>
                member.scale >= 0.5 && member.scale <= 1.5,
            ),
        ],
        [
          "traitRange",
          (): boolean =>
            members.every(
              (member: (typeof members)[number]): boolean =>
                member.traits.lean! >= -1 && member.traits.lean! <= 1,
            ),
        ],
        [
          "everyPaletteEntry",
          (): boolean =>
            new Set(
              members.map(
                (member: (typeof members)[number]): string => member.palette,
              ),
            ).size === 3,
        ],
        [
          "zeroWidth",
          (): boolean =>
            fixed.every(
              (member: (typeof fixed)[number]): boolean =>
                nclose(member.scale, 1.2, 1e-12) &&
                nclose(member.traits.lean!, 0.25, 1e-12),
            ),
        ],
        [
          "replay",
          (): boolean =>
            members.every((_: IAutoMovieInstanceSlot, index: number): boolean => {
              const slot: number = COUNT - 1 - index;
              return test12ValuesClose(read(slot), members[slot]);
            }),
        ],
        [
          "seedMatters",
          (): boolean =>
            members.filter(
              (member: (typeof members)[number], slot: number): boolean =>
                member.scale !== reseeded[slot]!.scale,
            ).length >
            COUNT * 0.9,
        ],
      ]), {
        scaleRange: true,
        traitRange: true,
        everyPaletteEntry: true,
        zeroWidth: true,
        replay: true,
        seedMatters: true,
      }, "a seeded value stays inside its authored range and follows its seed");
  });
});

describe("AutoMovieEnginePopulationRuntime.prepareInstanceSlot variation", (): void => {
  const KEYS: readonly string[] = [
    "facingDeg",
    "model",
    "node",
    "palette",
    "position",
    "prototype",
    "rotation",
    "scale",
    "scale3",
    "slot",
    "traits",
    "visible",
  ];

  function keysOf(value: object): string[] {
    return Object.keys(value).sort((left: string, right: string): number =>
      left < right ? -1 : left > right ? 1 : 0,
    );
  }

  /**
   * Every slot of every set carries its prototype, rotation, scale3 and
   * visibility; a set declaring none of them reads the defaults; explicit
   * members select the declared prototype and refuse an unavailable identity.
   *
   * Scenarios:
   *
   * 1. Every slot of an undeclared set and of each enhanced declaration carries
   *    the twelve contract fields.
   * 2. Every slot of an undeclared set turned a half turn reads prototype
   *    `default`, the heading rotation, its scalar scale on each axis and
   *    `visible: true`.
   * 3. An explicit prototype resolves the named model; its adjacent missing name
   *    refuses.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the actual member regenerator over every slot of the undeclared set and of each enhanced declaration, compares each slot's complete own-key population, reads the undeclared set's four defaults slot by slot, then observes explicit prototype model selection and the missing-id refusal.
   * @evidence contracts/development/testing.md#independent-expectations The literal twelve keys supply the shape oracle; the half turn about +Y is the quaternion (0, 1, 0, 0) up to sign, and the scalar scale repeated on three axes, `visible: true` and prototype `default` are the contract's stated defaults. A literal short body and missing-name error define prototype outcomes. Key-set checks do not establish the declared fields' values, which their transform, visibility and distribution units own.
   * @evidence contracts/development/common.md#meaningful-documentation Each record exposes the four fields whether or not its set declares them. An explicit prototype resolves its cited model, while the neighbouring missing name refuses.
   */
  test("every slot of every set carries its prototype, rotation, scale3 and visibility; explicit members select the declared prototype and refuse an unavailable identity", (): void => {
    const table: ReturnType<typeof crowd> = crowd({
      prototypes: [
        { id: "default", model: "body", weight: 1 },
        { id: "tall", model: "tall-body", weight: 2 },
        { id: "short", model: "short-body", weight: 1 },
      ],
    });
    // 1. Every slot of every set carries the twelve fields.
    const sets: Array<[string, IAutoMovieInstanceSetPlacement]> = [
      ["undeclared", crowd()],
      ["prototypes", table],
      [
        "lattice",
        crowd({
          count: 8,
          layout: {
            kind: "lattice",
            rows: 2,
            columns: 2,
            layers: 2,
            spacing: { x: 1, y: 1, z: 1 },
          },
        }),
      ],
      [
        "explicit",
        crowd({
          count: 1,
          layout: {
            kind: "explicit",
            transforms: [
              {
                id: "one",
                translation: { x: 0, y: 0, z: 0 },
                rotation: { x: 0, y: 0, z: 0, w: 1 },
                scale: { x: 1, y: 1, z: 1 },
              },
            ],
          },
        }),
      ],
      [
        "scale3",
        crowd({
          variation: {
            ...crowd().variation,
            scale3: { min: { x: 1, y: 1, z: 1 }, max: { x: 2, y: 2, z: 2 } },
          },
        }),
      ],
      [
        "rotationDeg",
        crowd({
          variation: {
            ...crowd().variation,
            rotationDeg: {
              x: { min: 0, max: 0 },
              y: { min: 0, max: 90 },
              z: { min: 0, max: 0 },
            },
          },
        }),
      ],
      [
        "visibleProbability",
        crowd({ variation: { ...crowd().variation, visibleProbability: 0.5 } }),
      ],
    ];
    function members(
      placement: IAutoMovieInstanceSetPlacement,
    ): IAutoMovieInstanceSlot[] {
      const read: (slot: number) => IAutoMovieInstanceSlot =
        AutoMovieEnginePopulationRuntime.prepareInstanceSlot(placement);
      return Array.from(
        { length: placement.count },
        (_: unknown, slot: number): IAutoMovieInstanceSlot => read(slot),
      );
    }
    assert.deepEqual(namedFacts(
      sets.map(
        ([name, placement]: [
          string,
          IAutoMovieInstanceSetPlacement,
        ]): readonly [string, () => boolean] =>
          [
            name,
            (): boolean =>
              members(placement).every(
                (member: IAutoMovieInstanceSlot): boolean =>
                  keysOf(member).join(",") === KEYS.join(","),
              ),
          ] as const,
      ),
    ), {
        undeclared: true,
        prototypes: true,
        lattice: true,
        explicit: true,
        scale3: true,
        rotationDeg: true,
        visibleProbability: true,
      }, "every slot of every set carries the four fields beside the eight placement fields");

    // 2. The undeclared defaults.
    const turned: IAutoMovieInstanceSlot[] = members(crowd({ facingDeg: 180 }));
    const halfTurn: IAutoMovieQuaternion = { x: 0, y: 1, z: 0, w: 0 };
    assert.deepEqual(namedFacts([
        [
          "prototype",
          (): boolean =>
            turned.every(
              (member: IAutoMovieInstanceSlot): boolean =>
                member.prototype === "default",
            ),
        ],
        [
          "rotation",
          (): boolean =>
            turned.every((member: IAutoMovieInstanceSlot): boolean =>
              qclose(member.rotation!, halfTurn, 1e-12),
            ),
        ],
        [
          "scale3",
          (): boolean =>
            turned.every(
              (member: IAutoMovieInstanceSlot): boolean =>
                member.scale3!.x === member.scale &&
                member.scale3!.y === member.scale &&
                member.scale3!.z === member.scale,
            ),
        ],
        [
          "visible",
          (): boolean =>
            turned.every(
              (member: IAutoMovieInstanceSlot): boolean =>
                member.visible === true,
            ),
        ],
      ]), {
        prototype: true,
        rotation: true,
        scale3: true,
        visible: true,
      }, "a set declaring no variation reads prototype default, its heading, its scalar scale and visibility");

    // 3. Explicit prototype selection.
    function named(prototype: string): ReturnType<typeof crowd> {
      return crowd({
        count: 1,
        prototypes: table.prototypes,
        layout: {
          kind: "explicit",
          transforms: [
            {
              id: "named",
              translation: { x: 0, y: 0, z: 0 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
              scale: { x: 1, y: 1, z: 1 },
              prototype,
            },
          ],
        },
      });
    }
    const shortAt = AutoMovieEnginePopulationRuntime.prepareInstanceSlot(
      named("short"),
    );
    const missingAt = AutoMovieEnginePopulationRuntime.prepareInstanceSlot(
      named("ghost"),
    );
    assert.deepEqual(namedFacts([
        ["named", (): boolean => shortAt(0).model === "short-body"],
        [
          "missing",
          (): boolean =>
            throwsError(
              (): IAutoMovieInstanceSlot => missingAt(0),
              'slot 0 references missing prototype "ghost"',
            ),
        ],
      ]), { named: true, missing: true }, "an explicit member selects the prototype it names");
  });
});

describe("AutoMovieEnginePopulationRuntime instance transform axes", (): void => {
  const COUNT: number = 2_000;

  /**
   * Instance rotations compose the authored heading before fixed offsets, while seeded per-axis draws differ and uniform scale remains the same value on all axes.
   *
   * Scenarios:
   * 1. Sixteen fixed quaternion twins follow the hand-derived quarter-turn and 30-degree offset.
   * 2. All 2,000 axis draws stay in range, most axis pairs differ, and the uniform twin repeats exactly.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Regenerates actual member rotations and scales, observing heading-then-offset quaternion composition, per-axis interval bounds, differing axis draws and exact uniform-scale replication.
   * @evidence contracts/development/testing.md#independent-expectations Hand-derived quarter-turn and 30-degree offset quaternion components determine the transform oracle. Literal axis ranges and the original >90-percent differing-axis threshold witness this fixed seeded population without proving statistical independence for every input.
   * @evidence contracts/development/common.md#meaningful-documentation Fixed yaw cases pin quaternion composition. Axis-wise sampled scales remain within bounds and differ on the tested pairs, while uniform scaling repeats.
   */
  test("instance rotations compose the authored heading before fixed offsets, while seeded per-axis draws differ and uniform scale remains the same value on all axes", (): void => {
    // 7. Rotation composes the heading, then the seeded offset.
    const half: number = Math.SQRT1_2;
    const sin15: number = Math.sin(Math.PI / 12);
    const cos15: number = Math.cos(Math.PI / 12);
    const quarter: ReturnType<typeof slots> = slots(
      crowd({
        count: 16,
        facingDeg: 90,
        prototypes: [{ id: "default", model: "body", weight: 1 }],
      }),
    );
    const offset: ReturnType<typeof slots> = slots(
      crowd({
        count: 16,
        facingDeg: 90,
        variation: {
          ...crowd().variation,
          rotationDeg: {
            x: { min: 30, max: 30 },
            y: { min: 0, max: 0 },
            z: { min: 0, max: 0 },
          },
        },
      }),
    );
    assert.deepEqual(namedFacts([
        [
          "heading",
          (): boolean =>
            quarter.every((member: (typeof quarter)[number]): boolean =>
              qclose(member.rotation!, { x: 0, y: half, z: 0, w: half }, 1e-12),
            ),
        ],
        [
          "headingThenOffset",
          (): boolean =>
            offset.every((member: (typeof offset)[number]): boolean =>
              qclose(
                member.rotation!,
                {
                  x: half * sin15,
                  y: half * cos15,
                  z: -half * sin15,
                  w: half * cos15,
                },
                1e-12,
              ),
            ),
        ],
      ]), { heading: true, headingThenOffset: true }, "a member's rotation is the heading followed by its seeded offset");

    // 8. Per-axis scale.
    const perAxis: ReturnType<typeof slots> = slots(
      crowd({
        variation: {
          ...crowd().variation,
          scale3: { min: { x: 1, y: 2, z: 3 }, max: { x: 1.5, y: 2.5, z: 3.5 } },
        },
      }),
    );
    const uniform: ReturnType<typeof slots> = slots(
      crowd({ prototypes: [{ id: "default", model: "body", weight: 1 }] }),
    );
    assert.deepEqual(namedFacts([
        [
          "ranges",
          (): boolean =>
            perAxis.every(
              (member: (typeof perAxis)[number]): boolean =>
                member.scale3!.x >= 1 &&
                member.scale3!.x <= 1.5 &&
                member.scale3!.y >= 2 &&
                member.scale3!.y <= 2.5 &&
                member.scale3!.z >= 3 &&
                member.scale3!.z <= 3.5,
            ),
        ],
        [
          "independentAxes",
          (): boolean =>
            perAxis.filter(
              (member: (typeof perAxis)[number]): boolean =>
                member.scale3!.x - 1 !== member.scale3!.y - 2,
            ).length >
            COUNT * 0.9,
        ],
        [
          "uniformRepeats",
          (): boolean =>
            uniform.every((member: (typeof uniform)[number]): boolean =>
              vclose(
                member.scale3!,
                { x: member.scale, y: member.scale, z: member.scale },
                0,
              ),
            ),
        ],
      ]), { ranges: true, independentAxes: true, uniformRepeats: true }, "per-axis scale stays in each axis range and is drawn per axis");
  });
});

describe("AutoMovieEnginePopulationRuntime instance visibility", (): void => {
  const COUNT: number = 2_000;

  /**
   * Visibility admission and omission retain their exact laws over the original
   * two-thousand-member population; probability zero and one are deterministic
   * endpoints.
   *
   * Scenarios:
   *
   * 1. Zero hides all and one shows all; omission shows every enhanced member.
   * 2. Probability .3 stays within the original four percentage point bound.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Regenerates all 2000 slots under zero/one/interior/omitted visibility declarations and observes the actual extended member visibility flag rather than a separate probability implementation.
   * @evidence contracts/development/testing.md#independent-expectations Probability endpoints independently require no/all visible members, and omission requires all visible enhanced members. The literal .3 expectation keeps the original strict .04 share bound for this fixed-seed witness without claiming exhaustive random-law or rendering proof.
   * @evidence contracts/development/common.md#meaningful-documentation Zero, one and omitted probabilities exercise exact visibility defaults. A fixed population at 0.3 checks the declared frequency tolerance.
   */
  test("visibility admission and omission retain their exact laws over the original two-thousand-member population; probability zero and one are deterministic endpoints", (): void => {
    // 6. Visibility.
    function visibleShare(visibleProbability?: number): number {
      const shown: ReturnType<typeof slots> = slots(
        crowd({
          variation: {
            ...crowd().variation,
            ...(visibleProbability === undefined ? {} : { visibleProbability }),
          },
        }),
      );
      return (
        shown.filter(
          (member: (typeof shown)[number]): boolean => member.visible === true,
        ).length / COUNT
      );
    }
    assert.deepEqual(namedFacts([
        ["never", (): boolean => nclose(visibleShare(0), 0, 0)],
        ["always", (): boolean => nclose(visibleShare(1), 1, 0)],
        [
          "some",
          (): boolean => {
            const share: number = visibleShare(0.3);
            return nclose(share, 0.3, 0.04) && Math.abs(share - 0.3) < 0.04;
          },
        ],
        ["absent", (): boolean => nclose(visibleShare(), 1, 0)],
      ]), { never: true, always: true, some: true, absent: true }, "a visibility probability is the share of members shown");
  });
});

describe("AutoMovieEnginePopulationRuntime.selectInstancePrototype empty tables", (): void => {
  /**
   * A supplied empty prototype table refuses selection instead of returning undefined.
   *
   * Scenarios:
   * 1. Empty tables reject both weighted selection and explicit default selection.
   * 2. A singleton table returns its borrowed entry for weighted and explicit selection.
   *
   * @evidence contracts/development/common.md#meaningful-documentation States the empty-table refusal and the identity preserved for a singleton table.
   * @evidence contracts/development/testing.md#behavioral-verification Calls public selectInstancePrototype and requires an Error for empty tables while observing singleton object identity.
   * @evidence contracts/development/testing.md#independent-expectations An empty authored table contains no selectable member, and a singleton has exactly one possible answer. No seeded output is copied into an oracle.
   */
  test("A supplied empty prototype table refuses selection instead of returning undefined", (): void => {
    const base: Omit<
      IAutoMovieSelectInstancePrototype.IInstanceSet<
        Pick<IAutoMovieCompiledInstancePrototype, "id" | "model" | "weight">
      >,
      "prototypes"
    > = { id: "admission-set", seed: 19 };
    const entry: Pick<
      IAutoMovieCompiledInstancePrototype,
      "id" | "model" | "weight"
    > = { id: "only", model: "alternate-model", weight: 2 };
    const failures: string[] = [];

    for (const slot of [0, 7]) {
      for (const explicit of [undefined, "default"])
        if (
          !throwsError(
            (): unknown =>
              AutoMovieEnginePopulationRuntime.selectInstancePrototype(
                { ...base, prototypes: [] },
                slot,
                explicit,
              ),
            "admission-set",
          )
        )
          failures.push(`empty table at slot ${slot}, explicit ${explicit}`);

      for (const explicit of [undefined, "only"]) {
        try {
          if (
            AutoMovieEnginePopulationRuntime.selectInstancePrototype(
              { ...base, prototypes: [entry] },
              slot,
              explicit,
            ) !== entry
          )
            failures.push(`singleton identity at slot ${slot}`);
        } catch (error) {
          failures.push(`singleton table: ${String(error)}`);
        }
      }
    }

    assert.ok(failures.length === 0, `prototype table admission: ${failures.join("; ")}`);
  });
});

describe("AutoMovieEnginePopulationRuntime.selectInstancePrototype", (): void => {
  const SLOTS: number = 2_000;

  interface IChoice {
    id: string;
    model: string;
    weight: number;
  }

  /** Preserve the authored prototype identity, model spelling and scalar weight. */
  function choice(id: string, weight: number): IChoice {
    return {
      id,
      model: `${id}-model`,
      weight,
    };
  }

  /** A grove drawing from `prototypes`. */
  function grove(
    prototypes: IChoice[],
    seed: number = 31,
  ): {
    id: string;
    seed: number;
    prototypes: IChoice[];
  } {
    return {
      id: "grove",
      seed,
      prototypes,
    };
  }

  /** The choice each of the first `count` slots draws by weight. */
  function draws(
    source: ReturnType<typeof grove>,
    count: number = SLOTS,
  ): IChoice[] {
    return Array.from({ length: count }, (_: unknown, slot: number): IChoice =>
      AutoMovieEnginePopulationRuntime.selectInstancePrototype(
        source,
        slot,
        undefined,
      ),
    );
  }

  /** Observe one prototype's frequency without predicting any individual draw. */
  function share(drawn: readonly IChoice[], id: string): number {
    return (
      drawn.filter((value: IChoice): boolean => value.id === id).length /
      drawn.length
    );
  }

  /**
   * One instance slot draws its prototype by the weights its table declares, or
   * takes the one an explicit member names.
   *
   * Every expectation is a property of the declared weights rather than a draw
   * read off an implementation: a lone choice is always drawn, a zero weight is
   * never drawn by weight, shares follow the weights, and scaling every weight by
   * the same power of two changes no slot's choice. A table with no weight at all
   * has nothing to spend, so its slots take the last choice, which is the choice
   * that remains once every earlier one has been passed.
   *
   * Scenarios:
   *
   * 1. A one-entry table draws that entry, the table's own object, on every slot.
   * 2. Weights 1:2:1 are drawn in about those shares. A zero-weight choice between
   *    two others is never drawn while its twin of weight one takes about a
   *    third; a zero-weight first choice is never drawn; a table whose weights
   *    are all zero draws its last choice on every slot; and quadrupling every
   *    weight changes no slot's choice.
   * 3. The same seed draws the same choice on every slot again, and another seed
   *    draws a different choice on most slots.
   * 4. An explicit member takes the entry it names, even one of weight zero. A
   *    name the table lacks refuses that slot by name, while the twin naming a
   *    present entry is answered.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the real weighted prototype selector over the original 2000 slots and explicit-name paths, observing lone identity, fixed-seed shares, skipped zero weights, all-zero final-choice policy, power-of-two scale invariance, repeatability/reseeding and named refusal.
   * @evidence contracts/development/testing.md#independent-expectations Literal weights 1:2:1 and equal-weight twins imply .25/.5/.25 and one-third target shares without replaying the selector. Distribution predicates retain their strict .04 boundary alongside nclose; original exact zero/one shares use zero tolerance. This finite fixed-seed witness is not a proof of arbitrary-seed statistical independence.
   * @evidence contracts/development/common.md#meaningful-documentation Weighted samples distinguish each choice and skip zero weights, and seed changes alter output. Explicit slots may name an otherwise unweighted prototype.
   */
  test("one instance slot draws its prototype by the weights its table declares, or takes the one an explicit member names", (): void => {
    const lone: IChoice = choice("lone", 3);
    assert.ok(
      draws(grove([lone])).every((value: IChoice): boolean => value === lone),
      "a set with one choice draws it on every slot",
    );

    const weighted: IChoice[] = draws(
      grove([choice("a", 1), choice("b", 2), choice("c", 1)]),
    );
    const skipped: IChoice[] = draws(
      grove([choice("a", 1), choice("z", 0), choice("c", 1)]),
    );
    const twin: IChoice[] = draws(
      grove([choice("a", 1), choice("z", 1), choice("c", 1)]),
    );
    const leadingZero: IChoice[] = draws(grove([choice("z", 0), choice("b", 1)]));
    const allZero: IChoice[] = draws(
      grove([choice("x", 0), choice("y", 0), choice("z", 0)]),
    );
    const quadrupled: IChoice[] = draws(
      grove([choice("a", 4), choice("b", 8), choice("c", 4)]),
    );
    assert.deepEqual(namedFacts([
        [
          "shareA",
          (): boolean => {
            const value: number = share(weighted, "a");
            return nclose(value, 0.25, 0.04) && Math.abs(value - 0.25) < 0.04;
          },
        ],
        [
          "shareB",
          (): boolean => {
            const value: number = share(weighted, "b");
            return nclose(value, 0.5, 0.04) && Math.abs(value - 0.5) < 0.04;
          },
        ],
        [
          "shareC",
          (): boolean => {
            const value: number = share(weighted, "c");
            return nclose(value, 0.25, 0.04) && Math.abs(value - 0.25) < 0.04;
          },
        ],
        ["zeroNeverDrawn", (): boolean => nclose(share(skipped, "z"), 0, 0)],
        [
          "zeroTwinDrawn",
          (): boolean => {
            const value: number = share(twin, "z");
            return nclose(value, 1 / 3, 0.04) && Math.abs(value - 1 / 3) < 0.04;
          },
        ],
        [
          "leadingZeroNeverDrawn",
          (): boolean => nclose(share(leadingZero, "z"), 0, 0),
        ],
        ["allZeroTakesLast", (): boolean => nclose(share(allZero, "z"), 1, 0)],
        [
          "scaleInvariant",
          (): boolean =>
            quadrupled.every(
              (value: IChoice, slot: number): boolean =>
                value.id === weighted[slot]!.id,
            ),
        ],
      ]), {
        shareA: true,
        shareB: true,
        shareC: true,
        zeroNeverDrawn: true,
        zeroTwinDrawn: true,
        leadingZeroNeverDrawn: true,
        allZeroTakesLast: true,
        scaleInvariant: true,
      }, "a slot draws by the declared weights and never by a zero weight");

    const table: IChoice[] = [choice("a", 1), choice("b", 2), choice("c", 1)];
    const again: IChoice[] = draws(grove(table));
    const reseeded: IChoice[] = draws(grove(table, 32));
    assert.deepEqual(namedFacts([
        [
          "repeatable",
          (): boolean =>
            again.every(
              (value: IChoice, slot: number): boolean =>
                value.id === weighted[slot]!.id,
            ),
        ],
        [
          "seedMatters",
          (): boolean =>
            reseeded.filter(
              (value: IChoice, slot: number): boolean =>
                value.id !== again[slot]!.id,
            ).length >
            SLOTS / 2,
        ],
      ]), { repeatable: true, seedMatters: true }, "a slot's draw is its seed's");

    const sleeper: IChoice = choice("sleeper", 0);
    const named: ReturnType<typeof grove> = grove([choice("a", 1), sleeper]);
    assert.deepEqual(namedFacts([
        [
          "namedZeroWeight",
          (): boolean =>
            AutoMovieEnginePopulationRuntime.selectInstancePrototype(
              named,
              3,
              "sleeper",
            ) === sleeper,
        ],
        [
          "missingRefuses",
          (): boolean =>
            throwsError(
              (): IChoice =>
                AutoMovieEnginePopulationRuntime.selectInstancePrototype(
                  named,
                  3,
                  "ghost",
                ),
              'Instance set "grove" slot 3 references missing prototype "ghost".',
            ),
        ],
        [
          "presentTwinAnswered",
          (): boolean =>
            AutoMovieEnginePopulationRuntime.selectInstancePrototype(
              named,
              3,
              "a",
            ).id === "a",
        ],
      ]), {
        namedZeroWeight: true,
        missingRefuses: true,
        presentTwinAnswered: true,
      }, "an explicit member takes the entry it names or refuses a missing one");
  });
});

describe("AutoMovieEnginePopulationRuntime source oracle", (): void => {
  const COUNT: number = 2_000;

  /** Ground rising from 1 m at z = 0 to 5 m at z = 10, ten metres across. */
  const slope: IAutoMovieWorldSurface = AutoMovieEngineWorld.ramp({
    id: "slope",
    from: { x: 0, z: 0 },
    to: { x: 0, z: 10 },
    width: 10,
    baseHeight: 1,
    rise: 4,
    walkable: true,
  });

  const formation: ReturnType<
    typeof AutoMovieEnginePopulationRuntime.materializeCompiledFormation
  > = AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
    formation: {
      id: "unit",
      model: "member",
      count: 12,
      layout: {
        kind: "line",
        files: 4,
        ranks: 3,
        spacing: { lateral: 1, depth: 1 },
      },
      anchor: { x: 0, y: 1, z: 1 },
      facingDeg: 0,
      seed: 5,
      capabilities: [],
      heroOverrides: [{ slot: 2, actor: "leader" }],
    },
    surfaces: [slope],
  });

  /** A crowd whose design table, default excluded, is tall 2 and short 1. */
  const crowd: ReturnType<
    typeof AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSet
  > = AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSet({
    instanceSet: {
      id: "crowd",
      model: "body",
      prototypes: [
        { id: "tall", model: "tall-body", weight: 2 },
        { id: "short", model: "short-body", weight: 1 },
      ],
      count: COUNT,
      layout: { kind: "grid", rows: 50, columns: 40, spacing: { x: 1, z: 1 } },
      anchor: { x: 0, y: 0, z: 0 },
      facingDeg: 0,
      seed: 99,
      variation: {
        scale: { min: 1, max: 1 },
        palette: ["#ffffff"],
        traits: [],
      },
    },
    world: { routes: [] },
  });

  /**
   * A shot source's deterministic helpers answer from the compiled runtime the
   * production holds.
   *
   * The oracle is what a shot source calls while it is still being compiled, so a
   * member it reports has to be the member the compiled record regenerates. The
   * regression this pins is concrete: reading a compiled instance set as a design
   * counted its default prototype twice, so a source asking for a member could be
   * told a different prototype than the one drawn for it.
   *
   * Scenarios:
   *
   * 1. Distance is Euclidean: a 3-4-12 offset is 13 metres.
   * 2. Ground height is the slope's height under a point on it, and zero over no
   *    surface at all.
   * 3. A formation member is the compiled record's member, hero included, and the
   *    unit's members follow the slope instead of standing at the anchor's
   *    height; an instance member is the compiled set's member for every slot.
   * 4. Across two thousand members the default, tall and short prototypes are chosen
   *    about 25%, 50% and 25%, not the 40%, 40% and 20% a doubled default would
   *    give.
   * 5. Unknown and inherited instance set ids refuse when binding the reader.
   *    A slot past the count refuses when reading. Unknown and inherited
   *    formation ids also refuse.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Builds actual compiled formation/instance records and calls the real source oracle over every authored slot, comparing complete regenerated records and observing Euclidean distance, sloped/absent ground, hero identity, prototype shares and missing/inherited-id refusals.
   * @evidence contracts/development/testing.md#independent-expectations The 3-4-12 offset implies13, the authored ramp midpoint implies3 and default/tall/short weights1:2:1 imply .25/.5/.25 independently. Delegated slot comparisons establish adapter consistency rather than independently reprove slot algorithms; literal distribution/terrain/refusal checks complement them. Former exact numeric records use the existing shape-preserving zero-tolerance comparator.
   * @evidence contracts/development/common.md#meaningful-documentation Distance and ground height have literal geometric witnesses. Compiled formation and instance records provide identity and weighted prototypes, and absent records refuse by name.
   */
  test("A shot source's deterministic helpers answer from the compiled runtime the production holds", (): void => {
    const oracle: ReturnType<
      typeof AutoMovieEnginePopulationRuntime.createAutoMovieSourceOracle
    > = AutoMovieEnginePopulationRuntime.createAutoMovieSourceOracle({
      world: { surfaces: [slope] },
      formationRuntime: { unit: formation },
      instanceSetRuntime: { crowd },
    });
    const oracleAt = oracle.instanceSlot("crowd");
    const compiledAt =
      AutoMovieEnginePopulationRuntime.prepareInstanceSlot(crowd);
    const members: IAutoMovieInstanceSlot[] = Array.from(
      { length: COUNT },
      (_: unknown, slot: number): IAutoMovieInstanceSlot => oracleAt(slot),
    );
    function refusesRange(task: () => unknown, message: string): boolean {
      try {
        task();
        return false;
      } catch (error) {
        return error instanceof RangeError && error.message === message;
      }
    }

    function share(prototype: string): number {
      return (
        members.filter(
          (member: IAutoMovieInstanceSlot): boolean =>
            member.prototype === prototype,
        ).length / COUNT
      );
    }

    assert.ok(test12ValuesClose(
        Array.from(
          { length: 12 },
          (
            _: unknown,
            slot: number,
          ): ReturnType<
            typeof AutoMovieEnginePopulationRuntime.compiledFormationSlot
          > => oracle.formationSlot("unit", slot),
        ),
        Array.from(
          { length: 12 },
          (
            _: unknown,
            slot: number,
          ): ReturnType<
            typeof AutoMovieEnginePopulationRuntime.compiledFormationSlot
          > =>
            AutoMovieEnginePopulationRuntime.compiledFormationSlot(
              formation,
              slot,
            ),
        ),
      ), "the source oracle's formation members are the compiled record's");
    assert.ok(test12ValuesClose(
        members,
        Array.from(
          { length: COUNT },
          (_: unknown, slot: number): IAutoMovieInstanceSlot => compiledAt(slot),
        ),
      ), "the source oracle's instance members are the compiled set's");

    assert.deepEqual(namedFacts([
        [
          "distance",
          (): boolean =>
            nclose(
              oracle.distance({ x: 1, y: 2, z: 3 }, { x: 4, y: 6, z: 15 }),
              13,
              0,
            ),
        ],
        [
          "groundOnSlope",
          (): boolean => nclose(oracle.groundHeight({ x: 0, z: 5 }), 3, 1e-12),
        ],
        [
          "groundOverNothing",
          (): boolean => nclose(oracle.groundHeight({ x: 100, z: 100 }), 0, 0),
        ],
        [
          "heroNamed",
          (): boolean => oracle.formationSlot("unit", 2).node === "leader",
        ],
        [
          "membersFollowSlope",
          (): boolean =>
            Array.from(
              { length: 12 },
              (
                _: unknown,
                slot: number,
              ): ReturnType<
                typeof AutoMovieEnginePopulationRuntime.compiledFormationSlot
              > => oracle.formationSlot("unit", slot),
            ).some(
              (
                member: ReturnType<
                  typeof AutoMovieEnginePopulationRuntime.compiledFormationSlot
                >,
              ): boolean => Math.abs(member.position.y - 1) > 0.3,
            ),
        ],
        [
          "default",
          (): boolean => {
            const value: number = share("default");
            return nclose(value, 0.25, 0.04) && Math.abs(value - 0.25) < 0.04;
          },
        ],
        [
          "tall",
          (): boolean => {
            const value: number = share("tall");
            return nclose(value, 0.5, 0.04) && Math.abs(value - 0.5) < 0.04;
          },
        ],
        [
          "short",
          (): boolean => {
            const value: number = share("short");
            return nclose(value, 0.25, 0.04) && Math.abs(value - 0.25) < 0.04;
          },
        ],
        [
          "unknownFormation",
          (): boolean =>
            throwsError(
              (): ReturnType<
                typeof AutoMovieEnginePopulationRuntime.compiledFormationSlot
              > => oracle.formationSlot("missing", 0),
              'Formation "missing" is unavailable.',
            ),
        ],
        [
          "inheritedFormation",
          (): boolean =>
            throwsError(
              (): ReturnType<
                typeof AutoMovieEnginePopulationRuntime.compiledFormationSlot
              > => oracle.formationSlot("toString", 0),
              'Formation "toString" is unavailable.',
            ),
        ],
        [
          "instanceAddresses",
          (): boolean =>
            members[0]!.slot === 0 &&
            members[0]!.node === "instance:crowd:slot:000000" &&
            members[1_999]!.slot === 1_999 &&
            members[1_999]!.node === "instance:crowd:slot:001999",
        ],
        [
          "instancePastCount",
          (): boolean =>
            refusesRange(
              () => oracleAt(2_000),
              'Instance set "crowd" slot 2000 is outside 0..1999.',
            ),
        ],
        [
          "unknownInstanceSet",
          (): boolean =>
            refusesRange(
              () => oracle.instanceSlot("missing"),
              'Instance set "missing" is unavailable.',
            ),
        ],
        [
          "inheritedInstanceSet",
          (): boolean =>
            refusesRange(
              () => oracle.instanceSlot("constructor"),
              'Instance set "constructor" is unavailable.',
            ),
        ],
      ]), {
        distance: true,
        groundOnSlope: true,
        groundOverNothing: true,
        heroNamed: true,
        membersFollowSlope: true,
        default: true,
        tall: true,
        short: true,
        unknownFormation: true,
        inheritedFormation: true,
        instanceAddresses: true,
        instancePastCount: true,
        unknownInstanceSet: true,
        inheritedInstanceSet: true,
      }, "the source oracle answers geometry and refuses unknown runtimes");
  });
});
