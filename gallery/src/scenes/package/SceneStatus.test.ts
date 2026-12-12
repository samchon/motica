import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { MISSING_COMMANDS } from "../../motions/package/MISSING_COMMANDS";
import { MotionInventory } from "../../motions/package/MotionInventory";
import type { IPlaygroundComposition } from "../../playground/structures/IPlaygroundComposition";
import { SCENES } from "../SCENES";
import type { IScene } from "../structures/IScene";
import { SceneStatus } from "./SceneStatus";

/** The public standing action used by these scene records. */
const BOUND: string = "stand";
assert.equal(
  MotionInventory.templates.get(BOUND)?.source.expression,
  "AutoMovieMotionHumanEveryday.stand",
);

/** A one-performer composition calling the named actions. */
function composition(...names: string[]): IPlaygroundComposition {
  return {
    version: 2,
    seed: "status",
    performers: [
      {
        subject: "ada",
        body: "adult",
        x: 0,
        z: 0,
        yaw: 0,
        proficiency: "trained",
        actions: names.map(
          (name: string): IPlaygroundComposition.IAction => ({
            name,
            params: {},
          }),
        ),
      },
    ],
    mutuals: [],
  };
}

/** A composed scene record with the given composition and mark. */
function scene(
  made: IPlaygroundComposition,
  refusedUntil: number | undefined,
): IScene {
  const base: IScene | undefined = SCENES.find(({ id }) => id === "waiting-room");
  assert.ok(base, "the catalog still contains the waiting-room scene");
  return refusedUntil === undefined
    ? { ...base, composition: made }
    : { ...base, composition: made, refusedUntil };
}

describe("SceneStatus.flaws", () => {
  /**
   * Every scene record composes only what the packages ship, or is set aside
   * for the issue of a filed missing command it names.
   *
   * A take changes only a scene's seed, bodies and skill, so a record whose
   * composition resolves resolves in every take. A record that names a
   * removed template, mutual or archetype, a missing command nobody filed, or
   * a mark that sets nothing aside fails here, naming each record and flaw,
   * instead of leaving the bake to find it.
   */
  test("finds no flaw in any scene record", () => {
    assert.ok(SCENES.some(({ id }) => id === "waiting-room"), "the catalog includes the waiting room");
    assert.equal(new Set(SCENES.map(({ id }) => id)).size, SCENES.length, "every scene owns its route");
    const offenders: string[] = SCENES.flatMap((record: IScene): string[] => {
      const found: string[] = SceneStatus.flaws(record, MISSING_COMMANDS);
      return found.length === 0 ? [] : [`${record.id}: ${found.join("; ")}`];
    });
    assert.deepEqual(offenders, []);
  });

  test("a composed scene owns a take and a planned scene names a tracked limit", () => {
    const record: IScene = scene(composition(BOUND), undefined);
    assert.deepEqual(SceneStatus.flaws({ ...record, takes: [] }, {}), [
      "a composed scene must publish at least one take",
    ]);
    assert.deepEqual(SceneStatus.flaws({ ...record, composition: null, refusedUntil: 9001 }, {}), [
      "a planned scene cannot publish a take",
      "a planned scene cannot carry a refusal mark",
      "a planned scene needs a tracked limit",
    ]);
    assert.deepEqual(SceneStatus.flaws({ ...record, composition: null, takes: [], needs: [9001] }, {}), []);
  });

  /**
   * A filed missing command passes only in a scene marked with its issue.
   *
   * Each row's expectation follows from the rules alone: an unmarked scene, a
   * mark naming another command's issue and an unfiled command each fail,
   * and a mark on a scene whose every act is bound sets nothing aside.
   */
  test("admits a filed missing command only in a scene set aside for its issue", () => {
    const filed: Record<string, number> = { filedCommand: 9001, other: 9002 };
    const rows: readonly IStatusCase[] = [
      { names: [BOUND, "filedCommand"], mark: 9001, flaws: [] },
      {
        names: [BOUND, "filedCommand"],
        mark: undefined,
        flaws: ["filedCommand", "refusedUntil: 9001"],
      },
      {
        names: [BOUND, "filedCommand"],
        mark: 9002,
        flaws: ["refusedUntil #9002 files none", "#9001"],
      },
      {
        names: ["filedCommand", "unfiledCommand"],
        mark: 9001,
        flaws: ['"unfiledCommand"'],
      },
      { names: [BOUND], mark: 9001, flaws: ["refusedUntil #9001 sets nothing aside"] },
      { names: [BOUND], mark: undefined, flaws: [] },
    ];
    for (const { names, mark, flaws } of rows) {
      const found: string[] = SceneStatus.flaws(
        scene(composition(...names), mark),
        filed,
      );
      const label: string = `${names.join(", ")} marked ${mark}: ${found.join("; ")}`;
      assert.equal(found.length, flaws.length === 0 ? 0 : 1, label);
      for (const part of flaws)
        assert.ok(found[0]!.includes(part), `${part} in ${label}`);
    }
  });

  /**
   * Each filed missing command is still unbound and still sets a scene
   * aside: an entry the inventory binds, or one no scene names, has done its
   * work and goes.
   */
  test("files only commands that are unbound and named by a scene", () => {
    const named: Set<string> = new Set(
      SCENES.flatMap((record: IScene): string[] =>
        record.composition === null ? [] : SceneStatus.unbound(record.composition),
      ),
    );
    const stale: string[] = Object.keys(MISSING_COMMANDS).filter(
      (name: string): boolean =>
        MotionInventory.templates.has(name) || !named.has(name),
    );
    assert.deepEqual(stale, []);
  });
});

describe("SceneStatus.lacks", () => {
  /**
   * A template nested under another action's `over`, a mutual and an
   * archetype producer the packages do not export are each reported once,
   * beside an exported template that is not.
   */
  test("names each missing template, mutual and archetype once", () => {
    const made: IPlaygroundComposition = {
      ...composition(),
      performers: [
        {
          ...composition().performers[0]!,
          actions: [
            {
              name: BOUND,
              params: {},
              over: [{ name: "removedTemplate", params: {} }],
            },
            { name: "removedTemplate", params: {} },
          ],
        },
      ],
      mutuals: [{ name: "removedMutual", cast: {}, params: {} }],
      objects: [
        { subject: "thing", producer: "createRemovedThing", x: 1, z: 0, yaw: 0 },
      ],
    };
    const missing: string[] = SceneStatus.lacks(made);
    assert.equal(missing.length, 3, missing.join("; "));
    for (const name of ["removedTemplate", "removedMutual", "createRemovedThing"])
      assert.equal(
        missing.filter((line: string): boolean => line.includes(name)).length,
        1,
        `${name} in ${missing.join("; ")}`,
      );
    assert.ok(
      missing.every((line: string): boolean => !line.includes(`"${BOUND}"`)),
    );
  });
});

describe("SceneStatus.unbound", () => {
  /**
   * A shipped mutual plays each role through the law its record selects, so
   * a scene calling it needs that law's template. `grappling` acts with
   * `grapple` for both roles and `thumbWrestle` with `handshake`, as their
   * records in `@automovie/motions` state; each law is named once, and only
   * while the inventory does not bind it.
   */
  test("names the law a shipped mutual acts with when it is unbound", () => {
    for (const [mutual, cast, law] of [
      ["grappling", { initiator: "ada", receiver: "bob" }, "grapple"],
      ["thumbWrestle", { one: "ada", other: "bob" }, "handshake"],
    ] as const) {
      assert.ok(MotionInventory.mutual(mutual) !== undefined, `${mutual} ships`);
      const found: string[] = SceneStatus.unbound({
        ...composition(BOUND),
        mutuals: [{ name: mutual, cast, params: {} }],
      });
      assert.deepEqual(
        found,
        MotionInventory.templates.has(law) ? [] : [law],
        `${mutual} acts with ${law}`,
      );
    }
  });
});

describe("SceneStatus.untracked", () => {
  /**
   * A mark excuses a scene only while its number is an open issue: a closed
   * issue tracks nothing, and a pull request, open or merged, is no filed
   * command.
   */
  test("passes only an open issue", () => {
    assert.equal(SceneStatus.untracked(4900, { state: "open" }), null);
    assert.equal(
      SceneStatus.untracked(4900, { state: "closed" }),
      "#4900 is closed",
    );
    for (const state of ["open", "closed"])
      assert.equal(
        SceneStatus.untracked(3528, { state, pull_request: {} }),
        "#3528 is a pull request",
      );
  });
});

interface IStatusCase {
  names: string[];
  mark: number | undefined;
  flaws: string[];
}

