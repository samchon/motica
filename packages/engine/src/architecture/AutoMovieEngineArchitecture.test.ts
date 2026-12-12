import assert from "node:assert/strict";
import { nclose, throwsError } from "@automovie/config";
import { IAutoMovieBuiltElement, IAutoMovieBuiltEnvironment, IAutoMovieBuiltOpening, type IAutoMovieBuiltPopulation, IAutoMovieConstraintViolation, type IAutoMovieDesignEvidence, type IAutoMovieDesignLifecycle, type IAutoMovieDesignLineage, type IAutoMovieDesignReference, type IAutoMovieDesignSubject, type IAutoMovieGeneratedAcquisition, type IAutoMovieInstanceSetDesign, type IAutoMovieMaterialAssembly, type IAutoMovieMaterialLayer, IAutoMovieConstraintValidation } from "@automovie/interface";
import { describe, test } from "vitest";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { validationHasWarning } from "../internal/test/archetypes/validationHasWarning";
import { validationHasWarningCount } from "../internal/test/archetypes/validationHasWarningCount";
import { violationCount } from "../internal/test/archetypes/violationCount";
import { brokenLineage } from "../internal/test/architecture/brokenLineage";
import { materialFixtureAssembly as assembly } from "../internal/test/architecture/materialFixtureAssembly";
import { materialFixtureLayer as layer } from "../internal/test/architecture/materialFixtureLayer";
import { materialFixtureSubstance as substance } from "../internal/test/architecture/materialFixtureSubstance";
import { refusesLineage as refuses } from "../internal/test/architecture/refusesLineage";
import { builtOpeningTestPartition } from "../internal/test/engine/builtOpeningTestPartition";
import { lineageDigest } from "../internal/test/engine/lineageDigest";
import { RENOVATION_TEXTURE_DIGEST } from "../internal/test/engine/RENOVATION_TEXTURE_DIGEST";
import { renovationLineage } from "../internal/test/engine/renovationLineage";
import { AutoMovieEngineArchitecture } from "./AutoMovieEngineArchitecture";
import { AutoMovieEngineBuiltEnvironment } from "./AutoMovieEngineBuiltEnvironment";

describe("AutoMovieEngineArchitecture.validateBuiltEnvironment population refusals", (): void => {
  function population(
    input: Partial<IAutoMovieInstanceSetDesign> = {},
    space: string = "place",
    prototypeBounds: IAutoMovieBuiltPopulation["prototypeBounds"] = {
      min: { x: -0.5, y: 0, z: -0.5 },
      max: { x: 0.5, y: 1, z: 0.5 },
    },
  ): IAutoMovieBuiltPopulation {
    return {
      space,
      prototypeBounds,
      set: {
        id: "casks",
        model: "cask",
        count: 4,
        layout: { kind: "grid", rows: 2, columns: 2, spacing: { x: 1, z: 1 } },
        anchor: { x: 0, y: 0, z: 0 },
        facingDeg: 0,
        seed: 3,
        variation: {
          scale: { min: 1, max: 1 },
          palette: ["#808080"],
          traits: [],
        },
        ...input,
      },
    };
  }

  function work(
    populations: IAutoMovieBuiltPopulation[],
  ): IAutoMovieBuiltEnvironment {
    return {
      version: 1,
      id: "work",
      units: "meter",
      buildings: [{ id: "unit", element: "root", space: "place" }],
      models: [],
      modelReferences: [],
      elements: [
        {
          id: "root",
          kind: "building",
          parent: null,
          transform: {
            translation: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
          model: null,
          space: "place",
        },
      ],
      populations,
      spaces: [{ id: "place", kind: "building", parent: null, cells: [] }],
      boundaries: [],
      openings: [],
      connectors: [],
      surfaces: [],
      walkable: [],
    };
  }

  function refuses(
    populations: IAutoMovieBuiltPopulation[],
    path: string,
    kind: "type" | "range" = "range",
  ): boolean {
    return hasViolation(
      AutoMovieEngineArchitecture.validateBuiltEnvironment({
        environment: work(populations),
      }),
      kind,
      path,
    );
  }

  /**
   * Validate the building-owned subset of population identity, membership,
   * prototype bounds and placement arithmetic.
   *
   * Scenarios:
   *
   * 1. A population naming a space the record never declared is refused, because
   *    nothing could ever fold it in.
   * 2. A blank identity and a repeated one are both refused: two populations
   *    answering to one name cannot be told apart by the node listing that names
   *    them.
   * 3. A prototype-local box may collapse onto an axis or a point, but an inverted
   *    or non-finite axis is refused.
   * 4. `along-route` is refused by layout kind. A route is a production-world fact
   *    and this record carries no field that reaches one.
   * 5. The facts every layout needs are checked: a non-integer or non-positive slot
   *    count, a non-finite anchor, a non-finite heading, and a non-positive
   *    scatter radius.
   * 6. Scale ranges are finite, positive and ordered; rotation ranges are finite and
   *    ordered, with negative rotations allowed.
   * 7. A grid refuses rows zero, X spacing zero and insufficient capacity.
   * 8. A lattice's extra axis is checked the same way, layers and rise together.
   * 9. An explicit block must state one transform per slot, and each translation,
   *    rotation, and scale must be usable by the local-to-world bounds fold.
   * 10. A well-formed population, including a point-like prototype, validates, so
   *     none of the above passes by refusing everything.
   * 11. The population query refuses an undeclared space id by its existing message
   *     fragment.
   *
   * @evidence contracts/development/testing.md#behavioral-verification The four ordered parts call validateBuiltEnvironment and the population query using this entry's authored builders. Validation kind/path membership, clean ordinary/point baselines, capacity-diagnostic exclusion, owned set count and unknown-id throw distinguish specific malformed placement fields from blanket refusal; paths may have other findings beside the required one.
   * @evidence contracts/development/testing.md#independent-expectations A hand-authored four-slot grid supplies the coherent baseline; each existing mutation names its literal required kind/path, and NaN columns must not also emit the whole-layout capacity path. Point bounds remain admitted, rotation (0,0,0,2) fails unit norm and a three-slot explicit count with one transform is incomplete. Expected diagnostics do not come from the validator's current output, and the query observes set count rather than complete returned record identity.
   * @evidence contracts/development/common.md#meaningful-documentation A point-like prototype is admitted. Unknown space, bad identity, inverted bounds, invalid shared fields and malformed grid, lattice and explicit layouts each have located refusals.
   */
  test("validate the building-owned subset of population identity, membership, prototype bounds and placement arithmetic", (): void => {
    {
        assert.deepEqual(namedFacts([
            [
              "unresolvedSpace",
              (): boolean =>
                refuses([population({}, "cellar")], "populations[0].space", "type"),
            ],
            [
              "duplicateId",
              (): boolean =>
                refuses(
                  [population(), population()],
                  "populations[1].set.id",
                  "type",
                ),
            ],
          ]), { unresolvedSpace: true, duplicateId: true }, "a population must name a space the record declares, once");
        assert.deepEqual(refuses(
            [
              population({
                layout: {
                  kind: "along-route",
                  route: "market-lane",
                  lateralJitter: 0.5,
                },
              }),
            ],
            "populations[0].set.layout.kind",
            "type",
          ), true, "a building population may not follow a production-world route");
        assert.deepEqual(namedFacts([
            [
              "pointAccepted",
              (): boolean =>
                AutoMovieEngineArchitecture.validateBuiltEnvironment({
                  environment: work([
                    population({}, "place", {
                      min: { x: 0, y: 0, z: 0 },
                      max: { x: 0, y: 0, z: 0 },
                    }),
                  ]),
                }).success === true,
            ],
            [
              "inverted",
              (): boolean =>
                hasViolation(
                  AutoMovieEngineArchitecture.validateBuiltEnvironment({
                    environment: work([
                      population({}, "place", {
                        min: { x: 2, y: 0, z: 0 },
                        max: { x: 1, y: 0, z: 0 },
                      }),
                    ]),
                  }),
                  "range",
                  "populations[0].prototypeBounds.x",
                ),
            ],
          ]), { pointAccepted: true, inverted: true, }, "prototype bounds may degenerate but may not invert or become non-finite");
        assert.deepEqual(namedFacts([
            [
              "emptyCount",
              (): boolean =>
                refuses([population({ count: 0 })], "populations[0].set.count"),
            ],
          ]), {
            emptyCount: true,
          }, "the facts every layout needs are checked");
        assert.deepEqual(refuses(
            [
              population({
                layout: { kind: "scatter", radius: 0 },
              }),
            ],
            "populations[0].set.layout.radius",
          ), true, "a scatter needs a positive finite radius");
    }
    {
        assert.deepEqual(namedFacts([
            [
              "uniformMinimum",
              (): boolean =>
                refuses(
                  [
                    population({
                      variation: {
                        scale: { min: 0, max: 1 },
                        palette: ["#808080"],
                        traits: [],
                      },
                    }),
                  ],
                  "populations[0].set.variation.scale.min",
                ),
            ],
            [
              "uniformOrder",
              (): boolean =>
                refuses(
                  [
                    population({
                      variation: {
                        scale: { min: 2, max: 1 },
                        palette: ["#808080"],
                        traits: [],
                      },
                    }),
                  ],
                  "populations[0].set.variation.scale",
                ),
            ],
            [
              "axisMinimum",
              (): boolean =>
                refuses(
                  [
                    population({
                      variation: {
                        scale: { min: 1, max: 1 },
                        scale3: {
                          min: { x: 0, y: 1, z: 1 },
                          max: { x: 1, y: 1, z: 1 },
                        },
                        palette: ["#808080"],
                        traits: [],
                      },
                    }),
                  ],
                  "populations[0].set.variation.scale3.min.x",
                ),
            ],
            [
              "axisOrder",
              (): boolean =>
                refuses(
                  [
                    population({
                      variation: {
                        scale: { min: 1, max: 1 },
                        scale3: {
                          min: { x: 1, y: 1, z: 3 },
                          max: { x: 1, y: 1, z: 2 },
                        },
                        palette: ["#808080"],
                        traits: [],
                      },
                    }),
                  ],
                  "populations[0].set.variation.scale3.z",
                ),
            ],
            [
              "rotationOrder",
              (): boolean =>
                refuses(
                  [
                    population({
                      variation: {
                        scale: { min: 1, max: 1 },
                        rotationDeg: {
                          x: { min: 0, max: 0 },
                          y: { min: 0, max: 0 },
                          z: { min: 20, max: 10 },
                        },
                        palette: ["#808080"],
                        traits: [],
                      },
                    }),
                  ],
                  "populations[0].set.variation.rotationDeg.z",
                ),
            ],
          ]), {
            uniformMinimum: true,
            uniformOrder: true,
            axisMinimum: true,
            axisOrder: true,
            rotationOrder: true,
          }, "scale and rotation ranges used by bounds are positive, finite, and ordered");
    }
    {
        assert.deepEqual(namedFacts([
            [
              "rows",
              (): boolean =>
                refuses(
                  [
                    population({
                      layout: {
                        kind: "grid",
                        rows: 0,
                        columns: 2,
                        spacing: { x: 1, z: 1 },
                      },
                    }),
                  ],
                  "populations[0].set.layout.rows",
                ),
            ],
            [
              "spacingX",
              (): boolean =>
                refuses(
                  [
                    population({
                      layout: {
                        kind: "grid",
                        rows: 2,
                        columns: 2,
                        spacing: { x: 0, z: 1 },
                      },
                    }),
                  ],
                  "populations[0].set.layout.spacing.x",
                ),
            ],
            [
              "capacityTooSmall",
              (): boolean =>
                refuses(
                  [
                    population({
                      count: 5,
                      layout: {
                        kind: "grid",
                        rows: 1,
                        columns: 1,
                        spacing: { x: 1, z: 1 },
                      },
                    }),
                  ],
                  "populations[0].set.layout",
                ),
            ],
          ]), {
            rows: true,
            spacingX: true,
            capacityTooSmall: true,
          }, "a grid's own lattice is checked, capacity included");
        assert.deepEqual(namedFacts([
            [
              "layers",
              (): boolean =>
                refuses(
                  [
                    population({
                      layout: {
                        kind: "lattice",
                        rows: 2,
                        columns: 2,
                        layers: -1,
                        spacing: { x: 1, y: 1, z: 1 },
                      },
                    }),
                  ],
                  "populations[0].set.layout.layers",
                ),
            ],
            [
              "rise",
              (): boolean =>
                refuses(
                  [
                    population({
                      layout: {
                        kind: "lattice",
                        rows: 2,
                        columns: 2,
                        layers: 2,
                        spacing: { x: 1, y: 0, z: 1 },
                      },
                    }),
                  ],
                  "populations[0].set.layout.spacing.y",
                ),
            ],
            [
              "capacityTooSmall",
              (): boolean =>
                refuses(
                  [
                    population({
                      count: 9,
                      layout: {
                        kind: "lattice",
                        rows: 2,
                        columns: 2,
                        layers: 2,
                        spacing: { x: 1, y: 1, z: 1 },
                      },
                    }),
                  ],
                  "populations[0].set.layout",
                ),
            ],
          ]), { layers: true, rise: true, capacityTooSmall: true }, "a lattice's extra axis is checked with the rest");
    }
    {
        assert.deepEqual(namedFacts([
            [
              "tooFewTransforms",
              (): boolean =>
                refuses(
                  [
                    population({
                      count: 3,
                      layout: {
                        kind: "explicit",
                        transforms: [
                          {
                            id: "slot-0",
                            translation: { x: 0, y: 0, z: 0 },
                            rotation: { x: 0, y: 0, z: 0, w: 1 },
                            scale: { x: 1, y: 1, z: 1 },
                          },
                        ],
                      },
                    }),
                  ],
                  "populations[0].set.layout.transforms",
                ),
            ],
            [
              "nonUnitRotation",
              (): boolean =>
                refuses(
                  [
                    population({
                      count: 1,
                      layout: {
                        kind: "explicit",
                        transforms: [
                          {
                            id: "slot-0",
                            translation: { x: 0, y: 0, z: 0 },
                            rotation: { x: 0, y: 0, z: 0, w: 2 },
                            scale: { x: 1, y: 1, z: 1 },
                          },
                        ],
                      },
                    }),
                  ],
                  "populations[0].set.layout.transforms[0].rotation",
                ),
            ],
            [
              "nonPositiveScale",
              (): boolean =>
                refuses(
                  [
                    population({
                      count: 1,
                      layout: {
                        kind: "explicit",
                        transforms: [
                          {
                            id: "slot-0",
                            translation: { x: 0, y: 0, z: 0 },
                            rotation: { x: 0, y: 0, z: 0, w: 1 },
                            scale: { x: 1, y: 0, z: 1 },
                          },
                        ],
                      },
                    }),
                  ],
                  "populations[0].set.layout.transforms[0].scale.y",
                ),
            ],
          ]), {
            tooFewTransforms: true,
            nonUnitRotation: true,
            nonPositiveScale: true,
          }, "an explicit block states one finite transform per slot");
        assert.deepEqual(namedFacts([
            [
              "validates",
              (): boolean =>
                AutoMovieEngineArchitecture.validateBuiltEnvironment({ environment: work([population()]) })
                  .success === true,
            ],
            [
              "owned",
              (): boolean =>
                AutoMovieEngineBuiltEnvironment.environmentSpacePopulations(work([population()]), "place")
                  .length === 1,
            ],
            [
              "undeclaredSpaceRefused",
              (): boolean =>
                throwsError(
                  (): IAutoMovieBuiltPopulation[] =>
                    AutoMovieEngineBuiltEnvironment.environmentSpacePopulations(work([population()]), "cellar"),
                  ['has no logical space "cellar"'],
                ),
            ],
          ]), { validates: true, owned: true, undeclaredSpaceRefused: true }, "a well-formed population validates and answers for its own space");
    }
  });
});

describe("AutoMovieEngineArchitecture.validateBuiltEnvironment operating shear", (): void => {
  /** One explicit revolute panel with idle and active named states. */
  function operatingOpening(
    id: string,
    element: string,
    angle: number,
  ): IAutoMovieBuiltOpening {
    return {
      id,
      kind: "door",
      boundary: "partition",
      fill: element,
      operation: {
        panels: [
          {
            id: "leaf",
            element,
            width: 1,
            height: 1,
            motion: {
              kind: "revolute",
              axis: { x: 0, y: 0, z: 1 },
              pivot: { x: 0, y: 0, z: 0 },
              min: 0,
              max: angle,
            },
          },
        ],
        states: [
          { id: "idle", panels: [{ panel: "leaf", value: 0 }] },
          { id: "active", panels: [{ panel: "leaf", value: angle }] },
        ],
        state: "idle",
        hardware: [],
      },
    };
  }

  /**
   * Named operations on one hierarchy must remain representable together.
   *
   * Scenarios:
   * 1. Two individually admissible states jointly produce shear and are refused.
   * 2. Removing either alternative leaves an admissible single operation.
   * 3. Moving the work far from the origin cannot hide the same basis defect.
   * 4. A non-finite world composition from finite local scales is refused.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Runs validateBuiltEnvironment with two operations on parent and child elements and asserts a combined-state refusal naming the child. Positive controls remove each alternative separately, catching both missed interactions and rejection of all movable hierarchies.
   * @evidence contracts/development/testing.md#independent-expectations In XY, the parent is diag(2,1)*R90 and the child diag(0.5,1)*R45. Either rotation alone leaves orthogonal world basis columns, while both yield a nonzero column dot product; translation has no role in that calculation. Finite local scales whose product exceeds Number.MAX_VALUE cannot produce finite world TRS.
   * @evidence contracts/development/common.md#meaningful-documentation Two operations compose to shear when used together, while either alone is admissible. Large translation preserves the defect and a world-scale overflow receives a separate refusal.
   */
  test("named operations on one hierarchy must remain representable together", (): void => {
    const source: IAutoMovieBuiltEnvironment = builtOpeningTestPartition();
    const parent: IAutoMovieBuiltElement = source.elements.find(
      (element: IAutoMovieBuiltElement): boolean => element.id === "door-leaf",
    )!;
    const child: IAutoMovieBuiltElement = source.elements.find(
      (element: IAutoMovieBuiltElement): boolean => element.id === "door-fold",
    )!;
    parent.transform.scale.x = 2;
    child.transform.scale.x = 0.5;
    source.openings = [
      operatingOpening("parent-opening", parent.id, Math.PI / 2),
      operatingOpening("child-opening", child.id, Math.PI / 4),
    ];
    const combined: IAutoMovieConstraintValidation = AutoMovieEngineArchitecture.validateBuiltEnvironment(
      {
        environment: source,
      },
    );
    assert.ok(combined.success === false &&
        combined.errors.some(
          (violation: IAutoMovieConstraintViolation): boolean =>
            violation.path === "$input.openings[1].operation.states" &&
            violation.expected.includes("combined operating states") &&
            violation.expected.includes('element "door-fold"'),
        ), "interacting alternatives refuse at the state collection");
    for (const index of [0, 1]) {
      const single: IAutoMovieBuiltEnvironment = structuredClone(source);
      single.openings[index]!.operation!.states = [
        single.openings[index]!.operation!.states[0]!,
      ];
      assert.deepEqual(AutoMovieEngineArchitecture.validateBuiltEnvironment({ environment: single }).success, true, "either alternative alone remains representable");
    }
    const distant: IAutoMovieBuiltEnvironment = structuredClone(source);
    distant.elements[0]!.transform.translation.x = 1e12;
    distant.openings[0]!.operation!.state = "active";
    distant.openings[1]!.operation!.state = "active";
    const distantResult: IAutoMovieConstraintValidation = AutoMovieEngineArchitecture.validateBuiltEnvironment(
      {
        environment: distant,
      },
    );
    assert.ok(distantResult.success === false &&
        distantResult.errors.some(
          (violation: IAutoMovieConstraintViolation): boolean =>
            violation.path.endsWith(".transform") &&
            violation.expected.includes("contains shear"),
        ), "translation cannot dilute basis shear");
    const overflow: IAutoMovieBuiltEnvironment = builtOpeningTestPartition();
    overflow.openings = [];
    overflow.elements[0]!.transform.scale.x = 1e200;
    overflow.elements[1]!.transform.scale.x = 1e200;
    const overflowResult: IAutoMovieConstraintValidation = AutoMovieEngineArchitecture.validateBuiltEnvironment(
      {
        environment: overflow,
      },
    );
    assert.ok(overflowResult.success === false &&
        overflowResult.errors.some(
          (violation: IAutoMovieConstraintViolation): boolean =>
            violation.path === "$input.elements[1].transform" &&
            violation.expected.includes("contains shear"),
        ), "finite inputs cannot admit a non-finite composed matrix");
  });
});

describe("AutoMovieEngineArchitecture.validateDesignLineage derivations", (): void => {
  /** True when one edit away from the coherent fixture still validates. */
  function accepts(edit: Parameters<typeof brokenLineage>[0]): boolean {
    return AutoMovieEngineArchitecture.validateDesignLineage({
      lineage: brokenLineage(edit),
    }).success;
  }

  /**
   * Validate alternative, decision, artifact-stamp and imported-asset citation
   * integrity against a coherent lineage.
   *
   * Scenarios:
   *
   * 1. Alternative identity: duplicated variant ids, a blank label, and a base
   *    revision nobody recorded.
   * 2. Change identity: duplicated change ids, an unknown subject, a blank aspect, a
   *    blank rationale, and two edits of one subject's one aspect.
   * 3. Decision integrity: blank question, fewer than two options, an unknown
   *    option, a repeated option, options straddling two base revisions, and a
   *    selection that is not one of the options.
   * 4. Artifact identity: duplicated artifact ids, and an artifact id squatting on a
   *    declared subject identity.
   * 5. Artifact inputs: no inputs at all, an unknown input, a repeated input, and a
   *    derivation cycle.
   * 6. Artifact stamps: malformed output and configuration digests, a superseded
   *    revision, an unknown variant, a variant belonging to another revision, an
   *    unknown phase, and a stamp disagreeing with an input's stamp.
   * 7. Asset citations: missing or mismatching declared digests, a changed subject
   *    digest leaving each of its two quotes stale, a quote for a non-input
   *    identity or a digest-null source input, and one identity quoted twice.
   * 8. Asset citations are accepted when they track the inputs: an output drops both
   *    the input and its citation, or the declared subject digest changes
   *    together with both quotes. No asset file is read or replaced.
   * 9. Comparison fairness is refused for a differing configuration and for a
   *    differing phase, and accepted once the pair agrees on either.
   * 10. An alternative that changes nothing is accepted: an empty change set is a
   *     scheme that keeps the base, not a malformed record.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateDesignLineage through refusesLineage and accepts, requiring the authored kind/path for each variant, decision, artifact, dependency, stamp, citation or comparison mutation. Accepted paired edits and the empty legacy change list contrast with specific refusals, exposing stale metadata allowed through or coherent updates rejected wholesale.
   * @evidence contracts/development/testing.md#independent-expectations The coherent renovation fixture and literal mutation paths determine expected admission; selected mutations intentionally edit several fields, such as dropping both imported input/citation or replacing the subject digest together with both quotes. Matching configuration/phase pairs are positive controls, and repeated hexadecimal fixture strings are authored metadata rather than independently hashed files or rebuilt artifacts. Path membership permits additional findings and does not assert diagnostic order or message text.
   * @evidence contracts/development/common.md#meaningful-documentation Alternative, decision, artifact and asset identity cases exercise malformed references and cycles. Matched fairness inputs, current citations and an unchanged alternative provide admitted neighbours.
   */
  test("validate alternative, decision, artifact-stamp and imported-asset citation integrity against a coherent lineage", (): void => {
    assert.deepEqual(namedFacts([
        [
          "a duplicated variant id is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.variants[1]!.id = "warm-oak";
            }, "$input.variants[1].id"),
        ],
        [
          "a variant with no label is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.variants[0]!.label = " ";
            }, "$input.variants[0].label"),
        ],
        [
          "an alternative applying to a revision nobody recorded is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.variants[0]!.base = "r7";
            }, "$input.variants[0].base"),
        ],
        [
          "a change id reused by another alternative is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.variants[1]!.changes[0]!.id = "warm-floor";
            }, "$input.variants[1].changes[0].id"),
        ],
        [
          "a change about an unknown subject is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.variants[0]!.changes[0]!.subject = "wall-east";
            }, "$input.variants[0].changes[0].subject"),
        ],
        [
          "a change with no aspect is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.variants[0]!.changes[0]!.aspect = "";
            }, "$input.variants[0].changes[0].aspect"),
        ],
        [
          "a change with no rationale is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.variants[0]!.changes[0]!.rationale = "  ";
            }, "$input.variants[0].changes[0].rationale"),
        ],
        [
          "one alternative editing one aspect of one subject twice is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.variants[0]!.changes[1]!.subject = "floor-oak";
              draft.variants[0]!.changes[1]!.aspect = "material";
            }, "$input.variants[0].changes[1].aspect"),
        ],
        [
          "a decision with no question is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.decisions[0]!.question = "";
            }, "$input.decisions[0].question"),
        ],
        [
          "a decision holding fewer than two alternatives is refused",
          (): boolean =>
            refuses(
              (draft: IAutoMovieDesignLineage): void => {
                draft.decisions[0]!.options = ["warm-oak"];
              },
              "$input.decisions[0].options",
              "range",
            ),
        ],
        [
          "a decision naming an unknown alternative is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.decisions[0]!.options = ["warm-oak", "brutalist"];
            }, "$input.decisions[0].options[1]"),
        ],
        [
          "a decision naming one alternative twice is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.decisions[0]!.options = ["warm-oak", "warm-oak"];
            }, "$input.decisions[0].options[1]"),
        ],
        [
          "a decision straddling two base revisions is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.decisions[0]!.options = ["warm-oak", "legacy-scheme"];
            }, "$input.decisions[0].options"),
        ],
        [
          "a selection that is not one of the compared alternatives is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.decisions[0]!.selected = "legacy-scheme";
            }, "$input.decisions[0].selected"),
        ],
        [
          "an alternative that changes nothing is accepted",
          (): boolean =>
            accepts((draft: IAutoMovieDesignLineage): void => {
              draft.variants[2]!.changes = [];
            }),
        ],
      ]), {
        "a duplicated variant id is refused": true,
        "a variant with no label is refused": true,
        "an alternative applying to a revision nobody recorded is refused": true,
        "a change id reused by another alternative is refused": true,
        "a change about an unknown subject is refused": true,
        "a change with no aspect is refused": true,
        "a change with no rationale is refused": true,
        "one alternative editing one aspect of one subject twice is refused": true,
        "a decision with no question is refused": true,
        "a decision holding fewer than two alternatives is refused": true,
        "a decision naming an unknown alternative is refused": true,
        "a decision naming one alternative twice is refused": true,
        "a decision straddling two base revisions is refused": true,
        "a selection that is not one of the compared alternatives is refused": true,
        "an alternative that changes nothing is accepted": true,
      }, "alternative and decision refusals");

    assert.deepEqual(namedFacts([
        [
          "a duplicated artifact id is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[1]!.id = "mesh-wall-north";
            }, "$input.derived[1].id"),
        ],
        [
          "an artifact squatting on a declared subject identity is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[0]!.id = "wall-north";
            }, "$input.derived[0].id"),
        ],
        [
          "an artifact with no output family is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[0]!.kind = " ";
            }, "$input.derived[0].kind"),
        ],
        [
          "an artifact citing no input at all is refused",
          (): boolean =>
            refuses(
              (draft: IAutoMovieDesignLineage): void => {
                draft.derived[1]!.inputs = [];
              },
              "$input.derived[1].inputs",
              "range",
            ),
        ],
        [
          "an artifact citing an unknown input is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[1]!.inputs = ["wall-east"];
            }, "$input.derived[1].inputs[0]"),
        ],
        [
          "an artifact citing one input twice is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[1]!.inputs = ["wall-west", "wall-west"];
            }, "$input.derived[1].inputs[1]"),
        ],
        [
          "a derivation cycle is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[0]!.inputs = [
                "wall-north",
                "opening-door",
                "render-lobby",
              ];
            }, "$input.derived"),
        ],
        [
          "a malformed artifact digest is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[0]!.digest = "sha256:short";
            }, "$input.derived[0].digest"),
        ],
        [
          "a malformed configuration digest is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[0]!.stamp.configuration = "sha256:short";
            }, "$input.derived[0].stamp.configuration"),
        ],
        [
          "an artifact still stamping a superseded revision is refused as stale",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[0]!.stamp.revision = "r1";
            }, "$input.derived[0].stamp.revision"),
        ],
        [
          "an artifact stamping an unknown alternative is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[9]!.stamp.variant = "brutalist";
            }, "$input.derived[9].stamp.variant"),
        ],
        [
          "an artifact applying another revision's alternative is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[9]!.stamp.variant = "legacy-scheme";
            }, "$input.derived[9].stamp.variant"),
        ],
        [
          "an artifact stamping an unknown phase is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[8]!.stamp.phase = "topping-out";
            }, "$input.derived[8].stamp.phase"),
        ],
        [
          "an artifact disagreeing with the input it was computed from is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[6]!.stamp.configuration = lineageDigest("de");
            }, "$input.derived[6].inputs[0]"),
        ],
        [
          "an output reading imported bytes without quoting them is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[3]!.assets = [];
            }, "$input.derived[3].assets"),
        ],
        [
          "an output quoting bytes the identity never carried is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[3]!.assets[0]!.digest = lineageDigest("5d");
            }, "$input.derived[3].assets[0].digest"),
        ],
        [
          "replacing a texture leaves the finish cut that read it stale",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.subjects[10]!.digest = lineageDigest("5d");
            }, "$input.derived[3].assets[0].digest"),
        ],
        [
          "replacing a texture leaves the alternative render that read it stale",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.subjects[10]!.digest = lineageDigest("5d");
            }, "$input.derived[9].assets[0].digest"),
        ],
        [
          "a quote for an identity the output never read is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[1]!.assets = [
                { subject: "oak-texture", digest: RENOVATION_TEXTURE_DIGEST },
              ];
            }, "$input.derived[1].assets[0].subject"),
        ],
        [
          "a quote for an input whose content is authored source is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[1]!.assets = [
                { subject: "wall-west", digest: RENOVATION_TEXTURE_DIGEST },
              ];
            }, "$input.derived[1].assets[0].subject"),
        ],
        [
          "one identity quoted twice by one output is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[3]!.assets.push({
                subject: "oak-texture",
                digest: RENOVATION_TEXTURE_DIGEST,
              });
            }, "$input.derived[3].assets[1].subject"),
        ],
        [
          "an output dropping both the imported input and its quote is accepted",
          (): boolean =>
            accepts((draft: IAutoMovieDesignLineage): void => {
              draft.derived[3]!.inputs = ["floor-oak", "mesh-wall-north"];
              draft.derived[3]!.assets = [];
            }),
        ],
        [
          "bytes replaced together with every quote of them are accepted",
          (): boolean =>
            accepts((draft: IAutoMovieDesignLineage): void => {
              const replaced: string = lineageDigest("5d");
              draft.subjects[10]!.digest = replaced;
              draft.derived[3]!.assets[0]!.digest = replaced;
              draft.derived[9]!.assets[0]!.digest = replaced;
            }),
        ],
        [
          "two comparison renders under different configurations are refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[10]!.stamp.configuration = lineageDigest("de");
            }, "$input.derived[10].stamp"),
        ],
        [
          "two comparison renders at different phases are refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.derived[10]!.stamp.phase = "finishes";
            }, "$input.derived[10].stamp"),
        ],
        [
          "the same pair moved onto one shared configuration is accepted",
          (): boolean =>
            accepts((draft: IAutoMovieDesignLineage): void => {
              draft.derived[9]!.stamp.configuration = lineageDigest("de");
              draft.derived[10]!.stamp.configuration = lineageDigest("de");
            }),
        ],
        [
          "the same pair moved onto one shared phase is accepted",
          (): boolean =>
            accepts((draft: IAutoMovieDesignLineage): void => {
              draft.derived[9]!.stamp.phase = "finishes";
              draft.derived[10]!.stamp.phase = "finishes";
            }),
        ],
      ]), {
        "a duplicated artifact id is refused": true,
        "an artifact squatting on a declared subject identity is refused": true,
        "an artifact with no output family is refused": true,
        "an artifact citing no input at all is refused": true,
        "an artifact citing an unknown input is refused": true,
        "an artifact citing one input twice is refused": true,
        "a derivation cycle is refused": true,
        "a malformed artifact digest is refused": true,
        "a malformed configuration digest is refused": true,
        "an artifact still stamping a superseded revision is refused as stale": true,
        "an artifact stamping an unknown alternative is refused": true,
        "an artifact applying another revision's alternative is refused": true,
        "an artifact stamping an unknown phase is refused": true,
        "an artifact disagreeing with the input it was computed from is refused": true,
        "an output reading imported bytes without quoting them is refused": true,
        "an output quoting bytes the identity never carried is refused": true,
        "replacing a texture leaves the finish cut that read it stale": true,
        "replacing a texture leaves the alternative render that read it stale": true,
        "a quote for an identity the output never read is refused": true,
        "a quote for an input whose content is authored source is refused": true,
        "one identity quoted twice by one output is refused": true,
        "an output dropping both the imported input and its quote is accepted": true,
        "bytes replaced together with every quote of them are accepted": true,
        "two comparison renders under different configurations are refused": true,
        "two comparison renders at different phases are refused": true,
        "the same pair moved onto one shared configuration is accepted": true,
        "the same pair moved onto one shared phase is accepted": true,
      }, "derived artifact refusals");
  });
});

describe("AutoMovieEngineArchitecture.validateDesignLineage structure", (): void => {
  /**
   * Validate lineage identity, revision ancestry, phase/lifecycle relations and binding to published identities.
   *
   * Scenarios:
   * 1. The coherent fixture validates before the existing targeted structural and binding mutations are evaluated.
   * 2. A wrong schema version is refused.
   * 3. Subject identities must be unique, graph-labelled, and carry either a well-formed digest or none at all.
   * 4. A lineage with no revision, a dangling revision parent, a malformed revision digest, a revision cycle, and a dangling head are all refused, while a revision history twenty thousand ancestors deep validates without exhausting the call stack.
   * 5. A phase requiring nothing that exists, requiring the same phase twice, or requiring itself around a cycle is refused.
   * 6. A lifecycle about an unknown subject, a second lifecycle for one subject, a dangling introducing or removing phase, and a subject with no lifecycle at all are refused.
   * 7. A subject removed in a phase that does not follow the one that installed it is refused, including the incomparable-branch case where neither phase precedes the other.
   * 8. Binding accepts a lineage whose subjects all resolve, refuses one that names an identity nothing published, refuses a derived artifact squatting on a published identity, and does not complain about published identities the lineage simply does not track.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateDesignLineage and host-id binding on the authored fixture, requiring clean controls, targeted type/range path membership and successful admission after adding 20000 revision ancestors. Missing coverage, cyclic references, invalid removal order or artifact/host identity collisions change these Booleans; the deep case has no timing or allocation assertion.
   * @evidence contracts/development/testing.md#independent-expectations Literal mutation paths and prerequisite relations determine refusals, including removal in the introducing phase or an incomparable sibling. The explicit published list contains all subject ids plus untracked wall-east; removing opening-door or adding artifact id render-lobby fixes the binding expectations. A hand-constructed 20000-ancestor chain demands completion without stack overflow, while path membership permits other findings and does not prove asymptotic performance or inspect host geometry/bytes.
   * @evidence contracts/development/common.md#meaningful-documentation The coherent lineage and binding are admitted. Schema, typed identity, revision and phase graphs, lifecycle order and unresolved binding subjects exercise structural refusals.
   */
  test("validate lineage identity, revision ancestry, phase/lifecycle relations and binding to published identities", (): void => {
    const published: string[] = [
      ...renovationLineage().subjects.map(
        (subject: IAutoMovieDesignSubject): string => subject.id,
      ),
      "wall-east",
    ];

    assert.deepEqual(namedFacts([
        [
          "the coherent renovation lineage validates",
          (): boolean =>
            AutoMovieEngineArchitecture.validateDesignLineage({ lineage: renovationLineage() }).success,
        ],
        [
          "an unknown schema version is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              (draft as { version: number }).version = 2;
            }, "$input.version"),
        ],
        [
          "a duplicated subject id is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.subjects.push({
                id: "wall-north",
                graph: "element",
                digest: null,
              });
            }, "$input.subjects[11].id"),
        ],
        [
          "a subject with no graph label is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.subjects[0]!.graph = " ";
            }, "$input.subjects[0].graph"),
        ],
        [
          "a malformed subject digest is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.subjects[10]!.digest = "sha256:not-hex";
            }, "$input.subjects[10].digest"),
        ],
        [
          "a lineage recording no revision at all is refused",
          (): boolean =>
            refuses(
              (draft: IAutoMovieDesignLineage): void => {
                draft.revisions = [];
              },
              "$input.revisions",
              "range",
            ),
        ],
        [
          "a dangling revision parent is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.revisions[0]!.parent = "r0";
            }, "$input.revisions[0].parent"),
        ],
        [
          "a malformed revision digest is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.revisions[1]!.digest = "sha256:2B2B";
            }, "$input.revisions[1].digest"),
        ],
        [
          "a revision that supersedes its own successor is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.revisions[0]!.parent = "r2";
            }, "$input.revisions[0].parent"),
        ],
        [
          "a revision history deeper than the call stack still validates",
          (): boolean => {
            const lineage: IAutoMovieDesignLineage = renovationLineage();
            const depth: 20000 = 20_000;
            lineage.revisions[0]!.parent = "ancestor-0";
            for (let index: number = 0; index < depth; ++index)
              lineage.revisions.push({
                id: `ancestor-${index}`,
                parent: index + 1 === depth ? null : `ancestor-${index + 1}`,
                digest: lineageDigest("ad"),
              });
            return AutoMovieEngineArchitecture.validateDesignLineage({ lineage }).success;
          },
        ],
        [
          "a head naming no recorded revision is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.head = "r9";
            }, "$input.head"),
        ],
        [
          "a phase with no label is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.phases[0]!.label = "";
            }, "$input.phases[0].label"),
        ],
        [
          "a prerequisite naming no phase is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.phases[3]!.requires = ["ghost"];
            }, "$input.phases[3].requires[0]"),
        ],
        [
          "the same prerequisite twice is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.phases[3]!.requires = ["strip", "strip"];
            }, "$input.phases[3].requires[1]"),
        ],
        [
          "a construction plan that requires itself around a cycle is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.phases[0]!.requires = ["finishes"];
            }, "$input.phases"),
        ],
        [
          "a lifecycle about an unknown subject is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.lifecycles[0]!.subject = "wall-east";
            }, "$input.lifecycles[0].subject"),
        ],
        [
          "a second lifecycle for one subject is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.lifecycles.push({
                subject: "wall-north",
                introducedIn: null,
                removedIn: "strip",
              });
            }, "$input.lifecycles[11].subject"),
        ],
        [
          "a dangling introducing phase is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.lifecycles[3]!.introducedIn = "ghost";
            }, "$input.lifecycles[3].introducedIn"),
        ],
        [
          "a dangling removing phase is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.lifecycles[3]!.removedIn = "ghost";
            }, "$input.lifecycles[3].removedIn"),
        ],
        [
          "a subject with no lifecycle at all is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.lifecycles = draft.lifecycles.filter(
                (lifecycle: IAutoMovieDesignLifecycle): boolean =>
                  lifecycle.subject !== "wall-west",
              );
            }, "$input.subjects[2].id"),
        ],
        [
          "removing a subject in the very phase that installs it is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.lifecycles[3]!.removedIn = "shore";
            }, "$input.lifecycles[3].removedIn"),
        ],
        [
          "removing a subject on a branch that never follows its installation is refused",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.lifecycles[3]!.removedIn = "strip";
            }, "$input.lifecycles[3].removedIn"),
        ],
        [
          "a prerequisite chain that dead-ends still reports the ordering defect",
          (): boolean =>
            refuses((draft: IAutoMovieDesignLineage): void => {
              draft.phases[3]!.requires = ["ghost"];
            }, "$input.lifecycles[3].removedIn"),
        ],
      ]), {
        "the coherent renovation lineage validates": true,
        "an unknown schema version is refused": true,
        "a duplicated subject id is refused": true,
        "a subject with no graph label is refused": true,
        "a malformed subject digest is refused": true,
        "a lineage recording no revision at all is refused": true,
        "a dangling revision parent is refused": true,
        "a malformed revision digest is refused": true,
        "a revision that supersedes its own successor is refused": true,
        "a revision history deeper than the call stack still validates": true,
        "a head naming no recorded revision is refused": true,
        "a phase with no label is refused": true,
        "a prerequisite naming no phase is refused": true,
        "the same prerequisite twice is refused": true,
        "a construction plan that requires itself around a cycle is refused": true,
        "a lifecycle about an unknown subject is refused": true,
        "a second lifecycle for one subject is refused": true,
        "a dangling introducing phase is refused": true,
        "a dangling removing phase is refused": true,
        "a subject with no lifecycle at all is refused": true,
        "removing a subject in the very phase that installs it is refused": true,
        "removing a subject on a branch that never follows its installation is refused": true,
        "a prerequisite chain that dead-ends still reports the ordering defect": true,
      }, "identity, revision, phase, and lifecycle refusals");

    assert.deepEqual(namedFacts([
        // `published` also carries `wall-east`, which the lineage never tracks,
        // so this clean binding is also the case that an untracked published
        // identity is not a defect.
        [
          "a lineage whose subjects all resolve binds cleanly",
          (): boolean =>
            AutoMovieEngineArchitecture.validateDesignLineageBinding({
              lineage: renovationLineage(),
              known: published,
            }).success,
        ],
        [
          "a subject resolving to nothing published is refused",
          (): boolean =>
            hasViolation(
              AutoMovieEngineArchitecture.validateDesignLineageBinding({
                lineage: renovationLineage(),
                known: published.filter(
                  (id: string): boolean => id !== "opening-door",
                ),
              }),
              "type",
              "$input.subjects[5].id",
            ),
        ],
        [
          "a derived artifact squatting on a published identity is refused",
          (): boolean =>
            hasViolation(
              AutoMovieEngineArchitecture.validateDesignLineageBinding({
                lineage: renovationLineage(),
                known: [...published, "render-lobby"],
              }),
              "type",
              "$input.derived[6].id",
            ),
        ],
      ]), {
        "a lineage whose subjects all resolve binds cleanly": true,
        "a subject resolving to nothing published is refused": true,
        "a derived artifact squatting on a published identity is refused": true,
      }, "binding checks the host graphs the lineage cannot see from inside");
  });
});

describe("AutoMovieEngineArchitecture.validateDesignReference", (): void => {
  const PLAN_DIGEST: string =
    "sha256:1111111111111111111111111111111111111111111111111111111111111111" as string;

  const PROMPT_DIGEST: string =
    "sha256:2222222222222222222222222222222222222222222222222222222222222222" as string;

  const STUDY_DIGEST: string =
    "sha256:3333333333333333333333333333333333333333333333333333333333333333" as string;

  /**
   * One small garden pavilion, observed rather than designed.
   *
   * The sheet carries a settled raster plan and an unsettled section: the plan's
   * scale bar was legible, the section's was not, and the section therefore keeps
   * two competing scale readings and no chosen one. The north wall was drawn with
   * two plausible centrelines, a door is behind a hatched planter, and two of the
   * three analyses produced nothing at all. Everything about that is recorded as
   * observation, and none of it is a wall.
   */
  function observation(): IAutoMovieDesignReference {
    return {
      version: 1,
      id: "pavilion-plan",
      asset: "public/design-references/pavilion-plan.png",
      digest: PLAN_DIGEST,
      media: "image/png",
      frames: [
        {
          id: "plan-1",
          page: 1,
          view: "plan",
          level: "ground",
          bounds: { width: 1000, height: 800 },
          anchor: { x: 0, y: 0 },
          scaleCandidates: [
            {
              id: "plan-bar",
              metersPerUnit: 0.01,
              confidence: 0.95,
              basis: "scale-bar",
            },
          ],
          scale: "plan-bar",
          axisX: { x: 1, y: 0, z: 0 },
          axisY: { x: 0, y: 0, z: 1 },
          origin: { x: 0, y: 0, z: 0 },
          up: { x: 0, y: 1, z: 0 },
          north: { x: 0, y: 0, z: -1 },
          transform: null,
        },
        {
          id: "section-1",
          page: 1,
          view: "section",
          level: null,
          bounds: { width: 1000, height: 800 },
          anchor: { x: 500, y: 400 },
          scaleCandidates: [
            {
              id: "section-fifty",
              metersPerUnit: 0.02,
              confidence: 0.4,
              basis: "assumed 1:50",
            },
            {
              id: "section-hundred",
              metersPerUnit: 0.04,
              confidence: 0.4,
              basis: "assumed 1:100",
            },
          ],
          scale: null,
          axisX: { x: 1, y: 0, z: 0 },
          axisY: { x: 0, y: -1, z: 0 },
          origin: { x: 0, y: 0, z: 0 },
          up: { x: 0, y: 1, z: 0 },
          north: null,
          transform: {
            translation: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
        },
      ],
      primitives: [
        {
          id: "north-outer",
          frame: "plan-1",
          type: "line",
          points: [
            { x: 100, y: 100 },
            { x: 700, y: 100 },
          ],
          text: null,
        },
        {
          id: "north-inner",
          frame: "plan-1",
          type: "line",
          points: [
            { x: 100, y: 120 },
            { x: 700, y: 120 },
          ],
          text: null,
        },
        {
          id: "west-run",
          frame: "plan-1",
          type: "polyline",
          points: [
            { x: 100, y: 100 },
            { x: 100, y: 500 },
            { x: 300, y: 500 },
          ],
          text: null,
        },
        {
          id: "planter",
          frame: "plan-1",
          type: "region",
          points: [
            { x: 300, y: 90 },
            { x: 420, y: 90 },
            { x: 420, y: 150 },
          ],
          text: null,
        },
        {
          id: "door-swing",
          frame: "plan-1",
          type: "arc",
          points: [
            { x: 320, y: 110 },
            { x: 360, y: 70 },
            { x: 400, y: 110 },
          ],
          text: null,
        },
        {
          id: "room-label",
          frame: "plan-1",
          type: "text",
          points: [{ x: 400, y: 300 }],
          text: "PAVILION",
        },
        {
          id: "ffl",
          frame: "section-1",
          type: "level-marker",
          points: [{ x: 200, y: 600 }],
          text: "+0.000",
        },
      ],
      analyses: [
        {
          id: "wall-centerline",
          frame: "plan-1",
          subject: "wall-centerline",
          outcome: {
            success: true,
            candidates: ["wall-north-outer", "wall-north-inner", "wall-west"],
          },
        },
        {
          id: "opening-detection",
          frame: "plan-1",
          subject: "opening",
          outcome: {
            success: false,
            type: "unsupported",
            reason:
              "This host reads no door symbol library, so the swing arc is not resolved into an opening.",
          },
        },
        {
          id: "section-datum",
          frame: "section-1",
          subject: "storey-datum",
          outcome: {
            success: false,
            type: "not-run",
            reason:
              "The section scale is unsettled, so no datum extraction was attempted.",
          },
        },
      ],
      candidates: [
        {
          id: "wall-north-outer",
          semantic: "wall-centerline",
          primitives: ["north-outer"],
          confidence: 0.6,
          alternatives: ["wall-north-inner"],
          issues: [],
        },
        {
          id: "wall-north-inner",
          semantic: "wall-centerline",
          primitives: ["north-inner"],
          confidence: 0.6,
          alternatives: ["wall-north-outer"],
          issues: ["door-occluded"],
        },
        {
          id: "wall-west",
          semantic: "wall-centerline",
          primitives: ["west-run"],
          confidence: 1,
          alternatives: [],
          issues: [],
        },
      ],
      issues: [
        {
          id: "door-occluded",
          kind: "occluded",
          subjects: ["door-swing", "wall-north-inner"],
          detail:
            "The planter hatch covers the door jamb, so the opening width cannot be read from this sheet.",
          open: true,
        },
        {
          id: "section-scale-unknown",
          kind: "unknown-scale",
          subjects: ["ffl"],
          detail:
            "The section carries no legible scale bar; 1:50 and 1:100 both fit the sheet.",
          open: true,
        },
      ],
    };
  }

  /**
   * Authored acquisition metadata; no provider or generated byte fixture is
   * loaded.
   */
  function generated(): IAutoMovieGeneratedAcquisition {
    return {
      provider: "image-generation-service",
      model: "diffusion-xl-2026-03",
      request: "req_8f21",
      prompt: "Quarter view of a timber garden pavilion under a flat roof.",
      promptDigest: PROMPT_DIGEST,
      inputs: ["public/design-references/pavilion-plan.png"],
      outputDigest: STUDY_DIGEST,
      reproducible: false,
      seed: null,
    };
  }

  /** Authored citations referring to the observation's candidate ids. */
  function evidence(): IAutoMovieDesignEvidence[] {
    return [
      {
        subject: "pavilion/wall-west",
        document: "pavilion-plan",
        candidates: ["wall-west"],
        rationale:
          "The west run is the only unambiguous centreline on the sheet, so the authored wall follows it directly.",
      },
      {
        subject: "pavilion/wall-north",
        document: "pavilion-plan",
        candidates: ["wall-north-outer", "wall-north-inner"],
        rationale:
          "Both north centrelines are cited on purpose: the authored wall was placed on the outer reading, and the disagreement stays visible instead of being deleted.",
      },
    ];
  }

  /**
   * Collect all finding paths after applying one mutation to a fresh observation.
   * Consumers select the path they expect; this helper does not require that it
   * be the only finding.
   */
  function refusalPaths(
    mutate: (value: IAutoMovieDesignReference) => void,
  ): string[] {
    const value: IAutoMovieDesignReference = observation();
    mutate(value);
    const validation: IAutoMovieConstraintValidation =
      AutoMovieEngineArchitecture.validateDesignReference({
        reference: value,
      });
    return validation.success === true
      ? []
      : validation.errors.map(
          (violation: IAutoMovieConstraintViolation): string => violation.path,
        );
  }

  /**
   * Validate recorded drawing observations, generated acquisition provenance and
   * design-evidence citations at their authored paths.
   *
   * Scenarios:
   *
   * 1. A two-frame pavilion sheet with a settled plan scale, an unsettled section
   *    scale, competing wall centrelines, an occluded door and two barren
   *    analyses validates as a coherent observation.
   * 2. The unsettled section, which keeps both scale readings and chooses neither,
   *    is part of that valid sheet, and naming a scale candidate that was never
   *    recorded is refused: an unknown scale is a fact about the drawing, not a
   *    gap to fill in.
   * 3. Observed analyses with empty or unknown candidates and non-observed analyses
   *    with blank reasons are refused, as is an unknown outcome status.
   * 4. One candidate cannot be produced by two analyses, nor named twice by one, so
   *    a reading has exactly one origin story; and an analysis cannot file a
   *    candidate built from marks on a sheet it never says it read.
   * 5. Generated-acquisition metadata records provider, model, request, prompt
   *    digest, inputs and output digest; the authored record is accepted with no
   *    source URL and no seed.
   * 6. Metadata claiming reproducibility without a seed is refused, while a
   *    non-reproducible record carrying seed 4211 receives one warning and still
   *    succeeds; neither case executes generation.
   * 7. Infinite and 2^53 seeds are refused for either reproducibility flag; seed -1
   *    is admitted by this metadata gate without proving a provider accepts it.
   * 8. Recorded output digest is compared with the supplied current-digest string;
   *    supplying null skips that comparison without executing processing or
   *    reading bytes.
   * 9. Citations resolve to real documents and real candidates, may deliberately
   *    cite two competing readings at once, and are refused when they dangle,
   *    repeat, or carry no reason.
   * 10. Each existing malformed-table row, including a repeated rival/issue subject
   *     and a primitive kind spelled like an inherited object property, requires
   *     its authored violation path.
   * 11. The untouched fixture produces no violation path at all.
   *
   * @evidence contracts/development/testing.md#behavioral-verification The three ordered parts call validateDesignReference, validateGeneratedAcquisition and validateDesignEvidence, observing clean controls, authored paths, selected warning/violation counts, seed admission, supplied-digest comparison and candidate citation pooling. Lost analysis/frame ownership, inherited-property primitive lookup or blanket rejection changes these observations; the parent provides fresh authored records and the exact mutation table.
   * @evidence contracts/development/testing.md#independent-expectations The local two-frame pavilion fixes settled/unsettled scales, competing candidates, issue references and analysis ownership; repeated-digit SHA-256-shaped strings are metadata fixtures, with same/different/null supplied digest arguments determining the comparison. Literal paths and warning count one distinguish selected defects, and blank document id alone yields one violation. Citation mutations compare exact path equality, while the malformed-reference table requires path membership; neither reads image bytes or executes a provider.
   * @evidence contracts/development/common.md#meaningful-documentation An observed pavilion and unsettled readings are admissible. Analysis provenance, generated metadata, safe-integer seeds, current digest checks and source citations exercise valid and invalid boundaries.
   */
  test("validate recorded drawing observations, generated acquisition provenance and design-evidence citations at their authored paths", (): void => {
    {
        const source: IAutoMovieDesignReference = observation();
        assert.deepEqual(AutoMovieEngineArchitecture.validateDesignReference({ reference: source }).success, true, "an observed pavilion sheet validates as evidence");
        // 5-8. The generated acquisition ledger.
        assert.deepEqual(AutoMovieEngineArchitecture.validateGeneratedAcquisition({
            acquisition: generated(),
            digest: STUDY_DIGEST,
          }).success, true, "a generated study with no source URL and no seed is complete provenance");
        assert.deepEqual(AutoMovieEngineArchitecture.validateGeneratedAcquisition({
            acquisition: {
              ...generated(),
              request: null,
              prompt: null,
              inputs: [],
            },
            digest: STUDY_DIGEST,
          }).success, true, "a text-only generation with no prompt text and no request id is accepted");
        assert.ok(hasViolation(
            AutoMovieEngineArchitecture.validateGeneratedAcquisition({
              acquisition: { ...generated(), reproducible: true },
              digest: STUDY_DIGEST,
            }),
            "type",
            "$input.seed",
          ), "a reproducible claim with no seed is refused");
        assert.deepEqual(AutoMovieEngineArchitecture.validateGeneratedAcquisition({
            acquisition: { ...generated(), reproducible: true, seed: 4211 },
            digest: STUDY_DIGEST,
          }).success, true, "a reproducible claim carrying its seed is accepted");
        const decorated: IAutoMovieConstraintValidation = AutoMovieEngineArchitecture.validateGeneratedAcquisition(
          {
            acquisition: { ...generated(), seed: 4211 },
            digest: STUDY_DIGEST,
          },
        );
        assert.deepEqual(namedFacts([
            [
              "warned",
              (): boolean =>
                validationHasWarning(
                  "irreproducible generation carrying a seed",
                  decorated,
                  "type",
                  "$input.seed",
                ),
            ],
            [
              "onlyWarning",
              (): boolean =>
                validationHasWarningCount(
                  "irreproducible generation carrying a seed",
                  decorated,
                  1,
                ),
            ],
          ]), { warned: true, onlyWarning: true }, "a seed on an irreproducible generation warns instead of failing");
        const seedRefusals: ReadonlyArray<readonly [string, number]> = [
          ["an infinite seed", Number.POSITIVE_INFINITY],
          ["a seed beyond exact integer range", 2 ** 53],
        ];
        seedRefusals.forEach(([name, seed]: readonly [string, number]): void => {
          assert.ok(hasViolation(
              AutoMovieEngineArchitecture.validateGeneratedAcquisition({
                acquisition: { ...generated(), reproducible: true, seed },
                digest: STUDY_DIGEST,
              }),
              "range",
              "$input.seed",
            ), `${name} is refused rather than accepted as a replay handle`);
          const irreproducible: IAutoMovieConstraintValidation = AutoMovieEngineArchitecture.validateGeneratedAcquisition(
            {
              acquisition: { ...generated(), seed },
              digest: STUDY_DIGEST,
            },
          );
          assert.deepEqual(namedFacts([
              [
                "refused",
                (): boolean => hasViolation(irreproducible, "range", "$input.seed"),
              ],
              ["onlyViolation", (): boolean => violationCount(irreproducible) === 1],
            ]), { refused: true, onlyViolation: true }, `${name} on an irreproducible generation fails outright rather than warning`);
        });
        assert.deepEqual(AutoMovieEngineArchitecture.validateGeneratedAcquisition({
            acquisition: { ...generated(), reproducible: true, seed: -1 },
            digest: STUDY_DIGEST,
          }).success, true, "a negative provider seed is a whole number and is accepted");
        assert.ok(hasViolation(
            AutoMovieEngineArchitecture.validateGeneratedAcquisition({
              acquisition: generated(),
              digest: PLAN_DIGEST,
            }),
            "type",
            "$input.outputDigest",
          ), "a generated output digest that is not the current bytes is refused");
        assert.deepEqual(AutoMovieEngineArchitecture.validateGeneratedAcquisition({
            acquisition: generated(),
            digest: null,
          }).success, true, "processed bytes skip the output-digest comparison rather than fail it");
        const acquisitionRefusals: ReadonlyArray<
          readonly [string, (value: IAutoMovieGeneratedAcquisition) => void, string]
        > = [
          [
            "blank provider",
            (value: IAutoMovieGeneratedAcquisition): string =>
              (value.provider = "  "),
            "$input.provider",
          ],
          [
            "blank model",
            (value: IAutoMovieGeneratedAcquisition): string => (value.model = ""),
            "$input.model",
          ],
          [
            "blank prompt",
            (value: IAutoMovieGeneratedAcquisition): string => (value.prompt = " "),
            "$input.prompt",
          ],
          [
            "malformed prompt digest",
            (value: IAutoMovieGeneratedAcquisition): string =>
              (value.promptDigest = "sha256:zz" as string),
            "$input.promptDigest",
          ],
          [
            "malformed output digest",
            (value: IAutoMovieGeneratedAcquisition): string =>
              (value.outputDigest = "md5:abc" as string),
            "$input.outputDigest",
          ],
          [
            "blank input path",
            (value: IAutoMovieGeneratedAcquisition): string => (value.inputs[0] = ""),
            "$input.inputs[0]",
          ],
          [
            "missing resident input path",
            (value: IAutoMovieGeneratedAcquisition): string[] =>
              (value.inputs = new Array<string>(1)),
            "$input.inputs[0]",
          ],
        ];
        acquisitionRefusals.forEach(
          ([name, mutate, path]: readonly [
            string,
            (value: IAutoMovieGeneratedAcquisition) => void,
            string,
          ]): void => {
            const value: IAutoMovieGeneratedAcquisition = generated();
            mutate(value);
            assert.ok(hasViolation(
                AutoMovieEngineArchitecture.validateGeneratedAcquisition({ acquisition: value, digest: null }),
                "type",
                path,
              ), `${name} is refused at ${path}`);
          },
        );
        // 9. Citations.
        assert.deepEqual(AutoMovieEngineArchitecture.validateDesignEvidence({
            references: [source],
            evidence: evidence(),
          }).success, true, "citations that resolve, including one deliberately citing both readings");
        assert.deepEqual(AutoMovieEngineArchitecture.validateDesignEvidence({ references: [source], evidence: [] }).success, true, "an empty citation ledger is a clean success rather than a silent gap");
        const evidenceRefusals: ReadonlyArray<
          readonly [string, (value: IAutoMovieDesignEvidence[]) => void, string]
        > = [
          [
            "blank rationale",
            (value: IAutoMovieDesignEvidence[]): string => (value[0]!.rationale = ""),
            "$input.evidence[0].rationale",
          ],
          [
            "dangling document",
            (value: IAutoMovieDesignEvidence[]): string =>
              (value[0]!.document = "ghost-sheet"),
            "$input.evidence[0].document",
          ],
          [
            "no cited candidate",
            (value: IAutoMovieDesignEvidence[]): never[] =>
              (value[0]!.candidates = []),
            "$input.evidence[0].candidates",
          ],
          [
            "dangling candidate",
            (value: IAutoMovieDesignEvidence[]): string =>
              (value[0]!.candidates[0] = "wall-ghost"),
            "$input.evidence[0].candidates[0]",
          ],
          [
            "repeated candidate for one subject",
            (value: IAutoMovieDesignEvidence[]): number =>
              value[1]!.candidates.push("wall-north-outer"),
            "$input.evidence[1].candidates[2]",
          ],
        ];
        evidenceRefusals.forEach(
          ([name, mutate, path]: readonly [
            string,
            (value: IAutoMovieDesignEvidence[]) => void,
            string,
          ]): void => {
            const value: IAutoMovieDesignEvidence[] = evidence();
            mutate(value);
            const validation: IAutoMovieConstraintValidation = AutoMovieEngineArchitecture.validateDesignEvidence({
              references: [source],
              evidence: value,
            });
            assert.deepEqual(namedFacts([
                ["refused", (): boolean => validation.success === false],
                [
                  "atPath",
                  (): boolean =>
                    // The `success` comparison is restated only to narrow the union
                    // inside this closure.
                    validation.success === false &&
                    validation.errors.some(
                      (violation: IAutoMovieConstraintViolation): boolean =>
                        violation.path === path,
                    ),
                ],
              ]), { refused: true, atPath: true }, `${name} evidence is refused at ${path}`);
          },
        );
        assert.deepEqual(AutoMovieEngineArchitecture.validateDesignEvidence({
            references: [
              { ...source, candidates: [source.candidates[0]!] },
              { ...source, candidates: [source.candidates[2]!] },
            ],
            evidence: [evidence()[0]!],
          }).success, true, "two documents sharing one id pool their candidates for citation");
    }
    // 10. Malformed observations.
    const malformed: ReadonlyArray<
      readonly [string, (value: IAutoMovieDesignReference) => void, string]
    > = [
      [
        "blank asset path",
        (value: IAutoMovieDesignReference): string => (value.asset = ""),
        "$input.asset",
      ],
      [
        "malformed digest",
        (value: IAutoMovieDesignReference): string =>
          (value.digest = "sha1:abcd" as string),
        "$input.digest",
      ],
      [
        "no frame at all",
        (value: IAutoMovieDesignReference): never[] => (value.frames = []),
        "$input.frames",
      ],
      [
        "duplicate frame id",
        (value: IAutoMovieDesignReference): string =>
          (value.frames[1]!.id = "plan-1"),
        "$input.frames[1].id",
      ],
      [
        "zeroth page",
        (value: IAutoMovieDesignReference): number => (value.frames[0]!.page = 0),
        "$input.frames[0].page",
      ],
      [
        "blank level label",
        (value: IAutoMovieDesignReference): string =>
          (value.frames[0]!.level = " "),
        "$input.frames[0].level",
      ],
      [
        "zero sheet width",
        (value: IAutoMovieDesignReference): number =>
          (value.frames[0]!.bounds.width = 0),
        "$input.frames[0].bounds.width",
      ],
      [
        "anchor left of the sheet",
        (value: IAutoMovieDesignReference): number =>
          (value.frames[0]!.anchor.x = -1),
        "$input.frames[0].anchor.x",
      ],
      [
        "anchor below the sheet",
        (value: IAutoMovieDesignReference): number =>
          (value.frames[0]!.anchor.y = 801),
        "$input.frames[0].anchor.y",
      ],
      [
        "duplicate scale candidate id",
        (value: IAutoMovieDesignReference): string =>
          (value.frames[1]!.scaleCandidates[1]!.id = "section-fifty"),
        "$input.frames[1].scaleCandidates[1].id",
      ],
      [
        "non-positive metres per unit",
        (value: IAutoMovieDesignReference): number =>
          (value.frames[0]!.scaleCandidates[0]!.metersPerUnit = 0),
        "$input.frames[0].scaleCandidates[0].metersPerUnit",
      ],
      [
        "confidence above one",
        (value: IAutoMovieDesignReference): number =>
          (value.frames[0]!.scaleCandidates[0]!.confidence = 1.5),
        "$input.frames[0].scaleCandidates[0].confidence",
      ],
      [
        "blank scale basis",
        (value: IAutoMovieDesignReference): string =>
          (value.frames[0]!.scaleCandidates[0]!.basis = " "),
        "$input.frames[0].scaleCandidates[0].basis",
      ],
      [
        "settled scale naming no candidate",
        (value: IAutoMovieDesignReference): string =>
          (value.frames[1]!.scale = "section-two-hundred"),
        "$input.frames[1].scale",
      ],
      [
        "zero x axis",
        (value: IAutoMovieDesignReference): { x: number; y: number; z: number } =>
          (value.frames[0]!.axisX = { x: 0, y: 0, z: 0 }),
        "$input.frames[0].axisX",
      ],
      [
        "zero y axis",
        (value: IAutoMovieDesignReference): { x: number; y: number; z: number } =>
          (value.frames[0]!.axisY = { x: 0, y: 0, z: 0 }),
        "$input.frames[0].axisY",
      ],
      [
        "y axis parallel to x",
        (value: IAutoMovieDesignReference): { x: number; y: number; z: number } =>
          (value.frames[0]!.axisY = { x: 2, y: 0, z: 0 }),
        "$input.frames[0].axisY",
      ],
      [
        "zero up direction",
        (value: IAutoMovieDesignReference): { x: number; y: number; z: number } =>
          (value.frames[0]!.up = { x: 0, y: 0, z: 0 }),
        "$input.frames[0].up",
      ],
      [
        "zero north direction",
        (value: IAutoMovieDesignReference): { x: number; y: number; z: number } =>
          (value.frames[0]!.north = { x: 0, y: 0, z: 0 }),
        "$input.frames[0].north",
      ],
      [
        "non-unit frame rotation",
        (value: IAutoMovieDesignReference): number =>
          (value.frames[1]!.transform!.rotation.w = 0.5),
        "$input.frames[1].transform.rotation",
      ],
      [
        "duplicate primitive id",
        (value: IAutoMovieDesignReference): string =>
          (value.primitives[1]!.id = "north-outer"),
        "$input.primitives[1].id",
      ],
      [
        "primitive on an unknown frame",
        (value: IAutoMovieDesignReference): string =>
          (value.primitives[0]!.frame = "plan-2"),
        "$input.primitives[0].frame",
      ],
      [
        "a mark drawn past the right edge of its own sheet",
        (value: IAutoMovieDesignReference): number =>
          (value.primitives[0]!.points[0]!.x = 5000),
        "$input.primitives[0].points[0].x",
      ],
      [
        "a mark drawn above the top edge of its own sheet",
        (value: IAutoMovieDesignReference): number =>
          (value.primitives[0]!.points[0]!.y = -5),
        "$input.primitives[0].points[0].y",
      ],
      [
        "level marker with blank text",
        (value: IAutoMovieDesignReference): string =>
          (value.primitives[6]!.text = "  "),
        "$input.primitives[6].text",
      ],
      [
        "duplicate issue id",
        (value: IAutoMovieDesignReference): string =>
          (value.issues[1]!.id = "door-occluded"),
        "$input.issues[1].id",
      ],
      [
        "blank issue detail",
        (value: IAutoMovieDesignReference): string =>
          (value.issues[0]!.detail = " "),
        "$input.issues[0].detail",
      ],
      [
        "issue about nothing",
        (value: IAutoMovieDesignReference): never[] =>
          (value.issues[0]!.subjects = []),
        "$input.issues[0].subjects",
      ],
      [
        "issue about an unknown subject",
        (value: IAutoMovieDesignReference): string =>
          (value.issues[0]!.subjects[0] = "ghost"),
        "$input.issues[0].subjects[0]",
      ],
      [
        "issue naming one subject twice",
        (value: IAutoMovieDesignReference): number =>
          value.issues[0]!.subjects.push("door-swing"),
        "$input.issues[0].subjects[2]",
      ],
      [
        "duplicate candidate id",
        (value: IAutoMovieDesignReference): string =>
          (value.candidates[1]!.id = "wall-north-outer"),
        "$input.candidates[1].id",
      ],
      [
        "blank candidate semantic",
        (value: IAutoMovieDesignReference): string =>
          (value.candidates[0]!.semantic = ""),
        "$input.candidates[0].semantic",
      ],
      [
        "candidate reading nothing",
        (value: IAutoMovieDesignReference): never[] =>
          (value.candidates[0]!.primitives = []),
        "$input.candidates[0].primitives",
      ],
      [
        "candidate reading an unknown primitive",
        (value: IAutoMovieDesignReference): string =>
          (value.candidates[0]!.primitives[0] = "ghost-line"),
        "$input.candidates[0].primitives[0]",
      ],
      [
        "candidate reading one primitive twice",
        (value: IAutoMovieDesignReference): number =>
          value.candidates[0]!.primitives.push("north-outer"),
        "$input.candidates[0].primitives[1]",
      ],
      [
        "negative candidate confidence",
        (value: IAutoMovieDesignReference): number =>
          (value.candidates[0]!.confidence = -0.1),
        "$input.candidates[0].confidence",
      ],
      [
        "alternative that does not resolve",
        (value: IAutoMovieDesignReference): string =>
          (value.candidates[0]!.alternatives[0] = "wall-ghost"),
        "$input.candidates[0].alternatives[0]",
      ],
      [
        "candidate listed as its own alternative",
        (value: IAutoMovieDesignReference): string =>
          (value.candidates[0]!.alternatives[0] = "wall-north-outer"),
        "$input.candidates[0].alternatives[0]",
      ],
      [
        "candidate naming one rival twice",
        (value: IAutoMovieDesignReference): number =>
          value.candidates[0]!.alternatives.push("wall-north-inner"),
        "$input.candidates[0].alternatives[1]",
      ],
      [
        "candidate blocked by an unknown issue",
        (value: IAutoMovieDesignReference): string =>
          (value.candidates[1]!.issues[0] = "ghost-issue"),
        "$input.candidates[1].issues[0]",
      ],
      [
        "candidate listing one issue twice",
        (value: IAutoMovieDesignReference): number =>
          value.candidates[1]!.issues.push("door-occluded"),
        "$input.candidates[1].issues[1]",
      ],
      [
        "duplicate analysis id",
        (value: IAutoMovieDesignReference): string =>
          (value.analyses[1]!.id = "wall-centerline"),
        "$input.analyses[1].id",
      ],
      [
        "blank analysis subject",
        (value: IAutoMovieDesignReference): string =>
          (value.analyses[0]!.subject = " "),
        "$input.analyses[0].subject",
      ],
      [
        "analysis of an unknown frame",
        (value: IAutoMovieDesignReference): string =>
          (value.analyses[0]!.frame = "plan-9"),
        "$input.analyses[0].frame",
      ],
      [
        "an observed analysis that observed nothing",
        (
          value: IAutoMovieDesignReference,
        ): { success: true; candidates: never[] } =>
          (value.analyses[0]!.outcome = { success: true, candidates: [] }),
        "$input.analyses[0].outcome.candidates",
      ],
      [
        "an observed analysis naming an unknown candidate",
        (
          value: IAutoMovieDesignReference,
        ): { success: true; candidates: string[] } =>
          (value.analyses[0]!.outcome = {
            success: true,
            candidates: ["wall-ghost"],
          }),
        "$input.analyses[0].outcome.candidates[0]",
      ],
      [
        "one candidate produced by two analyses",
        (
          value: IAutoMovieDesignReference,
        ): { success: true; candidates: string[] } =>
          (value.analyses[1]!.outcome = {
            success: true,
            candidates: ["wall-west"],
          }),
        "$input.analyses[1].outcome.candidates[0]",
      ],
      [
        "one analysis naming its own candidate twice",
        (
          value: IAutoMovieDesignReference,
        ): { success: true; candidates: string[] } =>
          (value.analyses[0]!.outcome = {
            success: true,
            candidates: ["wall-west", "wall-west"],
          }),
        "$input.analyses[0].outcome.candidates[1]",
      ],
      [
        "an analysis filing readings taken off another sheet",
        (value: IAutoMovieDesignReference): string =>
          (value.analyses[0]!.frame = "section-1"),
        "$input.analyses[0].outcome.candidates[0]",
      ],
      [
        "unsupported without a reason",
        (
          value: IAutoMovieDesignReference,
        ): { success: false; type: "unsupported"; reason: string } =>
          (value.analyses[1]!.outcome = {
            success: false,
            type: "unsupported",
            reason: " ",
          }),
        "$input.analyses[1].outcome.reason",
      ],
      [
        "not-run without a reason",
        (
          value: IAutoMovieDesignReference,
        ): { success: false; type: "not-run"; reason: string } =>
          (value.analyses[2]!.outcome = {
            success: false,
            type: "not-run",
            reason: "",
          }),
        "$input.analyses[2].outcome.reason",
      ],
    ];
    {
        malformed.forEach(
          ([name, mutate, path]: readonly [
            string,
            (value: IAutoMovieDesignReference) => void,
            string,
          ]): void =>
            assert.deepEqual(refusalPaths(mutate).includes(path), true, `${name} is refused at ${path}`),
        );
        assert.deepEqual(refusalPaths((): void => {}), [], "the untouched observation produces no violation path at all");
        assert.ok(((): boolean => {
            const observed: number = violationCount(
              AutoMovieEngineArchitecture.validateDesignReference({
                reference: { ...observation(), digest: "sha256:malformed" },
              }),
            );
            return typeof observed === "number" && nclose(observed, 1);
          })(), "one malformed field produces exactly one refusal");
    }
  });
});

describe("AutoMovieEngineArchitecture.validateMaterialAssembly", (): void => {
  function judge(
    one: IAutoMovieMaterialAssembly,
    host?: { thickness: number },
  ): IAutoMovieConstraintValidation {
    return AutoMovieEngineArchitecture.validateMaterialAssembly({
      assembly: one,
      host,
    });
  }

  function twoLayer(
    overrides: Partial<IAutoMovieMaterialAssembly> = {},
  ): IAutoMovieMaterialAssembly {
    return assembly([layer("core", 0.1), layer("skin", 0.01, { finish: true })], {
      faces: { first: "concealed", last: "exposed" },
      ...overrides,
    });
  }

  /**
   * Validate layer, finish and host-dimension contradictions beside admitted
   * neighbors.
   *
   * Layer fields, stack-end finishes and host dimensions have distinct corrective
   * actions, so cases observe located violations as well as admission. The finish
   * helper retains the multi-layer and single-layer assertions under this
   * discoverable entry.
   *
   * Scenarios:
   *
   * 1. A clean two-layer stack with one exposed face produces no violation and
   *    anchors the defective neighboring declarations.
   * 2. Envelope fields are refused one at a time: unknown axis, unknown sense,
   *    non-finite offset, unknown face exposure, and an empty stack, whose single
   *    violation proves the finish rules stay silent with nothing to say.
   * 3. Layer identity is refused: a duplicate id and a blank role.
   * 4. Layer substance conflicts are refused: an unknown substance word, a negative
   *    thickness, a non-finite thickness, a zero-thickness solid, a
   *    zero-thickness cavity, a cavity carrying a substance, a cavity flagged as
   *    a finish, and a solid with no substance. A zero-thickness membrane stays
   *    clean, which is what the "only a membrane may measure nothing" rule
   *    means.
   * 5. An unresolved substance id fires only when a table is supplied; the same
   *    stack without a table and with a complete table both stay clean.
   * 6. Finish defects are told apart: a finish laid over the finish beside it, a
   *    finish buried between layers, an exposed face nothing finishes, and a
   *    finish spent on a concealed face. A stack finished at both exposed ends is
   *    clean.
   * 7. A one-layer stack presents both faces with the same layer, so its finish
   *    answers for whichever of them is exposed instead of being demanded twice
   *    or refused as waste.
   * 8. A wrapping layer behind a layer that stops at the jamb is refused; a run
   *    anchored at either face, at both, and at neither is not.
   * 9. A host thickness that is not a positive finite number is refused before the
   *    sum is compared with it.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the actual assembly validator and observes success, violation kind/path, selected diagnostic causes and isolated finding counts. It detects lost identity, substance, finish, wrap and host-dimension rules while retaining admitted neighbors.
   * @evidence contracts/development/testing.md#independent-expectations Authored layer order, exposed/concealed faces and finish/wrap flags independently determine the expected corrective location; a membrane alone permits zero thickness, cavity layers carry no material, and supplied substance tables determine reference membership. Hand-authored 0.1 + 0.01 metre layers determine the matching 0.11 metre host rather than validator output.
   * @evidence contracts/development/common.md#meaningful-documentation The admitted stack and malformed envelope, layers, substances, finishes and jamb wrapping exercise distinct findings. Substance lookup depends on the supplied table, and invalid host thickness fails before matching.
   */
  test("validate layer, finish and host-dimension contradictions beside admitted neighbors", (): void => {
    assert.deepEqual(judge(twoLayer()), {
        success: true,
        value: null,
      }, "the baseline stack carries no violation");

    assert.deepEqual(namedFacts([
        [
          "axis",
          (): boolean =>
            hasViolation(
              judge(
                twoLayer({ axis: "w" as IAutoMovieMaterialAssembly["axis"] }),
              ),
              "type",
              "$input.axis",
            ),
        ],
        [
          "sense",
          (): boolean =>
            hasViolation(
              judge(
                twoLayer({
                  sense: "inward" as IAutoMovieMaterialAssembly["sense"],
                }),
              ),
              "type",
              "$input.sense",
            ),
        ],
        [
          "faceFirst",
          (): boolean =>
            hasViolation(
              judge(
                twoLayer({
                  faces: {
                    first:
                      "hidden" as IAutoMovieMaterialAssembly["faces"]["first"],
                    last: "exposed",
                  },
                }),
              ),
              "type",
              "$input.faces.first",
            ),
        ],
        [
          "faceLast",
          (): boolean =>
            hasViolation(
              judge(
                twoLayer({
                  faces: {
                    first: "concealed",
                    last: "shown" as IAutoMovieMaterialAssembly["faces"]["last"],
                  },
                }),
              ),
              "type",
              "$input.faces.last",
            ),
        ],
        [
          "empty",
          (): boolean =>
            hasViolation(judge(assembly([])), "range", "$input.layers"),
        ],
        [
          "emptyIsAlone",
          (): boolean => violationCount(judge(assembly([]))) === 1,
        ],
      ]), {
        axis: true,
        sense: true,
        faceFirst: true,
        faceLast: true,
        empty: true,
        emptyIsAlone: true,
      }, "each envelope field is refused on its own path");

    assert.deepEqual(namedFacts([
        [
          "duplicateId",
          (): boolean =>
            hasViolation(
              judge(
                assembly(
                  [
                    layer("core", 0.1),
                    layer("core", 0.01, { finish: true, role: "skin" }),
                  ],
                  { faces: { first: "concealed", last: "exposed" } },
                ),
              ),
              "type",
              "$input.layers[1].id",
            ),
        ],
        [
          "blankRole",
          (): boolean =>
            hasViolation(
              judge(
                assembly(
                  [
                    layer("core", 0.1, { role: "" }),
                    layer("skin", 0.01, { finish: true }),
                  ],
                  { faces: { first: "concealed", last: "exposed" } },
                ),
              ),
              "type",
              "$input.layers[0].role",
            ),
        ],
      ]), { duplicateId: true, blankRole: true }, "layer identity is refused on its own path");

    function withCore(
      core: Partial<IAutoMovieMaterialAssembly["layers"][number]>,
      thickness: number = 0.1,
    ): IAutoMovieMaterialAssembly {
      return assembly(
        [layer("core", thickness, core), layer("skin", 0.01, { finish: true })],
        { faces: { first: "concealed", last: "exposed" } },
      );
    }
    assert.deepEqual(namedFacts([
        [
          "unknownSubstance",
          (): boolean =>
            hasViolation(
              judge(
                withCore({
                  substance:
                    "foam" as IAutoMovieMaterialAssembly["layers"][number]["substance"],
                }),
              ),
              "type",
              "$input.layers[0].substance",
            ),
        ],
        [
          "negativeThickness",
          (): boolean =>
            hasViolation(
              judge(withCore({}, -0.1)),
              "range",
              "$input.layers[0].thickness",
            ),
        ],
        [
          "zeroSolid",
          (): boolean =>
            hasViolation(
              judge(withCore({}, 0)),
              "range",
              "$input.layers[0].thickness",
            ),
        ],
        [
          "zeroCavity",
          (): boolean =>
            hasViolation(
              judge(withCore({ substance: "cavity", material: null }, 0)),
              "range",
              "$input.layers[0].thickness",
            ),
        ],
        [
          "cavityWithSubstance",
          (): boolean =>
            hasViolation(
              judge(withCore({ substance: "cavity" })),
              "type",
              "$input.layers[0].material",
            ),
        ],
        [
          "cavityAsFinish",
          (): boolean =>
            hasViolation(
              judge(
                withCore({ substance: "cavity", material: null, finish: true }),
              ),
              "type",
              "$input.layers[0].finish",
            ),
        ],
        [
          "solidWithoutSubstance",
          (): boolean =>
            hasViolation(
              judge(withCore({ material: null })),
              "type",
              "$input.layers[0].material",
            ),
        ],
        [
          "membraneMayMeasureNothing",
          (): boolean =>
            judge(withCore({ substance: "membrane" }, 0)).success === true,
        ],
      ]), {
        unknownSubstance: true,
        negativeThickness: true,
        zeroSolid: true,
        zeroCavity: true,
        cavityWithSubstance: true,
        cavityAsFinish: true,
        solidWithoutSubstance: true,
        membraneMayMeasureNothing: true,
      }, "layer substance conflicts are refused, and a zero-thickness membrane is not");

    assert.deepEqual(namedFacts([
        ["withoutTable", (): boolean => judge(twoLayer()).success === true],
        [
          "missingFromTable",
          (): boolean =>
            hasViolation(
              AutoMovieEngineArchitecture.validateMaterialAssembly({
                assembly: twoLayer(),
                substances: [substance("skin-substance")],
              }),
              "type",
              "$input.layers[0].material",
            ),
        ],
        [
          "completeTable",
          (): boolean =>
            AutoMovieEngineArchitecture.validateMaterialAssembly({
              assembly: twoLayer(),
              substances: [
                substance("core-substance"),
                substance("skin-substance"),
              ],
            }).success === true,
        ],
      ]), { withoutTable: true, missingFromTable: true, completeTable: true }, "an unresolved substance fires only when a table is supplied");

    {
        function three(
          finishes: readonly boolean[],
          faces: IAutoMovieMaterialAssembly["faces"],
        ): IAutoMovieMaterialAssembly {
          return assembly(
            ["outer", "middle", "inner"].map(
              (id: string, index: number): IAutoMovieMaterialLayer =>
                layer(id, 0.05, { finish: finishes[index] }),
            ),
            { faces },
          );
        }
        function solitary(
          one: IAutoMovieConstraintValidation,
          path: string,
          fragment: string,
        ): boolean {
          return (
            one.success === false &&
            one.errors.length === 1 &&
            one.errors[0]!.path === path &&
            one.errors[0]!.expected.includes(fragment)
          );
        }
        assert.deepEqual(namedFacts([
            [
              "doubled",
              (): boolean =>
                solitary(
                  judge(
                    three([true, true, false], {
                      first: "exposed",
                      last: "concealed",
                    }),
                  ),
                  "$input.layers[1].finish",
                  "lays a finish over the finish beside it",
                ),
            ],
            [
              "buried",
              (): boolean =>
                solitary(
                  judge(
                    three([false, true, false], {
                      first: "concealed",
                      last: "concealed",
                    }),
                  ),
                  "$input.layers[1].finish",
                  "buried between layers",
                ),
            ],
            [
              "missing",
              (): boolean =>
                solitary(
                  judge(
                    three([false, false, false], {
                      first: "exposed",
                      last: "concealed",
                    }),
                  ),
                  "$input.layers[0].finish",
                  "no finish presents the exposed first face",
                ),
            ],
            [
              "wasted",
              (): boolean =>
                solitary(
                  judge(
                    three([false, false, true], {
                      first: "concealed",
                      last: "concealed",
                    }),
                  ),
                  "$input.layers[2].finish",
                  "spends a finish on the concealed last face",
                ),
            ],
            [
              "bothEndsFinished",
              (): boolean =>
                judge(
                  three([true, false, true], { first: "exposed", last: "exposed" }),
                ).success === true,
            ],
          ]), {
            doubled: true,
            buried: true,
            missing: true,
            wasted: true,
            bothEndsFinished: true,
          }, "finish defects are told apart from one another");
        function single(
          finish: boolean,
          faces: IAutoMovieMaterialAssembly["faces"],
        ): IAutoMovieMaterialAssembly {
          return assembly([layer("slab", 0.2, { finish })], { faces });
        }
        assert.deepEqual(namedFacts([
            [
              "oneExposedSideFinished",
              (): boolean =>
                judge(single(true, { first: "exposed", last: "concealed" }))
                  .success === true,
            ],
            [
              "bothExposedFinished",
              (): boolean =>
                judge(single(true, { first: "exposed", last: "exposed" })).success ===
                true,
            ],
            [
              "bothExposedUnfinished",
              (): boolean =>
                solitary(
                  judge(single(false, { first: "exposed", last: "exposed" })),
                  "$input.layers[0].finish",
                  "the exposed first and last face",
                ),
            ],
            [
              "bothConcealedFinished",
              (): boolean =>
                solitary(
                  judge(single(true, { first: "concealed", last: "concealed" })),
                  "$input.layers[0].finish",
                  "the concealed first and last face",
                ),
            ],
            [
              "bothConcealedUnfinished",
              (): boolean =>
                judge(single(false, { first: "concealed", last: "concealed" }))
                  .success === true,
            ],
          ]), {
            oneExposedSideFinished: true,
            bothExposedFinished: true,
            bothExposedUnfinished: true,
            bothConcealedFinished: true,
            bothConcealedUnfinished: true,
          }, "one layer answers for both faces at once");
    }

    function wrapped(wraps: readonly boolean[]): IAutoMovieMaterialAssembly {
      return assembly(
        ["outer", "middle", "inner"].map(
          (id: string, index: number): IAutoMovieMaterialLayer =>
            layer(id, 0.05, { wrapsOpening: wraps[index] }),
        ),
        { faces: { first: "concealed", last: "concealed" } },
      );
    }
    assert.deepEqual(namedFacts([
        [
          "buriedWrap",
          (): boolean =>
            hasViolation(
              judge(wrapped([false, true, false])),
              "type",
              "$input.layers[1].wrapsOpening",
            ),
        ],
        [
          "leadingRun",
          (): boolean => judge(wrapped([true, true, false])).success === true,
        ],
        [
          "trailingRun",
          (): boolean => judge(wrapped([false, true, true])).success === true,
        ],
        [
          "bothEnds",
          (): boolean => judge(wrapped([true, false, true])).success === true,
        ],
        [
          "nothingWraps",
          (): boolean => judge(wrapped([false, false, false])).success === true,
        ],
        [
          "everythingWraps",
          (): boolean => judge(wrapped([true, true, true])).success === true,
        ],
      ]), {
        buriedWrap: true,
        leadingRun: true,
        trailingRun: true,
        bothEnds: true,
        nothingWraps: true,
        everythingWraps: true,
      }, "a wrapping run must start at a face");

    assert.deepEqual(namedFacts([
        [
          "zero",
          (): boolean => {
            const judged: IAutoMovieConstraintValidation = judge(twoLayer(), {
              thickness: 0,
            });
            return (
              hasViolation(judged, "range", "$input.layers") &&
              judged.success === false &&
              judged.errors.length === 1 &&
              judged.errors[0]!.expected.includes(
                "host thickness must be > 0",
              )
            );
          },
        ],
        [
          "matching",
          (): boolean => judge(twoLayer(), { thickness: 0.11 }).success === true,
        ],
      ]), { zero: true, matching: true }, "a host thickness must itself be a positive finite number");
  });
});
