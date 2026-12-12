import assert from "node:assert/strict";
import { nclose } from "@automovie/config";
import type { IAutoMovieBuiltEnvironment, IAutoMovieBuiltSpace, IAutoMovieModel, IAutoMovieShotBuildContext, IAutoMovieSpace, IAutoMovieStageSetPiece, IAutoMovieSubjectContribution, IAutoMovieTransform } from "@automovie/interface";
import { describe, test } from "vitest";
import { AutoMovieEngineBuiltEnvironmentWorkflow } from "../architecture/AutoMovieEngineBuiltEnvironmentWorkflow";
import { createModel } from "../internal/test/engine/createModel";
import { sameProductData } from "../internal/test/engine/sameProductData";
import { test12ValuesClose } from "../internal/test/engine/test12ValuesClose";
import { AutoMovieEngineSubject } from "./AutoMovieEngineSubject";
import { AutoMovieEngineSubjectGroup } from "./AutoMovieEngineSubjectGroup";
import { AutoMovieEngineSubjects } from "./AutoMovieEngineSubjects";

/** A leaf subject that contributes exactly what it was built with. */
class Leaf extends AutoMovieEngineSubject<{ id: string }> {
  public constructor(
    public readonly id: string,
    private readonly contribution: IAutoMovieSubjectContribution,
  ) {
    super();
  }

  public design(): { id: string } {
    return { id: this.id };
  }

  public render(
    _context: IAutoMovieShotBuildContext,
  ): IAutoMovieSubjectContribution {
    return this.contribution;
  }
}

/** A group that composes its members and adds nothing of its own. */
class Plain extends AutoMovieEngineSubjectGroup<{ id: string }, Leaf> {
  public constructor(
    public readonly id: string,
    private readonly held: readonly Leaf[],
  ) {
    super();
  }

  public members(): readonly Leaf[] {
    return this.held;
  }

  public design(): { id: string } {
    return { id: this.id };
  }
}

/** A group that adds a cue no member owns, without discarding theirs. */
class Bannered extends Plain {
  public override render(
    context: IAutoMovieShotBuildContext,
  ): IAutoMovieSubjectContribution {
    return AutoMovieEngineSubjects.mergeContributions([
      super.render(context),
      { landmarks: [landmark("banner")] },
    ]);
  }
}

function actor(
  node: string,
): NonNullable<IAutoMovieSubjectContribution["actors"]>[number] {
  return {
    node,
    model: node,
    speed: 1,
    eyeHeight: 1.6,
  };
}

function landmark(
  id: string,
): NonNullable<IAutoMovieSubjectContribution["landmarks"]>[number] {
  return {
    id,
    position: { x: 0, y: 0, z: 0 },
    radius: 1,
    meaning: `the ${id}`,
  };
}

const context: IAutoMovieShotBuildContext = {} as IAutoMovieShotBuildContext;

const STOREY_HEIGHT: number = 3.2;

function identity(x: number, y: number, z: number): IAutoMovieTransform {
  return {
    translation: { x, y, z },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };
}

function slabTransform(y: number): IAutoMovieTransform {
  return {
    ...identity(0, y, 0),
    scale: { x: 8, y: 0.2, z: 6 },
  };
}

function storeySpace(index: number): IAutoMovieBuiltSpace {
  return {
    id: `storey-${index}`,
    kind: "storey",
    parent: "whole",
    cells: [],
  };
}

/**
 * The one building this file repeats, written once as a loop over its storeys.
 *
 * Nothing about a storey is stated twice: the slab element, the logical space,
 * and the stair joining it to the storey below are all derived from the same
 * index, which is what makes a thirty-storey tower the same source as a
 * three-storey one.
 */
class LoopedWing extends AutoMovieEngineSubject<IAutoMovieBuiltEnvironment> {
  /** Retain the authored namespace and storey count used by the existing cases. */
  public constructor(
    /** Namespace of this fixture's building and contribution ids. */
    public readonly id: string,
    /** Authored number of slab/space rows, without extra admission here. */
    public readonly storeys: number,
  ) {
    super();
  }

  /**
   * Derive fresh slab, space and inter-storey connector records from the same
   * indices.
   */
  public design(): IAutoMovieBuiltEnvironment {
    const indices: number[] = Array.from(
      { length: this.storeys },
      (_: unknown, index: number): number => index,
    );
    return {
      version: 1,
      id: this.id,
      units: "meter",
      buildings: [{ id: `${this.id}-unit`, element: "root", space: "whole" }],
      models: [{ ...createModel(null), id: `${this.id}-slab` }],
      modelReferences: [],
      elements: [
        {
          id: "root",
          kind: "building",
          parent: null,
          transform: identity(0, 0, 0),
          model: null,
          space: "whole",
        },
        ...indices.map(
          (
            index: number,
          ): {
            id: string;
            kind: string;
            parent: string;
            transform: IAutoMovieTransform;
            model: string;
            space: string;
          } => ({
            id: `slab-${index}`,
            kind: "floor-slab",
            parent: "root",
            transform: slabTransform(index * STOREY_HEIGHT),
            model: `${this.id}-slab`,
            space: `storey-${index}`,
          }),
        ),
      ],
      spaces: [
        { id: "whole", kind: "building", parent: null, cells: [] },
        ...indices.map(storeySpace),
      ],
      boundaries: indices.slice(1).map(
        (
          index: number,
        ): {
          id: string;
          kind: string;
          spaces: string[];
          elements: string[];
        } => ({
          id: `slab-boundary-${index}`,
          kind: "floor-ceiling",
          spaces: [`storey-${index - 1}`, `storey-${index}`],
          elements: [`slab-${index}`],
        }),
      ),
      openings: [],
      connectors: indices.slice(1).map(
        (
          index: number,
        ): {
          id: string;
          kind: "stair";
          from: string;
          to: string;
          bidirectional: true;
          route: { x: number; y: number; z: number }[];
          width: number;
          clearHeight: number;
          elements: never[];
        } => ({
          id: `stair-${index}`,
          kind: "stair" as const,
          from: `storey-${index - 1}`,
          to: `storey-${index}`,
          bidirectional: true,
          route: [
            { x: -3, y: (index - 1) * STOREY_HEIGHT, z: 0 },
            { x: -1, y: index * STOREY_HEIGHT, z: 0 },
          ],
          width: 1.4,
          clearHeight: 2.2,
          elements: [],
        }),
      ),
      surfaces: [],
      walkable: [],
    };
  }

  /**
   * Lower this authored graph to CPU contributions; the fixture consumes no
   * context field.
   */
  public render(
    _context: IAutoMovieShotBuildContext,
  ): IAutoMovieSubjectContribution {
    const lowered: ReturnType<typeof AutoMovieEngineBuiltEnvironmentWorkflow.lowerBuiltEnvironment> =
      AutoMovieEngineBuiltEnvironmentWorkflow.lowerBuiltEnvironment(this.design());
    assert.ok(lowered.success);
    return lowered.value;
  }
}

/** A group of wings, which is itself just another subject. */
class Wings extends AutoMovieEngineSubjectGroup<null, LoopedWing> {
  /** Keep the namespace and borrowed leaf list in authored merge order. */
  public constructor(
    /** Group identity, unused by the inherited contribution merge. */
    public readonly id: string,
    /** Borrowed ordered leaves returned without copying by members. */
    private readonly wings: readonly LoopedWing[],
  ) {
    super();
  }

  /** This grouping fixture has no independent design payload. */
  public design(): null {
    return null;
  }

  /** Expose the existing leaf order to the inherited CPU merge. */
  public members(): readonly LoopedWing[] {
    return this.wings;
  }
}

/** A building that is a group of wing groups, composed with no new rules. */
class Campus extends AutoMovieEngineSubjectGroup<null, Wings> {
  /** Stable outer group identity, unused by the inherited merge. */
  public readonly id: string = "campus";

  /** Retain the authored nested groups in their merge order. */
  public constructor(private readonly wings: readonly Wings[]) {
    super();
  }

  /** This outer grouping fixture has no independent design payload. */
  public design(): null {
    return null;
  }

  /** Expose nested groups without changing their supplied order. */
  public members(): readonly Wings[] {
    return this.wings;
  }
}

/** Order field names lexically so the contributed key list is compared stably. */
function alphabetical(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

describe("AutoMovieEngineSubjectGroup", (): void => {
  /**
   * A subject contributes its own part of a shot, and a group is its members.
   *
   * No subject returns a shot program. A shot is assembled from many of them, so
   * each returns only what it owns and the shot merges the pieces. That is the
   * whole reason a regiment can be its squadrons and a world can be its terrain
   * without either knowing it was composed.
   *
   * Merging deliberately does not deduplicate. Two subjects claiming one id is a
   * defect the builder's own uniqueness checks report, and collapsing it here
   * would hide the collision from the gate that owns it, the same "one
   * obligation, one owner" rule the rest of the pipeline is built on.
   *
   * Scenarios:
   *
   * 1. Merging carries the exercised contribution keys, concatenating in the order
   *    given, so a group listing its members in a stable order retains that
   *    record order.
   * 2. An absent key stays absent and an empty array contributes nothing, so a
   *    subject that fills one field does not litter the merge with empties.
   * 3. Two subjects claiming one identity both survive the merge, because silently
   *    collapsing them would answer a question this layer does not own.
   * 4. A group renders exactly the merge of its members, and an empty group renders
   *    nothing.
   * 5. Nesting holds: a group of groups equals the merge of its leaves, which is
   *    what makes a regiment of squadrons the same shape as a squadron.
   * 6. A group that adds something of its own keeps what its members said, because
   *    overriding `render` to replace them would make composition a lie.
   * 7. A population reaches the record as one compact entry however large its count,
   *    since composing is not where ten thousand members become ten thousand
   *    nodes.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Distinguishes ordered heterogeneous fields, absent and empty fields, duplicate ids, nested and additive groups, and a compact population.
   * @evidence contracts/development/testing.md#behavioral-verification Calls Subjects.mergeContributions and renders small groups whose leaf subclasses return resident contributions. Examines field order, omitted fields, occurrence counts, one nested group and one additive override.
   * @evidence contracts/development/testing.md#independent-expectations Literal expected records preserve both copies of a repeated id and the unrelated banner and actor entries. The forest count of 10000 must remain in one record. The nested comparison checks consistency with the separately asserted flat result. Partial references exercise merging.
   */
  test("A subject contributes its own part of a shot, and a group is its members", (): void => {
    assert.ok(test12ValuesClose(
        AutoMovieEngineSubjects.mergeContributions([
          {
            models: [{ id: "model" }] as never,
            set: [{ node: "set" }] as never,
            actors: [actor("a")],
            landmarks: [landmark("one")],
          },
          {
            spaces: [{ id: "space" }] as never,
            actors: [actor("b")],
            surfaces: [],
          },
          {
            builtEnvironments: [{ id: "building" }] as never,
            landmarks: [landmark("two")],
          },
        ]),
        {
          models: [{ id: "model" }] as never,
          set: [{ node: "set" }] as never,
          spaces: [{ id: "space" }] as never,
          builtEnvironments: [{ id: "building" }] as never,
          actors: [actor("a"), actor("b")],
          landmarks: [landmark("one"), landmark("two")],
        },
      ), "merging concatenates the exercised keys in the order given");

    assert.deepEqual(AutoMovieEngineSubjects.mergeContributions([]), {}, "an empty merge is an empty contribution");

    assert.ok(test12ValuesClose(
        AutoMovieEngineSubjects.mergeContributions([
          { landmarks: [landmark("same")] },
          { landmarks: [landmark("same")] },
        ]),
        { landmarks: [landmark("same"), landmark("same")] },
      ), "two subjects claiming one identity both survive");

    const left: Leaf = new Leaf("left", { actors: [actor("left")] });
    const right: Leaf = new Leaf("right", {
      clips: [{ id: "right-clip" }] as never,
    });
    const squadron: Plain = new Plain("squadron", [left, right]);
    assert.ok(test12ValuesClose(squadron.render(context), {
        actors: [actor("left")],
        clips: [{ id: "right-clip" }] as never,
      }), "a group renders the merge of its members");

    assert.deepEqual(new Plain("empty", []).render(context), {}, "an empty group renders nothing");

    const regiment: AutoMovieEngineSubjectGroup<{ id: string }, Plain> =
      new (class extends AutoMovieEngineSubjectGroup<{ id: string }, Plain> {
        public readonly id: string = "regiment";
        public members(): readonly Plain[] {
          return [squadron, new Plain("second", [new Leaf("far", {})])];
        }
        public design(): { id: string } {
          return { id: this.id };
        }
      })();
    assert.ok(test12ValuesClose(regiment.render(context), squadron.render(context)), "a group of groups equals the merge of its leaves");

    const bannered: Bannered = new Bannered("bannered", [left]);
    assert.ok(test12ValuesClose(bannered.render(context), {
        actors: [actor("left")],
        landmarks: [landmark("banner")],
      }), "a group that adds its own keeps what its members said");

    // A population is one compact record whatever its count, and composing it
    // must not be the step that expands it. The engine materializes members from
    // count, layout, anchor, facing and seed, so a merge that turned ten thousand
    // into ten thousand entries would put the nodes back that the whole compact
    // representation exists to avoid.
    const forest: Leaf = new Leaf("forest", {
      instanceSets: [
        {
          id: "forest",
          model: "tree",
          count: 10_000,
          layout: { kind: "scatter", radius: 40, jitter: 1 },
          anchor: { x: 0, y: 0, z: 0 },
          facingDeg: 0,
          seed: 7,
        },
      ] as never,
    });
    assert.deepEqual((new Plain("wood", [forest]).render(context).instanceSets ?? []).map(
        (
          set: NonNullable<IAutoMovieSubjectContribution["instanceSets"]>[number],
        ): { id: string; count: number } => ({ id: set.id, count: set.count }),
      ), [{ id: "forest", count: 10_000 }], "a population reaches the record as one compact entry, not ten thousand");
  });

  /**
   * Render existing subject groups and compare their ordered merged contributions
   * with the authored leaf contributions.
   *
   * Scenarios:
   *
   * 1. The group's CPU contribution preserves the authored building/model/node/space
   *    id order for its distinct leaves.
   * 2. Nesting groups (campus of wing-groups of wings) yields the same flat merge as
   *    the leaves in the same order, so the hierarchy is free.
   * 3. Visible and semantic output stay joined through the merge: every merged set
   *    node is namespaced by the building that emitted it, and so is every
   *    space.
   * 4. This population-free leaf contributes exactly the
   *    builtEnvironments/models/set/spaces keys; its fixture render ignores the
   *    supplied context.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls AutoMovieEngineSubjectGroup.render through Wings/Campus and lowerBuiltEnvironment through LoopedWing.render, observing merged id order, complete nested-versus-flat plain data, ownership-prefix counts and the leaf's contribution keys. Omitted members, changed merge order or extra contribution domains change these observations; render here returns CPU records and invokes no image renderer.
   * @evidence contracts/development/testing.md#independent-expectations Literal north/south/east storey counts 2/3/1 determine the explicit model/node/space lists. Nested and flat results must match through sameProductData with numeric tolerance zero, so this relational check proves grouping equivalence for these leaves while both sides share the same lowerer. The separately rendered three-storey leaf fixes the four-key expectation; duplicate ids, empty contributions and arbitrary context-dependent subjects are not exercised.
   * @evidence contracts/development/common.md#meaningful-documentation Nested building groups match the flat contribution and preserve visible node bindings to semantic spaces. The population-free leaf pins the single-building merge input.
   */
  test("render existing subject groups and compare their ordered merged contributions with the authored leaf contributions", (): void => {
    const looped: LoopedWing = new LoopedWing("north", 3);
    const north: LoopedWing = new LoopedWing("north", 2);
    const south: LoopedWing = new LoopedWing("south", 3);
    const east: LoopedWing = new LoopedWing("east", 1);
    const flat: Wings = new Wings("flat", [north, south, east]);
    const nested: Campus = new Campus([
      new Wings("pair", [north, south]),
      new Wings("single", [east]),
    ]);
    const merged: IAutoMovieSubjectContribution = flat.render(context);
    assert.deepEqual({
        buildings: merged.builtEnvironments?.map(
          (value: IAutoMovieBuiltEnvironment): string => value.id,
        ),
        models: merged.models?.map((model: IAutoMovieModel): string => model.id),
        set: merged.set?.map(
          (piece: IAutoMovieStageSetPiece): string => piece.node,
        ),
        spaces: merged.spaces?.map((space: IAutoMovieSpace): string => space.id),
      }, {
        buildings: ["north", "south", "east"],
        models: ["north-slab", "south-slab", "east-slab"],
        set: [
          "north/slab-0",
          "north/slab-1",
          "south/slab-0",
          "south/slab-1",
          "south/slab-2",
          "east/slab-0",
        ],
        spaces: [
          "north/whole",
          "north/storey-0",
          "north/storey-1",
          "south/whole",
          "south/storey-0",
          "south/storey-1",
          "south/storey-2",
          "east/whole",
          "east/storey-0",
        ],
      }, "a group render is the stable merge of its leaves");
    assert.ok(sameProductData(nested.render(context), merged), "grouping depth does not change what a group contributes");
    assert.ok(((): boolean => {
        const observed: {
          unnamespacedNodes: number;
          unnamespacedSpaces: number;
        } = {
          unnamespacedNodes: (merged.set ?? []).filter(
            (piece: IAutoMovieStageSetPiece): boolean =>
              !(merged.builtEnvironments ?? []).some(
                (value: IAutoMovieBuiltEnvironment): boolean =>
                  piece.node.startsWith(`${value.id}/`),
              ),
          ).length,
          unnamespacedSpaces: (merged.spaces ?? []).filter(
            (space: IAutoMovieSpace): boolean =>
              !(merged.builtEnvironments ?? []).some(
                (value: IAutoMovieBuiltEnvironment): boolean =>
                  space.id.startsWith(`${value.id}/`),
              ),
          ).length,
        };
        return (
          typeof observed === "object" &&
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 2 &&
          Object.hasOwn(observed, "unnamespacedNodes") &&
          typeof observed["unnamespacedNodes"] === "number" &&
          nclose(observed["unnamespacedNodes"], 0, 0) &&
          Object.hasOwn(observed, "unnamespacedSpaces") &&
          typeof observed["unnamespacedSpaces"] === "number" &&
          nclose(observed["unnamespacedSpaces"], 0, 0)
        );
      })(), "merged visible nodes and merged spaces stay owned by their building");
    assert.deepEqual(Object.keys(looped.render(context)).sort(alphabetical), ["builtEnvironments", "models", "set", "spaces"], "a lowered building contributes nothing beyond its own graphs");
  });
});
