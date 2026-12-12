import { nclose, throwsError } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  IAutoMovieConstraintViolation,
  IAutoMovieScriptNode,
  type IAutoMovieShotStoryTime,
  type IAutoMovieStoryInterval,
  type IAutoMovieStorySyncPoint,
  type IAutoMovieSupportResult,
} from "@automovie/interface";

import {
  AutoMovieEngineStory,
  AutoMovieEngineSupportValidation,
} from "../index";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import {
  validationHasWarningCount,
} from "../internal/test/archetypes/validationHasWarningCount";
import { createScriptTree } from "../internal/test/engine/createScriptTree";

test("checks screenplay event order against the production story clock", (): void => {
  /**
   * Three coverages of one moment, pinned so the arithmetic is exact.
   *
   * `cover-a` opens at story second 30 and realizes its event 2.5s in; `cover-b`
   * opens at 28.5 and realizes 4s in. Both land on story second 32.5 from
   * different local times, which is the whole point: local time says where you
   * are inside a shot, story time says when the shot happened. `cover-c` opens at
   * 27 and realizes 4s in, landing on 31 — a story-clock second and a half away
   * from the other two however the edit orders them.
   */
  const PINS: Readonly<Record<string, IAutoMovieShotStoryTime>> = {
    "cover-a": { originSeconds: 30 },
    "cover-b": { originSeconds: 28.5 },
    "cover-c": { originSeconds: 27 },
  };

  /** Authored shot-local event seconds, kept separate from the story pin table. */
  const REALIZED: Readonly<Record<string, number>> = {
    "cover-a mark-a": 2.5,
    "cover-b mark-b": 4,
    "cover-c mark-c": 4,
  };

  /**
   * Evaluate the supplied events with the authored pin/realization tables or
   * explicit refusal overrides; the owning entry derives expected story seconds
   * and messages from these inputs.
   */
  function sync(
    events: ReadonlyArray<{ shot: string; event: string }>,
    toleranceSeconds: number,
    overrides: {
      pin?: (shot: string) => IAutoMovieShotStoryTime | null;
      realized?: (shot: string, event: string) => number | null;
    } = {},
  ): ReturnType<typeof AutoMovieEngineStory.evaluateAutoMovieStorySync> {
    return AutoMovieEngineStory.evaluateAutoMovieStorySync({
      events,
      toleranceSeconds,
      pin:
        overrides.pin ??
        ((shot: string): IAutoMovieShotStoryTime | null => PINS[shot] ?? null),
      realized:
        overrides.realized ??
        ((shot: string, event: string): number | null =>
          REALIZED[`${shot} ${event}`] ?? null),
    });
  }

  const defaultTime: number = AutoMovieEngineStory.autoMovieStoryTime(
    { originSeconds: 10 },
    4,
  );
  const explicitTime: number = AutoMovieEngineStory.autoMovieStoryTime(
    { originSeconds: 10, rate: 0.5 },
    4,
  );
  const pin: IAutoMovieShotStoryTime = { originSeconds: 10, rate: 0.5 };
  const whole: IAutoMovieStoryInterval.IResult =
    AutoMovieEngineStory.autoMovieStoryInterval(pin, { from: 0, to: 6 });
  const event: IAutoMovieStoryInterval.IResult =
    AutoMovieEngineStory.autoMovieStoryInterval(pin, { from: 2, to: 6 });
  assert.equal(
    ((): boolean =>
      defaultTime === 14 &&
      nclose(defaultTime, 14, 0) &&
      explicitTime === 12 &&
      nclose(explicitTime, 12, 0) &&
      whole.from === 10 &&
      nclose(whole.from, 10, 0) &&
      whole.to === 13 &&
      nclose(whole.to, 13, 0) &&
      event.from === 11 &&
      nclose(event.from, 11, 0) &&
      event.to === 13 &&
      nclose(event.to, 13, 0))(),
    true,
    "a pin maps shot-local time onto the story clock",
  );

  const together: ReturnType<typeof sync> = sync(
    [
      { shot: "cover-a", event: "mark-a" },
      { shot: "cover-b", event: "mark-b" },
    ],
    0.25,
  );
  assert.equal(
    ((): boolean =>
      together.spreadSeconds === 0 &&
      nclose(together.spreadSeconds, 0, 0) &&
      together.points.every(
        (point: IAutoMovieStorySyncPoint): boolean =>
          point.storySeconds === 32.5 && nclose(point.storySeconds, 32.5, 0),
      ) &&
      together.points[0]?.localSeconds === 2.5 &&
      nclose(together.points[0].localSeconds, 2.5, 0) &&
      together.points[1]?.localSeconds === 4 &&
      nclose(together.points[1].localSeconds, 4, 0))(),
    true,
    "simultaneous pins retain their exact authored seconds",
  );
  assert.deepEqual(
    namedFacts([
      ["passed", (): boolean => together.passed],
      [
        "summaryNamesBothEvents",
        (): boolean =>
          together.summary.includes('"mark-a" of shot "cover-a"') &&
          together.summary.includes('"mark-b" of shot "cover-b"'),
      ],
      [
        "summaryStatesTolerance",
        (): boolean => together.summary.includes("within the 0.25s tolerance"),
      ],
    ]),
    {
      passed: true,
      summaryNamesBothEvents: true,
      summaryStatesTolerance: true,
    },
    "two shots pinned to the same story moment are judged simultaneous",
  );

  const apart: ReturnType<typeof sync> = sync(
    [
      { shot: "cover-a", event: "mark-a" },
      { shot: "cover-c", event: "mark-c" },
    ],
    0.25,
  );
  assert.equal(
    ((): boolean =>
      apart.spreadSeconds === 1.5 && nclose(apart.spreadSeconds, 1.5, 0))(),
    true,
    "the measured gap is exactly one and a half seconds",
  );
  assert.deepEqual(
    namedFacts([
      ["refused", (): boolean => apart.passed === false],
      [
        "summaryNamesGap",
        (): boolean => apart.summary.includes("are 1.5s apart"),
      ],
      [
        "summaryStatesTolerance",
        (): boolean => apart.summary.includes("beyond the 0.25s tolerance"),
      ],
      [
        "summaryOrdersByStoryTime",
        (): boolean =>
          apart.summary.startsWith(
            'event "mark-c" of shot "cover-c" at story 31s and event "mark-a" of shot "cover-a" at story 32.5s',
          ),
      ],
    ]),
    {
      refused: true,
      summaryNamesGap: true,
      summaryStatesTolerance: true,
      summaryOrdersByStoryTime: true,
    },
    "a false simultaneity claim is refused and names the measured gap",
  );

  assert.equal(
    sync(
      [
        { shot: "cover-a", event: "mark-a" },
        { shot: "cover-c", event: "mark-c" },
      ],
      1.5,
    ).passed,
    true,
    "a gap exactly as wide as the tolerance still holds",
  );

  const unpinned: ReturnType<typeof sync> = sync(
    [
      { shot: "cover-a", event: "mark-a" },
      { shot: "cover-x", event: "mark-x" },
    ],
    5,
    { realized: (): number | null => 1.5 },
  );
  const unrealized: ReturnType<typeof sync> = sync(
    [
      { shot: "cover-a", event: "mark-a" },
      { shot: "cover-b", event: "mark-b" },
    ],
    5,
    {
      realized: (shot: string): number | null =>
        shot === "cover-a" ? 2.5 : null,
    },
  );
  const overflowed: ReturnType<typeof sync> = sync(
    [{ shot: "cover-a", event: "mark-a" }],
    5,
    {
      pin: (): IAutoMovieShotStoryTime | null => ({
        originSeconds: 1e308,
        rate: 10,
      }),
      realized: (): number | null => 1e307,
    },
  );
  const empty: ReturnType<typeof sync> = sync([], 5);
  assert.equal(
    ((): boolean =>
      unpinned.points[0]?.storySeconds === 31.5 &&
      nclose(unpinned.points[0].storySeconds, 31.5, 0))(),
    true,
    "an unresolved sibling preserves the resolved story second",
  );
  assert.deepEqual(
    namedFacts([
      ["unpinnedRefused", (): boolean => unpinned.passed === false],
      ["unpinnedSpread", (): boolean => unpinned.spreadSeconds === null],
      [
        "unpinnedNamesReason",
        (): boolean =>
          unpinned.summary ===
          'event "mark-x" of shot "cover-x" has no story time: that shot is not pinned to the production story clock.',
      ],
      ["unrealizedRefused", (): boolean => unrealized.passed === false],
      [
        "unrealizedNamesReason",
        (): boolean =>
          unrealized.summary ===
          'event "mark-b" of shot "cover-b" has no story time: that shot has no compiled realization for it.',
      ],
      [
        "unrealizedKeepsNullLocal",
        (): boolean => unrealized.points[1]?.localSeconds === null,
      ],
      ["overflowedRefused", (): boolean => overflowed.passed === false],
      [
        "overflowedNamesReason",
        (): boolean =>
          overflowed.summary.includes("overflows binary64") &&
          overflowed.points[0]?.storySeconds === null,
      ],
      ["emptyRefused", (): boolean => empty.passed === false],
      ["emptyPoints", (): boolean => empty.points.length === 0],
      [
        "emptyNamesReason",
        (): boolean => empty.summary.includes("no event was addressed"),
      ],
    ]),
    {
      unpinnedRefused: true,
      unpinnedSpread: true,
      unpinnedNamesReason: true,
      unrealizedRefused: true,
      unrealizedNamesReason: true,
      unrealizedKeepsNullLocal: true,
      overflowedRefused: true,
      overflowedNamesReason: true,
      emptyRefused: true,
      emptyPoints: true,
      emptyNamesReason: true,
    },
    "an unmeasurable operand refuses the claim and names itself",
  );
});

function sample(): IAutoMovieConstraintViolation[] {
  return [
    {
      kind: "physics",
      severity: "warning",
      path: "$input.support.overshoot",
      expected: "would topple",
      value: 0.2,
    },
    {
      kind: "type",
      severity: "error",
      path: "$input.id",
      expected: "must be a shot id",
      value: null,
    },
  ];
}

describe("AutoMovieEngineStory.locateOnBeat", (): void => {
  /**
   * A support warning can be addressed through the authored screenplay ancestry.
   *
   * Scenarios:
   *
   * 1. A center outside a square support produces one physics warning.
   * 2. Locating it on beat-1 stamps b1, whose nearest-first ancestors are grp,
   *    scene1, act1 and root.
   * 3. The same warning remains unstamped when the tree is absent.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the outside-support warning, its nearest-first screenplay ancestry and the unlocated control.
   * @evidence contracts/development/testing.md#behavioral-verification The test measures support of a prepared point, locates the resulting warning through the beat owner and walks its graph ancestors. It repeats location without a tree and checks the untouched outcome.
   * @evidence contracts/development/testing.md#independent-expectations The authored point lies outside the known square and produces one support warning. The supplied parent links place b1 under grp, scene1, act1 and root in that order. Without the input tree no beat node identity can be introduced.
   */
  test("a support warning can be addressed through the authored screenplay ancestry", (): void => {
    const tree: IAutoMovieScriptNode[] = createScriptTree();

    // A crate whose center of mass overhangs its small support square: a real
    // physics warning produced "while working beat-1".
    const support: { x: number; y: number; z: number }[] = [
      { x: -0.1, y: 0, z: -0.1 },
      { x: 0.1, y: 0, z: -0.1 },
      { x: 0.1, y: 0, z: 0.1 },
      { x: -0.1, y: 0, z: 0.1 },
    ];
    const result: IAutoMovieSupportResult = AutoMovieEngineSupportValidation.detectSupportToppling(
      {
        node: "crate",
        centerOfMass: { x: 0.5, y: 0.4, z: 0 },
        support,
      },
    );
    assert.ok(validationHasWarningCount("feedback cascade", result.validation, 1), "a real physics warning was raised");
    const warnings: readonly IAutoMovieConstraintViolation[] =
      result.validation.success === true
        ? (result.validation.warnings ?? [])
        : [];
    assert.equal(warnings[0]!.severity, "warning", "and it is warning severity");

    const located: IAutoMovieConstraintViolation[] = AutoMovieEngineStory.locateOnBeat(
      warnings,
      tree,
      "beat-1",
    );
    assert.equal(located[0]!.node, "b1", "the warning locates on the beat node");

    const chain: string[] = AutoMovieEngineStory.scriptAncestors(
      tree,
      located[0]!.node!,
    );
    assert.deepEqual(chain, [
      "grp",
      "scene1",
      "act1",
      "root",
    ], "the warning cascades up the screenplay");

    const unlocated: IAutoMovieConstraintViolation[] = AutoMovieEngineStory.locateOnBeat(
      warnings,
      null,
      "beat-1",
    );
    assert.equal(unlocated[0]!.node, undefined, "without a tree the feedback stays motion-local");
  });

  /**
   * Beat location preserves feedback fields and leaves original violations
   * unstamped.
   *
   * Scenarios:
   *
   * 1. A claiming tree stamps b1 on both input violations while preserving severity
   *    and path.
   * 2. Original records still have no node.
   * 3. A missing tree and an unclaimed beat leave both outputs unstamped.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the stamped beat-node and preserved feedback records, along with absent and unclaimed tree controls.
   * @evidence contracts/development/testing.md#behavioral-verification The test passes two prepared feedback objects to the beat location owner and reads its output fields and input identities. It repeats the operation without a tree or relevant claim.
   * @evidence contracts/development/testing.md#independent-expectations The authored graph alone maps the beat to b1. Both resulting records should keep their severity and path from the supplied violations, and the original records have no added node. An absent mapping supplies no replacement identity.
   */
  test("beat location preserves feedback fields and leaves original violations unstamped", (): void => {
    const tree: IAutoMovieScriptNode[] = createScriptTree();
    const violations: IAutoMovieConstraintViolation[] = sample();
    const located: IAutoMovieConstraintViolation[] =
      AutoMovieEngineStory.locateOnBeat(violations, tree, "beat-1");
    assert.deepEqual(located.map(
        (violation: IAutoMovieConstraintViolation): string | undefined =>
          violation.node,
      ), ["b1", "b1"], "every violation gains the beat node");
    assert.deepEqual(located.map(
        (violation: IAutoMovieConstraintViolation): string =>
          `${violation.severity}:${violation.path}`,
      ), ["warning:$input.support.overshoot", "error:$input.id"], "severity and path ride along untouched");
    assert.equal(violations.every(
        (violation: IAutoMovieConstraintViolation): boolean =>
          violation.node === undefined,
      ), true, "originals are not mutated");

    const treeless: IAutoMovieConstraintViolation[] =
      AutoMovieEngineStory.locateOnBeat(sample(), null, "beat-1");
    assert.equal(treeless.length === violations.length &&
        treeless.every(
          (violation: IAutoMovieConstraintViolation): boolean =>
            violation.node === undefined,
        ), true, "treeless call passes through unstamped");
    const unclaimed: IAutoMovieConstraintViolation[] =
      AutoMovieEngineStory.locateOnBeat(sample(), tree, "beat-99");
    assert.equal(unclaimed.length === violations.length &&
        unclaimed.every(
          (violation: IAutoMovieConstraintViolation): boolean =>
            violation.node === undefined,
        ), true, "unclaimed beat passes through unstamped");
  });
});

describe("AutoMovieEngineStory.scriptAncestors", (): void => {
  /**
   * The refinement-graph walkers of the feedback cascade: scriptAncestors returns
   * the chain a located violation climbs, and beatNodeOf is the flat-beat →
   * graph-node join a beat-scoped consumer locates itself with. Walkers serve
   * validated trees but refuse silent drops on malformed input (the bindProfile
   * precedent): a cascade that stopped short would misdirect the correction.
   *
   * Scenarios:
   *
   * 1. A deep chain walks nearest-first to the root, excluding the node itself: beat
   *    `b1` under group/scene/act/intent yields exactly `["grp", "scene1",
   *    "act1", "root"]`.
   * 2. The root itself has no ancestors: an empty chain, not a throw.
   * 3. An unknown node id throws (refusal, not an empty answer).
   * 4. A dangling parent mid-walk throws.
   * 5. A cyclic parent chain throws instead of looping forever.
   * 6. BeatNodeOf finds the claiming beat node, and returns null for an unclaimed
   *    beat, a null tree, and an undefined tree alike.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the exact nearest-first ancestry, root, malformed parent chains and explicitly unclaimed and absent beat trees.
   * @evidence contracts/development/testing.md#behavioral-verification The test traverses the authored graph through scriptAncestors and beatNodeOf and compares ordered identities and refusals against supplied structural variants.
   * @evidence contracts/development/testing.md#independent-expectations Known parent links place grp, scene1, act1 and root above b1. The root has no parent, and a missing or cyclic link cannot complete a valid chain. Only a graph node that explicitly claims the beat provides its address.
   */
  test("the refinement-graph walkers of the feedback cascade", (): void => {
    const tree: IAutoMovieScriptNode[] = createScriptTree();
    assert.deepEqual(AutoMovieEngineStory.scriptAncestors(tree, "b1"), ["grp", "scene1", "act1", "root"], "deep chain walks nearest-first to the root");
    assert.deepEqual(AutoMovieEngineStory.scriptAncestors(tree, "root"), [], "the root has no ancestors");
    assert.ok(throwsError(
        (): string[] => AutoMovieEngineStory.scriptAncestors(tree, "ghost"),
        "is not in the",
      ), "unknown node id throws");
    assert.ok(throwsError(
        (): string[] =>
          AutoMovieEngineStory.scriptAncestors(
            tree.map((node: IAutoMovieScriptNode): IAutoMovieScriptNode =>
              node.id === "scene1" ? { ...node, parent: "ghost" } : node,
            ),
            "b1",
          ),
        'parent "ghost" is not in the',
      ), "dangling parent mid-walk throws");
    assert.ok(throwsError(
        (): string[] =>
          AutoMovieEngineStory.scriptAncestors(
            tree.map((node: IAutoMovieScriptNode): IAutoMovieScriptNode =>
              node.id === "root" ? { ...node, parent: "grp" } : node,
            ),
            "b1",
          ),
        "cyclic",
      ), "cyclic parent chain throws");

    assert.equal(AutoMovieEngineStory.beatNodeOf(tree, "beat-2"), "b2", "beatNodeOf finds the claiming node");
    assert.equal(AutoMovieEngineStory.beatNodeOf(tree, "beat-99"), null, "unclaimed beat yields null");
    assert.equal(AutoMovieEngineStory.beatNodeOf(null, "beat-1"), null, "null tree yields null");
    assert.equal(AutoMovieEngineStory.beatNodeOf(undefined, "beat-1"), null, "undefined tree yields null");
  });
});
