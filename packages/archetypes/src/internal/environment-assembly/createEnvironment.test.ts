import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieEnvironment,
  IAutoMovieEnvironmentItem,
  IAutoMovieEnvironmentModule,
  IAutoMovieEnvironmentRecipe,
  IAutoMovieModel,
  IAutoMovieSetPieceSupport,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeMirror } from "../../architecture/AutoMovieArchetypeMirror";
import { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import { AutoMovieArchetypeEnvironmentFurnishing } from "../../environments/AutoMovieArchetypeEnvironmentFurnishing";
import { AutoMovieArchetypeSeat } from "../../furniture/AutoMovieArchetypeSeat";
import { AutoMovieArchetypeTable } from "../../furniture/AutoMovieArchetypeTable";
import { AutoMovieArchetypeRock } from "../../nature/AutoMovieArchetypeRock";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { createEnvironment } from "./createEnvironment";
import { environmentModel } from "./environmentModel";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** A quarter turn about +Y, which carries local +X to world -Z. */
const QUARTER: IAutoMovieTransform["rotation"] = {
  x: 0,
  y: Math.SQRT1_2,
  z: 0,
  w: Math.SQRT1_2,
};

/** A module that contributes nothing but its occurrence. */
const EMPTY =
  (): IAutoMovieEnvironmentModule.IResult => ({ success: true, value: {} });

const MODEL: IAutoMovieModel = { id: "box", name: null, origin: "generated", parts: [], skeleton: null, body: null, materials: [], asset: null };

/** A module that stages one empty model at its occurrence. */
const STAGED = environmentModel({ model: MODEL });

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <=
      1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

describe("createEnvironment", (): void => {
  test("places tagged and saved untagged references at the same frames", (): void => {
    const tagged: IAutoMovieEnvironment = requireArchetypeFixture(createEnvironment({
      id: "tagged",
      items: {
        first: { use: EMPTY, at: { type: "absolute", x: 2, y: 3, z: 4 } },
        second: {
          use: EMPTY,
          at: { type: "anchor", anchor: "first", offset: { x: 1, y: -1, z: 2 } },
        },
      },
    }));
    const saved: IAutoMovieEnvironment = requireArchetypeFixture(createEnvironment({
      id: "saved",
      items: {
        first: { use: EMPTY, at: { x: 2, y: 3, z: 4 } },
        second: {
          use: EMPTY,
          at: { anchor: "first", offset: { x: 1, y: -1, z: 2 } },
        },
      },
    }));
    assert.deepEqual(tagged.anchors.second?.translation, { x: 3, y: 2, z: 6 });
    assert.deepEqual(saved.anchors, tagged.anchors);
  });

  test("expresses an anchor offset in the anchored item's turned frame", (): void => {
    const environment: IAutoMovieEnvironment = requireArchetypeFixture(createEnvironment({
      id: "turned",
      items: {
        child: { use: EMPTY, at: { anchor: "parent", offset: { x: 1, y: 0, z: 0 } } },
        parent: { use: EMPTY, at: { x: 2, y: 3, z: 4 }, rotation: QUARTER },
      },
    }));
    const child = environment.anchors.child;
    assert.ok(child);
    near(child.translation, { x: 2, y: 3, z: 3 });
  });

  test("resolves a named anchor a module publishes in its own frame", (): void => {
    const environment: IAutoMovieEnvironment = requireArchetypeFixture(createEnvironment({
      id: "named",
      items: {
        door: {
          use: ({ frame }) => ({
            success: true,
            value: { anchors: {
              handle: {
                ...frame,
                translation: {
                  x: frame.translation.x,
                  y: frame.translation.y + 1,
                  z: frame.translation.z,
                },
              },
            } },
          }),
          at: { x: 5, y: 0, z: 0 },
        },
        sign: { use: EMPTY, at: { anchor: "door/handle" } },
      },
    }));
    assert.deepEqual(environment.anchors["door/handle"]?.translation, { x: 5, y: 1, z: 0 });
    assert.deepEqual(environment.anchors.sign?.translation, { x: 5, y: 1, z: 0 });
  });

  test("evaluates each module once however often it is referenced", (): void => {
    let calls: number = 0;
    const counted = ({
      frame,
    }: IAutoMovieEnvironmentModule.IContext): IAutoMovieEnvironmentModule.IResult => {
      calls++;
      return { success: true, value: { anchors: { top: frame } } };
    };
    createEnvironment({
      id: "counted",
      items: {
        a: { use: EMPTY, at: { anchor: "base/top" } },
        b: { use: EMPTY, at: { anchor: "base/top" } },
        base: { use: counted },
        c: {
          use: ({ anchor }) => {
            const found = anchor("base/top");
            return found.success ? { ...found, value: {} } : found;
          },
        },
      },
    });
    assert.equal(calls, 1);
  });

  test("stages items in recipe order even when one attaches to a later item", (): void => {
    const environment: IAutoMovieEnvironment = requireArchetypeFixture(createEnvironment({
      id: "estate",
      items: {
        marker: { use: STAGED, at: { anchor: "right" } },
        right: { use: STAGED, at: { x: 10, y: 3, z: 5 } },
        left: { use: STAGED, at: { x: -20, y: 2, z: 0 } },
      },
    }));
    assert.deepEqual(environment.stage.set.map(({ node }) => node), ["estate/marker", "estate/right", "estate/left"]);
  });

  test("keys each placement's seed by its item, so an unrelated sibling changes none", (): void => {
    const read = (items: IAutoMovieEnvironmentRecipe["items"]): Record<string, number | undefined> => {
      const seen: Record<string, number | undefined> = {};
      createEnvironment({
        id: "estate",
        seed: 4,
        items: Object.fromEntries(
          Object.entries(items).map(([key, item]) => [
            key,
            {
              ...item,
              use: (context: IAutoMovieEnvironmentModule.IContext): IAutoMovieEnvironmentModule.IResult => {
                seen[key] = context.seed;
                return { success: true, value: {} };
              },
            },
          ]),
        ),
      });
      return seen;
    };
    const alone = read({ right: { use: EMPTY }, left: { use: EMPTY } });
    const sided = read({ sign: { use: EMPTY }, right: { use: EMPTY }, left: { use: EMPTY } });
    assert.notEqual(alone.right, alone.left);
    assert.equal(sided.right, alone.right);
    assert.equal(sided.left, alone.left);
  });

  test("lets two items read each other's placed origin without a cycle", (): void => {
    const read = (id: string) => ({ anchor }: IAutoMovieEnvironmentModule.IContext): IAutoMovieEnvironmentModule.IResult => {
      const found = anchor(id);
      return found.success ? { ...found, value: { anchors: { other: found.value } } } : found;
    };
    const environment: IAutoMovieEnvironment = requireArchetypeFixture(createEnvironment({
      id: "survey",
      items: {
        a: { use: read("b"), at: { x: 1, y: 0, z: 0 } },
        b: { use: read("a"), at: { x: 2, y: 0, z: 0 } },
      },
    }));
    near(environment.anchors["a/other"]!.translation, { x: 2, y: 0, z: 0 });
    near(environment.anchors["b/other"]!.translation, { x: 1, y: 0, z: 0 });
  });

  test("refuses unknown items, unknown anchors and reference cycles", (): void => {
    for (const [items, message] of [
      [{ a: { use: EMPTY, at: { anchor: "missing" } } }, /unknown environment item "missing"/],
      [{ a: { use: EMPTY }, b: { use: EMPTY, at: { anchor: "a/none" } } }, /unknown environment anchor "a\/none"/],
      [
        {
          a: { use: EMPTY, at: { anchor: "b" } },
          b: { use: EMPTY, at: { anchor: "a" } },
        },
        /environment reference cycle/,
      ],
      [{ "a/b": { use: EMPTY } }, /item keys must be single path segments/],
      [{ a: { use: ({ id }) => ({ success: true, value: { models: [0, 1].map(() => ({ ...MODEL, id: `${id}/box` })) } }) } }, /conflicting model/],
    ] satisfies [IAutoMovieEnvironmentRecipe["items"], RegExp][]) {
      const result = createEnvironment({ id: "refused", items });
      assert.ok(!result.success);
      assert.match(result.errors[0]!.reason, message);
    }
  });

  test("keeps independent geometry and the original findings of a refused dependency", (): void => {
    const finding = createArchetypeError({
      kind: "parameter", archetype: "building", axis: "opening", value: 0, feasible: null,
      reason: "the opening has no clear section", fix: "provide positive clearance",
    });
    let attempts = 0;
    const result = createEnvironment({
      id: "site",
      items: {
        attached: { at: { anchor: "building/door" }, use: STAGED },
        building: { use: () => {
          attempts++;
          return { success: false, value: null, errors: [finding] };
        } },
        another: { at: { anchor: "building/door" }, use: STAGED },
        shed: { use: STAGED },
      },
    });
    assert.equal(attempts, 1);
    assert.equal(result.success, false);
    if (result.success) return;
    assert.deepEqual(result.errors, [finding]);
    assert.deepEqual(result.value?.stage.set.map(({ node }) => node), ["site/shed"]);
    assert.deepEqual(Object.keys(result.value!.anchors), ["shed"]);
  });

  test("places dependants on anchors actually produced by a partial module", (): void => {
    const finding = createArchetypeError({
      kind: "parameter", archetype: "building", axis: "opening", value: 0,
      reason: "the opening has no clear section", fix: "provide positive clearance",
    });
    const result = createEnvironment({
      id: "site",
      items: {
        attached: { at: { anchor: "building/door" }, use: STAGED },
        building: {
          use: ({ frame }) => ({
            success: false,
            value: { anchors: { door: frame } },
            errors: [finding],
          }),
        },
        missing: { at: { anchor: "building/steps" }, use: STAGED },
      },
    });
    assert.ok(!result.success);
    assert.deepEqual(result.errors, [finding]);
    assert.deepEqual(result.value?.stage.set.map(({ node }) => node), ["site/attached"]);
    assert.deepEqual(Object.keys(result.value!.anchors), ["attached", "building", "building/door"]);
  });
});

describe("createEnvironment support report", (): void => {
  const level = (): IAutoMovieEnvironmentItem => ({ at: { x: -10, y: 0, z: -10 }, use: AutoMovieArchetypeEnvironment.terrain({ size: { width: 20, depth: 20 } }) });
  const status = (environment: IAutoMovieEnvironment, node: string): IAutoMovieSetPieceSupport | undefined =>
    environment.support.find((entry: IAutoMovieSetPieceSupport): boolean => entry.node === node);
  const mirror: IAutoMovieModel = requireArchetypeFixture(AutoMovieArchetypeMirror.create({ kind: "wall" }, 1019));

  test("rests every stock cafe piece on a terrain pad's ground", (): void => {
    const set: IAutoMovieEnvironment = requireArchetypeFixture(createEnvironment({
      id: "set",
      seed: 5,
      items: {
        land: {
          at: { x: -10, y: 0, z: -10 },
          use: AutoMovieArchetypeEnvironment.terrain({
            size: { width: 40, depth: 20 },
            pads: { plaza: { outline: [{ x: 2, z: 2 }, { x: 18, z: 2 }, { x: 18, z: 18 }, { x: 2, z: 18 }], height: 0.5 } },
            amenities: { cafe: { x: 10, z: 10 } },
          }),
        },
        cafe: { at: { anchor: "land/amenities/cafe" }, use: AutoMovieArchetypeEnvironmentFurnishing.cafeKit({ room: { width: 10, depth: 8 }, tables: 2 }) },
      },
    }));
    const cafe: IAutoMovieSetPieceSupport[] = set.support.filter(({ node }) => node.startsWith("set/cafe/"));
    // One counter and two tables with two chairs each.
    assert.equal(cafe.length, 7);
    for (const entry of cafe) assert.deepEqual([entry.status, entry.support], ["resting", "set/land/ground"], entry.node);
    assert.deepEqual(set.support.map(({ node }) => node), set.stage.set.map(({ node }) => node));
  });

  test("hangs a mirror placed by a wall relation on that wall, and floats it 0.1 m off by coordinates", (): void => {
    const hung: IAutoMovieEnvironment = requireArchetypeFixture(createEnvironment({
      id: "home",
      seed: 5,
      items: {
        land: level(),
        room: {
          use: AutoMovieArchetypeEnvironmentFurnishing.furnishedRoom({
            room: { width: 4, depth: 3.2 },
            pieces: { mirror: { model: mirror, place: { kind: "wall", wall: "+x", offset: 1 } } },
          }),
        },
      },
    }));
    const entry = status(hung, "home/room/mirror");
    assert.ok(entry?.status === "wall-borne" && entry.support === "home/room/walls/+x" && Math.abs(entry.gap!) <= 1e-9, JSON.stringify(entry));
    const frame = hung.anchors["room/mirror"]!;
    const loose: IAutoMovieEnvironment = requireArchetypeFixture(createEnvironment({
      id: "home",
      seed: 5,
      items: {
        land: level(),
        mirror: {
          at: { x: frame.translation.x - 0.1, y: frame.translation.y, z: frame.translation.z },
          rotation: frame.rotation,
          use: AutoMovieArchetypeEnvironmentFurnishing.prop({ model: mirror }),
        },
      },
    }));
    assert.equal(status(loose, "home/mirror")?.status, "floating");
  });

  test("leaves no stock interior or outdoor piece floating or sunk", (): void => {
    const interior: IAutoMovieEnvironment = requireArchetypeFixture(createEnvironment({
      id: "interior",
      seed: 5,
      items: {
        floor: level(),
        room: {
          use: AutoMovieArchetypeEnvironmentFurnishing.furnishedRoom({
            room: { width: 4, depth: 3.2 },
            pieces: {
              sofa: { model: requireArchetypeFixture(AutoMovieArchetypeSeat.create({ kind: "sofa" }, 1022)), place: { kind: "wall", wall: "-z", offset: 0.4 } },
              coffee: { model: requireArchetypeFixture(AutoMovieArchetypeTable.create({ kind: "coffee" }, 1016)), place: { kind: "facing", target: "sofa", distance: 0.45 } },
              mirror: { model: mirror, place: { kind: "wall", wall: "+x", offset: 1 } },
            },
          }),
        },
      },
    }));
    const outdoor: IAutoMovieEnvironment = requireArchetypeFixture(createEnvironment({
      id: "outdoor",
      seed: 5,
      items: {
        land: {
          at: { x: -15, y: 0, z: -10 },
          use: AutoMovieArchetypeEnvironment.terrain({
            size: { width: 30, depth: 20 },
            paths: { trail: { points: [{ x: 2, z: 10 }, { x: 28, z: 10 }], width: 2 } },
            woods: { stand: { outline: [{ x: 4, z: 3 }, { x: 26, z: 3 }, { x: 26, z: 17 }, { x: 4, z: 17 }], spacing: 5 } },
            amenities: { rock: { x: 3, z: 12 }, bench: { x: 27, z: 8 } },
          }),
        },
        rock: { at: { anchor: "land/amenities/rock" }, use: AutoMovieArchetypeEnvironmentFurnishing.prop({ model: requireArchetypeFixture(AutoMovieArchetypeRock.create({ kind: "boulder" }, 1023)) }) },
        bench: { at: { anchor: "land/amenities/bench" }, use: AutoMovieArchetypeEnvironmentFurnishing.prop({ model: requireArchetypeFixture(AutoMovieArchetypeSeat.create({ kind: "bench" }, 1024)) }) },
      },
    }));
    for (const environment of [interior, outdoor])
      for (const entry of environment.support) assert.ok(entry.status !== "floating" && entry.status !== "sunk", `${entry.node}: ${entry.status}`);
    assert.equal(status(interior, "interior/room/mirror")?.status, "wall-borne");
  });
});
