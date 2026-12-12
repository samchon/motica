import assert from "node:assert/strict";
import { nclose, qclose, throwsError, vclose } from "@automovie/config";
import { type IAutoMovieBoundaryWallCut, type IAutoMovieBuildingObservationCensus, type IAutoMovieBuiltBoundary, type IAutoMovieBuiltConnector, type IAutoMovieBuiltElement, type IAutoMovieBuiltEnvelopeCorner, type IAutoMovieBuiltEnvelopeFace, IAutoMovieBuiltEnvironment, type IAutoMovieBuiltOpening, type IAutoMovieBuiltPlacementBounds, type IAutoMovieBuiltPlacementOverlapReport, type IAutoMovieBuiltPlacementOverlapResult, type IAutoMovieBuiltPlacementSupportLocator, type IAutoMovieBuiltPopulation, type IAutoMovieBuiltSpace, type IAutoMovieBuiltSupportResult, type IAutoMovieBuiltSupportSweepReport, type IAutoMovieBuiltSurface, type IAutoMovieConnectorCarriagePlacement, type IAutoMovieConnectorGeometry, type IAutoMovieConnectorSection, type IAutoMovieConnectorSectionAt, type IAutoMovieConnectorStation, type IAutoMovieConvexSpaceCell, type IAutoMovieDrawingGap, type IAutoMovieDrawingView, type IAutoMovieInstanceSetDesign, type IAutoMovieMesh, type IAutoMovieMeshTopology, type IAutoMovieModel, type IAutoMovieModelPart, type IAutoMovieOpeningPanelPlacement, type IAutoMovieOpeningSweep, type IAutoMovieQuantityContributor, type IAutoMovieQuantityFinding, type IAutoMovieQuaternion, type IAutoMovieSpace, type IAutoMovieSpaceObservationStation, type IAutoMovieSpaceShell, type IAutoMovieStageSetPiece, type IAutoMovieSubjectBox, type IAutoMovieSubjectContribution, type IAutoMovieSurface, type IAutoMovieTransform, type IAutoMovieVector3, type IAutoMovieWallOpening } from "@automovie/interface";
import { describe, test } from "vitest";
import { AutoMovieEngineDrawing } from "../drawing/AutoMovieEngineDrawing";
import { AutoMovieEngineGeometry } from "../geometry/AutoMovieEngineGeometry";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { qunit } from "../internal/test/archetypes/qunit";
import { BUILT_CONNECTOR_TEST_HELIX_RADIUS } from "../internal/test/architecture/BUILT_CONNECTOR_TEST_HELIX_RADIUS";
import { BUILT_CONNECTOR_TEST_HELIX_RISE } from "../internal/test/architecture/BUILT_CONNECTOR_TEST_HELIX_RISE";
import { BUILT_CONNECTOR_TEST_HELIX_TURNS } from "../internal/test/architecture/BUILT_CONNECTOR_TEST_HELIX_TURNS";
import { BUILT_CONNECTOR_TEST_NO_ROTATION } from "../internal/test/architecture/BUILT_CONNECTOR_TEST_NO_ROTATION";
import { BUILT_SPACE_SHELL_TEST_HALL } from "../internal/test/architecture/BUILT_SPACE_SHELL_TEST_HALL";
import { BUILT_TOPOLOGY_TEST_ANNEX_TILT } from "../internal/test/architecture/BUILT_TOPOLOGY_TEST_ANNEX_TILT";
import { BUILT_TOPOLOGY_TEST_WING_YAW } from "../internal/test/architecture/BUILT_TOPOLOGY_TEST_WING_YAW";
import { builtConnectorOperationTestAlphabetical } from "../internal/test/architecture/builtConnectorOperationTestAlphabetical";
import { builtConnectorOperationTestCarAt } from "../internal/test/architecture/builtConnectorOperationTestCarAt";
import { builtConnectorOperationTestRefusalPaths } from "../internal/test/architecture/builtConnectorOperationTestRefusalPaths";
import { builtConnectorOperationTestYaw } from "../internal/test/architecture/builtConnectorOperationTestYaw";
import { builtConnectorTestLevels } from "../internal/test/architecture/builtConnectorTestLevels";
import { builtConnectorTestRefusalPaths } from "../internal/test/architecture/builtConnectorTestRefusalPaths";
import { builtConnectorTestYaw } from "../internal/test/architecture/builtConnectorTestYaw";
import { builtEnvironmentTestBuilding } from "../internal/test/architecture/builtEnvironmentTestBuilding";
import { builtEnvironmentTestCampus } from "../internal/test/architecture/builtEnvironmentTestCampus";
import { builtEnvironmentTestRefusalPaths } from "../internal/test/architecture/builtEnvironmentTestRefusalPaths";
import { builtEnvironmentTestTransform } from "../internal/test/architecture/builtEnvironmentTestTransform";
import { builtOpeningTestRefusalPaths } from "../internal/test/architecture/builtOpeningTestRefusalPaths";
import { builtPlacementTestBody } from "../internal/test/architecture/builtPlacementTestBody";
import { builtPlacementTestEnvironment } from "../internal/test/architecture/builtPlacementTestEnvironment";
import { builtPlacementTestSupport } from "../internal/test/architecture/builtPlacementTestSupport";
import { builtSpaceShellTestBoxShell } from "../internal/test/architecture/builtSpaceShellTestBoxShell";
import { builtSpaceShellTestSpaceOf } from "../internal/test/architecture/builtSpaceShellTestSpaceOf";
import { builtSpaceShellTestWork } from "../internal/test/architecture/builtSpaceShellTestWork";
import { builtTopologyTestRoll } from "../internal/test/architecture/builtTopologyTestRoll";
import { builtTopologyTestWork } from "../internal/test/architecture/builtTopologyTestWork";
import { builtTopologyTestYaw } from "../internal/test/architecture/builtTopologyTestYaw";
import { canonicalLFootprintBuilding } from "../internal/test/architecture/canonicalLFootprintBuilding";
import { BUILT_CONNECTOR_OPERATION_TEST_CAR_REST } from "../internal/test/engine/BUILT_CONNECTOR_OPERATION_TEST_CAR_REST";
import { BUILT_CONNECTOR_OPERATION_TEST_NO_ROTATION } from "../internal/test/engine/BUILT_CONNECTOR_OPERATION_TEST_NO_ROTATION";
import { BUILT_CONNECTOR_OPERATION_TEST_STOREY } from "../internal/test/engine/BUILT_CONNECTOR_OPERATION_TEST_STOREY";
import { BUILT_OPENING_TEST_NO_ROTATION } from "../internal/test/engine/BUILT_OPENING_TEST_NO_ROTATION";
import { builtConnectorOperationTestRuns } from "../internal/test/engine/builtConnectorOperationTestRuns";
import { builtOpeningTestPartition } from "../internal/test/engine/builtOpeningTestPartition";
import { canonicalBoxCell } from "../internal/test/engine/canonicalBoxCell";
import { canonicalDrawingEnvironment } from "../internal/test/engine/canonicalDrawingEnvironment";
import { canonicalDrawingView } from "../internal/test/engine/canonicalDrawingView";
import { canonicalOriginTransform } from "../internal/test/engine/canonicalOriginTransform";
import { canonicalRectangularBuilding } from "../internal/test/engine/canonicalRectangularBuilding";
import { ENVELOPE_FIXTURE_FACE_ROTATION } from "../internal/test/engine/ENVELOPE_FIXTURE_FACE_ROTATION";
import { makeProp } from "../internal/test/engine/makeProp";
import { primitivePart } from "../internal/test/engine/primitivePart";
import { sameProductData } from "../internal/test/engine/sameProductData";
import { requireGeometryValue } from "../internal/test/engine/geometry/requireGeometryValue";
import { AutoMovieEngineArchitecture } from "./AutoMovieEngineArchitecture";
import { AutoMovieEngineBuiltEnvironment } from "./AutoMovieEngineBuiltEnvironment";
import { AutoMovieEngineBuiltEnvironmentWorkflow } from "./AutoMovieEngineBuiltEnvironmentWorkflow";
import type { IAutoMovieError, IAutoMovieResult } from "@automovie/interface";

function requireMeasurement<Args extends unknown[], Value, Fallback>(
  operation: (...args: Args) => IAutoMovieResult<Value, IAutoMovieError, Fallback>,
): (...args: Args) => Value {
  return (...args) => {
    const result = operation(...args);
    assert.ok(result.success);
    return result.value;
  };
}

const builtMeasurements = {
  instanceSetPlacementBounds: requireMeasurement(AutoMovieEngineBuiltEnvironment.instanceSetPlacementBounds),
  environmentPlacementBounds: requireMeasurement(AutoMovieEngineBuiltEnvironment.environmentPlacementBounds),
  environmentPlacementOverlap: requireMeasurement(AutoMovieEngineBuiltEnvironment.environmentPlacementOverlap),
  environmentPlacementOverlapSweep: requireMeasurement(AutoMovieEngineBuiltEnvironment.environmentPlacementOverlapSweep),
  environmentSpaceContentBounds: requireMeasurement(AutoMovieEngineBuiltEnvironment.environmentSpaceContentBounds),
  environmentSupportStatus: requireMeasurement(AutoMovieEngineBuiltEnvironment.environmentSupportStatus),
  environmentSupportSweep: requireMeasurement(AutoMovieEngineBuiltEnvironment.environmentSupportSweep),
};

/** Read a fixture's admitted stage contribution before checking its contents. */
function stageBuiltEnvironment(environment: IAutoMovieBuiltEnvironment): IAutoMovieSubjectContribution {
  const result: ReturnType<typeof AutoMovieEngineBuiltEnvironmentWorkflow.lowerBuiltEnvironment> =
    AutoMovieEngineBuiltEnvironmentWorkflow.lowerBuiltEnvironment(environment);
  if (!result.success) assert.fail(JSON.stringify(result.errors));
  return result.value;
}

test("bounds compact placements with variation and incomplete rows", (): void => {
  function set(
    input: Partial<IAutoMovieInstanceSetDesign> &
      Pick<IAutoMovieInstanceSetDesign, "layout" | "count">,
  ): IAutoMovieInstanceSetDesign {
    return {
      id: "field",
      model: "field-model",
      anchor: { x: 0, y: 0, z: 0 },
      facingDeg: 0,
      seed: 11,
      variation: { scale: { min: 1, max: 1 }, palette: ["#808080"], traits: [] },
      ...input,
    };
  }

  function bounded(
    design: IAutoMovieInstanceSetDesign,
    min: IAutoMovieVector3,
    max: IAutoMovieVector3,
    prototypeBounds: {
      min: { x: number; y: number; z: number };
      max: { x: number; y: number; z: number };
    } = {
      min: { x: 0, y: 0, z: 0 },
      max: { x: 0, y: 0, z: 0 },
    },
  ): boolean {
    const measured: IAutoMovieSubjectBox =
      builtMeasurements.instanceSetPlacementBounds(
        design,
        prototypeBounds,
      );
    return vclose(measured.min, min) && vclose(measured.max, max);
  }

  assert.deepEqual(
    namedFacts([
      [
        "fullGrid",
        (): boolean =>
          bounded(
            set({
              count: 6,
              layout: {
                kind: "grid",
                rows: 2,
                columns: 3,
                spacing: { x: 2, z: 2 },
              },
            }),
            { x: -2, y: 0, z: 0 },
            { x: 2, y: 0, z: 2 },
          ),
      ],
      [
        "anchoredAndPartlyFilled",
        (): boolean =>
          bounded(
            set({
              count: 2,
              anchor: { x: 10, y: 3, z: -4 },
              layout: {
                kind: "grid",
                rows: 1,
                columns: 4,
                spacing: { x: 2, z: 2 },
              },
            }),
            { x: 7, y: 3, z: -4 },
            { x: 9, y: 3, z: -4 },
          ),
      ],
    ]),
    { fullGrid: true, anchoredAndPartlyFilled: true },
    "a grid spans the rectangle its rows and columns lay out",
  );

  const shortRow: IAutoMovieInstanceSetDesign = set({
    count: 4,
    facingDeg: 45,
    layout: { kind: "grid", rows: 2, columns: 3, spacing: { x: 2, z: 2 } },
  });
  const filled: IAutoMovieInstanceSetDesign = set({
    count: 6,
    facingDeg: 45,
    layout: { kind: "grid", rows: 2, columns: 3, spacing: { x: 2, z: 2 } },
  });
  assert.deepEqual(
    namedFacts([
      [
        "shortRow",
        (): boolean =>
          bounded(
            shortRow,
            { x: -Math.SQRT2, y: 0, z: -Math.SQRT2 },
            { x: Math.SQRT2, y: 0, z: 2 * Math.SQRT2 },
          ),
      ],
      [
        "filledRow",
        (): boolean =>
          bounded(
            filled,
            { x: -Math.SQRT2, y: 0, z: -Math.SQRT2 },
            { x: 2 * Math.SQRT2, y: 0, z: 2 * Math.SQRT2 },
          ),
      ],
    ]),
    { shortRow: true, filledRow: true },
    "a short last row is not measured as a full one",
  );

  assert.deepEqual(
    namedFacts([
      [
        "threeLayers",
        (): boolean =>
          bounded(
            set({
              count: 12,
              layout: {
                kind: "lattice",
                rows: 2,
                columns: 2,
                layers: 3,
                spacing: { x: 1, y: 0.5, z: 1 },
              },
            }),
            { x: -0.5, y: 0, z: 0 },
            { x: 0.5, y: 1, z: 1 },
          ),
      ],
      [
        "onePartialLayer",
        (): boolean =>
          bounded(
            set({
              count: 3,
              layout: {
                kind: "lattice",
                rows: 2,
                columns: 2,
                layers: 2,
                spacing: { x: 2, y: 4, z: 2 },
              },
            }),
            { x: -1, y: 0, z: 0 },
            { x: 1, y: 0, z: 2 },
          ),
      ],
    ]),
    { threeLayers: true, onePartialLayer: true },
    "a lattice rises by its used layers and no further",
  );

  assert.deepEqual(
    bounded(
      set({
        count: 4,
        anchor: { x: 1, y: 1, z: 1 },
        layout: {
          kind: "explicit",
          transforms: [
            { x: 0, y: 0, z: 0 },
            { x: 3, y: 0, z: 0 },
            { x: 0, y: 2, z: 0 },
            { x: 0, y: 0, z: 5 },
            { x: 100, y: 100, z: 100 },
          ].map(
            (
              translation: { x: number; y: number; z: number },
              index: number,
            ): {
              id: string;
              translation: { x: number; y: number; z: number };
              rotation: { x: number; y: number; z: number; w: number };
              scale: { x: number; y: number; z: number };
            } => ({
              id: `slot-${index}`,
              translation,
              rotation: { x: 0, y: 0, z: 0, w: 1 },
              scale: { x: 1, y: 1, z: 1 },
            }),
          ),
        },
      }),
      { x: 0, y: 1, z: 0.5 },
      { x: 5, y: 5, z: 6.5 },
      {
        min: { x: -1, y: 0, z: -0.5 },
        max: { x: 1, y: 2, z: 0.5 },
      },
    ),
    true,
    "an explicit block measures the slots its count claims",
  );

  assert.deepEqual(
    bounded(
      set({
        count: 40,
        anchor: { x: 4, y: 1, z: -2 },
        facingDeg: 90,
        layout: { kind: "scatter", radius: 3 },
      }),
      { x: 1, y: 1, z: -5 },
      { x: 7, y: 1, z: 1 },
    ),
    true,
    "a scatter is the disk the author declared, and a heading cannot turn it",
  );

  const oneRotated: IAutoMovieInstanceSetDesign = set({
    count: 1,
    anchor: { x: 10, y: 2, z: -3 },
    facingDeg: 90,
    layout: { kind: "grid", rows: 1, columns: 1, spacing: { x: 1, z: 1 } },
  });
  assert.deepEqual(
    bounded(
      oneRotated,
      { x: 8, y: 2, z: -4 },
      { x: 12, y: 6, z: -2 },
      {
        min: { x: -1, y: 0, z: -2 },
        max: { x: 1, y: 4, z: 2 },
      },
    ),
    true,
    "a single slot carries its whole prototype box through the heading",
  );

  assert.deepEqual(
    bounded(
      set({
        count: 1,
        variation: {
          scale: { min: 0.5, max: 2 },
          palette: ["#808080"],
          traits: [],
        },
        layout: {
          kind: "grid",
          rows: 1,
          columns: 1,
          spacing: { x: 1, z: 1 },
        },
      }),
      { x: 0.5, y: -2, z: 0 },
      { x: 4, y: 2, z: 0 },
      {
        min: { x: 1, y: -1, z: 0 },
        max: { x: 2, y: 1, z: 0 },
      },
    ),
    true,
    "a uniform scale range includes both ends for an off-origin local box",
  );

  assert.deepEqual(
    bounded(
      set({
        count: 1,
        variation: {
          scale: { min: 1, max: 1 },
          scale3: {
            min: { x: 2, y: 3, z: 1 },
            max: { x: 2, y: 3, z: 1 },
          },
          rotationDeg: {
            x: { min: 0, max: 0 },
            y: { min: 0, max: 0 },
            z: { min: 90, max: 90 },
          },
          palette: ["#808080"],
          traits: [],
        },
        layout: {
          kind: "grid",
          rows: 1,
          columns: 1,
          spacing: { x: 1, z: 1 },
        },
      }),
      { x: -3, y: 0, z: 0 },
      { x: 0, y: 4, z: 0 },
      {
        min: { x: 0, y: 0, z: 0 },
        max: { x: 2, y: 1, z: 0 },
      },
    ),
    true,
    "a fixed local rotation and non-uniform scale remain exact",
  );

  const varyingRotation: IAutoMovieInstanceSetDesign = set({
    count: 1,
    variation: {
      scale: { min: 1, max: 1 },
      rotationDeg: {
        x: { min: -15, max: 15 },
        y: { min: 0, max: 0 },
        z: { min: 0, max: 0 },
      },
      palette: ["#808080"],
      traits: [],
    },
    layout: { kind: "grid", rows: 1, columns: 1, spacing: { x: 1, z: 1 } },
  });
  const radius: number = Math.sqrt(14);
  assert.deepEqual(
    {
      bounded: bounded(
        varyingRotation,
        { x: -radius, y: -radius, z: -radius },
        { x: radius, y: radius, z: radius },
        {
          min: { x: -1, y: -2, z: -3 },
          max: { x: 1, y: 2, z: 3 },
        },
      ),
      repeat: ((): boolean => {
        const first: IAutoMovieSubjectBox =
          builtMeasurements.instanceSetPlacementBounds(
            varyingRotation,
            {
              min: { x: -1, y: -2, z: -3 },
              max: { x: 1, y: 2, z: 3 },
            },
          );
        const second: IAutoMovieSubjectBox =
          builtMeasurements.instanceSetPlacementBounds(
            varyingRotation,
            {
              min: { x: -1, y: -2, z: -3 },
              max: { x: 1, y: 2, z: 3 },
            },
          );
        return vclose(first.min, second.min) && vclose(first.max, second.max);
      })(),
    },
    { bounded: true, repeat: true },
    "a varying rotation uses a deterministic conservative sphere",
  );

  const alongRoute = AutoMovieEngineBuiltEnvironment.instanceSetPlacementBounds(
    set({
      count: 5,
      layout: {
        kind: "along-route",
        route: "market-lane",
        lateralJitter: 0.4,
      },
    }),
    { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } },
  );
  assert.ok(!alongRoute.success, "a route-following set is refused, because a building cannot resolve a route");
  assert.equal(alongRoute.value, null);
  assert.ok(alongRoute.errors.some((finding) =>
    finding.path === "$input.set.layout.kind" && finding.expected.includes('along world route "market-lane"')
  ));

  const emptySet = AutoMovieEngineBuiltEnvironment.instanceSetPlacementBounds(
    set({
      count: 0,
      layout: {
        kind: "grid",
        rows: 1,
        columns: 1,
        spacing: { x: 1, z: 1 },
      },
    }),
    { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } },
  );
  assert.ok(!emptySet.success, "an empty population has no placement bound");
  assert.equal(emptySet.value, null);
  assert.ok(emptySet.errors.some((finding) =>
    finding.path === "$input.set.count" && finding.expected.includes("population slot count must be an integer > 0")
  ));

  const missingSlot = AutoMovieEngineBuiltEnvironment.instanceSetPlacementBounds(
    set({
      count: 2,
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
    { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } },
  );
  assert.ok(!missingSlot.success, "an incomplete explicit population has no placement bound");
  assert.equal(missingSlot.value, null);
  assert.ok(missingSlot.errors.some((finding) =>
    finding.path === "$input.set.layout.transforms" && finding.expected.includes("one transform per slot")
  ));
});

describe("AutoMovieEngineBuiltEnvironment.environmentBuildingCensus", (): void => {
  /**
   * The rectangular hall with a room above it, a named zone, and a stair.
   *
   * `loft` states a volume and enters the room population; `west-wing` states
   * none and does not. The stair lands in both real spaces and is named once.
   */
  function furnished(): IAutoMovieBuiltEnvironment {
    const record: IAutoMovieBuiltEnvironment = canonicalRectangularBuilding();
    return {
      ...record,
      spaces: [
        ...record.spaces,
        {
          id: "loft",
          kind: "room",
          parent: "hall",
          cells: [
            canonicalBoxCell("loft-cell", { x: 0, y: 3, z: 0 }, { x: 4, y: 5, z: 6 }),
          ],
        },
        { id: "west-wing", kind: "zone", parent: "hall", cells: [] },
      ],
      connectors: [
        {
          id: "stair-1",
          kind: "stair",
          from: "hall",
          to: "loft",
          bidirectional: true,
          route: [
            { x: 3.5, y: 0, z: 5.5 },
            { x: 3.5, y: 3, z: 5.5 },
          ],
          width: 1,
          clearHeight: 2,
          elements: [],
        },
      ],
    };
  }

  /** Two independent units, each with exactly one exposed separation. */
  function twoUnits(): IAutoMovieBuiltEnvironment {
    return {
      version: 1,
      id: "pair",
      units: "meter",
      buildings: [
        { id: "west", element: "west-root", space: "west-hall" },
        { id: "east", element: "east-root", space: "east-hall" },
      ],
      models: [],
      modelReferences: [],
      elements: [
        {
          id: "west-root",
          kind: "building",
          parent: null,
          transform: canonicalOriginTransform(),
          model: null,
          space: "west-hall",
        },
        {
          id: "east-root",
          kind: "building",
          parent: null,
          transform: canonicalOriginTransform(),
          model: null,
          space: "east-hall",
        },
      ],
      spaces: [
        {
          id: "west-hall",
          kind: "room",
          parent: null,
          cells: [
            canonicalBoxCell("west-cell", { x: 0, y: 0, z: 0 }, { x: 4, y: 3, z: 6 }),
          ],
        },
        {
          id: "east-hall",
          kind: "room",
          parent: null,
          cells: [
            canonicalBoxCell("east-cell", { x: 10, y: 0, z: 0 }, { x: 14, y: 3, z: 6 }),
          ],
        },
      ],
      boundaries: [
        {
          id: "west-wall",
          kind: "wall",
          spaces: ["west-hall"],
          elements: [],
          face: {
            origin: { x: 0, y: 0, z: 6 },
            rotation: ENVELOPE_FIXTURE_FACE_ROTATION.keepZ,
            outline: [
              { x: 0, y: 0 },
              { x: 4, y: 0 },
              { x: 4, y: 3 },
              { x: 0, y: 3 },
            ],
            thickness: 0.2,
          },
        },
        {
          id: "east-wall",
          kind: "wall",
          spaces: ["east-hall"],
          elements: [],
          face: {
            origin: { x: 10, y: 0, z: 6 },
            rotation: ENVELOPE_FIXTURE_FACE_ROTATION.keepZ,
            outline: [
              { x: 0, y: 0 },
              { x: 4, y: 0 },
              { x: 4, y: 3 },
              { x: 0, y: 3 },
            ],
            thickness: 0.2,
          },
        },
      ],
      openings: [],
      connectors: [],
      surfaces: [],
      walkable: [],
    };
  }

  /**
   * Census one building's facades, roof, underside, corners, entrances,
   * volumetric spaces and connector identities.
   *
   * Scenarios:
   *
   * 1. The rectangular hall reports its four facades, its roof, its ground slab, its
   *    four corners and the one opening cut through its envelope.
   * 2. Its space list carries the bounded hall and loft, and leaves out the named
   *    zone that bounds nothing.
   * 3. A connector landing in either of those spaces is named once.
   * 4. Two building units each answer for their own envelope only, in building-id
   *    order, and neither claims the other's face.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls builtEnvironmentBuildingCensus and compares projected building/face/corner/entrance/space/connector ids in declared expected order. Missing envelope members, including an extent-free zone as a volumetric room, duplicate stair membership or cross-unit face ownership would change the observed rows.
   * @evidence contracts/development/testing.md#independent-expectations The rectangular fixture declares four walls, one roof/slab/opening and two volumetric spaces; a named extent-free zone contributes no room, and two independent units determine separate code-unit-ordered rows without copying the census output.
   * @evidence contracts/development/common.md#meaningful-documentation The hall census names its faces, corners, opening and bounded spaces. A shared connector appears once, and two building units retain separate envelope ownership in ID order.
   */
  test("census one building's facades, roof, underside, corners, entrances, volumetric spaces and connector identities", (): void => {
    const census: IAutoMovieBuildingObservationCensus[] =
      AutoMovieEngineBuiltEnvironment.environmentBuildingCensus(furnished());

    assert.deepEqual(census.map(
        (
          unit: IAutoMovieBuildingObservationCensus,
        ): {
          building: string;
          facades: string[];
          roofs: string[];
          undersides: string[];
          corners: string[];
          entrances: string[];
          spaces: string[];
          connectors: string[];
        } => ({
          building: unit.building,
          facades: unit.facades.map(
            (face: IAutoMovieBuiltEnvelopeFace): string => face.boundary,
          ),
          roofs: unit.roofs.map(
            (face: IAutoMovieBuiltEnvelopeFace): string => face.boundary,
          ),
          undersides: unit.undersides.map(
            (face: IAutoMovieBuiltEnvelopeFace): string => face.boundary,
          ),
          corners: unit.corners.map(
            (corner: IAutoMovieBuiltEnvelopeCorner): string => corner.id,
          ),
          entrances: unit.entrances,
          spaces: unit.spaces,
          connectors: unit.connectors,
        }),
      ), [
        {
          building: "house",
          facades: ["wall-east", "wall-north", "wall-south", "wall-west"],
          roofs: ["roof-top"],
          undersides: ["floor-slab"],
          corners: [
            "wall-east+wall-north",
            "wall-east+wall-south",
            "wall-north+wall-west",
            "wall-south+wall-west",
          ],
          entrances: ["door-main"],
          spaces: ["hall", "loft"],
          connectors: ["stair-1"],
        },
      ], "one unit answers for its own envelope, corners, entrances and rooms");

    assert.deepEqual(AutoMovieEngineBuiltEnvironment.environmentBuildingCensus(twoUnits()).map(
        (unit: IAutoMovieBuildingObservationCensus): (string | string[])[] => [
          unit.building,
          unit.facades.map(
            (face: IAutoMovieBuiltEnvelopeFace): string => face.boundary,
          ),
          unit.spaces,
        ],
      ), [
        ["east", ["east-wall"], ["east-hall"]],
        ["west", ["west-wall"], ["west-hall"]],
      ], "two units answer separately, in building-id order");
  });
});

describe("AutoMovieEngineBuiltEnvironment connectors", (): void => {
  /**
   * Validate connector geometry, measure routes and interpolate declared sections while preserving scalar-record lowering.
   *
   * Scenarios:
   * 1. A graph holding a spiral stair, a varying-section corridor, a ramp, a straight flight, an escalator, and a moving walk validates as a whole.
   * 2. The spiral's authored facings change by quarter turns and return after four stations, while plan coordinates repeat and Y rises; every facing is a unit quaternion within the existing tolerance.
   * 3. Route metrics match hand arithmetic within the existing tolerance: a 4 m plan run climbing 3 m is 5 m long at `atan2(3, 4)`, and the equally spaced corridor's middle station is at 0.5.
   * 4. The queried constant section values agree; varying-section queries interpolate and match the selected stations within the existing tolerance.
   * 5. A connector with no orientation answers `null` facings rather than inventing a heading from the route.
   * 6. Both queries refuse an unknown connector; section queries refuse invalid fractions and absent sections, while geometry refuses empty or stationary routes.
   * 7. Twenty-three malformed connectors are each refused at their own path, including both spellings at once and neither spelling.
   * 8. Lowering the scalar-section record retains the existing staged node-id list.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateBuiltEnvironment, builtConnectorGeometry, builtConnectorSectionAt and lowerBuiltEnvironment, inspecting route metrics, selected station positions/facings, section dimensions, refusal paths and the staged scalar-section node id. Incorrect route length, lost authored orientation, wrong interpolation or silently admitted conflicting section spellings contradict these observations.
   * @evidence contracts/development/testing.md#independent-expectations A local 3-4-5 flight fixes rise/run/length/slope, and literal corridor widths 3/1.5/3 with heights 2.6/2.2/2.6 give quarter width 2.25 and height 2.4 under the original predicates. Helix coordinate equations supply position expectations; expected quarter-turn quaternions share the fixture yaw helper, so they are not an independent quaternion-construction oracle. The equally spaced corridor's 0.5 station does not distinguish arc-length from index parametrization.
   * @evidence contracts/development/common.md#meaningful-documentation Straight, turning and rising connectors exercise route geometry, section interpolation and orientation defaults. Unknown queries and malformed connectors refuse, while scalar sections keep the expected staged nodes.
   */
  test("validate connector geometry, measure routes and interpolate declared sections while preserving scalar-record lowering", (): void => {
    const source: IAutoMovieBuiltEnvironment = builtConnectorTestLevels();
    assert.deepEqual(AutoMovieEngineArchitecture.validateBuiltEnvironment({ environment: source }).success, true, "a graph of six connector families validates");

    const spiral: IAutoMovieConnectorGeometry = AutoMovieEngineBuiltEnvironment.connectorGeometry(
      source,
      "spiral",
    );
    assert.ok(((): boolean => {
        const first: IAutoMovieConnectorStation = spiral.stations[0]!;
        const quarter: IAutoMovieConnectorStation = spiral.stations[1]!;
        const full: IAutoMovieConnectorStation = spiral.stations[4]!;
        return (
          // Plan coordinates repeat after four quarter turns; Y still distinguishes these stations.
          nclose(first.position.x, full.position.x) &&
          nclose(first.position.z, full.position.z) &&
          nclose(full.position.y, BUILT_CONNECTOR_TEST_HELIX_TURNS * BUILT_CONNECTOR_TEST_HELIX_RISE) &&
          // Consecutive facings differ and remain unit rotations.
          spiral.stations.every((station: IAutoMovieConnectorStation): boolean =>
            qunit(station.rotation!),
          ) &&
          spiral.stations
            .slice(1)
            .every(
              (station: IAutoMovieConnectorStation, index: number): boolean =>
                !qclose(station.rotation!, spiral.stations[index]!.rotation!),
            ) &&
          qclose(first.rotation!, BUILT_CONNECTOR_TEST_NO_ROTATION) &&
          qclose(quarter.rotation!, builtConnectorTestYaw(Math.PI / 2)) &&
          // A whole turn comes back to where it started, one storey higher.
          qclose(full.rotation!, first.rotation!)
        );
      })(), "a spiral stair's treads are told apart by facing alone");

    const flight: IAutoMovieConnectorGeometry = AutoMovieEngineBuiltEnvironment.connectorGeometry(
      source,
      "flight",
    );
    assert.deepEqual(namedFacts([
        ["rise", (): boolean => nclose(flight.rise, 3)],
        ["run", (): boolean => nclose(flight.run, 4)],
        ["length", (): boolean => nclose(flight.length, 5)],
        ["slope", (): boolean => nclose(flight.slope, Math.atan2(3, 4))],
        ["firstStation", (): boolean => nclose(flight.stations[0]!.at, 0)],
        ["lastStation", (): boolean => nclose(flight.stations[1]!.at, 1)],
      ]), {
        rise: true,
        run: true,
        length: true,
        slope: true,
        firstStation: true,
        lastStation: true,
      }, "route metrics are the route's own arithmetic");
    assert.ok(((): boolean => {
        const corridor: IAutoMovieConnectorGeometry = AutoMovieEngineBuiltEnvironment.connectorGeometry(
          source,
          "corridor",
        );
        return (
          nclose(corridor.stations[1]!.at, 0.5) &&
          nclose(corridor.length, 16) &&
          nclose(corridor.rise, 0) &&
          nclose(corridor.slope, 0)
        );
      })(), "station parameters are arc length, not index");
    assert.deepEqual(AutoMovieEngineBuiltEnvironment.connectorGeometry(source, "corridor").stations.map(
        (station: IAutoMovieConnectorStation): IAutoMovieQuaternion | null =>
          station.rotation,
      ), [null, null, null], "a connector that declared no facing answers with none");
    assert.ok(vclose(spiral.stations[1]!.position, {
        x: BUILT_CONNECTOR_TEST_HELIX_RADIUS * Math.cos(Math.PI / 2),
        y: BUILT_CONNECTOR_TEST_HELIX_RISE,
        z: BUILT_CONNECTOR_TEST_HELIX_RADIUS,
      }), "the helix route is a real helix rather than a stack of points");

    assert.ok(((): boolean => {
        const start: IAutoMovieConnectorSectionAt = AutoMovieEngineBuiltEnvironment.connectorSectionAt(
          source,
          "flight",
          0,
        );
        const middle: IAutoMovieConnectorSectionAt = AutoMovieEngineBuiltEnvironment.connectorSectionAt(
          source,
          "flight",
          0.5,
        );
        const end: IAutoMovieConnectorSectionAt = AutoMovieEngineBuiltEnvironment.connectorSectionAt(
          source,
          "flight",
          1,
        );
        return (
          nclose(start.width, 1.4) &&
          nclose(middle.width, 1.4) &&
          nclose(end.width, 1.4) &&
          nclose(middle.clearHeight, 2.2)
        );
      })(), "a constant section answers the same pair everywhere");
    assert.ok(((): boolean => {
        const start: IAutoMovieConnectorSectionAt = AutoMovieEngineBuiltEnvironment.connectorSectionAt(
          source,
          "corridor",
          0,
        );
        const quarter: IAutoMovieConnectorSectionAt = AutoMovieEngineBuiltEnvironment.connectorSectionAt(
          source,
          "corridor",
          0.25,
        );
        const waist: IAutoMovieConnectorSectionAt = AutoMovieEngineBuiltEnvironment.connectorSectionAt(
          source,
          "corridor",
          0.5,
        );
        const end: IAutoMovieConnectorSectionAt = AutoMovieEngineBuiltEnvironment.connectorSectionAt(
          source,
          "corridor",
          1,
        );
        return (
          nclose(start.width, 3) &&
          nclose(quarter.width, 2.25) &&
          nclose(quarter.clearHeight, 2.4) &&
          nclose(waist.width, 1.5) &&
          nclose(end.width, 3) &&
          nclose(end.clearHeight, 2.6)
        );
      })(), "a varying section interpolates between its own stations");

    assert.ok(throwsError((): IAutoMovieConnectorGeometry =>
        AutoMovieEngineBuiltEnvironment.connectorGeometry(source, "missing"),
      ), "an unknown connector refuses geometry");
    assert.ok(throwsError((): IAutoMovieConnectorSectionAt =>
        AutoMovieEngineBuiltEnvironment.connectorSectionAt(source, "missing", 0),
      ), "an unknown connector refuses a section");
    assert.ok(throwsError((): IAutoMovieConnectorSectionAt =>
        AutoMovieEngineBuiltEnvironment.connectorSectionAt(source, "flight", 1.5),
      ), "a parameter outside the route is refused");
    assert.ok(throwsError((): void => {
        const value: IAutoMovieBuiltEnvironment = builtConnectorTestLevels();
        value.connectors[0]!.route = [];
        AutoMovieEngineBuiltEnvironment.connectorGeometry(value, "spiral");
      }), "an empty route has nothing to measure");
    assert.ok(throwsError((): void => {
        const value: IAutoMovieBuiltEnvironment = builtConnectorTestLevels();
        value.connectors[0]!.route = [
          { x: 1, y: 1, z: 1 },
          { x: 1, y: 1, z: 1 },
        ];
        AutoMovieEngineBuiltEnvironment.connectorGeometry(value, "spiral");
      }), "a route that never moves has nothing to measure");
    assert.ok(throwsError((): void => {
        const value: IAutoMovieBuiltEnvironment = builtConnectorTestLevels();
        delete value.connectors[3]!.width;
        delete value.connectors[3]!.clearHeight;
        AutoMovieEngineBuiltEnvironment.connectorSectionAt(value, "flight", 0);
      }), "a connector with no section at all is refused");
    {
        const malformed: Array<
          readonly [string, (value: IAutoMovieBuiltEnvironment) => void, string]
        > = [
          [
            "both section spellings at once",
            (value: IAutoMovieBuiltEnvironment): IAutoMovieConnectorSection[] =>
              (value.connectors[3]!.sections = [
                { at: 0, width: 1, clearHeight: 2 },
                { at: 1, width: 1, clearHeight: 2 },
              ]),
            "$input.connectors[3].sections",
          ],
          [
            "neither section spelling",
            (value: IAutoMovieBuiltEnvironment): void => {
              delete value.connectors[3]!.width;
              delete value.connectors[3]!.clearHeight;
            },
            "$input.connectors[3].width",
          ],
          [
            "a constant width with no clear height",
            (value: IAutoMovieBuiltEnvironment): boolean =>
              delete value.connectors[3]!.clearHeight,
            "$input.connectors[3].clearHeight",
          ],
          [
            "a constant clear height with no width",
            (value: IAutoMovieBuiltEnvironment): boolean =>
              delete value.connectors[3]!.width,
            "$input.connectors[3].width",
          ],
          [
            "a one-station varying section",
            (value: IAutoMovieBuiltEnvironment): IAutoMovieConnectorSection[] =>
              (value.connectors[1]!.sections = [{ at: 0, width: 1, clearHeight: 2 }]),
            "$input.connectors[1].sections",
          ],
          [
            "a varying section that does not begin at 0",
            (value: IAutoMovieBuiltEnvironment): number =>
              (value.connectors[1]!.sections![0]!.at = 0.1),
            "$input.connectors[1].sections[0].at",
          ],
          [
            "a varying section that does not end at 1",
            (value: IAutoMovieBuiltEnvironment): number =>
              (value.connectors[1]!.sections![2]!.at = 0.9),
            "$input.connectors[1].sections[2].at",
          ],
          [
            "a varying section that does not advance",
            (value: IAutoMovieBuiltEnvironment): number =>
              (value.connectors[1]!.sections![1]!.at = 0),
            "$input.connectors[1].sections[1].at",
          ],
          [
            "a zero section width",
            (value: IAutoMovieBuiltEnvironment): number =>
              (value.connectors[1]!.sections![1]!.width = 0),
            "$input.connectors[1].sections[1].width",
          ],
          [
            "a zero section clear height",
            (value: IAutoMovieBuiltEnvironment): number =>
              (value.connectors[1]!.sections![1]!.clearHeight = 0),
            "$input.connectors[1].sections[1].clearHeight",
          ],
          [
            "one facing too few",
            (value: IAutoMovieBuiltEnvironment): IAutoMovieQuaternion | undefined =>
              value.connectors[0]!.orientations!.pop(),
            "$input.connectors[0].orientations",
          ],
          [
            "a facing that is not a unit quaternion",
            (value: IAutoMovieBuiltEnvironment): IAutoMovieQuaternion =>
              (value.connectors[0]!.orientations![2] = {
                x: 0,
                y: 0,
                z: 0,
                w: 0.5,
              }),
            "$input.connectors[0].orientations[2]",
          ],
          [
            "a repeated route station",
            (
              value: IAutoMovieBuiltEnvironment,
            ): IAutoMovieBuiltEnvironment["connectors"][number]["route"][number] =>
              (value.connectors[3]!.route[1] = { ...value.connectors[3]!.route[0]! }),
            "$input.connectors[3].route[1]",
          ],
          [
            "a slope outside the quarter turn",
            (value: IAutoMovieBuiltEnvironment): number =>
              (value.connectors[2]!.slope = 2),
            "$input.connectors[2].slope",
          ],
          [
            "a slope the route contradicts",
            (value: IAutoMovieBuiltEnvironment): number =>
              (value.connectors[2]!.slope = Math.PI / 6),
            "$input.connectors[2].slope",
          ],
          [
            "no steps at all",
            (value: IAutoMovieBuiltEnvironment): number =>
              (value.connectors[3]!.steps!.count = 0),
            "$input.connectors[3].steps.count",
          ],
          [
            "a zero step rise",
            (value: IAutoMovieBuiltEnvironment): number =>
              (value.connectors[3]!.steps!.rise = 0),
            "$input.connectors[3].steps.rise",
          ],
          [
            "a zero step going",
            (value: IAutoMovieBuiltEnvironment): number =>
              (value.connectors[3]!.steps!.run = 0),
            "$input.connectors[3].steps.run",
          ],
          [
            "steps that do not climb their own route",
            (value: IAutoMovieBuiltEnvironment): number =>
              (value.connectors[3]!.steps!.rise = 0.25),
            "$input.connectors[3].steps.rise",
          ],
          [
            "steps that do not run their own route",
            (value: IAutoMovieBuiltEnvironment): number =>
              (value.connectors[3]!.steps!.run = 0.35),
            "$input.connectors[3].steps.run",
          ],
        ];
        malformed.forEach(
          ([name, mutate, path]: readonly [
            string,
            (value: IAutoMovieBuiltEnvironment) => void,
            string,
          ]): void =>
            assert.deepEqual(builtConnectorTestRefusalPaths(mutate).includes(path), true, `${name} is refused at ${path}`),
        );
    }
    assert.deepEqual(builtConnectorTestRefusalPaths((): void => {}), [], "the untouched level graph produces no violation path at all");

    assert.deepEqual(stageBuiltEnvironment(source).set?.map(
        (piece: IAutoMovieStageSetPiece): string => piece.node,
      ), ["levels/stair-flight"], "the scalar-section record lowers to the same staged set as before");
  });
});

describe("AutoMovieEngineBuiltEnvironment connector operation", (): void => {
  /**
   * Place moving connector carriages at named states and query directional
   * adjacency across endpoints and landings.
   *
   * Scenarios:
   *
   * 1. A work holding a lift with a car, a counterweight and a mid landing, a
   *    powered escalator, a one-way chute, a revolving gate, and a static stair
   *    validates whole.
   * 2. A landing is placed on the run's own route by arc length, on both an even
   *    two-point route and an uneven three-point one; a run with no landing
   *    answers with none.
   * 3. Carriage placement answers where each car stands at the record's own state
   *    and at any other named one, and hands back the space that state serves —
   *    `null` for the counterweight, which stands at no floor in any state. A
   *    revolving gate's wing turns on the same record without travelling at all.
   * 4. Lowering stages the car at the current state: standing the record at the top
   *    floor moves the staged node, and stripping the operation puts it back at
   *    its rest pose, so a static connector lowers as it always did.
   * 5. Adjacency reaches every stop of a two-way run and only the stops ahead of a
   *    one-way one, and the connector query answers for a landing that is neither
   *    endpoint.
   * 6. A run without an operation has no carriage; the carriage query refuses an
   *    unknown connector, an explicitly unknown state and a missing carriage
   *    element.
   * 7. A state that names no value for a carriage leaves it at rest and serving
   *    nothing, and a current state that does not resolve serves nothing either.
   * 8. Thirty-one malformed runs are each refused at their own path, including a car
   *    that does not stand in the floor it claims, a reverse drive on a one-way
   *    run — which the two-way lift's own reverse state is the twin of — an
   *    element two members try to drive at once, and a state the scene could not
   *    stage even though the record's current one can.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls connector geometry/carriage queries, lowering, adjacency, connector membership and building validation. Observed landing positions, selected carriage heights/serves fields, gate position/rotation, staged car Y and reachable-space lists distinguish current versus named state, one-way order and rest fallback; the existing refusal helper checks its 31 authored paths.
   * @evidence contracts/development/testing.md#independent-expectations Literal STOREY/CAR_REST additions and the chute's 2 m/4 m segments place its halfway landing at Y=STOREY rather than the middle route station. Authored serves fields and stop order determine exact id lists; nclose/vclose/qclose retain their existing limits. The gate expectation is yaw(PI/3), sharing the fixture yaw constructor rather than independently validating that constructor, and lowering observes the selected car Y rather than its full contribution.
   * @evidence contracts/development/common.md#meaningful-documentation Even and uneven routes place stops by arc length. Named carriage states drive placement and lowering, one-way and two-way runs differ in adjacency, and invalid or unresolved operations report their own cases.
   */
  test("place moving connector carriages at named states and query directional adjacency across endpoints and landings", (): void => {
    const source: IAutoMovieBuiltEnvironment = builtConnectorOperationTestRuns();
    assert.deepEqual(AutoMovieEngineArchitecture.validateBuiltEnvironment({
        environment: source,
      }).success, true, "a work of three moving runs and one static one validates");

    const lift: IAutoMovieConnectorGeometry =
      AutoMovieEngineBuiltEnvironment.connectorGeometry(source, "lift");
    assert.deepEqual(namedFacts([
        ["count", (): boolean => lift.landings.length === 1],
        ["space", (): boolean => lift.landings[0]!.space === "level-1"],
        ["at", (): boolean => nclose(lift.landings[0]!.at, 0.5)],
        [
          "position",
          (): boolean =>
            vclose(lift.landings[0]!.position, { x: 0, y: BUILT_CONNECTOR_OPERATION_TEST_STOREY, z: 0 }),
        ],
      ]), { count: true, space: true, at: true, position: true }, "a landing sits on the run's own route by arc length");
    assert.ok(((): boolean => {
        const chute: IAutoMovieConnectorGeometry =
          AutoMovieEngineBuiltEnvironment.connectorGeometry(source, "chute");
        // Segments of 2 m and 4 m: half the length falls a quarter of the way
        // along the second one, which an index-based reading would miss by a
        // metre.
        return (
          chute.landings.length === 1 &&
          vclose(chute.landings[0]!.position, { x: -6, y: BUILT_CONNECTOR_OPERATION_TEST_STOREY, z: 0 })
        );
      })(), "an uneven route places its landing by length, not by station index");
    assert.deepEqual(AutoMovieEngineBuiltEnvironment.connectorGeometry(source, "stair").landings, [], "a run with no landing answers with none");
    assert.ok(((): boolean => {
        const value: IAutoMovieBuiltEnvironment = builtConnectorOperationTestRuns();
        value.connectors[0]!.route = [
          { x: 0, y: 0, z: 0 },
          { x: 0, y: 0, z: 0 },
          { x: 0, y: 2 * BUILT_CONNECTOR_OPERATION_TEST_STOREY, z: 0 },
        ];
        value.connectors[0]!.landings![0]!.at = 0;
        const stalled: IAutoMovieConnectorGeometry =
          AutoMovieEngineBuiltEnvironment.connectorGeometry(value, "lift");
        return vclose(stalled.landings[0]!.position, { x: 0, y: 0, z: 0 });
      })(), "a landing on a route that stalls is placed at the stall rather than by a division by zero");

    assert.deepEqual(namedFacts([
        ["carRest", (): boolean => nclose(builtConnectorOperationTestCarAt(source, "car"), BUILT_CONNECTOR_OPERATION_TEST_CAR_REST)],
        [
          "carLevel1",
          (): boolean =>
            nclose(builtConnectorOperationTestCarAt(source, "car", "at-level-1"), BUILT_CONNECTOR_OPERATION_TEST_CAR_REST + BUILT_CONNECTOR_OPERATION_TEST_STOREY),
        ],
        [
          "carLevel2",
          (): boolean =>
            nclose(builtConnectorOperationTestCarAt(source, "car", "at-level-2"), BUILT_CONNECTOR_OPERATION_TEST_CAR_REST + 2 * BUILT_CONNECTOR_OPERATION_TEST_STOREY),
        ],
        [
          "counterweightRest",
          (): boolean =>
            nclose(builtConnectorOperationTestCarAt(source, "counterweight"), BUILT_CONNECTOR_OPERATION_TEST_CAR_REST + 2 * BUILT_CONNECTOR_OPERATION_TEST_STOREY),
        ],
        [
          "counterweightLevel2",
          (): boolean =>
            nclose(builtConnectorOperationTestCarAt(source, "counterweight", "at-level-2"), BUILT_CONNECTOR_OPERATION_TEST_CAR_REST),
        ],
      ]), {
        carRest: true,
        carLevel1: true,
        carLevel2: true,
        counterweightRest: true,
        counterweightLevel2: true,
      }, "each car stands where its own state puts it");
    assert.deepEqual(AutoMovieEngineBuiltEnvironment.connectorCarriagePlacements(
        source,
        "lift",
        "at-level-1",
      ).map(
        (placement: IAutoMovieConnectorCarriagePlacement): (string | null)[] => [
          placement.carriage,
          placement.node,
          placement.serves,
        ],
      ), [
        ["car", "runs/car", "level-1"],
        ["counterweight", "runs/counterweight", null],
      ], "the state hands back the floor it serves, and nothing for what serves none");

    assert.ok(((): boolean => {
        function node(environment: IAutoMovieBuiltEnvironment): number {
          return stageBuiltEnvironment(environment).set!.find(
            (piece: IAutoMovieStageSetPiece): boolean =>
              piece.node === "runs/car",
          )!.position.y;
        }
        const raised: IAutoMovieBuiltEnvironment = builtConnectorOperationTestRuns();
        raised.connectors[0]!.operation!.state = "at-level-2";
        const stripped: IAutoMovieBuiltEnvironment = builtConnectorOperationTestRuns();
        stripped.connectors[0]!.operation!.state = "at-level-2";
        delete stripped.connectors[0]!.operation;
        return (
          nclose(node(source), BUILT_CONNECTOR_OPERATION_TEST_CAR_REST) &&
          nclose(node(raised), BUILT_CONNECTOR_OPERATION_TEST_CAR_REST + 2 * BUILT_CONNECTOR_OPERATION_TEST_STOREY) &&
          // A run that states no operation lowers from its rest pose alone, which
          // is exactly what it did before any of this existed.
          nclose(node(stripped), BUILT_CONNECTOR_OPERATION_TEST_CAR_REST)
        );
      })(), "lowering stages the car at the state the record stands in");

    assert.ok(((): boolean => {
        const shut: IAutoMovieConnectorCarriagePlacement =
          AutoMovieEngineBuiltEnvironment.connectorCarriagePlacements(
            source,
            "gate",
          )[0]!;
        const turned: IAutoMovieConnectorCarriagePlacement =
          AutoMovieEngineBuiltEnvironment.connectorCarriagePlacements(
            source,
            "gate",
            "half-turned",
          )[0]!;
        return (
          shut.serves === "lobby" &&
          turned.serves === null &&
          // The wing pivots about its own origin, so it turns without travelling
          // — which is exactly why a placement has to answer with a rotation and
          // not only a position.
          vclose(shut.position, turned.position) &&
          qclose(shut.rotation, BUILT_CONNECTOR_OPERATION_TEST_NO_ROTATION) &&
          qclose(turned.rotation, builtConnectorOperationTestYaw(Math.PI / 3))
        );
      })(), "a carriage may turn as well as slide, which is what a revolving gate is");

    assert.deepEqual(AutoMovieEngineBuiltEnvironment.environmentAdjacentSpaces(
        source,
        "level-0",
      ).sort(builtConnectorOperationTestAlphabetical), ["level-1", "level-2", "lobby", "plant"], "a two-way run reaches every stop it declares");
    assert.deepEqual(AutoMovieEngineBuiltEnvironment.environmentAdjacentSpaces(
        source,
        "level-1",
      ).sort(builtConnectorOperationTestAlphabetical), ["level-0", "level-2"], "a landing reaches the stops on both sides of a two-way run");
    assert.deepEqual(AutoMovieEngineBuiltEnvironment.environmentAdjacentSpaces(
        source,
        "level-2",
      ).sort(builtConnectorOperationTestAlphabetical), ["level-0", "level-1"], "a one-way run reaches only the stops ahead of it");
    assert.deepEqual(AutoMovieEngineBuiltEnvironment.environmentAdjacentSpaces(source, "plant"), ["level-1"], "a landing on a one-way run reaches forward and never back");
    assert.deepEqual(AutoMovieEngineBuiltEnvironment.environmentAdjacentSpaces(source, "whole"), [], "a space no run touches is adjacent to nothing");
    assert.deepEqual(AutoMovieEngineBuiltEnvironment.environmentSpaceConnectors(
        source,
        "level-1",
      ).map((connector: IAutoMovieBuiltConnector): string => connector.id), ["lift", "escalator", "chute", "stair"], "a landing is a place the run lands on, so the connector query answers with it");

    assert.deepEqual(AutoMovieEngineBuiltEnvironment.connectorCarriagePlacements(
        source,
        "stair",
      ), [], "a run that never moves has no carriage to place");
    assert.ok(throwsError((): IAutoMovieConnectorCarriagePlacement[] =>
        AutoMovieEngineBuiltEnvironment.connectorCarriagePlacements(
          source,
          "missing",
        ),
      ), "an unknown connector has no carriage");
    assert.ok(throwsError((): IAutoMovieConnectorCarriagePlacement[] =>
        AutoMovieEngineBuiltEnvironment.connectorCarriagePlacements(
          source,
          "lift",
          "at-level-9",
        ),
      ), "an unknown operating state is refused");
    assert.ok(throwsError((): void => {
        const value: IAutoMovieBuiltEnvironment = builtConnectorOperationTestRuns();
        value.elements = value.elements.filter(
          (element: IAutoMovieBuiltElement): boolean => element.id !== "car",
        );
        AutoMovieEngineBuiltEnvironment.connectorCarriagePlacements(
          value,
          "lift",
        );
      }), "a carriage whose element is gone is refused");
    assert.ok(((): boolean => {
        const value: IAutoMovieBuiltEnvironment = builtConnectorOperationTestRuns();
        value.connectors[0]!.operation!.states[0]!.carriages = [
          { carriage: "counterweight", value: 0, serves: null },
        ];
        const placements: IAutoMovieConnectorCarriagePlacement[] =
          AutoMovieEngineBuiltEnvironment.connectorCarriagePlacements(
            value,
            "lift",
          );
        const car: IAutoMovieConnectorCarriagePlacement = placements.find(
          (entry: IAutoMovieConnectorCarriagePlacement): boolean =>
            entry.carriage === "car",
        )!;
        return nclose(car.position.y, BUILT_CONNECTOR_OPERATION_TEST_CAR_REST) && car.serves === null;
      })(), "a state that names no value leaves its carriage at rest and serving nothing");
    assert.ok(((): boolean => {
        const value: IAutoMovieBuiltEnvironment = builtConnectorOperationTestRuns();
        value.connectors[0]!.operation!.state = "at-level-9";
        const placements: IAutoMovieConnectorCarriagePlacement[] =
          AutoMovieEngineBuiltEnvironment.connectorCarriagePlacements(
            value,
            "lift",
          );
        return (
          placements.every(
            (entry: IAutoMovieConnectorCarriagePlacement): boolean =>
              entry.serves === null,
          ) && nclose(placements[0]!.position.y, BUILT_CONNECTOR_OPERATION_TEST_CAR_REST)
        );
      })(), "a current state that does not resolve leaves every carriage at rest");
    {
        const malformed: Array<
          readonly [string, (value: IAutoMovieBuiltEnvironment) => void, string]
        > = [
          [
            "a landing space that does not resolve",
            (value) => (value.connectors[0]!.landings![0]!.space = "missing"),
            "$input.connectors[0].landings[0].space",
          ],
          [
            "a landing that restates an endpoint",
            (value) => (value.connectors[0]!.landings![0]!.space = "level-2"),
            "$input.connectors[0].landings[0].space",
          ],
          [
            "a landing stated twice",
            (value) =>
              value.connectors[0]!.landings!.push({ space: "level-1", at: 0.75 }),
            "$input.connectors[0].landings[1].space",
          ],
          [
            "a landing at the run's own start",
            (value) => (value.connectors[0]!.landings![0]!.at = 0),
            "$input.connectors[0].landings[0].at",
          ],
          [
            "a landing at the run's own end",
            (value) => (value.connectors[0]!.landings![0]!.at = 1),
            "$input.connectors[0].landings[0].at",
          ],
          [
            "landings that do not advance along the route",
            (value) => {
              value.connectors[0]!.landings!.push({ space: "plant", at: 0.25 });
            },
            "$input.connectors[0].landings[1].at",
          ],
          [
            "an operation with no carriage",
            (value) => (value.connectors[0]!.operation!.carriages = []),
            "$input.connectors[0].operation.carriages",
          ],
          [
            "an operation on a run built from nothing",
            (value) => (value.connectors[0]!.elements = []),
            "$input.connectors[0].elements",
          ],
          [
            "a carriage element that does not resolve",
            (value) =>
              (value.connectors[0]!.operation!.carriages[0]!.element = "missing"),
            "$input.connectors[0].operation.carriages[0].element",
          ],
          [
            "a carriage element outside the run it belongs to",
            (value) =>
              (value.connectors[0]!.operation!.carriages[0]!.element = "band"),
            "$input.connectors[0].operation.carriages[0].element",
          ],
          [
            "two carriages driving one element",
            (value) =>
              (value.connectors[0]!.operation!.carriages[1]!.element = "car"),
            "$input.connectors[0].operation.carriages[1].element",
          ],
          [
            "a duplicate carriage id",
            (value) => (value.connectors[0]!.operation!.carriages[1]!.id = "car"),
            "$input.connectors[0].operation.carriages[1].id",
          ],
          [
            "a carriage travel axis of zero length",
            (value) =>
              (value.connectors[0]!.operation!.carriages[0]!.motion.axis = {
                x: 0,
                y: 0,
                z: 0,
              }),
            "$input.connectors[0].operation.carriages[0].motion.axis",
          ],
          [
            "a carriage travel that does not start at rest",
            (value) => (value.connectors[0]!.operation!.carriages[0]!.motion.min = 1),
            "$input.connectors[0].operation.carriages[0].motion.min",
          ],
          [
            "a carriage with no travel at all",
            (value) => (value.connectors[0]!.operation!.carriages[0]!.motion.max = 0),
            "$input.connectors[0].operation.carriages[0].motion.max",
          ],
          [
            "an operation with no named state",
            (value) => (value.connectors[0]!.operation!.states = []),
            "$input.connectors[0].operation.states",
          ],
          [
            "a duplicate state id",
            (value) => (value.connectors[0]!.operation!.states[1]!.id = "at-level-0"),
            "$input.connectors[0].operation.states[1].id",
          ],
          [
            "a state driving an unknown carriage",
            (value) =>
              (value.connectors[0]!.operation!.states[0]!.carriages[0]!.carriage =
                "ghost"),
            "$input.connectors[0].operation.states[0].carriages[0].carriage",
          ],
          [
            "a state driving one carriage twice",
            (value) =>
              (value.connectors[0]!.operation!.states[0]!.carriages[1]!.carriage =
                "car"),
            "$input.connectors[0].operation.states[0].carriages[1].carriage",
          ],
          [
            "a state that gives a carriage no value",
            (value) =>
              value.connectors[0]!.operation!.states[0]!.carriages.splice(1, 1),
            "$input.connectors[0].operation.states[0].carriages",
          ],
          [
            "a state driving a carriage past its own travel",
            (value) =>
              (value.connectors[0]!.operation!.states[0]!.carriages[0]!.value = 99),
            "$input.connectors[0].operation.states[0].carriages[0].value",
          ],
          [
            "an unknown drive",
            (value) =>
              (value.connectors[0]!.operation!.states[0]!.drive = "idle" as "still"),
            "$input.connectors[0].operation.states[0].drive",
          ],
          [
            "a reverse drive on a one-way run",
            (value) => (value.connectors[1]!.operation!.states[1]!.drive = "reverse"),
            "$input.connectors[1].operation.states[1].drive",
          ],
          [
            "a current state that does not resolve",
            (value) => (value.connectors[0]!.operation!.state = "parked"),
            "$input.connectors[0].operation.state",
          ],
          [
            "a stop the run does not make",
            (value) =>
              (value.connectors[0]!.operation!.states[0]!.carriages[0]!.serves =
                "whole"),
            "$input.connectors[0].operation.states[0].carriages[0].serves",
          ],
          [
            "a car that does not stand in the floor it claims",
            (value) =>
              (value.connectors[0]!.operation!.states[0]!.carriages[0]!.serves =
                "level-2"),
            "$input.connectors[0].operation.states[0].carriages[0].serves",
          ],
          [
            // At rest the wing is a clean scaled frame; half a turn later the same
            // hierarchy carries shear no staged node could hold, and a state that
            // cannot be staged is a state the viewer could never reproduce.
            "a state the scene could not stage even though the current one can",
            (value) =>
              (value.elements.find(
                (element) => element.id === "gate-drum",
              )!.transform.scale = { x: 2, y: 1, z: 1 }),
            "$input.connectors[3].operation.states[1]",
          ],
          [
            "an element a door leaf and a lift car both try to drive",
            (value) => {
              value.boundaries.push({
                id: "wall",
                kind: "wall",
                spaces: ["level-0", "level-1"],
                elements: ["shaft"],
              });
              value.openings.push({
                id: "hatch",
                kind: "door",
                boundary: "wall",
                fill: "car",
                operation: {
                  panels: [
                    {
                      id: "leaf",
                      element: "car",
                      width: 1,
                      height: 2,
                      motion: {
                        kind: "revolute",
                        axis: { x: 0, y: 1, z: 0 },
                        pivot: { x: 0, y: 0, z: 0 },
                        min: 0,
                        max: Math.PI / 2,
                      },
                    },
                  ],
                  states: [{ id: "shut", panels: [{ panel: "leaf", value: 0 }] }],
                  state: "shut",
                  hardware: [],
                },
              });
            },
            "$input.connectors[0].operation.carriages[0].element",
          ],
        ];
        malformed.forEach(([name, mutate, path]) =>
          assert.deepEqual(builtConnectorOperationTestRefusalPaths(mutate).includes(path), true, `${name} is refused at ${path}`),
        );
    }
    assert.deepEqual(builtConnectorOperationTestRefusalPaths((): void => {}), [], "the untouched moving work produces no violation path at all");
  });
});

describe("AutoMovieEngineBuiltEnvironment spaces and buildings", (): void => {
  /**
   * Lower linked visible, logical and traversal graphs and query their stable identities and descendant membership.
   *
   * Scenarios:
   * 1. A four-space, three-connector tower validates, and the space list it lowers to is namespaced by the work id rather than colliding with world spaces.
   * 2. Parent-local placement flattens to world TRS: a slab offset under a translated root lands at the summed position with its own axis scale, and a quarter-turn about Z survives as a quaternion rather than a yaw.
   * 3. Support spaces merge into one stage space without restating surfaces.
   * 4. Containment answers for a space and every descendant, and refuses a point outside all of them.
   * 5. Adjacency follows both boundaries and connectors, and honours a one-way ladder in one direction only.
   * 6. The connector query answers with the authored records, so a stair's 3D centre route is still there after the query.
   * 7. The surface query answers support patches by stable id for a space and its descendants, separating "supports" from "walkable" (the helipad deck holds a prop but is not walkable).
   * 8. The staged-node query returns the expected subtree ids; the unassigned envelope remains visible while belonging to no queried room.
   * 9. Building ownership is answered per logical space across two units.
   * 10. Every query refuses an unknown space id instead of answering emptily.
   * 11. Reversing element declaration order still lowers four visible set pieces; this check observes count rather than complete reordered poses.
   * 12. One work owns two independently rooted, independently placed units.
   * 13. Sixty-eight malformed graphs are each refused at their own path.
   * 14. Lowering refuses an invalid building rather than emitting a partial set.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls lowerBuiltEnvironment and the containment, adjacency, connector, surface, node and building-owner queries, alongside validateBuiltEnvironment and its existing located mutation part. Returned ids, selected world TRS fields, support rows, point verdicts and throws expose lost hierarchy placement, confused walkability or cross-unit ownership; reversed declaration order is observed only through staged count.
   * @evidence contracts/development/testing.md#independent-expectations Authored tower ids, parent X 10 plus slab X 2, scale (4,0.2,3) and literal Z quarter-turn determine the selected fields under existing nclose/qclose limits. Boundary/connector direction, support assignments and explicit id lists fix semantic expectations. The merged support record is compared with authored source surfaces through sameProductData at numeric tolerance zero; this checks transport rather than independently measuring those surfaces or rendering the building.
   * @evidence contracts/development/common.md#meaningful-documentation Tower and multi-unit fixtures exercise world placement, bounded-space queries, connectors and supports. Unknown IDs and invalid graphs refuse, while element reordering preserves the observed visible count.
   */
  test("lower linked visible, logical and traversal graphs and query their stable identities and descendant membership", (): void => {
    const source: IAutoMovieBuiltEnvironment = builtEnvironmentTestBuilding();
    assert.deepEqual(AutoMovieEngineArchitecture.validateBuiltEnvironment({ environment: source }).success, true, "a multi-level connected building validates");
    const contribution: IAutoMovieSubjectContribution =
      stageBuiltEnvironment(source);
    assert.deepEqual({
        models: contribution.models?.map(
          (model: IAutoMovieModel): string => model.id,
        ),
        buildings: contribution.builtEnvironments?.map(
          (value: IAutoMovieBuiltEnvironment): string => value.id,
        ),
        spaces: contribution.spaces?.map(
          (space: IAutoMovieSpace): string => space.id,
        ),
      }, {
        models: ["slab"],
        buildings: ["tower"],
        spaces: ["tower/whole", "tower/ground", "tower/upper", "tower/roof"],
      }, "lowering preserves owned models and the structured building");
    const pieces: readonly IAutoMovieStageSetPiece[] = contribution.set ?? [];
    assert.ok(((): boolean => {
        const observed: {
          slab: IAutoMovieStageSetPiece | undefined;
          externalModel: string | undefined;
        } = {
          slab: pieces.find(
            (piece: IAutoMovieStageSetPiece): boolean =>
              piece.node === "tower/ground-slab",
          ),
          externalModel: pieces.find(
            (piece: IAutoMovieStageSetPiece): boolean =>
              piece.node === "tower/bridge",
          )?.model,
        };
        return (
          typeof observed === "object" &&
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 2 &&
          Object.hasOwn(observed, "slab") &&
          typeof observed["slab"] === "object" &&
          typeof observed["slab"] === "object" &&
          observed["slab"] !== null &&
          observed["slab"] !== undefined &&
          Object.keys(observed["slab"]).length === 5 &&
          Object.hasOwn(observed["slab"], "node") &&
          observed["slab"]["node"] === "tower/ground-slab" &&
          Object.hasOwn(observed["slab"], "model") &&
          observed["slab"]["model"] === "slab" &&
          Object.hasOwn(observed["slab"], "position") &&
          typeof observed["slab"]["position"] === "object" &&
          typeof observed["slab"]["position"] === "object" &&
          observed["slab"]["position"] !== null &&
          observed["slab"]["position"] !== undefined &&
          Object.keys(observed["slab"]["position"]).length === 3 &&
          Object.hasOwn(observed["slab"]["position"], "x") &&
          typeof observed["slab"]["position"]["x"] === "number" &&
          nclose(observed["slab"]["position"]["x"], 12) &&
          Object.hasOwn(observed["slab"]["position"], "y") &&
          typeof observed["slab"]["position"]["y"] === "number" &&
          nclose(observed["slab"]["position"]["y"], 0) &&
          Object.hasOwn(observed["slab"]["position"], "z") &&
          typeof observed["slab"]["position"]["z"] === "number" &&
          nclose(observed["slab"]["position"]["z"], 0) &&
          Object.hasOwn(observed["slab"], "rotation") &&
          typeof observed["slab"]["rotation"] === "object" &&
          typeof observed["slab"]["rotation"] === "object" &&
          observed["slab"]["rotation"] !== null &&
          observed["slab"]["rotation"] !== undefined &&
          Object.keys(observed["slab"]["rotation"]).length === 4 &&
          Object.hasOwn(observed["slab"]["rotation"], "x") &&
          typeof observed["slab"]["rotation"]["x"] === "number" &&
          nclose(observed["slab"]["rotation"]["x"], 0) &&
          Object.hasOwn(observed["slab"]["rotation"], "y") &&
          typeof observed["slab"]["rotation"]["y"] === "number" &&
          nclose(observed["slab"]["rotation"]["y"], 0) &&
          Object.hasOwn(observed["slab"]["rotation"], "z") &&
          typeof observed["slab"]["rotation"]["z"] === "number" &&
          nclose(observed["slab"]["rotation"]["z"], 0) &&
          Object.hasOwn(observed["slab"]["rotation"], "w") &&
          typeof observed["slab"]["rotation"]["w"] === "number" &&
          nclose(observed["slab"]["rotation"]["w"], 1) &&
          Object.hasOwn(observed["slab"], "scale") &&
          typeof observed["slab"]["scale"] === "object" &&
          typeof observed["slab"]["scale"] === "object" &&
          observed["slab"]["scale"] !== null &&
          observed["slab"]["scale"] !== undefined &&
          Object.keys(observed["slab"]["scale"]).length === 3 &&
          Object.hasOwn(observed["slab"]["scale"], "x") &&
          typeof observed["slab"]["scale"]["x"] === "number" &&
          nclose(observed["slab"]["scale"]["x"], 4) &&
          Object.hasOwn(observed["slab"]["scale"], "y") &&
          typeof observed["slab"]["scale"]["y"] === "number" &&
          nclose(observed["slab"]["scale"]["y"], 0.2) &&
          Object.hasOwn(observed["slab"]["scale"], "z") &&
          typeof observed["slab"]["scale"]["z"] === "number" &&
          nclose(observed["slab"]["scale"]["z"], 3) &&
          Object.hasOwn(observed, "externalModel") &&
          observed["externalModel"] === "external-stone"
        );
      })(), "parent-local placement is flattened to world-space full TRS");
    assert.ok(qclose(
        pieces.find(
          (piece: IAutoMovieStageSetPiece): boolean =>
            piece.node === "tower/bridge",
        )!.rotation!,
        {
          x: 0,
          y: 0,
          z: Math.SQRT1_2,
          w: Math.SQRT1_2,
        },
      ), "full arbitrary rotation survives hierarchy lowering");
    assert.ok(sameProductData(
        AutoMovieEngineBuiltEnvironmentWorkflow.mergeAutoMovieSpaces(
          "tower-stage",
          contribution.spaces ?? [],
        ),
        {
          id: "tower-stage",
          surfaces: source.surfaces.map(
            (entry: IAutoMovieBuiltSurface): IAutoMovieSurface => entry.surface,
          ),
          walkable: ["ground-floor", "upper-floor"],
        },
      ), "logical support spaces merge without restating surfaces");
    assert.deepEqual(namedFacts([
        [
          "ground",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(source, "ground", {
              x: 10,
              y: 2,
              z: 0,
            }),
        ],
        [
          "whole",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(source, "whole", {
              x: 10,
              y: 5,
              z: 0,
            }),
        ],
        [
          "outside",
          (): boolean =>
            !AutoMovieEngineBuiltEnvironment.environmentContainsPoint(source, "whole", {
              x: 100,
              y: 0,
              z: 0,
            }),
        ],
      ]), { ground: true, whole: true, outside: true }, "containment includes descendants and excludes outside points");
    assert.deepEqual({
        ground: AutoMovieEngineBuiltEnvironment.environmentAdjacentSpaces(
          source,
          "ground",
        ),
        roof: AutoMovieEngineBuiltEnvironment.environmentAdjacentSpaces(
          source,
          "roof",
        ),
        upper: AutoMovieEngineBuiltEnvironment.environmentAdjacentSpaces(
          source,
          "upper",
        ),
      }, {
        ground: ["upper", "roof"],
        roof: ["ground", "upper"],
        upper: ["ground"],
      }, "boundaries and directional connectors answer adjacency");
    assert.ok(((): boolean => {
        const observed: {
          id: string;
          from: string;
          to: string;
          route: IAutoMovieVector3[];
        }[] = AutoMovieEngineBuiltEnvironment.environmentSpaceConnectors(source, "upper").map(
          (
            connector: IAutoMovieBuiltConnector,
          ): {
            id: string;
            from: string;
            to: string;
            route: IAutoMovieVector3[];
          } => ({
            id: connector.id,
            from: connector.from,
            to: connector.to,
            route: connector.route,
          }),
        );
        return (
          Array.isArray(observed) &&
          observed.length === 2 &&
          typeof observed[0]! === "object" &&
          typeof observed[0]! === "object" &&
          observed[0] !== null &&
          observed[0] !== undefined &&
          Object.keys(observed[0]!).length === 4 &&
          Object.hasOwn(observed[0]!, "id") &&
          observed[0]!["id"] === "grand-stair" &&
          Object.hasOwn(observed[0]!, "from") &&
          observed[0]!["from"] === "ground" &&
          Object.hasOwn(observed[0]!, "to") &&
          observed[0]!["to"] === "upper" &&
          Object.hasOwn(observed[0]!, "route") &&
          Array.isArray(observed[0]!["route"]) &&
          observed[0]!["route"].length === 2 &&
          typeof observed[0]!["route"][0]! === "object" &&
          typeof observed[0]!["route"][0]! === "object" &&
          observed[0]!["route"][0] !== null &&
          observed[0]!["route"][0] !== undefined &&
          Object.keys(observed[0]!["route"][0]!).length === 3 &&
          Object.hasOwn(observed[0]!["route"][0]!, "x") &&
          typeof observed[0]!["route"][0]!["x"] === "number" &&
          nclose(observed[0]!["route"][0]!["x"], 8) &&
          Object.hasOwn(observed[0]!["route"][0]!, "y") &&
          typeof observed[0]!["route"][0]!["y"] === "number" &&
          nclose(observed[0]!["route"][0]!["y"], 0) &&
          Object.hasOwn(observed[0]!["route"][0]!, "z") &&
          typeof observed[0]!["route"][0]!["z"] === "number" &&
          nclose(observed[0]!["route"][0]!["z"], 0) &&
          typeof observed[0]!["route"][1]! === "object" &&
          typeof observed[0]!["route"][1]! === "object" &&
          observed[0]!["route"][1] !== null &&
          observed[0]!["route"][1] !== undefined &&
          Object.keys(observed[0]!["route"][1]!).length === 3 &&
          Object.hasOwn(observed[0]!["route"][1]!, "x") &&
          typeof observed[0]!["route"][1]!["x"] === "number" &&
          nclose(observed[0]!["route"][1]!["x"], 10) &&
          Object.hasOwn(observed[0]!["route"][1]!, "y") &&
          typeof observed[0]!["route"][1]!["y"] === "number" &&
          nclose(observed[0]!["route"][1]!["y"], 4) &&
          Object.hasOwn(observed[0]!["route"][1]!, "z") &&
          typeof observed[0]!["route"][1]!["z"] === "number" &&
          nclose(observed[0]!["route"][1]!["z"], 0) &&
          typeof observed[1]! === "object" &&
          typeof observed[1]! === "object" &&
          observed[1] !== null &&
          observed[1] !== undefined &&
          Object.keys(observed[1]!).length === 4 &&
          Object.hasOwn(observed[1]!, "id") &&
          observed[1]!["id"] === "facade-ladder" &&
          Object.hasOwn(observed[1]!, "from") &&
          observed[1]!["from"] === "roof" &&
          Object.hasOwn(observed[1]!, "to") &&
          observed[1]!["to"] === "upper" &&
          Object.hasOwn(observed[1]!, "route") &&
          Array.isArray(observed[1]!["route"]) &&
          observed[1]!["route"].length === 2 &&
          typeof observed[1]!["route"][0]! === "object" &&
          typeof observed[1]!["route"][0]! === "object" &&
          observed[1]!["route"][0] !== null &&
          observed[1]!["route"][0] !== undefined &&
          Object.keys(observed[1]!["route"][0]!).length === 3 &&
          Object.hasOwn(observed[1]!["route"][0]!, "x") &&
          typeof observed[1]!["route"][0]!["x"] === "number" &&
          nclose(observed[1]!["route"][0]!["x"], 15) &&
          Object.hasOwn(observed[1]!["route"][0]!, "y") &&
          typeof observed[1]!["route"][0]!["y"] === "number" &&
          nclose(observed[1]!["route"][0]!["y"], 7) &&
          Object.hasOwn(observed[1]!["route"][0]!, "z") &&
          typeof observed[1]!["route"][0]!["z"] === "number" &&
          nclose(observed[1]!["route"][0]!["z"], 0) &&
          typeof observed[1]!["route"][1]! === "object" &&
          typeof observed[1]!["route"][1]! === "object" &&
          observed[1]!["route"][1] !== null &&
          observed[1]!["route"][1] !== undefined &&
          Object.keys(observed[1]!["route"][1]!).length === 3 &&
          Object.hasOwn(observed[1]!["route"][1]!, "x") &&
          typeof observed[1]!["route"][1]!["x"] === "number" &&
          nclose(observed[1]!["route"][1]!["x"], 15) &&
          Object.hasOwn(observed[1]!["route"][1]!, "y") &&
          typeof observed[1]!["route"][1]!["y"] === "number" &&
          nclose(observed[1]!["route"][1]!["y"], 4) &&
          Object.hasOwn(observed[1]!["route"][1]!, "z") &&
          typeof observed[1]!["route"][1]!["z"] === "number" &&
          nclose(observed[1]!["route"][1]!["z"], 0)
        );
      })(), "connector endpoints and authored 3D routes survive the query");
    assert.deepEqual(AutoMovieEngineBuiltEnvironment.environmentSpaceConnectors(source, "whole"), [], "a space with no connector at all answers with an empty list");
    assert.deepEqual({
        whole: AutoMovieEngineBuiltEnvironment.environmentSpaceSurfaces(
          source,
          "whole",
        ),
        roof: AutoMovieEngineBuiltEnvironment.environmentSpaceSurfaces(
          source,
          "roof",
        ),
      }, {
        whole: [
          { space: "ground", surface: "ground-floor", walkable: true },
          { space: "upper", surface: "upper-floor", walkable: true },
          { space: "roof", surface: "helipad-deck", walkable: false },
        ],
        roof: [{ space: "roof", surface: "helipad-deck", walkable: false }],
      }, "support and walkability are answered separately by stable surface id");
    assert.deepEqual({
        whole: AutoMovieEngineBuiltEnvironment.environmentSpaceNodes(source, "whole"),
        ground: AutoMovieEngineBuiltEnvironment.environmentSpaceNodes(source, "ground"),
        unplaced: pieces
          .map((piece: IAutoMovieStageSetPiece): string => piece.node)
          .filter(
            (node: string): boolean =>
              !AutoMovieEngineBuiltEnvironment.environmentSpaceNodes(source, "whole").includes(node),
          ),
      }, {
        whole: ["tower/ground-slab", "tower/bridge", "tower/helipad"],
        ground: ["tower/ground-slab"],
        unplaced: ["tower/curtain-wall"],
      }, "staged nodes and logical spaces answer over the same stable ids");
    const twoUnits: IAutoMovieBuiltEnvironment = builtEnvironmentTestCampus();
    assert.deepEqual({
        room: AutoMovieEngineBuiltEnvironment.environmentBuildingOfSpace(
          twoUnits,
          "ground",
        ),
        root: AutoMovieEngineBuiltEnvironment.environmentBuildingOfSpace(
          twoUnits,
          "whole",
        ),
        annex: AutoMovieEngineBuiltEnvironment.environmentBuildingOfSpace(
          twoUnits,
          "annex-space",
        ),
      }, { room: "tower-a", root: "tower-a", annex: "annex" }, "each logical space names the building unit that owns it");
    assert.ok(throwsError((): boolean =>
        AutoMovieEngineBuiltEnvironment.environmentContainsPoint(
          source,
          "missing",
          { x: 0, y: 0, z: 0 },
        ),
      ), "unknown containment space throws");
    assert.ok(throwsError((): string[] =>
        AutoMovieEngineBuiltEnvironment.environmentAdjacentSpaces(
          source,
          "missing",
        ),
      ), "unknown adjacency space throws");
    assert.ok(throwsError((): IAutoMovieBuiltConnector[] =>
        AutoMovieEngineBuiltEnvironment.environmentSpaceConnectors(
          source,
          "missing",
        ),
      ), "unknown connector space throws");
    assert.ok(throwsError((): { space: string; surface: string; walkable: boolean }[] =>
        AutoMovieEngineBuiltEnvironment.environmentSpaceSurfaces(
          source,
          "missing",
        ),
      ), "unknown surface space throws");
    assert.ok(throwsError((): string[] =>
        AutoMovieEngineBuiltEnvironment.environmentSpaceNodes(source, "missing"),
      ), "unknown staged-node space throws");
    assert.ok(throwsError((): string =>
        AutoMovieEngineBuiltEnvironment.environmentBuildingOfSpace(
          source,
          "missing",
        ),
      ), "unknown owner space throws");
    assert.ok(throwsError((): void => {
        const orphan: IAutoMovieBuiltEnvironment = builtEnvironmentTestBuilding();
        orphan.spaces.push({
          id: "detached",
          kind: "room",
          parent: null,
          cells: [],
        });
        AutoMovieEngineBuiltEnvironment.environmentBuildingOfSpace(
          orphan,
          "detached",
        );
      }), "a space owned by no building unit throws");

    const reversed: IAutoMovieBuiltEnvironment = builtEnvironmentTestBuilding();
    reversed.elements.reverse();
    assert.ok(((): boolean => {
        const observed: number | undefined =
          stageBuiltEnvironment(reversed).set?.length;
        return typeof observed === "number" && nclose(observed, 4);
      })(), "lowering composes parents independently of declaration order");

    assert.deepEqual(AutoMovieEngineArchitecture.validateBuiltEnvironment({ environment: twoUnits }).success, true, "one work may own independently placed building units");
    {
        const malformed: Array<
          readonly [string, (value: IAutoMovieBuiltEnvironment) => void, string]
        > = [
          ["unknown version", (value) => (value.version = 2 as 1), "$input.version"],
          [
            "unknown units",
            (value) => (value.units = "foot" as "meter"),
            "$input.units",
          ],
          [
            "no building units",
            (value) => (value.buildings = []),
            "$input.buildings",
          ],
          [
            "duplicate building unit",
            (value) => value.buildings.push(value.buildings[0]!),
            "$input.buildings[1].id",
          ],
          [
            "missing building element",
            (value) => (value.buildings[0]!.element = "missing"),
            "$input.buildings[0].element",
          ],
          [
            "nested building element",
            (value) => (value.buildings[0]!.element = "ground-slab"),
            "$input.buildings[0].element",
          ],
          [
            "missing building space",
            (value) => (value.buildings[0]!.space = "missing"),
            "$input.buildings[0].space",
          ],
          [
            "nested building space",
            (value) => (value.buildings[0]!.space = "ground"),
            "$input.buildings[0].space",
          ],
          [
            "shared building element root",
            (value) =>
              value.buildings.push({ id: "annex", element: "root", space: "upper" }),
            "$input.buildings[1].element",
          ],
          [
            "shared building space root",
            (value) =>
              value.buildings.push({
                id: "annex",
                element: "bridge",
                space: "whole",
              }),
            "$input.buildings[1].space",
          ],
          [
            "unowned root element",
            (value) =>
              value.elements.push({
                id: "detached-root",
                kind: "folly",
                parent: null,
                transform: builtEnvironmentTestTransform(40),
                model: null,
                space: null,
              }),
            "$input.elements[5].parent",
          ],
          [
            "unowned root space",
            (value) =>
              value.spaces.push({
                id: "detached",
                kind: "room",
                parent: null,
                cells: [],
              }),
            "$input.spaces[4].parent",
          ],
          [
            "duplicate model",
            (value) => value.models.push(value.models[0]!),
            "$input.models[1].id",
          ],
          [
            "owned model reference",
            (value) => value.modelReferences.push("slab"),
            "$input.modelReferences[1]",
          ],
          [
            "duplicate model reference",
            (value) => value.modelReferences.push("external-stone"),
            "$input.modelReferences[1]",
          ],
          [
            "blank space kind",
            (value) => (value.spaces[1]!.kind = " "),
            "$input.spaces[1].kind",
          ],
          [
            "missing space parent",
            (value) => (value.spaces[1]!.parent = "missing"),
            "$input.spaces[1].parent",
          ],
          [
            "space cycle",
            (value) => (value.spaces[0]!.parent = "ground"),
            "$input.spaces[0].parent",
          ],
          [
            "duplicate cell",
            (value) => value.spaces[1]!.cells.push(value.spaces[1]!.cells[0]!),
            "$input.spaces[1].cells[1].id",
          ],
          [
            "too few cell planes",
            (value) => (value.spaces[1]!.cells[0]!.planes = []),
            "$input.spaces[1].cells[0].planes",
          ],
          [
            "zero plane normal",
            (value) =>
              (value.spaces[1]!.cells[0]!.planes[0]!.normal = { x: 0, y: 0, z: 0 }),
            "$input.spaces[1].cells[0].planes[0].normal",
          ],
          [
            "duplicate element",
            (value) => value.elements.push(value.elements[0]!),
            "$input.elements[5].id",
          ],
          [
            "blank element kind",
            (value) => (value.elements[1]!.kind = " "),
            "$input.elements[1].kind",
          ],
          [
            "missing element parent",
            (value) => (value.elements[1]!.parent = "missing"),
            "$input.elements[1].parent",
          ],
          [
            "missing element model",
            (value) => (value.elements[1]!.model = "missing"),
            "$input.elements[1].model",
          ],
          [
            "missing element space",
            (value) => (value.elements[1]!.space = "missing"),
            "$input.elements[1].space",
          ],
          [
            "invalid element transform",
            (value) => (value.elements[1]!.transform.scale.x = 0),
            "$input.elements[1].transform.scale.x",
          ],
          [
            "element cycle",
            (value) => (value.elements[0]!.parent = "ground-slab"),
            "$input.elements[0].parent",
          ],
          [
            "hierarchical shear",
            (value) => {
              value.elements[0]!.transform.scale = { x: 2, y: 1, z: 1 };
              value.elements[1]!.transform.rotation = {
                x: 0,
                y: 0,
                z: Math.sin(Math.PI / 8),
                w: Math.cos(Math.PI / 8),
              };
            },
            "$input.elements[1].transform",
          ],
          [
            "duplicate boundary",
            (value) => value.boundaries.push(value.boundaries[0]!),
            "$input.boundaries[2].id",
          ],
          [
            "blank boundary kind",
            (value) => (value.boundaries[0]!.kind = " "),
            "$input.boundaries[0].kind",
          ],
          [
            "empty boundary spaces",
            (value) => (value.boundaries[0]!.spaces = []),
            "$input.boundaries[0].spaces",
          ],
          [
            "three boundary spaces",
            (value) => value.boundaries[0]!.spaces.push("roof"),
            "$input.boundaries[0].spaces",
          ],
          [
            "missing boundary space",
            (value) => (value.boundaries[0]!.spaces[0] = "missing"),
            "$input.boundaries[0].spaces[0]",
          ],
          [
            "duplicate boundary space",
            (value) => (value.boundaries[0]!.spaces[1] = "ground"),
            "$input.boundaries[0].spaces[1]",
          ],
          [
            "missing boundary element",
            (value) => (value.boundaries[0]!.elements[0] = "missing"),
            "$input.boundaries[0].elements[0]",
          ],
          [
            "duplicate boundary element",
            (value) => value.boundaries[0]!.elements.push("bridge"),
            "$input.boundaries[0].elements[1]",
          ],
          [
            "duplicate opening",
            (value) => value.openings.push(value.openings[0]!),
            "$input.openings[1].id",
          ],
          [
            "blank opening kind",
            (value) => (value.openings[0]!.kind = " "),
            "$input.openings[0].kind",
          ],
          [
            "opening without host",
            (value) => (value.openings[0]!.boundary = "missing"),
            "$input.openings[0].boundary",
          ],
          [
            "missing opening fill",
            (value) => (value.openings[0]!.fill = "missing"),
            "$input.openings[0].fill",
          ],
          [
            "duplicate connector",
            (value) => value.connectors.push(value.connectors[0]!),
            "$input.connectors[3].id",
          ],
          [
            "unknown connector kind",
            (value) => (value.connectors[0]!.kind = "teleport" as "other"),
            "$input.connectors[0].kind",
          ],
          [
            "missing connector from",
            (value) => (value.connectors[0]!.from = "missing"),
            "$input.connectors[0].from",
          ],
          [
            "missing connector to",
            (value) => (value.connectors[0]!.to = "missing"),
            "$input.connectors[0].to",
          ],
          [
            "same connector endpoints",
            (value) => (value.connectors[0]!.to = "ground"),
            "$input.connectors[0].to",
          ],
          [
            "short connector route",
            (value) => (value.connectors[0]!.route = []),
            "$input.connectors[0].route",
          ],
          [
            "invalid connector width",
            (value) => (value.connectors[0]!.width = 0),
            "$input.connectors[0].width",
          ],
          [
            "missing connector element",
            (value) => (value.connectors[0]!.elements[0] = "missing"),
            "$input.connectors[0].elements[0]",
          ],
          [
            "duplicate connector element",
            (value) => value.connectors[0]!.elements.push("bridge"),
            "$input.connectors[0].elements[1]",
          ],
          [
            "missing surface space",
            (value) => (value.surfaces[0]!.space = "missing"),
            "$input.surfaces[0].space",
          ],
          [
            "invalid support surface",
            (value) => (value.surfaces[0]!.surface.polygon = []),
            "$input.surfaces[0].surface.polygon",
          ],
          [
            "duplicate support surface",
            (value) => value.surfaces.push(value.surfaces[0]!),
            "$input.surfaces[3].surface.id",
          ],
          [
            "missing walkable surface",
            (value) => value.walkable.push("missing"),
            "$input.walkable[2]",
          ],
          [
            "duplicate walkable surface",
            (value) => value.walkable.push("ground-floor"),
            "$input.walkable[2]",
          ],
        ];
        malformed.forEach(([name, mutate, path]) =>
          assert.deepEqual(builtEnvironmentTestRefusalPaths(mutate).includes(path), true, `${name} is refused at ${path}`),
        );
    }
    assert.deepEqual(builtEnvironmentTestRefusalPaths((): void => {}), [], "the untouched fixture produces no violation path at all");
    const malformed: IAutoMovieBuiltEnvironment = builtEnvironmentTestBuilding();
    malformed.elements[0]!.parent = "missing";
    const refused: ReturnType<typeof AutoMovieEngineBuiltEnvironmentWorkflow.lowerBuiltEnvironment> =
      AutoMovieEngineBuiltEnvironmentWorkflow.lowerBuiltEnvironment(malformed);
    assert.equal(refused.success, false);
    assert.equal(refused.value, null);
    assert.ok(refused.errors.some(({ path, value }) => path === "$input.elements[0].parent" && value === "missing"));
  });
});

describe("AutoMovieEngineBuiltEnvironment.environmentSpaceContentBounds", (): void => {
  function place(
    x: number,
    y: number,
    z: number,
    scale: IAutoMovieVector3 = { x: 1, y: 1, z: 1 },
  ): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale,
    };
  }

  function box(
    id: string,
    min: IAutoMovieVector3,
    max: IAutoMovieVector3,
  ): IAutoMovieConvexSpaceCell {
    return {
      id,
      planes: [
        { normal: { x: 1, y: 0, z: 0 }, offset: max.x },
        { normal: { x: -1, y: 0, z: 0 }, offset: -min.x },
        { normal: { x: 0, y: 1, z: 0 }, offset: max.y },
        { normal: { x: 0, y: -1, z: 0 }, offset: -min.y },
        { normal: { x: 0, y: 0, z: 1 }, offset: max.z },
        { normal: { x: 0, y: 0, z: -1 }, offset: -min.z },
      ],
    };
  }

  /** The eight corners of a unit cube, as a mesh the record states itself. */
  function cubeMeshPart(transform: IAutoMovieTransform): IAutoMovieModelPart {
    return {
      id: "slab-mesh",
      name: null,
      geometry: {
        type: "mesh",
        mesh: {
          positions: [
            -0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, -0.5,
            -0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5, 0.5, 0.5, -0.5, 0.5, 0.5,
          ],
          normals: null,
          uvs: null,
          indices: null,
          skin: null,
        },
      },
      material: null,
      attachedBone: null,
      transform,
    };
  }

  function model(id: string, parts: IAutoMovieModelPart[]): IAutoMovieModel {
    return {
      ...makeProp(parts),
      id,
    };
  }

  /**
   * A stair hall declared far wider than the tower that actually stands in it.
   *
   * The cell is the one observed in the `#1902` residence experiment (x
   * 3.5..14.5, y 0..4.2, z 5.5..11.5); the tower inside it is written from unit
   * boxes at whole-metre placements so every expected bound is hand arithmetic
   * rather than a snapshot of what the kernel happened to print.
   */
  function residence(doorState: string = "closed"): IAutoMovieBuiltEnvironment {
    return {
      version: 1,
      id: "residence",
      units: "meter",
      buildings: [
        { id: "residence-unit", element: "residence-root", space: "residence" },
      ],
      models: [
        model("stone", [
          primitivePart("block", { type: "box", width: 1, height: 1, depth: 1 }),
        ]),
        model("leaf", [
          primitivePart("panel", {
            type: "box",
            width: 0.1,
            height: 2,
            depth: 1,
          }),
        ]),
        // A stated mesh under a part transform: the other geometry spelling, and
        // the other placement path, measured by the same query.
        model("slab", [
          cubeMeshPart(place(0, 0, -0.4, { x: 2, y: 0.2, z: 2.6 })),
        ]),
      ],
      modelReferences: ["vault-mesh"],
      elements: [
        {
          id: "residence-root",
          kind: "building",
          parent: null,
          transform: place(0, 0, 0),
          model: null,
          space: "residence",
        },
        {
          id: "stair-tower-west",
          kind: "wall",
          parent: "residence-root",
          transform: place(9.5, 2, 8.5, { x: 1, y: 4, z: 5 }),
          model: "stone",
          space: "stair-ground",
        },
        {
          id: "stair-tower-east",
          kind: "wall",
          parent: "residence-root",
          transform: place(13.5, 2, 8.5, { x: 1, y: 4, z: 5 }),
          model: "stone",
          space: "stair-ground",
        },
        {
          id: "stair-door-leaf",
          kind: "door-leaf",
          parent: "residence-root",
          transform: place(9, 1, 8.5),
          model: "leaf",
          space: "stair-ground",
        },
        {
          id: "stair-landing-slab",
          kind: "floor-slab",
          parent: "residence-root",
          transform: place(11, 2, 7.5),
          model: "slab",
          space: "stair-landing",
        },
        {
          id: "stair-vault",
          kind: "vault",
          parent: "residence-root",
          transform: place(11, 3.9, 8),
          model: "vault-mesh",
          space: "stair-landing",
        },
        {
          // A grouping node inside the space that draws nothing: high enough that
          // counting it as content would be visible in the box.
          id: "stair-tower-assembly",
          kind: "assembly",
          parent: "residence-root",
          transform: place(11, 8, 8.5),
          model: null,
          space: "stair-ground",
        },
        {
          id: "hall-table",
          kind: "furniture",
          parent: "residence-root",
          transform: place(5, 0.5, 8),
          model: "stone",
          space: "hall",
        },
        {
          id: "residence-eaves",
          kind: "eaves",
          parent: "residence-root",
          transform: place(20, 6, 20, { x: 2, y: 0.2, z: 2 }),
          model: "stone",
          space: null,
        },
      ],
      spaces: [
        { id: "residence", kind: "building", parent: null, cells: [] },
        {
          id: "stair-ground",
          kind: "stair-hall",
          parent: "residence",
          cells: [
            box(
              "stair-ground-cell",
              { x: 3.5, y: 0, z: 5.5 },
              { x: 14.5, y: 4.2, z: 11.5 },
            ),
          ],
        },
        {
          id: "stair-landing",
          kind: "landing",
          parent: "stair-ground",
          cells: [
            box(
              "stair-landing-cell",
              { x: 9.5, y: 1.5, z: 5.5 },
              { x: 13.5, y: 4.2, z: 9 },
            ),
          ],
        },
        {
          id: "hall",
          kind: "hall",
          parent: "residence",
          cells: [
            box("hall-cell", { x: 0, y: 0, z: 5.5 }, { x: 3.5, y: 4.2, z: 11.5 }),
          ],
        },
        { id: "west-wing", kind: "wing", parent: "residence", cells: [] },
      ],
      boundaries: [
        {
          id: "stair-west-wall",
          kind: "wall",
          spaces: ["stair-ground"],
          elements: ["stair-tower-west"],
        },
      ],
      openings: [
        {
          id: "stair-door",
          kind: "door",
          boundary: "stair-west-wall",
          fill: "stair-door-leaf",
          operation: {
            panels: [
              {
                id: "stair-door-panel",
                element: "stair-door-leaf",
                width: 1,
                height: 2,
                motion: {
                  kind: "prismatic",
                  axis: { x: -1, y: 0, z: 0 },
                  min: 0,
                  max: 0.9,
                },
              },
            ],
            states: [
              { id: "closed", panels: [{ panel: "stair-door-panel", value: 0 }] },
              { id: "open", panels: [{ panel: "stair-door-panel", value: 0.9 }] },
            ],
            state: doorState,
            hardware: [],
          },
        },
      ],
      connectors: [],
      surfaces: [],
      walkable: [],
    };
  }

  /**
   * Measure staged room contents, descendants and current door state separately
   * from declared logical cells.
   *
   * Scenarios:
   *
   * 1. The record validates, so nothing below is read off a malformed building.
   * 2. `stair-ground` is measured at x 8.95..14, y 0..4, z 5.8..11: the two tower
   *    walls, the closed door leaf standing 0.05 m proud of the west face, and
   *    the landing slab reaching to z 5.8. The unassigned eaves at x 19..21, the
   *    hall table in a sibling space, and the modelless assembly node standing at
   *    y 8 inside this very space are all absent, which are the three ways an
   *    element fails the selection and each would move a bound if it were
   *    counted.
   * 3. The declared cell and the content disagree exactly as the experiment found:
   *    the corner camera at (4.1, 1.62, 6.1) is inside the space and outside its
   *    contents, so the cell could not have answered where to stand.
   * 4. A descendant space contributes: the landing slab and its vault sit below
   *    `stair-ground`, and their own box is the same query asked one level down.
   *    The slab is a stated mesh under its own part transform, so the other
   *    geometry spelling and the other placement path are measured here too.
   * 5. An element citing a runtime model reference the record does not own carries
   *    its world origin rather than nothing: the vault at y 3.9 raises the
   *    landing's top above the 2.1 the slab alone reaches.
   * 6. The box is measured where the current operating state puts a member, not at
   *    rest: opening the sliding leaf 0.9 m widens the same space to x 8.05.
   * 7. A space with nothing placed in it answers `null` rather than refusing or
   *    inventing a degenerate box, beside the empty node list of the same space.
   * 8. An undeclared space id is refused by name, exactly as every other query in
   *    the file refuses it.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls builtEnvironmentSpaceContentBounds beside containment/node queries and building admission, observing selected min/max coordinates, descendants, origin-only external content, closed/open leaf changes, null emptiness and an unknown-id message fragment. Counting an unassigned/sibling/modelless element or measuring the door at rest would move a tested bound.
   * @evidence contracts/development/testing.md#independent-expectations Unit primitives, the explicit eight-corner mesh and part transform give authored ground bounds (8.95,0,5.8)..(14,4,11) and landing bounds (10,1.9,5.8)..(12,3.9,8.4); 0.9 m travel moves minimum X to 8.05 under the original vclose tolerance. The camera point has literal X 4.1 below the content minimum, while its logical-cell admission uses the production predicate. External geometry contributes its stated origin only, so these CPU expectations do not enclose loaded vault bytes or a rendered frame.
   * @evidence contracts/development/common.md#meaningful-documentation Placed contents and descendants supply the space bounds independently from its cell. A runtime vault contributes its origin, the operating door changes the box, and empty and unknown rooms return distinct outcomes.
   */
  test("measure staged room contents, descendants and current door state separately from declared logical cells", (): void => {
    const closed: IAutoMovieBuiltEnvironment = residence();
    assert.deepEqual(AutoMovieEngineArchitecture.validateBuiltEnvironment({
        environment: closed,
      }).success, true, "the stair-hall record validates");

    const ground: IAutoMovieSubjectBox | null =
      builtMeasurements.environmentSpaceContentBounds(
        closed,
        "stair-ground",
      );
    assert.deepEqual(namedFacts([
        ["measured", (): boolean => ground !== null],
        [
          "min",
          (): boolean =>
            ground !== null && vclose(ground.min, { x: 8.95, y: 0, z: 5.8 }),
        ],
        [
          "max",
          (): boolean =>
            ground !== null && vclose(ground.max, { x: 14, y: 4, z: 11 }),
        ],
        [
          "sameElementsAsTheNodeQuery",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentSpaceNodes(
              closed,
              "stair-ground",
            ).join(",") ===
            [
              "residence/stair-tower-west",
              "residence/stair-tower-east",
              "residence/stair-door-leaf",
              "residence/stair-landing-slab",
              "residence/stair-vault",
            ].join(","),
        ],
      ]), {
        measured: true,
        min: true,
        max: true,
        sameElementsAsTheNodeQuery: true,
      }, "the box is the staged contents, not the declared cell");

    assert.deepEqual(namedFacts([
        [
          "cornerIsInTheSpace",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(
              closed,
              "stair-ground",
              {
                x: 4.1,
                y: 1.62,
                z: 6.1,
              },
            ),
        ],
        [
          "cornerIsOutsideTheContent",
          (): boolean => ground !== null && 4.1 < ground.min.x,
        ],
        [
          "centreOfTheContentIsInTheSpace",
          (): boolean =>
            ground !== null &&
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(
              closed,
              "stair-ground",
              {
                x: (ground.min.x + ground.max.x) / 2,
                y: (ground.min.y + ground.max.y) / 2,
                z: (ground.min.z + ground.max.z) / 2,
              },
            ),
        ],
      ]), {
        cornerIsInTheSpace: true,
        cornerIsOutsideTheContent: true,
        centreOfTheContentIsInTheSpace: true,
      }, "the declared cell puts a corner camera where the content is not");

    const landing: IAutoMovieSubjectBox | null =
      builtMeasurements.environmentSpaceContentBounds(
        closed,
        "stair-landing",
      );
    assert.deepEqual(namedFacts([
        ["measured", (): boolean => landing !== null],
        [
          "min",
          (): boolean =>
            landing !== null && vclose(landing.min, { x: 10, y: 1.9, z: 5.8 }),
        ],
        [
          "max",
          (): boolean =>
            landing !== null && vclose(landing.max, { x: 12, y: 3.9, z: 8.4 }),
        ],
      ]), { measured: true, min: true, max: true }, "a descendant space is measured on its own, referenced models included");

    const opened: IAutoMovieSubjectBox | null =
      builtMeasurements.environmentSpaceContentBounds(
        residence("open"),
        "stair-ground",
      );
    assert.deepEqual(namedFacts([
        ["measured", (): boolean => opened !== null],
        [
          "min",
          (): boolean =>
            opened !== null && vclose(opened.min, { x: 8.05, y: 0, z: 5.8 }),
        ],
        [
          "max",
          (): boolean =>
            opened !== null && vclose(opened.max, { x: 14, y: 4, z: 11 }),
        ],
      ]), { measured: true, min: true, max: true }, "an opened leaf is measured where it rests, not where it was authored");

    assert.deepEqual({
        bounds: builtMeasurements.environmentSpaceContentBounds(
          closed,
          "west-wing",
        ),
        nodes: AutoMovieEngineBuiltEnvironment.environmentSpaceNodes(
          closed,
          "west-wing",
        ),
      }, { bounds: null, nodes: [] }, "a space holding nothing answers null beside an empty node list");

    assert.deepEqual(throwsError(
        (): IAutoMovieSubjectBox | null =>
          builtMeasurements.environmentSpaceContentBounds(
            closed,
            "cellar",
          ),
        ['has no logical space "cellar"'],
      ), true, "an undeclared logical space is refused by name");
  });
});

describe("AutoMovieEngineBuiltEnvironment.environmentElementBounds", (): void => {
  function place(
    x: number,
    y: number,
    z: number,
    scale: IAutoMovieVector3 = { x: 1, y: 1, z: 1 },
  ): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale,
    };
  }

  function unitBox(id: string): IAutoMovieModel {
    return {
      ...makeProp([
        primitivePart("block", { type: "box", width: 1, height: 1, depth: 1 }),
      ]),
      id,
    };
  }

  /**
   * A work whose members are unit boxes at whole-metre placements.
   *
   * Every expected bound is the unit box's own half-metre reach, scaled by the
   * element's declared scale and carried down the parent chain by hand.
   */
  function work(doorState: string = "closed"): IAutoMovieBuiltEnvironment {
    return {
      version: 1,
      id: "work",
      units: "meter",
      buildings: [{ id: "unit", element: "root", space: "place" }],
      models: [unitBox("stone")],
      modelReferences: ["vault-mesh"],
      elements: [
        {
          id: "root",
          kind: "building",
          parent: null,
          transform: place(0, 0, 0),
          model: null,
          space: "place",
        },
        {
          // A grouping node that draws nothing and also offsets its child, so the
          // parent chain is exercised by the same fixture that pins the null.
          id: "wing",
          kind: "assembly",
          parent: "root",
          transform: place(10, 0, 0),
          model: null,
          space: "place",
        },
        {
          id: "chest",
          kind: "furniture",
          parent: "wing",
          transform: place(2, 0.5, 3, { x: 2, y: 1, z: 4 }),
          model: "stone",
          space: "place",
        },
        {
          id: "vault",
          kind: "vault",
          parent: "root",
          transform: place(4, 6, 7),
          model: "vault-mesh",
          space: "place",
        },
        {
          id: "leaf",
          kind: "door-leaf",
          parent: "root",
          transform: place(0, 1, 0),
          model: "stone",
          space: "place",
        },
      ],
      spaces: [{ id: "place", kind: "building", parent: null, cells: [] }],
      boundaries: [
        { id: "wall", kind: "wall", spaces: ["place"], elements: ["leaf"] },
      ],
      openings: [
        {
          id: "door",
          kind: "door",
          boundary: "wall",
          fill: "leaf",
          operation: {
            panels: [
              {
                id: "panel",
                element: "leaf",
                width: 1,
                height: 2,
                motion: {
                  kind: "prismatic",
                  axis: { x: -1, y: 0, z: 0 },
                  min: 0,
                  max: 0.9,
                },
              },
            ],
            states: [
              { id: "closed", panels: [{ panel: "panel", value: 0 }] },
              { id: "open", panels: [{ panel: "panel", value: 0.9 }] },
            ],
            state: doorState,
            hardware: [],
          },
        },
      ],
      connectors: [],
      surfaces: [],
      walkable: [],
    };
  }

  /**
   * Measure one element's staged world box and compare the space fold with the
   * union of selected elements.
   *
   * Scenarios:
   *
   * 1. The record validates, so nothing below is read off a malformed building.
   * 2. A placed element is its geometry's world box, its parent chain and its own
   *    scale included: the chest is a unit box scaled (2, 1, 4) at (2, 0.5, 3)
   *    under a wing standing at x 10, so it fills x 11..13, y 0..1, z 1..5.
   * 3. A transform-only element answers `null` rather than a point box at its
   *    origin. It draws nothing, which is the same reason a room's content bounds
   *    leaves it out, and a point box would be indistinguishable from a real
   *    member standing there.
   * 4. An id the record never declared answers `null` rather than throwing. The
   *    caller is resolving a locator project source authored, so an unresolved
   *    locator is that caller's finding to report.
   * 5. An element citing a runtime model reference the record does not own is a
   *    degenerate box at its own world origin, which is the one place the record
   *    does state.
   * 6. Opening the sliding leaf changes selected minimum/maximum coordinates by 0.9
   *    m within the existing tolerance, beside the closed authored placement.
   * 7. The space box matches the hand-computed union for the selected chest, vault
   *    and closed leaf.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls builtEnvironmentElementBounds and the space content fold after validating the authored graph. Numeric min/max, grouping/unknown nulls, external-origin fallback and selected open/closed leaf coordinates expose omitted parent placement, wrong scale, invented geometry or stale operating state; the space result is checked against literal union coordinates rather than comparing two product-generated boxes.
   * @evidence contracts/development/testing.md#independent-expectations The authored unit box scaled (2,1,4) under parent X 10 reaches (11,0,1)..(13,1,5); vault origin (4,6,7), leaf half-size 0.5 and travel -0.9 determine the remaining coordinates and union (-0.5,0,-0.5)..(13,6,7), using the original vclose tolerance. These static CPU coordinates are independent of the returned boxes but do not measure loaded external geometry, bone/skin deformation or GPU evaluation.
   * @evidence contracts/development/common.md#meaningful-documentation A scaled chest inherits parent placement, and a runtime vault contributes its origin. An absent ID and a transform group return null, while door travel changes bounds and feeds the expected room union.
   */
  test("measure one element's staged world box and compare the space fold with the union of selected elements", (): void => {
    const closed: IAutoMovieBuiltEnvironment = work();
    assert.deepEqual(AutoMovieEngineArchitecture.validateBuiltEnvironment({
        environment: closed,
      }).success, true, "the record validates");

    const chest: IAutoMovieSubjectBox | null =
      AutoMovieEngineBuiltEnvironment.environmentElementBounds(closed, "chest");
    assert.deepEqual(namedFacts([
        ["measured", (): boolean => chest !== null],
        [
          "min",
          (): boolean =>
            chest !== null && vclose(chest.min, { x: 11, y: 0, z: 1 }),
        ],
        [
          "max",
          (): boolean =>
            chest !== null && vclose(chest.max, { x: 13, y: 1, z: 5 }),
        ],
      ]), { measured: true, min: true, max: true }, "a placed element carries its parent chain and its own scale");

    assert.deepEqual({
        groupingNode: AutoMovieEngineBuiltEnvironment.environmentElementBounds(
          closed,
          "wing",
        ),
        undeclared: AutoMovieEngineBuiltEnvironment.environmentElementBounds(
          closed,
          "cellar-hatch",
        ),
      }, { groupingNode: null, undeclared: null }, "what draws nothing and what was never declared both answer null");

    const vault: IAutoMovieSubjectBox | null =
      AutoMovieEngineBuiltEnvironment.environmentElementBounds(closed, "vault");
    assert.deepEqual(namedFacts([
        ["measured", (): boolean => vault !== null],
        [
          "min",
          (): boolean =>
            vault !== null && vclose(vault.min, { x: 4, y: 6, z: 7 }),
        ],
        [
          "max",
          (): boolean =>
            vault !== null && vclose(vault.max, { x: 4, y: 6, z: 7 }),
        ],
      ]), { measured: true, min: true, max: true }, "a referenced model the record does not own stands at its own origin");

    const shut: IAutoMovieSubjectBox | null =
      AutoMovieEngineBuiltEnvironment.environmentElementBounds(closed, "leaf");
    const opened: IAutoMovieSubjectBox | null =
      AutoMovieEngineBuiltEnvironment.environmentElementBounds(
        work("open"),
        "leaf",
      );
    assert.deepEqual(namedFacts([
        ["bothMeasured", (): boolean => shut !== null && opened !== null],
        [
          "closed",
          (): boolean =>
            shut !== null && vclose(shut.min, { x: -0.5, y: 0.5, z: -0.5 }),
        ],
        [
          "opened",
          (): boolean =>
            opened !== null && vclose(opened.min, { x: -1.4, y: 0.5, z: -0.5 }),
        ],
        [
          "movedByExactlyTheTravel",
          (): boolean =>
            shut !== null &&
            opened !== null &&
            vclose(opened.max, { x: shut.max.x - 0.9, y: 1.5, z: 0.5 }),
        ],
      ]), {
        bothMeasured: true,
        closed: true,
        opened: true,
        movedByExactlyTheTravel: true,
      }, "a leaf is measured where it rests, not where it was authored");

    const space: IAutoMovieSubjectBox | null =
      builtMeasurements.environmentSpaceContentBounds(
        closed,
        "place",
      );
    assert.deepEqual(namedFacts([
        [
          "measured",
          (): boolean => space !== null && chest !== null && vault !== null,
        ],
        [
          "min",
          (): boolean =>
            space !== null && vclose(space.min, { x: -0.5, y: 0, z: -0.5 }),
        ],
        [
          "max",
          (): boolean =>
            space !== null && vclose(space.max, { x: 13, y: 6, z: 7 }),
        ],
      ]), { measured: true, min: true, max: true }, "the space fold is the union of the same element answers");
  });
});

describe("AutoMovieEngineBuiltEnvironment enclosure", (): void => {
  /**
   * Read exact boundary membership and inspect ids, authored kind labels,
   * realizing elements and face presence beside adjacency.
   *
   * Scenarios:
   *
   * 1. A room answers with its boundary whole. `hall` is enclosed by `north`, and
   *    the row states the `wall` kind and the `north-wall` element realizing it —
   *    the two facts a reduction to ids would have dropped, and the two that
   *    separate a built wall from a declared one.
   * 2. A boundary nothing builds is still returned, and is still distinguishable.
   *    `roof-deck`'s parapet is declared with an empty `elements`, so "the design
   *    says a parapet is here" and "something realizes it" stay separate
   *    answers.
   * 3. Matched exactly, not through containment. `site` contains both rooms and
   *    therefore both boundaries, and is enclosed by neither — the rule
   *    `builtEnvironmentAdjacentSpaces` and `builtEnvironmentSpaceConnectors`
   *    already follow, so asking a storey does not return every partition inside
   *    its rooms.
   * 4. The question `#2035` was filed for is now answerable on this design too:
   *    `hall` is enclosed by a wall and by nothing of kind `ceiling`, while the
   *    same design renders a reflected ceiling plan. Adjacency is asserted beside
   *    it as the control — it names the space on the far side and never the
   *    boundary that joined them, which is why the question had no home before.
   *    That case reads `kind` to describe this fixture and not to prescribe a
   *    check. `kind` is typed `string` and documented as an **open** label, so a
   *    third benchmark production spells its separations `interior-partition` and
   *    `floor-opening` without violating anything, and a consumer scanning for
   *    `"ceiling"` would find none and conclude wrongly. Making enclosure
   *    readable is what this query settles; what a reader may key on is `#2035`'s
   *    to decide, and every candidate answer — a canonical vocabulary, the face
   *    normal, the spaces plus geometry — needs this reader first.
   * 5. An unknown space is refused by name rather than answered with an empty list,
   *    which is the difference between "nothing encloses this room" and "there is
   *    no such room".
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls builtEnvironmentSpaceBoundaries and adjacency on the drawing fixture, checking boundary counts/ids, selected kind/elements, face presence, parent exclusion and an unknown-space error fragment. Dropping the unbuilt parapet, returning descendant boundaries or substituting adjacency ids would change these observations; the face's numeric contents and object identity are not asserted.
   * @evidence contracts/development/testing.md#independent-expectations The drawing fixture explicitly binds north to hall and a realized wall, and parapet to roof-deck with no realizing element; its parent site owns neither boundary directly, so the expected rows come from authored membership.
   * @evidence contracts/development/common.md#meaningful-documentation A built wall and an empty parapet both answer exact space queries. A containing parent receives neither result, a known room can lack a ceiling and an unknown room is refused.
   */
  test("read exact boundary membership and inspect ids, authored kind labels, realizing elements and face presence beside adjacency", (): void => {
    const environment: IAutoMovieBuiltEnvironment = canonicalDrawingEnvironment();
    function enclosureOf(space: string): IAutoMovieBuiltBoundary[] {
      return AutoMovieEngineBuiltEnvironment.environmentSpaceBoundaries(
        environment,
        space,
      );
    }

    const hall: IAutoMovieBuiltBoundary[] = enclosureOf("hall");
    const deck: IAutoMovieBuiltBoundary[] = enclosureOf("roof-deck");

    assert.deepEqual(namedFacts([
        ["a room is enclosed by one boundary", (): boolean => hall.length === 1],
        ["and it is the wall", (): boolean => hall[0]?.id === "north"],
        // This fixture calls its wall "wall"; kind remains an open authored label.
        // Realizing element ids distinguish its built wall from its unbuilt parapet.
        ["stating its kind", (): boolean => hall[0]?.kind === "wall"],
        [
          "and the element realizing it",
          (): boolean => hall[0]?.elements.join() === "north-wall",
        ],
        // Observe face presence, without claiming its numeric fields or identity.
        ["with its face intact", (): boolean => hall[0]?.face !== undefined],
        ["a roof deck is enclosed by one too", (): boolean => deck.length === 1],
        ["which is the parapet", (): boolean => deck[0]?.id === "parapet"],
        // Declared and unbuilt. The empty list is the answer, not a failure to
        // find one, so it must survive rather than be filtered out.
        ["that nothing realizes", (): boolean => deck[0]?.elements.length === 0],
      ]), {
        "a room is enclosed by one boundary": true,
        "and it is the wall": true,
        "stating its kind": true,
        "and the element realizing it": true,
        "with its face intact": true,
        "a roof deck is enclosed by one too": true,
        "which is the parapet": true,
        "that nothing realizes": true,
      }, "a space answers with the boundaries it is named on, whole");

    assert.deepEqual(namedFacts([
        // `site` is the parent of both rooms, so a containment rule would hand it
        // both boundaries and report the building as enclosed by its own interior.
        [
          "the building it all stands in is enclosed by nothing",
          (): boolean => enclosureOf("site").length === 0,
        ],
        // #2035 in one line, on this repository's own fixture: the design draws a
        // reflected ceiling plan and the room's own enclosure names no ceiling.
        // Read as a description of this design; `kind` is an open label and a
        // production may spell the same separation differently without being
        // wrong.
        [
          "and the room can now say so itself",
          (): boolean =>
            hall.some(
              (boundary: IAutoMovieBuiltBoundary): boolean =>
                boundary.kind === "ceiling",
            ) === false,
        ],
        // The control. Adjacency is the only derivation that ever read a
        // boundary, and it reports the space on the far side; the boundary that
        // put the two spaces in the same sentence is not in its answer, so it
        // could never have been asked what stands around a room.
        [
          "adjacency answers with the far space",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentAdjacentSpaces(
              environment,
              "hall",
            ).join() === "roof-deck",
        ],
        [
          "and never with the boundary enclosing it",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentAdjacentSpaces(
              environment,
              "hall",
            ).includes("north") === false,
        ],
      ]), {
        "the building it all stands in is enclosed by nothing": true,
        "and the room can now say so itself": true,
        "adjacency answers with the far space": true,
        "and never with the boundary enclosing it": true,
      }, "enclosure is matched exactly, and a missing ceiling is finally askable");

    // The refusal is read for the space id, so an unrelated throw cannot stand
    // in for it.
    assert.ok(throwsError(
        (): IAutoMovieBuiltBoundary[] =>
          AutoMovieEngineBuiltEnvironment.environmentSpaceBoundaries(
            environment,
            "cellar",
          ),
        ["cellar", "no logical space"],
      ), "an unknown space is refused by name");
  });
});

describe("AutoMovieEngineBuiltEnvironment multipart support", (): void => {
  function place(x: number, y: number, z: number): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  /**
   * A shelf: a back panel standing 1.8 m and two boards at 0.75 m and 1.4 m.
   *
   * The union of those three parts spans the floor to the panel's top and is
   * mostly air, which is the whole of the defect being pinned.
   */
  function shelfModel(): IAutoMovieModel {
    return {
      ...makeProp([
        {
          ...primitivePart("panel", {
            type: "box",
            width: 2,
            height: 1.8,
            depth: 0.05,
          }),
          transform: place(0, 0.9, -0.475),
        },
        {
          ...primitivePart("lower", {
            type: "box",
            width: 2,
            height: 0.05,
            depth: 1,
          }),
          transform: place(0, 0.75, 0),
        },
        {
          ...primitivePart("upper", {
            type: "box",
            width: 2,
            height: 0.05,
            depth: 1,
          }),
          transform: place(0, 1.4, 0),
        },
      ]),
      id: "shelf-model",
    };
  }

  function caseModel(): IAutoMovieModel {
    return {
      ...makeProp([
        primitivePart("case-box", {
          type: "box",
          width: 0.2,
          height: 0.28,
          depth: 0.2,
        }),
      ]),
      id: "case-model",
    };
  }

  /**
   * An L-shaped bench: two boards meeting at a corner, leaving a quarter open.
   *
   * The union of the two spans the whole square including the open quarter, which
   * is the notch a subject can stand in while standing over neither board.
   */
  function benchModel(): IAutoMovieModel {
    return {
      ...makeProp([
        {
          ...primitivePart("arm-x", {
            type: "box",
            width: 2,
            height: 0.1,
            depth: 0.5,
          }),
          transform: place(0, 0.5, -0.75),
        },
        {
          ...primitivePart("arm-z", {
            type: "box",
            width: 0.5,
            height: 0.1,
            depth: 1.5,
          }),
          transform: place(-0.75, 0.5, 0.25),
        },
      ]),
      id: "bench-model",
    };
  }

  /**
   * The same case standing in that open quarter.
   *
   * Its underside is exactly the boards' top, so a probe that reads the union box
   * answers `resting` with a zero gap — a confident yes about a body standing
   * over nothing at all.
   */
  function notchEnvironment(): IAutoMovieBuiltEnvironment {
    return {
      ...environment(),
      id: "bench-room",
      models: [benchModel(), caseModel()],
      elements: [
        {
          id: "root",
          kind: "building",
          parent: null,
          transform: place(0, 0, 0),
          model: null,
          space: "whole",
        },
        {
          id: "bench",
          kind: "equipment",
          parent: "root",
          transform: place(0, 0, 0),
          model: "bench-model",
          space: "whole",
        },
        {
          id: "case",
          kind: "equipment",
          parent: "root",
          transform: place(0.5, 0.69, 0.5),
          model: "case-model",
          space: "whole",
        },
      ],
    };
  }

  /**
   * One shelf and a case resting exactly on its lower board.
   *
   * `0.775` is the board's top: `0.75 + 0.05 / 2`. The case's own box is 0.28
   * high about its origin, so an origin at `0.915` puts its underside at `0.775`
   * — zero gap, zero interpenetration.
   */
  function environment(): IAutoMovieBuiltEnvironment {
    return {
      version: 1,
      id: "records-room",
      units: "meter",
      buildings: [{ id: "room", element: "root", space: "whole" }],
      models: [shelfModel(), caseModel()],
      modelReferences: [],
      elements: [
        {
          id: "root",
          kind: "building",
          parent: null,
          transform: place(0, 0, 0),
          model: null,
          space: "whole",
        },
        {
          id: "shelf",
          kind: "equipment",
          parent: "root",
          transform: place(0, 0, 0),
          model: "shelf-model",
          space: "whole",
        },
        {
          id: "case",
          kind: "equipment",
          parent: "root",
          transform: place(0, 0.915, 0),
          model: "case-model",
          space: "whole",
        },
      ],
      spaces: [{ id: "whole", kind: "building", parent: null, cells: [] }],
      boundaries: [],
      openings: [],
      connectors: [],
      surfaces: [],
      populations: [],
      walkable: [],
    };
  }

  /**
   * Probe support and overlap using part boxes, retaining the union box for
   * extent reporting.
   *
   * Scenarios:
   *
   * 1. The union box is still what `builtEnvironmentPlacementBounds` reports, and it
   *    is still mostly air — the defect is what was read from it, not the box.
   * 2. The parts resolve separately, one box per drawn part.
   * 3. A case seated on the lower board is `resting`, because the bearing face is
   *    the board it is over rather than the panel behind it.
   * 4. The same case does not overlap the shelf, because no part of the shelf shares
   *    volume with it.
   * 5. A case pushed into the board still reports `sunk`, so tightening the boxes
   *    did not cost the answers that were already right.
   * 6. The whole-building sweeps agree with the named queries. The support sweep
   *    finds nothing floating, because the case is borne by the board; the
   *    overlap sweep finds no pair, because no part of the shelf shares volume
   *    with it.
   * 7. The sweeps still report the case that is genuinely wrong: pushed into the
   *    board, it comes back as an intersecting pair.
   * 8. A case standing in the open quarter of an L-shaped bench is over no part of
   *    it, and says so. Falling back to the union where a subject is over none of
   *    the parts would answer `resting` with a zero gap here, which is the same
   *    box-for-a-body mistake in the one place the notch makes it visible. The
   *    sweeps are the surface the defect was reported from. They take the
   *    environment and nothing else, so they are what an author runs over a
   *    finished building, and a named-pair fix that left them reading union boxes
   *    would have fixed the query nobody ran.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls placement/part bounds, named support/overlap and whole-building sweeps, observing shelf union Y, three part boxes, lower-board top, seated/sunk/not-over-support states, signed gap and pair counts/positive volume. Reading the shelf union as occupied material would falsely float or overlap the seated case; reading the bench union as support would fill the notch.
   * @evidence contracts/development/testing.md#independent-expectations Authored board top 0.75+0.05/2=0.775 and case underside 0.915-0.28/2 coincide under the original nclose tolerance. Lowering the case origin to 0.85 penetrates that board, while the L-bench's missing quarter leaves the case over neither part. Literal states/counts and positive overlap volume are independent of returned sweep output; calling validateBuiltEnvironment here does not assert its returned success.
   * @evidence contracts/development/common.md#meaningful-documentation Separate shelf boards make the placed case rest without overlap, despite the larger union box. Penetration changes the named and whole-building findings, and the open part of the L-shaped bench bears nothing.
   */
  test("probe support and overlap using part boxes, retaining the union box for extent reporting", (): void => {
    const world: IAutoMovieBuiltEnvironment = environment();
    AutoMovieEngineArchitecture.validateBuiltEnvironment({ environment: world });

    const union: IAutoMovieBuiltPlacementBounds | null =
      builtMeasurements.environmentPlacementBounds({
        environment: world,
        target: { kind: "element", id: "shelf" },
      });
    const parts: IAutoMovieSubjectBox[] | null =
      AutoMovieEngineBuiltEnvironment.environmentElementPartBounds(
        world,
        "shelf",
      );
    const support: IAutoMovieBuiltSupportResult =
      builtMeasurements.environmentSupportStatus({
        environment: world,
        query: {
          kind: "bearing",
          subject: { kind: "element", id: "case" },
          support: { kind: "element", id: "shelf" },
        },
      });
    const overlap: IAutoMovieBuiltPlacementOverlapResult =
      builtMeasurements.environmentPlacementOverlap({
        environment: world,
        left: { kind: "element", id: "case" },
        right: { kind: "element", id: "shelf" },
      });

    const sunkWorld: IAutoMovieBuiltEnvironment = environment();
    sunkWorld.elements = sunkWorld.elements.map(
      (element: IAutoMovieBuiltElement): IAutoMovieBuiltElement =>
        element.id === "case"
          ? { ...element, transform: place(0, 0.85, 0) }
          : element,
    );
    const sweep: IAutoMovieBuiltSupportSweepReport =
      builtMeasurements.environmentSupportSweep({
        environment: world,
      });
    const overlaps: IAutoMovieBuiltPlacementOverlapReport =
      builtMeasurements.environmentPlacementOverlapSweep({
        environment: world,
      });
    const sunkOverlaps: IAutoMovieBuiltPlacementOverlapReport =
      builtMeasurements.environmentPlacementOverlapSweep({
        environment: sunkWorld,
      });
    const notch: IAutoMovieBuiltSupportResult =
      builtMeasurements.environmentSupportStatus({
        environment: notchEnvironment(),
        query: {
          kind: "bearing",
          subject: { kind: "element", id: "case" },
          support: { kind: "element", id: "bench" },
        },
      });
    const sunk: IAutoMovieBuiltSupportResult =
      builtMeasurements.environmentSupportStatus({
        environment: sunkWorld,
        query: {
          kind: "bearing",
          subject: { kind: "element", id: "case" },
          support: { kind: "element", id: "shelf" },
        },
      });

    assert.deepEqual(namedFacts([
        // The reported box is unchanged: this is about what is read from it.
        [
          "the union box still spans the whole shelf",
          (): boolean =>
            union !== null && nclose(union.min.y, 0) && nclose(union.max.y, 1.8),
        ],
        ["the parts resolve one box each", (): boolean => parts?.length === 3],
        [
          "and the lower board's top is where the case sits",
          (): boolean =>
            parts !== null &&
            parts.some((part: IAutoMovieSubjectBox): boolean =>
              nclose(part.max.y, 0.775),
            ),
        ],
        // The defect: this was `floating` by 1.025 m, the height of a panel the
        // case is nowhere near.
        ["the seated case rests", (): boolean => support.status === "resting"],
        [
          "with no gap",
          (): boolean => support.gap !== null && nclose(support.gap, 0),
        ],
        // The paired defect: the union box swallowed the case whole.
        [
          "and does not overlap its shelf",
          (): boolean => overlap.status === "separate",
        ],
        // Tighter boxes must not cost an answer that was already right.
        [
          "a case pushed into the board is sunk",
          (): boolean => sunk.status === "sunk",
        ],
        // The sweeps are where the eight false findings came from.
        [
          "the support sweep finds nothing floating",
          (): boolean => sweep.floating.length === 0 && sweep.borne > 0,
        ],
        [
          "and the overlap sweep finds no pair",
          (): boolean => overlaps.pairs.length === 0,
        ],
        [
          "a case in an L-shaped bench's notch is over no part of it",
          (): boolean =>
            notch.status === "not-over-support" && notch.gap === null,
        ],
        [
          "while the sunk case is still reported as intersecting",
          (): boolean =>
            sunkOverlaps.pairs.length === 1 && sunkOverlaps.pairs[0]!.volume > 0,
        ],
      ]), {
        "the union box still spans the whole shelf": true,
        "the parts resolve one box each": true,
        "and the lower board's top is where the case sits": true,
        "the seated case rests": true,
        "with no gap": true,
        "and does not overlap its shelf": true,
        "a case pushed into the board is sunk": true,
        "the support sweep finds nothing floating": true,
        "and the overlap sweep finds no pair": true,
        "a case in an L-shaped bench's notch is over no part of it": true,
        "while the sunk case is still reported as intersecting": true,
      }, "a placement probe reads a multi-part support by its parts");
  });
});

describe("AutoMovieEngineBuiltEnvironment placement", (): void => {
  /**
   * Resolve placement bounds and classify bearing, suspension and named-neighbour
   * overlap under disclosed measurement bases.
   *
   * Scenarios:
   *
   * 1. An environment-owned element and a compact three-member population return
   *    hand-derived world boxes and preserve their different measurement bases.
   * 2. A missing element and a transform-only group remain unresolved, while an
   *    element citing a runtime model reference resolves to the one world origin
   *    the record does state and labels that box `element-origin-point`.
   * 3. Bearing against an element and an authored surface classifies exact contact,
   *    positive gap, penetration, no planar support, and the exact tolerance
   *    boundary; omitted tolerance takes the deterministic default.
   * 4. The resolved chandelier/ceiling suspension returns suspended; bearing cases
   *    with each unresolved-side combination name the missing side and retain the
   *    known side's basis.
   * 5. Negative and non-finite tolerances are refused rather than silently changing
   *    the meaning of contact.
   * 6. Named-neighbour bounds distinguish positive-volume overlap, exact face
   *    contact, separation, conservative population involvement, and unresolved
   *    operands without expanding population members.
   * 7. An extent-free body is never silently confused with a measured one: it bears
   *    from its origin and clears its neighbour, and both answers carry the basis
   *    that says no volume was measured.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls placement bounds, support status and pair overlap after graph validation, checking min/max/basis records, bearing gaps and statuses, resolved suspension, ordered unresolved sides and invalid-tolerance throws. Lost measurement provenance, a strict rather than inclusive tolerance boundary or conflating unresolved with separate contradicts these returned records.
   * @evidence contracts/development/testing.md#independent-expectations The authored unit cube at Y 1.5 reaches Y 1..2 above a slab top at 1; offsets ±0.25 and tolerance 0.25 determine resting/floating/sunk outcomes under the original nclose limits. Three grid slots at X -1/0/1 and prototype half-width 0.5 fix population bounds X -1.5..1.5; literal basis/status/id arrays fix categorical results. Suspension tests resolution rather than physical attachment, and the external model contributes only its stated origin.
   * @evidence contracts/development/common.md#meaningful-documentation Element and population bounds, exact bearing, gaps, penetration and no support give distinct placement results. Suspension, unresolved and origin-only inputs, tolerance errors and neighbour overlaps exercise the other query outcomes.
   */
  test("resolve placement bounds and classify bearing, suspension and named-neighbour overlap under disclosed measurement bases", (): void => {
    const source: IAutoMovieBuiltEnvironment = builtPlacementTestEnvironment();
    assert.deepEqual(AutoMovieEngineArchitecture.validateBuiltEnvironment({
        environment: source,
      }).success, true, "the authored environment is valid");

    assert.ok(((): boolean => {
        const observed: IAutoMovieBuiltPlacementBounds | null =
          builtMeasurements.environmentPlacementBounds({
            environment: source,
            target: builtPlacementTestBody("element", "resting"),
          });
        return (
          typeof observed === "object" &&
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 3 &&
          Object.hasOwn(observed, "min") &&
          typeof observed["min"] === "object" &&
          typeof observed["min"] === "object" &&
          observed["min"] !== null &&
          observed["min"] !== undefined &&
          Object.keys(observed["min"]).length === 3 &&
          Object.hasOwn(observed["min"], "x") &&
          typeof observed["min"]["x"] === "number" &&
          nclose(observed["min"]["x"], -0.5) &&
          Object.hasOwn(observed["min"], "y") &&
          typeof observed["min"]["y"] === "number" &&
          nclose(observed["min"]["y"], 1) &&
          Object.hasOwn(observed["min"], "z") &&
          typeof observed["min"]["z"] === "number" &&
          nclose(observed["min"]["z"], -0.5) &&
          Object.hasOwn(observed, "max") &&
          typeof observed["max"] === "object" &&
          typeof observed["max"] === "object" &&
          observed["max"] !== null &&
          observed["max"] !== undefined &&
          Object.keys(observed["max"]).length === 3 &&
          Object.hasOwn(observed["max"], "x") &&
          typeof observed["max"]["x"] === "number" &&
          nclose(observed["max"]["x"], 0.5) &&
          Object.hasOwn(observed["max"], "y") &&
          typeof observed["max"]["y"] === "number" &&
          nclose(observed["max"]["y"], 2) &&
          Object.hasOwn(observed["max"], "z") &&
          typeof observed["max"]["z"] === "number" &&
          nclose(observed["max"]["z"], 0.5) &&
          Object.hasOwn(observed, "basis") &&
          observed["basis"] === "element-geometry-bounds"
        );
      })(), "element world bounds");
    assert.ok(((): boolean => {
        const observed: IAutoMovieBuiltPlacementBounds | null =
          builtMeasurements.environmentPlacementBounds({
            environment: source,
            target: builtPlacementTestBody("population", "flags"),
          });
        return (
          typeof observed === "object" &&
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 3 &&
          Object.hasOwn(observed, "min") &&
          typeof observed["min"] === "object" &&
          typeof observed["min"] === "object" &&
          observed["min"] !== null &&
          observed["min"] !== undefined &&
          Object.keys(observed["min"]).length === 3 &&
          Object.hasOwn(observed["min"], "x") &&
          typeof observed["min"]["x"] === "number" &&
          nclose(observed["min"]["x"], -1.5) &&
          Object.hasOwn(observed["min"], "y") &&
          typeof observed["min"]["y"] === "number" &&
          nclose(observed["min"]["y"], 1) &&
          Object.hasOwn(observed["min"], "z") &&
          typeof observed["min"]["z"] === "number" &&
          nclose(observed["min"]["z"], 3.5) &&
          Object.hasOwn(observed, "max") &&
          typeof observed["max"] === "object" &&
          typeof observed["max"] === "object" &&
          observed["max"] !== null &&
          observed["max"] !== undefined &&
          Object.keys(observed["max"]).length === 3 &&
          Object.hasOwn(observed["max"], "x") &&
          typeof observed["max"]["x"] === "number" &&
          nclose(observed["max"]["x"], 1.5) &&
          Object.hasOwn(observed["max"], "y") &&
          typeof observed["max"]["y"] === "number" &&
          nclose(observed["max"]["y"], 2) &&
          Object.hasOwn(observed["max"], "z") &&
          typeof observed["max"]["z"] === "number" &&
          nclose(observed["max"]["z"], 4.5) &&
          Object.hasOwn(observed, "basis") &&
          observed["basis"] === "population-placement-bounds"
        );
      })(), "compact population world bounds");
    assert.deepEqual(builtMeasurements.environmentPlacementBounds({
        environment: source,
        target: builtPlacementTestBody("element", "missing"),
      }), null, "unknown element has no invented bounds");
    assert.deepEqual(builtMeasurements.environmentPlacementBounds({
        environment: source,
        target: builtPlacementTestBody("element", "root"),
      }), null, "transform-only element has no invented bounds");
    assert.ok(((): boolean => {
        const observed: IAutoMovieBuiltPlacementBounds | null =
          builtMeasurements.environmentPlacementBounds({
            environment: source,
            target: builtPlacementTestBody("element", "external"),
          });
        return (
          typeof observed === "object" &&
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 3 &&
          Object.hasOwn(observed, "min") &&
          typeof observed["min"] === "object" &&
          typeof observed["min"] === "object" &&
          observed["min"] !== null &&
          observed["min"] !== undefined &&
          Object.keys(observed["min"]).length === 3 &&
          Object.hasOwn(observed["min"], "x") &&
          typeof observed["min"]["x"] === "number" &&
          nclose(observed["min"]["x"], 0) &&
          Object.hasOwn(observed["min"], "y") &&
          typeof observed["min"]["y"] === "number" &&
          nclose(observed["min"]["y"], 1) &&
          Object.hasOwn(observed["min"], "z") &&
          typeof observed["min"]["z"] === "number" &&
          nclose(observed["min"]["z"], 0) &&
          Object.hasOwn(observed, "max") &&
          typeof observed["max"] === "object" &&
          typeof observed["max"] === "object" &&
          observed["max"] !== null &&
          observed["max"] !== undefined &&
          Object.keys(observed["max"]).length === 3 &&
          Object.hasOwn(observed["max"], "x") &&
          typeof observed["max"]["x"] === "number" &&
          nclose(observed["max"]["x"], 0) &&
          Object.hasOwn(observed["max"], "y") &&
          typeof observed["max"]["y"] === "number" &&
          nclose(observed["max"]["y"], 1) &&
          Object.hasOwn(observed["max"], "z") &&
          typeof observed["max"]["z"] === "number" &&
          nclose(observed["max"]["z"], 0) &&
          Object.hasOwn(observed, "basis") &&
          observed["basis"] === "element-origin-point"
        );
      })(), "referenced model without local geometry is its stated origin point");
    assert.deepEqual(builtMeasurements.environmentPlacementBounds({
        environment: source,
        target: builtPlacementTestBody("population", "missing"),
      }), null, "unknown population has no invented bounds");
    const unpopulated: IAutoMovieBuiltEnvironment = builtPlacementTestEnvironment();
    delete unpopulated.populations;
    assert.deepEqual(builtMeasurements.environmentPlacementBounds({
        environment: unpopulated,
        target: builtPlacementTestBody("population", "flags"),
      }), null, "a record declaring no populations at all resolves none");

    const population: IAutoMovieBuiltPopulation = source.populations![0]!;
    const outsideBuilding: IAutoMovieBuiltEnvironment = {
      ...source,
      populations: [{
        ...population,
        set: {
          ...population.set,
          layout: { kind: "along-route", route: "outside", lateralJitter: 0 },
        },
      }],
    };
    const content = AutoMovieEngineBuiltEnvironment.environmentSpaceContentBounds(
      outsideBuilding,
      population.space,
    );
    assert.ok(!content.success);
    assert.ok(content.value, "existing room contents remain measurable");
    assert.deepEqual(
      content.value,
      builtMeasurements.environmentSpaceContentBounds(unpopulated, population.space),
    );
    assert.deepEqual(
      content.errors.map(({ kind, path, location }) => [kind, path, location?.subject]),
      [["type", "$input.populations[0].set.layout.kind", population.set.id]],
    );

    function bearing(
      subjectId: string,
      target: IAutoMovieBuiltPlacementSupportLocator = builtPlacementTestSupport("element", "slab"),
      tolerance?: number,
    ): IAutoMovieBuiltSupportResult {
      return builtMeasurements.environmentSupportStatus({
        environment: source,
        query: {
          subject: builtPlacementTestBody("element", subjectId),
          support: target,
          kind: "bearing",
          ...(tolerance === undefined ? {} : { tolerance }),
        },
      });
    }
    assert.ok(((): boolean => {
        const observed: IAutoMovieBuiltSupportResult = bearing("resting");
        return (
          typeof observed === "object" &&
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 5 &&
          Object.hasOwn(observed, "status") &&
          observed["status"] === "resting" &&
          Object.hasOwn(observed, "gap") &&
          typeof observed["gap"] === "number" &&
          nclose(observed["gap"], 0) &&
          Object.hasOwn(observed, "unresolved") &&
          Array.isArray(observed["unresolved"]) &&
          observed["unresolved"].length === 0 &&
          Object.hasOwn(observed, "subjectBasis") &&
          observed["subjectBasis"] === "element-geometry-bounds" &&
          Object.hasOwn(observed, "supportBasis") &&
          observed["supportBasis"] === "element-geometry-bounds"
        );
      })(), "resting on element support");
    assert.ok(((): boolean => {
        const observed: IAutoMovieBuiltSupportResult = bearing("floating");
        return (
          typeof observed === "object" &&
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 5 &&
          Object.hasOwn(observed, "status") &&
          observed["status"] === "floating" &&
          Object.hasOwn(observed, "gap") &&
          typeof observed["gap"] === "number" &&
          nclose(observed["gap"], 0.25) &&
          Object.hasOwn(observed, "unresolved") &&
          Array.isArray(observed["unresolved"]) &&
          observed["unresolved"].length === 0 &&
          Object.hasOwn(observed, "subjectBasis") &&
          observed["subjectBasis"] === "element-geometry-bounds" &&
          Object.hasOwn(observed, "supportBasis") &&
          observed["supportBasis"] === "element-geometry-bounds"
        );
      })(), "floating above element support");
    assert.ok(((): boolean => {
        const observed: IAutoMovieBuiltSupportResult = bearing("sunk");
        return (
          typeof observed === "object" &&
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 5 &&
          Object.hasOwn(observed, "status") &&
          observed["status"] === "sunk" &&
          Object.hasOwn(observed, "gap") &&
          typeof observed["gap"] === "number" &&
          nclose(observed["gap"], -0.25) &&
          Object.hasOwn(observed, "unresolved") &&
          Array.isArray(observed["unresolved"]) &&
          observed["unresolved"].length === 0 &&
          Object.hasOwn(observed, "subjectBasis") &&
          observed["subjectBasis"] === "element-geometry-bounds" &&
          Object.hasOwn(observed, "supportBasis") &&
          observed["supportBasis"] === "element-geometry-bounds"
        );
      })(), "sunk into element support");
    assert.deepEqual(bearing("off-support"), {
        status: "not-over-support",
        gap: null,
        unresolved: [],
        subjectBasis: "element-geometry-bounds",
        supportBasis: "element-geometry-bounds",
      }, "element standing outside named support");
    assert.ok(((): boolean => {
        const observed: IAutoMovieBuiltSupportResult = bearing(
          "floating",
          builtPlacementTestSupport("element", "slab"),
          0.25,
        );
        return (
          typeof observed === "object" &&
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 5 &&
          Object.hasOwn(observed, "status") &&
          observed["status"] === "resting" &&
          Object.hasOwn(observed, "gap") &&
          typeof observed["gap"] === "number" &&
          nclose(observed["gap"], 0.25) &&
          Object.hasOwn(observed, "unresolved") &&
          Array.isArray(observed["unresolved"]) &&
          observed["unresolved"].length === 0 &&
          Object.hasOwn(observed, "subjectBasis") &&
          observed["subjectBasis"] === "element-geometry-bounds" &&
          Object.hasOwn(observed, "supportBasis") &&
          observed["supportBasis"] === "element-geometry-bounds"
        );
      })(), "exact tolerance boundary is resting");
    assert.ok(((): boolean => {
        const observed: IAutoMovieBuiltSupportResult = bearing(
          "resting",
          builtPlacementTestSupport("surface", "floor-surface"),
        );
        return (
          typeof observed === "object" &&
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 5 &&
          Object.hasOwn(observed, "status") &&
          observed["status"] === "resting" &&
          Object.hasOwn(observed, "gap") &&
          typeof observed["gap"] === "number" &&
          nclose(observed["gap"], 0) &&
          Object.hasOwn(observed, "unresolved") &&
          Array.isArray(observed["unresolved"]) &&
          observed["unresolved"].length === 0 &&
          Object.hasOwn(observed, "subjectBasis") &&
          observed["subjectBasis"] === "element-geometry-bounds" &&
          Object.hasOwn(observed, "supportBasis") &&
          observed["supportBasis"] === "surface-height-rule"
        );
      })(), "authored support surface uses its height rule");
    assert.ok(((): boolean => {
        const observed: IAutoMovieBuiltSupportResult = bearing(
          "population-resting",
          builtPlacementTestSupport("population", "flags"),
        );
        return (
          typeof observed === "object" &&
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 5 &&
          Object.hasOwn(observed, "status") &&
          observed["status"] === "resting" &&
          Object.hasOwn(observed, "gap") &&
          typeof observed["gap"] === "number" &&
          nclose(observed["gap"], 0) &&
          Object.hasOwn(observed, "unresolved") &&
          Array.isArray(observed["unresolved"]) &&
          observed["unresolved"].length === 0 &&
          Object.hasOwn(observed, "subjectBasis") &&
          observed["subjectBasis"] === "element-geometry-bounds" &&
          Object.hasOwn(observed, "supportBasis") &&
          observed["supportBasis"] === "population-placement-bounds"
        );
      })(), "compact population can be the named support without expansion");

    assert.ok(((): boolean => {
        const observed: IAutoMovieBuiltSupportResult = bearing("external");
        return (
          typeof observed === "object" &&
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 5 &&
          Object.hasOwn(observed, "status") &&
          observed["status"] === "resting" &&
          Object.hasOwn(observed, "gap") &&
          typeof observed["gap"] === "number" &&
          nclose(observed["gap"], 0) &&
          Object.hasOwn(observed, "unresolved") &&
          Array.isArray(observed["unresolved"]) &&
          observed["unresolved"].length === 0 &&
          Object.hasOwn(observed, "subjectBasis") &&
          observed["subjectBasis"] === "element-origin-point" &&
          Object.hasOwn(observed, "supportBasis") &&
          observed["supportBasis"] === "element-geometry-bounds"
        );
      })(), "a body the record carries no vertices for is probed as its origin");

    assert.deepEqual(builtMeasurements.environmentSupportStatus({
        environment: source,
        query: {
          subject: builtPlacementTestBody("element", "chandelier"),
          support: builtPlacementTestSupport("element", "ceiling"),
          kind: "suspended",
        },
      }), {
        status: "suspended",
        gap: null,
        unresolved: [],
        subjectBasis: "element-geometry-bounds",
        supportBasis: "element-geometry-bounds",
      }, "authored chandelier suspension");
    assert.deepEqual(bearing("missing"), {
        status: "unresolved",
        gap: null,
        unresolved: ["subject"],
        subjectBasis: null,
        supportBasis: "element-geometry-bounds",
      }, "unresolved subject retains support basis");
    assert.deepEqual(bearing("resting", builtPlacementTestSupport("surface", "missing")), {
        status: "unresolved",
        gap: null,
        unresolved: ["support"],
        subjectBasis: "element-geometry-bounds",
        supportBasis: null,
      }, "unresolved support retains subject basis");
    assert.deepEqual(bearing("missing", builtPlacementTestSupport("element", "missing")), {
        status: "unresolved",
        gap: null,
        unresolved: ["subject", "support"],
        subjectBasis: null,
        supportBasis: null,
      }, "both unresolved sides are named in stable order");
    const degenerate: IAutoMovieBuiltEnvironment = builtPlacementTestEnvironment();
    degenerate.surfaces[0]!.surface.polygon = [];
    assert.deepEqual(builtMeasurements.environmentSupportStatus({
        environment: degenerate,
        query: {
          subject: builtPlacementTestBody("element", "resting"),
          support: builtPlacementTestSupport("surface", "floor-surface"),
          kind: "bearing",
        },
      }).status, "unresolved", "surface with no measurable face is unresolved");
    const invalidTolerance = AutoMovieEngineBuiltEnvironment.environmentSupportStatus({
      environment: source,
      query: {
        subject: builtPlacementTestBody("element", "resting"),
        support: builtPlacementTestSupport("element", "slab"),
        kind: "bearing",
        tolerance: -1,
      },
    });
    assert.ok(!invalidTolerance.success, "negative tolerance is refused");
    assert.equal(invalidTolerance.value, null);
    assert.deepEqual(
      invalidTolerance.errors.map(({ path, value }) => [path, value]),
      [["$input.query.tolerance", -1]],
    );

    function overlap(
      left: string,
      right: string,
    ): IAutoMovieBuiltPlacementOverlapResult {
      return builtMeasurements.environmentPlacementOverlap({
        environment: source,
        left: builtPlacementTestBody("element", left),
        right: builtPlacementTestBody("element", right),
      });
    }
    assert.deepEqual(overlap("resting", "overlap-neighbour"), {
        status: "overlapping",
        unresolved: [],
        leftBasis: "element-geometry-bounds",
        rightBasis: "element-geometry-bounds",
      }, "positive-volume neighbour overlap");
    assert.deepEqual(overlap("resting", "touch-neighbour"), {
        status: "separate",
        unresolved: [],
        leftBasis: "element-geometry-bounds",
        rightBasis: "element-geometry-bounds",
      }, "exact face contact is not overlap");
    assert.deepEqual(overlap("resting", "off-support"), {
        status: "separate",
        unresolved: [],
        leftBasis: "element-geometry-bounds",
        rightBasis: "element-geometry-bounds",
      }, "separated neighbours");
    assert.deepEqual(builtMeasurements.environmentPlacementOverlap({
        environment: source,
        left: builtPlacementTestBody("population", "flags"),
        right: builtPlacementTestBody("element", "off-support"),
      }), {
        status: "separate",
        unresolved: [],
        leftBasis: "population-placement-bounds",
        rightBasis: "element-geometry-bounds",
      }, "population overlap preserves conservative basis");
    assert.deepEqual(overlap("external", "resting"), {
        status: "separate",
        unresolved: [],
        leftBasis: "element-origin-point",
        rightBasis: "element-geometry-bounds",
      }, "an extent-free operand clears its neighbour under a disclosed basis");
    assert.deepEqual(builtMeasurements.environmentPlacementOverlap({
        environment: source,
        left: builtPlacementTestBody("element", "missing-left"),
        right: builtPlacementTestBody("population", "missing-right"),
      }), {
        status: "unresolved",
        unresolved: ["left", "right"],
        leftBasis: null,
        rightBasis: null,
      }, "both unresolved overlap operands are named");
  });
});

describe("AutoMovieEngineBuiltEnvironment.environmentSpacePopulations", (): void => {
  function place(x: number, y: number, z: number): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  function box(
    id: string,
    min: IAutoMovieVector3,
    max: IAutoMovieVector3,
  ): IAutoMovieConvexSpaceCell {
    return {
      id,
      planes: [
        { normal: { x: 1, y: 0, z: 0 }, offset: max.x },
        { normal: { x: -1, y: 0, z: 0 }, offset: -min.x },
        { normal: { x: 0, y: 1, z: 0 }, offset: max.y },
        { normal: { x: 0, y: -1, z: 0 }, offset: -min.y },
        { normal: { x: 0, y: 0, z: 1 }, offset: max.z },
        { normal: { x: 0, y: 0, z: -1 }, offset: -min.z },
      ],
    };
  }

  function unitBox(id: string): IAutoMovieModel {
    return {
      ...makeProp([
        primitivePart("block", { type: "box", width: 1, height: 1, depth: 1 }),
      ]),
      id,
    };
  }

  /** One compact field laid on a whole-metre grid, so every bound is arithmetic. */
  function field(input: {
    id: string;
    space: string;
    anchor: IAutoMovieVector3;
    columns: number;
    rows: number;
    count: number;
    spacing: { x: number; z: number };
  }): IAutoMovieBuiltPopulation {
    return {
      space: input.space,
      prototypeBounds: {
        min: { x: -0.5, y: 0, z: -0.5 },
        max: { x: 0.5, y: 1, z: 0.5 },
      },
      set: {
        id: input.id,
        model: `${input.id}-model`,
        count: input.count,
        layout: {
          kind: "grid",
          rows: input.rows,
          columns: input.columns,
          spacing: input.spacing,
        },
        anchor: input.anchor,
        facingDeg: 0,
        seed: 7,
        variation: {
          scale: { min: 1, max: 1 },
          palette: ["#808080"],
          traits: [],
        },
      } satisfies IAutoMovieInstanceSetDesign,
    };
  }

  /**
   * A residence whose rooms are furnished by populations as much as by elements.
   *
   * Every population is a whole-metre grid centred on its own anchor, so each
   * expected box is hand arithmetic over `(column - (columns - 1) / 2) *
   * spacing.x` and `row * spacing.z` rather than a transcript of what the query
   * printed.
   */
  function residence(): IAutoMovieBuiltEnvironment {
    return {
      version: 1,
      id: "residence",
      units: "meter",
      buildings: [
        { id: "residence-unit", element: "residence-root", space: "residence" },
      ],
      models: [unitBox("stone")],
      modelReferences: [],
      elements: [
        {
          id: "residence-root",
          kind: "building",
          parent: null,
          transform: place(0, 0, 0),
          model: null,
          space: "residence",
        },
        {
          id: "hall-table",
          kind: "furniture",
          parent: "residence-root",
          transform: place(5, 0.5, 4),
          model: "stone",
          space: "great-hall",
        },
        {
          id: "solar-chest",
          kind: "furniture",
          parent: "residence-root",
          transform: place(15, 0.5, 4),
          model: "stone",
          space: "solar",
        },
      ],
      populations: [
        // The hall's own flagging: 3 columns by 2 rows about (5, 0, 2), so
        // x runs 5 - 2 .. 5 + 2 and z runs 2 .. 2 + 2.
        field({
          id: "hall-flags",
          space: "great-hall",
          anchor: { x: 5, y: 0, z: 2 },
          columns: 3,
          rows: 2,
          count: 6,
          spacing: { x: 2, z: 2 },
        }),
        // The undercroft holds nothing but casks: the boundary case where a room
        // is furnished entirely by a population.
        field({
          id: "undercroft-casks",
          space: "undercroft",
          anchor: { x: 2, y: -2.5, z: 3 },
          columns: 2,
          rows: 2,
          count: 4,
          spacing: { x: 1.5, z: 1.5 },
        }),
        // The slate covers the whole work, so it names the building's own space
        // rather than any one room beneath it.
        field({
          id: "roof-slate",
          space: "residence",
          anchor: { x: 10, y: 9, z: 0 },
          columns: 4,
          rows: 3,
          count: 12,
          spacing: { x: 5, z: 5 },
        }),
        // One authored paving run crossing a room boundary, declared as the two
        // populations it actually is.
        field({
          id: "paving-hall",
          space: "great-hall",
          anchor: { x: 3, y: 0, z: 6 },
          columns: 2,
          rows: 2,
          count: 4,
          spacing: { x: 2, z: 2 },
        }),
        field({
          id: "paving-porch",
          space: "porch",
          anchor: { x: 3, y: 0, z: 10 },
          columns: 2,
          rows: 2,
          count: 4,
          spacing: { x: 2, z: 2 },
        }),
      ],
      spaces: [
        { id: "residence", kind: "building", parent: null, cells: [] },
        {
          id: "great-hall",
          kind: "hall",
          parent: "residence",
          cells: [
            box("great-hall-cell", { x: 0, y: 0, z: 0 }, { x: 10, y: 5, z: 8 }),
          ],
        },
        {
          id: "undercroft",
          kind: "cellar",
          parent: "residence",
          cells: [
            box("undercroft-cell", { x: 0, y: -3, z: 0 }, { x: 10, y: 0, z: 8 }),
          ],
        },
        {
          id: "solar",
          kind: "room",
          parent: "residence",
          cells: [
            box("solar-cell", { x: 12, y: 0, z: 0 }, { x: 20, y: 5, z: 8 }),
          ],
        },
        {
          id: "porch",
          kind: "porch",
          parent: "residence",
          cells: [
            box("porch-cell", { x: 0, y: 0, z: 8 }, { x: 10, y: 5, z: 12 }),
          ],
        },
      ],
      boundaries: [],
      openings: [],
      connectors: [],
      surfaces: [],
      walkable: [],
    };
  }

  /** The same work with its populations removed, for the regression comparison. */
  function unpopulated(): IAutoMovieBuiltEnvironment {
    const bare: IAutoMovieBuiltEnvironment = residence();
    delete bare.populations;
    return bare;
  }

  /**
   * Fold compact population membership into room content bounds, node identities
   * and lowered sets without per-member expansion.
   *
   * Scenarios:
   *
   * 1. The record validates, so nothing below is read off a malformed building.
   * 2. A room furnished only by a population is measured rather than reported empty:
   *    `undercroft` holds no element at all and answers x 0.75..3.25, y
   *    -2.5..-1.5, z 2.5..5, including each cask's local box rather than only its
   *    origin.
   * 3. The element-only solar box matches the authored unit chest and the same
   *    record with populations stripped under the existing vector tolerance.
   * 4. A room holding both is the union: `great-hall` reaches x 1.5..7.5, y 0..1, z
   *    1.5..8.5 from one table, one flagging field, and its half of the paving.
   * 5. The negative pair. That answer excludes the undercroft's casks two and a half
   *    metres below it, the porch's paving two metres beyond it, and the slate
   *    nine metres above it, each of which would move a bound if declared
   *    membership leaked.
   * 6. The root-owned roof field is excluded from the queried rooms and contributes
   *    to root bounds Y -2.5..10 and Z -0.5..12.5 together with all descendant
   *    content.
   * 7. `builtEnvironmentSpacePopulations` names which sets a space owns, folding
   *    descendants exactly as the bounds query does.
   * 8. `builtEnvironmentSpaceNodes` lists the two elements and five population owner
   *    ids without expanding the authored 30 members.
   * 9. Empty content reports null, and the tested hall fidelity stays exact with or
   *    without these populations.
   * 10. Lowering hands the populations to the world as the compact sets they are,
   *     while a record without populations omits the key entirely.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls space content/population/node/fidelity queries and lowering after validating the populated record. Authored min/max, ordered set/node ids, null emptiness, fidelity labels and compact set/count/key observations expose missing population content, sibling/root leaks or per-member set-piece expansion.
   * @evidence contracts/development/testing.md#independent-expectations Local grid arithmetic (column-(columns-1)/2)*spacing.x and row*spacing.z plus anchors and prototype extents gives each literal box under the original vclose limits; hall exclusion coordinates use nclose tolerance zero. Counts 6+4+12+4+4=30 and the two model elements determine compact output observations. The population-stripped solar relation shares the lowerer, and authored prototype bounds are a geometric premise rather than independently measured model meshes.
   * @evidence contracts/development/common.md#meaningful-documentation Element-only, population-only, mixed and empty rooms exercise content bounds and node ownership. Descendants fold in, roof and undercroft populations stay out of unrelated rooms, and lowering retains compact population sets.
   */
  test("fold compact population membership into room content bounds, node identities and lowered sets without per-member expansion", (): void => {
    const work: IAutoMovieBuiltEnvironment = residence();
    assert.deepEqual(AutoMovieEngineArchitecture.validateBuiltEnvironment({ environment: work })
        .success, true, "the populated record validates");

    const undercroft: IAutoMovieSubjectBox | null =
      builtMeasurements.environmentSpaceContentBounds(
        work,
        "undercroft",
      );
    assert.deepEqual(namedFacts([
        ["measured", (): boolean => undercroft !== null],
        [
          "min",
          (): boolean =>
            undercroft !== null &&
            vclose(undercroft.min, { x: 0.75, y: -2.5, z: 2.5 }),
        ],
        [
          "max",
          (): boolean =>
            undercroft !== null &&
            vclose(undercroft.max, { x: 3.25, y: -1.5, z: 5 }),
        ],
      ]), { measured: true, min: true, max: true }, "a room furnished only by a population is measured, not reported empty");

    const solar: IAutoMovieSubjectBox | null =
      builtMeasurements.environmentSpaceContentBounds(
        work,
        "solar",
      );
    const solarBefore: IAutoMovieSubjectBox | null =
      builtMeasurements.environmentSpaceContentBounds(
        unpopulated(),
        "solar",
      );
    assert.deepEqual(namedFacts([
        ["measured", (): boolean => solar !== null],
        [
          "min",
          (): boolean =>
            solar !== null && vclose(solar.min, { x: 14.5, y: 0, z: 3.5 }),
        ],
        [
          "max",
          (): boolean =>
            solar !== null && vclose(solar.max, { x: 15.5, y: 1, z: 4.5 }),
        ],
        [
          "unchangedByTheFieldExisting",
          (): boolean =>
            solar !== null &&
            solarBefore !== null &&
            vclose(solar.min, solarBefore.min) &&
            vclose(solar.max, solarBefore.max),
        ],
      ]), {
        measured: true,
        min: true,
        max: true,
        unchangedByTheFieldExisting: true,
      }, "a room holding only elements answers what it always answered");

    const hall: IAutoMovieSubjectBox | null =
      builtMeasurements.environmentSpaceContentBounds(
        work,
        "great-hall",
      );
    assert.deepEqual(namedFacts([
        ["measured", (): boolean => hall !== null],
        [
          "min",
          (): boolean =>
            hall !== null && vclose(hall.min, { x: 1.5, y: 0, z: 1.5 }),
        ],
        [
          "max",
          (): boolean =>
            hall !== null && vclose(hall.max, { x: 7.5, y: 1, z: 8.5 }),
        ],
        [
          "theCellarBelowDidNotLeakIn",
          (): boolean => hall !== null && nclose(hall.min.y, 0, 0),
        ],
        [
          "thePorchBeyondDidNotLeakIn",
          (): boolean => hall !== null && nclose(hall.max.z, 8.5, 0),
        ],
        [
          "theSlateAboveDidNotLeakIn",
          (): boolean => hall !== null && nclose(hall.max.y, 1, 0),
        ],
      ]), {
        measured: true,
        min: true,
        max: true,
        theCellarBelowDidNotLeakIn: true,
        thePorchBeyondDidNotLeakIn: true,
        theSlateAboveDidNotLeakIn: true,
      }, "a room holding both is their union, and only theirs");

    const whole: IAutoMovieSubjectBox | null =
      builtMeasurements.environmentSpaceContentBounds(
        work,
        "residence",
      );
    assert.deepEqual(namedFacts([
        ["measured", (): boolean => whole !== null],
        [
          "min",
          (): boolean =>
            whole !== null && vclose(whole.min, { x: 0.75, y: -2.5, z: -0.5 }),
        ],
        [
          "max",
          (): boolean =>
            whole !== null && vclose(whole.max, { x: 18, y: 10, z: 12.5 }),
        ],
      ]), { measured: true, min: true, max: true }, "the work's own space carries the field that covers the work");

    assert.deepEqual({
        hall: AutoMovieEngineBuiltEnvironment.environmentSpacePopulations(
          work,
          "great-hall",
        ).map(
          (population: IAutoMovieBuiltPopulation): string => population.set.id,
        ),
        undercroft: AutoMovieEngineBuiltEnvironment.environmentSpacePopulations(
          work,
          "undercroft",
        ).map(
          (population: IAutoMovieBuiltPopulation): string => population.set.id,
        ),
        solar: AutoMovieEngineBuiltEnvironment.environmentSpacePopulations(
          work,
          "solar",
        ).map(
          (population: IAutoMovieBuiltPopulation): string => population.set.id,
        ),
        omitted: AutoMovieEngineBuiltEnvironment.environmentSpacePopulations(
          unpopulated(),
          "solar",
        ).map(
          (population: IAutoMovieBuiltPopulation): string => population.set.id,
        ),
        porch: AutoMovieEngineBuiltEnvironment.environmentSpacePopulations(
          work,
          "porch",
        ).map(
          (population: IAutoMovieBuiltPopulation): string => population.set.id,
        ),
        whole: AutoMovieEngineBuiltEnvironment.environmentSpacePopulations(
          work,
          "residence",
        ).map(
          (population: IAutoMovieBuiltPopulation): string => population.set.id,
        ),
      }, {
        hall: ["hall-flags", "paving-hall"],
        undercroft: ["undercroft-casks"],
        solar: [],
        omitted: [],
        porch: ["paving-porch"],
        whole: [
          "hall-flags",
          "undercroft-casks",
          "roof-slate",
          "paving-hall",
          "paving-porch",
        ],
      }, "each space owns exactly the populations declared on it");

    assert.deepEqual({
        hall: AutoMovieEngineBuiltEnvironment.environmentSpaceNodes(
          work,
          "great-hall",
        ),
        undercroft: AutoMovieEngineBuiltEnvironment.environmentSpaceNodes(
          work,
          "undercroft",
        ),
        solar: AutoMovieEngineBuiltEnvironment.environmentSpaceNodes(
          work,
          "solar",
        ),
        whole: AutoMovieEngineBuiltEnvironment.environmentSpaceNodes(
          work,
          "residence",
        ),
      }, {
        hall: [
          "residence/hall-table",
          "instance-set:hall-flags",
          "instance-set:paving-hall",
        ],
        undercroft: ["instance-set:undercroft-casks"],
        solar: ["residence/solar-chest"],
        whole: [
          "residence/hall-table",
          "residence/solar-chest",
          "instance-set:hall-flags",
          "instance-set:undercroft-casks",
          "instance-set:roof-slate",
          "instance-set:paving-hall",
          "instance-set:paving-porch",
        ],
      }, "a population is named once, by the owner id the render side uses");

    const empty: IAutoMovieBuiltEnvironment = residence();
    empty.elements = empty.elements.filter(
      (element: IAutoMovieBuiltElement): boolean => element.model === null,
    );
    empty.populations = [];
    assert.deepEqual({
        empty: builtMeasurements.environmentSpaceContentBounds(
          empty,
          "solar",
        ),
        populatedFidelity:
          AutoMovieEngineBuiltEnvironment.environmentSpaceFidelity(
            work,
            "great-hall",
          ),
        bareFidelity: AutoMovieEngineBuiltEnvironment.environmentSpaceFidelity(
          unpopulated(),
          "great-hall",
        ),
      }, { empty: null, populatedFidelity: "exact", bareFidelity: "exact" }, "empty content remains null and population content does not alter fidelity");

    const lowered: IAutoMovieSubjectContribution =
      stageBuiltEnvironment(work);
    const loweredBare: IAutoMovieSubjectContribution =
      stageBuiltEnvironment(unpopulated());
    assert.ok(((): boolean => {
        const observed: {
          sets: string[];
          slots: number;
          setPieces: number;
          bareOmitsTheKey: boolean;
        } = {
          sets: (lowered.instanceSets ?? []).map(
            (set: IAutoMovieInstanceSetDesign): string => set.id,
          ),
          slots: (lowered.instanceSets ?? []).reduce(
            (total: number, set: IAutoMovieInstanceSetDesign): number =>
              total + set.count,
            0,
          ),
          setPieces: lowered.set?.length ?? 0,
          bareOmitsTheKey: Object.hasOwn(loweredBare, "instanceSets"),
        };
        return (
          typeof observed === "object" &&
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 4 &&
          Object.hasOwn(observed, "sets") &&
          Array.isArray(observed["sets"]) &&
          observed["sets"].length === 5 &&
          observed["sets"][0] === "hall-flags" &&
          observed["sets"][1] === "undercroft-casks" &&
          observed["sets"][2] === "roof-slate" &&
          observed["sets"][3] === "paving-hall" &&
          observed["sets"][4] === "paving-porch" &&
          Object.hasOwn(observed, "slots") &&
          typeof observed["slots"] === "number" &&
          nclose(observed["slots"], 30, 0) &&
          Object.hasOwn(observed, "setPieces") &&
          typeof observed["setPieces"] === "number" &&
          nclose(observed["setPieces"], 2, 0) &&
          Object.hasOwn(observed, "bareOmitsTheKey") &&
          observed["bareOmitsTheKey"] === false
        );
      })(), "lowering contributes the compact sets and never expands them");
  });
});

describe("AutoMovieEngineBuiltEnvironment topology", (): void => {
  /**
   * Lower a two-unit topology with independently rooted wings, bridge connectivity, duplex, mezzanine and void spaces.
   *
   * Scenarios:
   * 1. The whole work validates as one record.
   * 2. Ownership is answered per space: keep spaces name the keep, annex spaces name the annex.
   * 3. The sky-bridge joins spaces owned by two different units, and adjacency reports it from both ends.
   * 4. One duplex logical space owns two slabs, so a dwelling is not forced to be a floor; the staged nodes of `duplex` are both slabs.
   * 5. The mezzanine sits inside the hall's own volume: a point at (0, 5, 3) is in both, which is the physically-continuous / logically-partitioned case.
   * 6. The void is punched through the second level: the atrium centre is in `atrium` and in the building root, but not in `storey-2`, whose remaining area is written as two convex cells; a point west of the void is in `storey-2` and not in `atrium`.
   * 7. A yawed wing's child lands at the hand-computed rotated world position and keeps the wing's quaternion, not a re-derived yaw.
   * 8. A tilted second unit does the same about a different axis, proving the unit root is a real coordinate root.
   * 9. The dome is a cited mesh on an element in the `rotunda` space; its containment answer comes from the bounding cell, which is why a point just outside that cell is refused while the curved shell is not modelled by half-spaces at all.
   * 10. The door leaf filling the front-door opening is staged like any other element.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls building validation, ownership, subtree-node, containment, adjacency and lowering queries on the two-unit fixture. Selected owner/id lists, positive and negative volume points, bridge reachability, transformed wing/annex fields and dome/leaf model ids expose lost roots, leaked void membership or rotation reduced to translation.
   * @evidence contracts/development/testing.md#independent-expectations Literal ownership/node tables and authored half-space intervals determine point membership. Local sine/cosine coordinate equations determine wing and tilted-annex positions under the original vclose limit; qclose expectations share yaw/roll constructors with the fixture and therefore check quaternion transport rather than independently validating those constructors. Dome admission uses its stated bounding cell, and model-id observations do not measure external dome bytes or rendered shape.
   * @evidence contracts/development/common.md#meaningful-documentation Two units retain separate space ownership and join through the sky-bridge. Duplex slabs, shared mezzanine volume, the atrium void and rotated units distinguish logical containment from world placement.
   */
  test("lower a two-unit topology with independently rooted wings, bridge connectivity, duplex, mezzanine and void spaces", (): void => {
    const citadel: IAutoMovieBuiltEnvironment = builtTopologyTestWork();
    assert.deepEqual(AutoMovieEngineArchitecture.validateBuiltEnvironment({ environment: citadel }).success, true, "a two-unit work with a sky-bridge validates");
    assert.deepEqual({
        hall: AutoMovieEngineBuiltEnvironment.environmentBuildingOfSpace(
          citadel,
          "hall",
        ),
        duplex: AutoMovieEngineBuiltEnvironment.environmentBuildingOfSpace(
          citadel,
          "duplex",
        ),
        annexUpper: AutoMovieEngineBuiltEnvironment.environmentBuildingOfSpace(
          citadel,
          "annex-storey-1",
        ),
      }, { hall: "keep", duplex: "keep", annexUpper: "annex" }, "every logical space names its owning building unit");
    const bridge: IAutoMovieBuiltConnector = citadel.connectors.find(
      (connector: IAutoMovieBuiltConnector): boolean =>
        connector.id === "skybridge",
    )!;
    assert.deepEqual({
        from: AutoMovieEngineBuiltEnvironment.environmentBuildingOfSpace(
          citadel,
          bridge.from,
        ),
        to: AutoMovieEngineBuiltEnvironment.environmentBuildingOfSpace(
          citadel,
          bridge.to,
        ),
      }, { from: "keep", to: "annex" }, "the sky-bridge is a work-owned relation between two units at two heights");
    assert.deepEqual(AutoMovieEngineBuiltEnvironment.environmentSpaceNodes(citadel, "duplex"), ["citadel/keep-duplex-lower-slab", "citadel/keep-duplex-upper-slab"], "one duplex logical space owns two slabs");
    assert.deepEqual(namedFacts([
        [
          "mezzanineInHallAir",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(citadel, "hall", {
              x: 0,
              y: 5,
              z: 3,
            }) &&
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(citadel, "mezzanine", {
              x: 0,
              y: 5,
              z: 3,
            }),
        ],
        [
          "voidIsNotStorey",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(citadel, "atrium", {
              x: 0,
              y: 10,
              z: 0,
            }) &&
            !AutoMovieEngineBuiltEnvironment.environmentContainsPoint(citadel, "storey-2", {
              x: 0,
              y: 10,
              z: 0,
            }),
        ],
        [
          "storeyIsWrittenAroundTheVoid",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(citadel, "storey-2", {
              x: -4,
              y: 10,
              z: 0,
            }) &&
            !AutoMovieEngineBuiltEnvironment.environmentContainsPoint(citadel, "atrium", {
              x: -4,
              y: 10,
              z: 0,
            }),
        ],
        [
          "unitRootSeesItsWholeSubtree",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(citadel, "keep-whole", {
              x: 0,
              y: 10,
              z: 0,
            }),
        ],
        [
          "domeVolumeIsOnlyItsBoundingCell",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(citadel, "rotunda", {
              x: 0,
              y: 19,
              z: 0,
            }) &&
            !AutoMovieEngineBuiltEnvironment.environmentContainsPoint(citadel, "rotunda", {
              x: 0,
              y: 21.5,
              z: 0,
            }),
        ],
      ]), {
        mezzanineInHallAir: true,
        voidIsNotStorey: true,
        storeyIsWrittenAroundTheVoid: true,
        unitRootSeesItsWholeSubtree: true,
        domeVolumeIsOnlyItsBoundingCell: true,
      }, "continuous volume, independent logical partitions, and a real void");
    assert.deepEqual({
        keep: AutoMovieEngineBuiltEnvironment.environmentAdjacentSpaces(citadel, "storey-2").includes(
          "annex-storey-1",
        ),
        annex: AutoMovieEngineBuiltEnvironment.environmentAdjacentSpaces(citadel, "annex-storey-1").includes(
          "storey-2",
        ),
      }, { keep: true, annex: true }, "the sky-bridge is reported from both of its ends");

    const pieces: readonly IAutoMovieStageSetPiece[] =
      stageBuiltEnvironment(citadel).set ?? [];
    const wing: IAutoMovieStageSetPiece = pieces.find(
      (piece: IAutoMovieStageSetPiece): boolean =>
        piece.node === "citadel/keep-wing-slab",
    )!;
    assert.deepEqual(namedFacts([
        [
          "position",
          (): boolean =>
            vclose(wing.position, {
              x: 6 + 4 * Math.cos(BUILT_TOPOLOGY_TEST_WING_YAW),
              y: 9,
              z: -4 * Math.sin(BUILT_TOPOLOGY_TEST_WING_YAW),
            }),
        ],
        ["rotation", (): boolean => qclose(wing.rotation!, builtTopologyTestYaw(BUILT_TOPOLOGY_TEST_WING_YAW))],
        ["perAxisScale", (): boolean => typeof wing.scale === "object"],
        [
          "scale",
          (): boolean =>
            // The `typeof` is restated only to narrow the union inside this
            // closure; a comparison cannot move the answer.
            typeof wing.scale === "object" &&
            vclose(wing.scale, { x: 6, y: 0.2, z: 4 }),
        ],
      ]), { position: true, rotation: true, perAxisScale: true, scale: true }, "a yawed wing places its child by the composed rotation");
    const annex: IAutoMovieStageSetPiece = pieces.find(
      (piece: IAutoMovieStageSetPiece): boolean =>
        piece.node === "citadel/annex-upper-slab",
    )!;
    assert.deepEqual(namedFacts([
        [
          "position",
          (): boolean =>
            vclose(annex.position, {
              x: 30 + 6 * Math.cos(BUILT_TOPOLOGY_TEST_ANNEX_TILT) - 4.2 * Math.sin(BUILT_TOPOLOGY_TEST_ANNEX_TILT),
              y: 6 * Math.sin(BUILT_TOPOLOGY_TEST_ANNEX_TILT) + 4.2 * Math.cos(BUILT_TOPOLOGY_TEST_ANNEX_TILT),
              z: 0,
            }),
        ],
        ["rotation", (): boolean => qclose(annex.rotation!, builtTopologyTestRoll(BUILT_TOPOLOGY_TEST_ANNEX_TILT))],
      ]), { position: true, rotation: true }, "a tilted unit root is a real coordinate root");
    assert.deepEqual({
        dome: pieces.find(
          (piece: IAutoMovieStageSetPiece): boolean =>
            piece.node === "citadel/keep-dome",
        )?.model,
        leaf: pieces.find(
          (piece: IAutoMovieStageSetPiece): boolean =>
            piece.node === "citadel/keep-door-leaf",
        )?.model,
      }, {
        dome: "dome-mesh",
        leaf: "stone",
      }, "the dome and the door leaf stage like any other element");
  });
});

describe("AutoMovieEngineBuiltEnvironment openings", (): void => {
  /**
   * Join architectural voids to the wall kernel, place operating panels and
   * measure analytic travel envelopes.
   *
   * Scenarios:
   *
   * 1. A partition holding a folding door, a double-acting sash, a sliding shutter,
   *    a circular oculus, an arch, and one geometry-less opening validates as a
   *    whole.
   * 2. Wall-cut ids and selected dimensions join the graph to the mesh kernel; the
   *    cut mesh has more triangles, less measured volume and no nonfinite
   *    topology entries than the solid wall. The kernel refuses nonpositive wall
   *    dimensions and opening origins outside the wall, and admits openings at
   *    zero origins.
   * 3. A round void is handed to the rectangular kernel as the rectangle that
   *    exactly bounds it, which for a 0.4 m circle is 0.8 m square.
   * 4. Panel placement answers where a leaf stands at the record's own state and at
   *    any other named state, without editing the record.
   * 5. Lowering stages the leaf at the current state: opening the door moves the
   *    staged node, and the fold rides its parent leaf because the element
   *    hierarchy carries the chaining.
   * 6. Removing all operations preserves the current rest-state set as plain data
   *    under numeric tolerance zero.
   * 7. Selected swept-box extrema match the quarter-turn leaf and the double-acting
   *    leaf's interior critical angle within the existing vector tolerance.
   * 8. A sliding leaf sweeps its own travel and no more, and a travel no walk can
   *    enumerate is refused by name instead of entered.
   * 9. Placement/sweep queries refuse unknown openings or dangling panels, placement
   *    refuses an explicitly unknown state, and an inoperable opening returns
   *    empty lists; wall-cut queries refuse unknown or faceless boundaries.
   * 10. A state naming no value for a panel leaves that panel at rest, so a query
   *     over a record validation refuses still answers instead of failing on a
   *     value it was never given.
   * 11. Fifty-one malformed openings are each refused at their own path, including a
   *     state the scene could not stage even though the record's current one can,
   *     and the untouched fixture produces no violation path at all.
   * 12. Direct swept-envelope queries refuse finite travel that omits rest, has an
   *     empty interval or is reversed, including a 1e308 singleton whose
   *     critical-angle counter cannot advance.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls wall-cut/build/topology inspection, panel placement, swept envelopes, lowering and building validation. Selected cut records, relative triangle/volume/finite observations, chained panel TRS, rest-state set equality, numeric sweep extrema and located refusals expose metadata-only cuts, ignored parent travel or skipped interior critical angles. The mesh comparison does not assert watertightness or every individual hole boundary.
   * @evidence contracts/development/testing.md#independent-expectations Literal partition dimensions 9/3/0.2, door rectangle (1,0,2,2.1), radius-0.4 circle bounds, unit leaf quarter turns and shutter travel 1 determine the selected coordinates under original nclose/vclose/qclose limits. The double-acting width 0.8 peaks at interior angle zero; inert-versus-rest set equality uses sameProductData with numeric tolerance zero and shares the lowerer. Topology volume/triangle inequalities are relational observations, not independently calculated mesh volume, rendered clearance or a collision oracle.
   * @evidence contracts/development/common.md#meaningful-documentation Folding, swinging, sliding and round openings exercise placement, clipping and sweep envelopes. State changes reach staged leaves, while malformed geometry, missing panels and inconsistent travel are refused.
   */
  test("join architectural voids to the wall kernel, place operating panels and measure analytic travel envelopes", (): void => {
    const source: IAutoMovieBuiltEnvironment = builtOpeningTestPartition();
    assert.deepEqual(AutoMovieEngineArchitecture.validateBuiltEnvironment({
        environment: source,
      }).success, true, "a partition carrying every opening family validates");

    const cut: IAutoMovieBoundaryWallCut =
      AutoMovieEngineBuiltEnvironment.boundaryWallCut(source, "partition");
    assert.ok(((): boolean => {
        const observed: {
          panel: { width: number; height: number; depth: number };
          openings: string[];
          door: IAutoMovieWallOpening | undefined;
        } = {
          panel: { width: cut.width, height: cut.height, depth: cut.depth },
          openings: cut.openings.map(
            (opening: IAutoMovieWallOpening): string => opening.id,
          ),
          door: cut.openings.find(
            (opening: IAutoMovieWallOpening): boolean => opening.id === "door",
          ),
        };
        return (
          typeof observed === "object" &&
          typeof observed === "object" &&
          observed !== null &&
          observed !== undefined &&
          Object.keys(observed).length === 3 &&
          Object.hasOwn(observed, "panel") &&
          typeof observed["panel"] === "object" &&
          typeof observed["panel"] === "object" &&
          observed["panel"] !== null &&
          observed["panel"] !== undefined &&
          Object.keys(observed["panel"]).length === 3 &&
          Object.hasOwn(observed["panel"], "width") &&
          typeof observed["panel"]["width"] === "number" &&
          nclose(observed["panel"]["width"], 9) &&
          Object.hasOwn(observed["panel"], "height") &&
          typeof observed["panel"]["height"] === "number" &&
          nclose(observed["panel"]["height"], 3) &&
          Object.hasOwn(observed["panel"], "depth") &&
          typeof observed["panel"]["depth"] === "number" &&
          nclose(observed["panel"]["depth"], 0.2) &&
          Object.hasOwn(observed, "openings") &&
          Array.isArray(observed["openings"]) &&
          observed["openings"].length === 5 &&
          observed["openings"][0] === "door" &&
          observed["openings"][1] === "casement" &&
          observed["openings"][2] === "hatch" &&
          observed["openings"][3] === "oculus" &&
          observed["openings"][4] === "arch" &&
          Object.hasOwn(observed, "door") &&
          typeof observed["door"] === "object" &&
          typeof observed["door"] === "object" &&
          observed["door"] !== null &&
          observed["door"] !== undefined &&
          Object.keys(observed["door"]).length === 5 &&
          Object.hasOwn(observed["door"], "id") &&
          observed["door"]["id"] === "door" &&
          Object.hasOwn(observed["door"], "x") &&
          typeof observed["door"]["x"] === "number" &&
          nclose(observed["door"]["x"], 1) &&
          Object.hasOwn(observed["door"], "y") &&
          typeof observed["door"]["y"] === "number" &&
          nclose(observed["door"]["y"], 0) &&
          Object.hasOwn(observed["door"], "width") &&
          typeof observed["door"]["width"] === "number" &&
          nclose(observed["door"]["width"], 2) &&
          Object.hasOwn(observed["door"], "height") &&
          typeof observed["door"]["height"] === "number" &&
          nclose(observed["door"]["height"], 2.1)
        );
      })(), "the wall cut names each void by its own architectural opening id");
    assert.ok(((): boolean => {
        const oculus: IAutoMovieWallOpening = cut.openings.find(
          (opening: IAutoMovieWallOpening): boolean => opening.id === "oculus",
        )!;
        return (
          nclose(oculus.x, 8) &&
          nclose(oculus.y, 1.6) &&
          nclose(oculus.width, 0.8) &&
          nclose(oculus.height, 0.8)
        );
      })(), "a round void reaches the rectangular kernel as its own exact bound");
    assert.deepEqual(namedFacts([
        ["origin", (): boolean => vclose(cut.origin, { x: 4.5, y: 1.5, z: 0 })],
        ["rotation", (): boolean => qclose(cut.rotation, BUILT_OPENING_TEST_NO_ROTATION)],
      ]), { origin: true, rotation: true }, "the wall cut is placed by the boundary's own frame");
    const cutWall: IAutoMovieMesh = requireGeometryValue(AutoMovieEngineGeometry.buildWall({
      width: cut.width,
      height: cut.height,
      depth: cut.depth,
      openings: cut.openings,
    }));
    const solidWall: IAutoMovieMesh = requireGeometryValue(AutoMovieEngineGeometry.buildWall({
      width: cut.width,
      height: cut.height,
      depth: cut.depth,
      openings: [],
    }));
    assert.ok(((): boolean => {
        const cutTopology: IAutoMovieMeshTopology =
          AutoMovieEngineGeometry.inspectMeshTopology(cutWall);
        const solidTopology: IAutoMovieMeshTopology =
          AutoMovieEngineGeometry.inspectMeshTopology(solidWall);
        return (
          cutTopology.triangles > solidTopology.triangles &&
          cutTopology.volume < solidTopology.volume
        );
      })(), "the declared voids become real holes in a closed wall");
    for (const width of [-1, 0]) {
      const refused = AutoMovieEngineGeometry.buildWall({ width, height: 2, depth: 0.2, openings: [] });
      assert.ok(!refused.success, `wall width ${width} is refused`);
      assert.equal(refused.value, null);
      assert.deepEqual(refused.errors.map(({ path, value, reason }) => [path, value, reason]), [
        ["wall.width", width, "wall width must be > 0"],
      ]);
    }
    for (const [axis, x, y] of [
      ["x", 3, 0],
      ["y", 0, -1],
    ] satisfies [string, number, number][]) {
      const opening: IAutoMovieWallOpening = {
        id: `bad-${axis}`,
        x,
        y,
        width: 1,
        height: 1,
      };
      const refused = AutoMovieEngineGeometry.buildWall({ width: 2, height: 2, depth: 0.2, openings: [opening] });
      assert.ok(!refused.success, `an opening origin outside the wall on ${axis} is refused`);
      assert.equal(refused.value, null);
      assert.deepEqual(refused.errors.map(({ path, value, reason }) => [path, value, reason]), [
        ["wall.openings[0]", opening, `wall opening "${opening.id}" must stay inside the wall`],
      ]);
    }
    const zeroOriginWall: IAutoMovieMesh = requireGeometryValue(AutoMovieEngineGeometry.buildWall({
      width: 2,
      height: 2,
      depth: 0.2,
      openings: [{ id: "zero-origin", x: 0, y: 0, width: 1, height: 1 }],
    }));
    assert.ok(Math.abs(
        AutoMovieEngineGeometry.inspectMeshTopology(zeroOriginWall).volume - 0.6,
      ) <= 1e-9, "a zero opening origin cuts the exact 1x1x0.2 volume from a 2x2x0.2 wall");

    assert.ok(((): boolean => {
        const closed: IAutoMovieOpeningPanelPlacement[] =
          AutoMovieEngineBuiltEnvironment.openingPanelPlacements(source, "door");
        const open: IAutoMovieOpeningPanelPlacement[] =
          AutoMovieEngineBuiltEnvironment.openingPanelPlacements(
            source,
            "door",
            "open",
          );
        const closedOuter: IAutoMovieOpeningPanelPlacement = closed.find(
          (entry: IAutoMovieOpeningPanelPlacement): boolean =>
            entry.panel === "outer",
        )!;
        const openOuter: IAutoMovieOpeningPanelPlacement = open.find(
          (entry: IAutoMovieOpeningPanelPlacement): boolean =>
            entry.panel === "outer",
        )!;
        const openInner: IAutoMovieOpeningPanelPlacement = open.find(
          (entry: IAutoMovieOpeningPanelPlacement): boolean =>
            entry.panel === "inner",
        )!;
        return (
          closedOuter.node === "vestibule/door-leaf" &&
          vclose(closedOuter.position, { x: 1, y: 0, z: 0 }) &&
          qclose(closedOuter.rotation, BUILT_OPENING_TEST_NO_ROTATION) &&
          vclose(openOuter.position, { x: 1, y: 0, z: 0 }) &&
          qclose(openOuter.rotation, {
            x: 0,
            y: Math.SQRT1_2,
            z: 0,
            w: Math.SQRT1_2,
          }) &&
          // The fold hangs off the outer leaf, so a quarter turn of the outer
          // leaf carries its hinge from +x to -z before its own turn applies.
          vclose(openInner.position, { x: 1, y: 0, z: -1 })
        );
      })(), "panel placement answers for the record's state and for another");

    const staged: readonly IAutoMovieStageSetPiece[] =
      stageBuiltEnvironment(source).set ??
      [];
    const opened: IAutoMovieBuiltEnvironment = builtOpeningTestPartition();
    opened.openings[0]!.operation!.state = "open";
    const openedStaged: readonly IAutoMovieStageSetPiece[] =
      stageBuiltEnvironment(opened).set ??
      [];
    assert.ok(((): boolean => {
        const shut: IAutoMovieStageSetPiece = staged.find(
          (piece: IAutoMovieStageSetPiece): boolean =>
            piece.node === "vestibule/door-fold",
        )!;
        const swung: IAutoMovieStageSetPiece = openedStaged.find(
          (piece: IAutoMovieStageSetPiece): boolean =>
            piece.node === "vestibule/door-fold",
        )!;
        return (
          vclose(shut.position!, { x: 2, y: 0, z: 0 }) &&
          vclose(swung.position!, { x: 1, y: 0, z: -1 }) &&
          qclose(swung.rotation!, { x: 0, y: 1, z: 0, w: 0 })
        );
      })(), "the staged leaf reproduces the operating state the record stands in");
    const inert: IAutoMovieBuiltEnvironment = builtOpeningTestPartition();
    inert.openings.forEach(
      (opening: IAutoMovieBuiltOpening): boolean => delete opening.operation,
    );
    assert.ok(sameProductData(
        stageBuiltEnvironment(inert).set,
        staged,
      ), "a record with no operation lowers exactly as a rest-state record does");

    assert.ok(((): boolean => {
        const sweep: IAutoMovieOpeningSweep =
          AutoMovieEngineBuiltEnvironment.openingSweepEnvelope(
            source,
            "door",
          ).find(
            (entry: IAutoMovieOpeningSweep): boolean => entry.panel === "outer",
          )!;
        return (
          vclose(sweep.min, { x: 1, y: 0, z: -1 }) &&
          vclose(sweep.max, { x: 2, y: 2.1, z: 0 })
        );
      })(), "a quarter-turn leaf sweeps exactly the quarter disc it can reach");
    assert.ok(((): boolean => {
        const sweep: IAutoMovieOpeningSweep =
          AutoMovieEngineBuiltEnvironment.openingSweepEnvelope(
            source,
            "casement",
          )[0]!;
        return (
          sweep.panel === "leaf" &&
          // x = 4 + 0.8 cos(t) peaks at t = 0, which is neither travel limit.
          vclose(sweep.min, { x: 4, y: 1, z: -0.8 }) &&
          vclose(sweep.max, { x: 4.8, y: 2.2, z: 0.8 })
        );
      })(), "a double-acting leaf reaches its widest at an interior critical angle");
    assert.ok(((): boolean => {
        const sweep: IAutoMovieOpeningSweep =
          AutoMovieEngineBuiltEnvironment.openingSweepEnvelope(
            source,
            "hatch",
          )[0]!;
        return (
          vclose(sweep.min, { x: 6, y: 0, z: 0 }) &&
          vclose(sweep.max, { x: 7, y: 2, z: 0 })
        );
      })(), "a sliding leaf sweeps its own travel and no more");

    assert.ok(((): boolean => {
        const partial: IAutoMovieBuiltEnvironment = builtOpeningTestPartition();
        // The record is now invalid, and validation says so; the query still has
        // to answer rather than fail on a value it was never given.
        partial.openings[0]!.operation!.states[1]!.panels.pop();
        const inner: IAutoMovieOpeningPanelPlacement =
          AutoMovieEngineBuiltEnvironment.openingPanelPlacements(
            partial,
            "door",
            "open",
          ).find(
            (entry: IAutoMovieOpeningPanelPlacement): boolean =>
              entry.panel === "inner",
          )!;
        return (
          AutoMovieEngineArchitecture.validateBuiltEnvironment({
            environment: partial,
          }).success === false &&
          // Carried a quarter turn by its parent leaf, but not turned itself.
          vclose(inner.position, { x: 1, y: 0, z: -1 }) &&
          qclose(inner.rotation, {
            x: 0,
            y: Math.SQRT1_2,
            z: 0,
            w: Math.SQRT1_2,
          })
        );
      })(), "a state that gives a panel no value leaves that panel at rest");

    assert.deepEqual({
        placements: AutoMovieEngineBuiltEnvironment.openingPanelPlacements(
          source,
          "oculus",
        ),
        sweep: AutoMovieEngineBuiltEnvironment.openingSweepEnvelope(
          source,
          "oculus",
        ),
      }, { placements: [], sweep: [] }, "an opening with no operation answers with no panel and no envelope");
    assert.ok(throwsError((): IAutoMovieOpeningPanelPlacement[] =>
        AutoMovieEngineBuiltEnvironment.openingPanelPlacements(source, "missing"),
      ), "an unknown opening refuses placement");
    assert.ok(throwsError((): IAutoMovieOpeningSweep[] =>
        AutoMovieEngineBuiltEnvironment.openingSweepEnvelope(source, "missing"),
      ), "an unknown opening refuses an envelope");
    assert.ok(throwsError((): IAutoMovieOpeningPanelPlacement[] =>
        AutoMovieEngineBuiltEnvironment.openingPanelPlacements(
          source,
          "door",
          "ajar",
        ),
      ), "an unknown operating state is refused");
    assert.ok(throwsError((): IAutoMovieBoundaryWallCut =>
        AutoMovieEngineBuiltEnvironment.boundaryWallCut(source, "missing"),
      ), "an unknown boundary refuses a wall cut");
    assert.ok(throwsError((): IAutoMovieBoundaryWallCut =>
        AutoMovieEngineBuiltEnvironment.boundaryWallCut(source, "threshold"),
      ), "a boundary with no face refuses a wall cut");
    assert.ok(throwsError((): void => {
        const broken: IAutoMovieBuiltEnvironment = builtOpeningTestPartition();
        broken.openings[0]!.operation!.panels[0]!.element = "missing";
        AutoMovieEngineBuiltEnvironment.openingPanelPlacements(broken, "door");
      }), "a dangling panel element refuses placement");
    assert.ok(throwsError((): void => {
        const broken: IAutoMovieBuiltEnvironment = builtOpeningTestPartition();
        broken.openings[0]!.operation!.panels[0]!.element = "missing";
        AutoMovieEngineBuiltEnvironment.openingSweepEnvelope(broken, "door");
      }), "a dangling panel element refuses an envelope");
    // A travel the solver cannot walk to the end of is refused by name rather
    // than entered: the critical-angle walk over an infinite or unbounded range
    // would never terminate, which is worse than any wrong number.
    assert.ok(throwsError((): void => {
        const broken: IAutoMovieBuiltEnvironment = builtOpeningTestPartition();
        broken.openings[0]!.operation!.panels[0]!.motion.min =
          Number.NEGATIVE_INFINITY;
        AutoMovieEngineBuiltEnvironment.openingSweepEnvelope(broken, "door");
      }), "an unbounded lowest travel refuses an envelope");
    assert.ok(throwsError((): void => {
        const broken: IAutoMovieBuiltEnvironment = builtOpeningTestPartition();
        broken.openings[0]!.operation!.panels[0]!.motion.max =
          Number.POSITIVE_INFINITY;
        AutoMovieEngineBuiltEnvironment.openingSweepEnvelope(broken, "door");
      }), "an unbounded highest travel refuses an envelope");
    assert.ok(throwsError((): void => {
        const broken: IAutoMovieBuiltEnvironment = builtOpeningTestPartition();
        broken.openings[0]!.operation!.panels[0]!.motion.min = -100;
        broken.openings[0]!.operation!.panels[0]!.motion.max = 100;
        AutoMovieEngineBuiltEnvironment.openingSweepEnvelope(broken, "door");
      }), "a travel beyond a full turn refuses an envelope");
    const invalidRanges: [label: string, minimum: number, maximum: number][] = [
      [
        "a finite singleton too large for an advancing critical-angle counter",
        1e308,
        1e308,
      ],
      ["an empty rest interval", 0, 0],
      ["a reversed interval", 1, -1],
      ["a positive-only interval", 1, 2],
      ["a negative-only interval", -2, -1],
    ];
    for (const [label, minimum, maximum] of invalidRanges)
      assert.ok(throwsError((): void => {
          const broken: IAutoMovieBuiltEnvironment = builtOpeningTestPartition();
          broken.openings[0]!.operation!.panels[0]!.motion.min = minimum;
          broken.openings[0]!.operation!.panels[0]!.motion.max = maximum;
          AutoMovieEngineBuiltEnvironment.openingSweepEnvelope(broken, "door");
        }, "no swept envelope can enumerate"), `${label} refuses a direct swept-envelope query`);
    {
        const malformed: Array<
          readonly [string, (value: IAutoMovieBuiltEnvironment) => void, string]
        > = [
          [
            "face rotation that is not a unit quaternion",
            (value) =>
              (value.boundaries[0]!.face!.rotation = { x: 0, y: 0, z: 0, w: 2 }),
            "$input.boundaries[0].face.rotation",
          ],
          [
            "zero boundary thickness",
            (value) => (value.boundaries[0]!.face!.thickness = 0),
            "$input.boundaries[0].face.thickness",
          ],
          [
            "two-point boundary face",
            (value) =>
              (value.boundaries[0]!.face!.outline = [
                { x: 0, y: 0 },
                { x: 1, y: 0 },
              ]),
            "$input.boundaries[0].face.outline",
          ],
          [
            "repeated face corner",
            (value) =>
              (value.boundaries[0]!.face!.outline[1] = {
                ...value.boundaries[0]!.face!.outline[0]!,
              }),
            "$input.boundaries[0].face.outline",
          ],
          [
            "collinear face outline",
            (value) =>
              (value.boundaries[0]!.face!.outline = [
                { x: 0, y: 0 },
                { x: 1, y: 0 },
                { x: 2, y: 0 },
              ]),
            "$input.boundaries[0].face.outline",
          ],
          [
            "self-crossing face outline",
            (value) =>
              (value.boundaries[0]!.face!.outline = [
                { x: 0, y: 0 },
                { x: 9, y: 3 },
                { x: 9, y: 0 },
                { x: 0, y: 4 },
              ]),
            "$input.boundaries[0].face.outline",
          ],
          [
            "void on a boundary that declares no face",
            (value) => (value.openings[5]!.profile = { outline: [{ x: 0, y: 0 }] }),
            "$input.openings[5].profile",
          ],
          [
            "one-point opening outline",
            (value) => (value.openings[0]!.profile!.outline = [{ x: 1, y: 0 }]),
            "$input.openings[0].profile.outline",
          ],
          [
            "opening outline with no area",
            (value) =>
              (value.openings[0]!.profile!.outline = [
                { x: 1, y: 0 },
                { x: 2, y: 0 },
              ]),
            "$input.openings[0].profile.outline",
          ],
          [
            "self-crossing opening outline",
            (value) =>
              (value.openings[0]!.profile!.outline = [
                { x: 1, y: 0 },
                { x: 3, y: 2 },
                { x: 3, y: 0 },
                { x: 1, y: 3 },
              ]),
            "$input.openings[0].profile.outline",
          ],
          [
            "repeated opening corner",
            (value) => (value.openings[0]!.profile!.outline[1] = { x: 1, y: 0 }),
            "$input.openings[0].profile.outline",
          ],
          [
            "one bulge for four edges",
            (value) => (value.openings[0]!.profile!.bulges = [0]),
            "$input.openings[0].profile.bulges",
          ],
          [
            "an arc longer than a half turn",
            (value) => (value.openings[4]!.profile!.bulges = [0, 0, -1.5, 0]),
            "$input.openings[4].profile.bulges[2]",
          ],
          [
            "a void reaching past its host face",
            (value) =>
              (value.openings[0]!.profile!.outline = [
                { x: 1, y: -0.5 },
                { x: 3, y: -0.5 },
                { x: 3, y: 2.1 },
                { x: 1, y: 2.1 },
              ]),
            "$input.openings[0].profile.outline",
          ],
          [
            // Only the arc leaves the face; every stated corner stays inside it.
            "an arch whose bulged head leaves its host face",
            (value) =>
              (value.openings[4]!.profile!.outline = [
                { x: 1, y: 2.3 },
                { x: 2, y: 2.3 },
                { x: 2, y: 2.9 },
                { x: 1, y: 2.9 },
              ]),
            "$input.openings[4].profile.outline",
          ],
          [
            // A concave face is legal, and a void may then have every corner inside
            // the face while an edge still crosses out through the reentrant corner.
            "a void spanning the notch of a concave face",
            (value) => {
              value.boundaries[0]!.face!.outline = [
                { x: 0, y: 0 },
                { x: 9, y: 0 },
                { x: 9, y: 3 },
                { x: 5, y: 3 },
                { x: 5, y: 1.5 },
                { x: 0, y: 1.5 },
              ];
              value.openings[0]!.profile!.outline = [
                { x: 1, y: 1 },
                { x: 8, y: 2.5 },
                { x: 8, y: 1 },
              ];
            },
            "$input.openings[0].profile.outline",
          ],
          [
            "two voids sharing the same part of one boundary",
            (value) =>
              (value.openings[1]!.profile!.outline = [
                { x: 2.5, y: 1 },
                { x: 3.3, y: 1 },
                { x: 3.3, y: 2 },
                { x: 2.5, y: 2 },
              ]),
            "$input.openings[1].profile.outline",
          ],
          [
            "movable panels with no filling element",
            (value) => (value.openings[2]!.fill = null),
            "$input.openings[2].fill",
          ],
          [
            "an operation with no panel",
            (value) => (value.openings[2]!.operation!.panels = []),
            "$input.openings[2].operation.panels",
          ],
          [
            "duplicate panel id",
            (value) =>
              value.openings[0]!.operation!.panels.push(
                value.openings[0]!.operation!.panels[0]!,
              ),
            "$input.openings[0].operation.panels[2].id",
          ],
          [
            "dangling panel element",
            (value) => (value.openings[2]!.operation!.panels[0]!.element = "missing"),
            "$input.openings[2].operation.panels[0].element",
          ],
          [
            // One element carries one displacement, so a second claim on it would
            // lose a travel rather than add one.
            "two panels of one opening driving one element",
            (value) =>
              (value.openings[0]!.operation!.panels[1]!.element = "door-leaf"),
            "$input.openings[0].operation.panels[1].element",
          ],
          [
            // The claim is legal for this opening on its own — the element is its
            // declared fill — so only the collision with the door's inner leaf can
            // be what refuses it.
            "two openings driving one element",
            (value) => {
              value.openings[2]!.fill = "door-fold";
              value.openings[2]!.operation!.panels[0]!.element = "door-fold";
            },
            "$input.openings[2].operation.panels[0].element",
          ],
          [
            "a panel outside the element it fills",
            (value) => (value.openings[2]!.operation!.panels[0]!.element = "wall"),
            "$input.openings[2].operation.panels[0].element",
          ],
          [
            "zero panel width",
            (value) => (value.openings[2]!.operation!.panels[0]!.width = 0),
            "$input.openings[2].operation.panels[0].width",
          ],
          [
            "zero panel height",
            (value) => (value.openings[2]!.operation!.panels[0]!.height = 0),
            "$input.openings[2].operation.panels[0].height",
          ],
          [
            "zero travel axis",
            (value) =>
              (value.openings[2]!.operation!.panels[0]!.motion.axis = {
                x: 0,
                y: 0,
                z: 0,
              }),
            "$input.openings[2].operation.panels[0].motion.axis",
          ],
          [
            "a lowest travel above rest",
            (value) => (value.openings[2]!.operation!.panels[0]!.motion.min = 0.5),
            "$input.openings[2].operation.panels[0].motion.min",
          ],
          [
            "a highest travel below rest",
            (value) => (value.openings[2]!.operation!.panels[0]!.motion.max = -0.5),
            "$input.openings[2].operation.panels[0].motion.max",
          ],
          [
            "a panel with no travel at all",
            (value) => {
              value.openings[2]!.operation!.panels[0]!.motion.max = 0;
              value.openings[2]!.operation!.states[1]!.panels[0]!.value = 0;
            },
            "$input.openings[2].operation.panels[0].motion.max",
          ],
          [
            "a turning panel travelling more than a full turn",
            (value) => {
              const motion = value.openings[1]!.operation!.panels[0]!.motion;
              motion.min = -4;
              motion.max = 4;
            },
            "$input.openings[1].operation.panels[0].motion.max",
          ],
          [
            "an operation with no named state",
            (value) => (value.openings[2]!.operation!.states = []),
            "$input.openings[2].operation.states",
          ],
          [
            "duplicate state id",
            (value) =>
              value.openings[2]!.operation!.states.push(
                value.openings[2]!.operation!.states[0]!,
              ),
            "$input.openings[2].operation.states[2].id",
          ],
          [
            "a state driving an unknown panel",
            (value) =>
              (value.openings[2]!.operation!.states[0]!.panels[0]!.panel = "ghost"),
            "$input.openings[2].operation.states[0].panels[0].panel",
          ],
          [
            "a state driving one panel twice",
            (value) =>
              value.openings[2]!.operation!.states[0]!.panels.push(
                value.openings[2]!.operation!.states[0]!.panels[0]!,
              ),
            "$input.openings[2].operation.states[0].panels[1].panel",
          ],
          [
            "a state leaving a panel unstated",
            (value) => value.openings[0]!.operation!.states[0]!.panels.pop(),
            "$input.openings[0].operation.states[0].panels",
          ],
          [
            "a state outside a panel's travel",
            (value) =>
              (value.openings[2]!.operation!.states[1]!.panels[0]!.value = 2),
            "$input.openings[2].operation.states[1].panels[0].value",
          ],
          [
            "an unresolved current state",
            (value) => (value.openings[2]!.operation!.state = "ajar"),
            "$input.openings[2].operation.state",
          ],
          [
            "duplicate hardware id",
            (value) =>
              value.openings[0]!.operation!.hardware.push(
                value.openings[0]!.operation!.hardware[0]!,
              ),
            "$input.openings[0].operation.hardware[2].id",
          ],
          [
            "blank hardware kind",
            (value) => (value.openings[0]!.operation!.hardware[0]!.kind = " "),
            "$input.openings[0].operation.hardware[0].kind",
          ],
          [
            "dangling hardware element",
            (value) => (value.openings[0]!.operation!.hardware[0]!.element = "gone"),
            "$input.openings[0].operation.hardware[0].element",
          ],
          [
            "a leaf wider than the void it fills",
            (value) => (value.openings[1]!.operation!.panels[0]!.width = 1.4),
            "$input.openings[1].operation.panels[0]",
          ],
          [
            "a leaf resting outside its own void",
            (value) => (value.elements[5]!.transform.translation.x = 7.5),
            "$input.openings[1].operation.panels[0]",
          ],
          [
            // Shut, the leaf is a clean scaled frame; a quarter turn later the same
            // hierarchy carries shear the staged node could not hold. Checking only
            // the state the record stands in would let this pass shut and lie open.
            "a state the scene could not stage even though the current one can",
            (value) => {
              value.elements[2]!.transform.scale = { x: 2, y: 1, z: 1 };
              // A quarter turn about the scaled frame's own up axis stays orthogonal
              // by luck of the right angle; any other angle is where the shear shows.
              value.openings[0]!.operation!.states[1]!.panels[0]!.value = 1;
            },
            "$input.openings[0].operation.states[1]",
          ],
        ];
        malformed.forEach(([name, mutate, path]) =>
          assert.deepEqual(builtOpeningTestRefusalPaths(mutate).includes(path), true, `${name} is refused at ${path}`),
        );
    }
    assert.deepEqual(builtOpeningTestRefusalPaths((): void => {}), [], "the untouched partition produces no violation path at all");
    assert.deepEqual(namedFacts([
        [
          "arch",
          (): boolean =>
            AutoMovieEngineArchitecture.validateBuiltEnvironment({
              environment: ((): IAutoMovieBuiltEnvironment => {
                const value: IAutoMovieBuiltEnvironment = builtOpeningTestPartition();
                value.openings = [value.openings[4]!];
                return value;
              })(),
            }).success,
        ],
        [
          "gap",
          (): boolean =>
            AutoMovieEngineArchitecture.validateBuiltEnvironment({
              environment: ((): IAutoMovieBuiltEnvironment => {
                const value: IAutoMovieBuiltEnvironment = builtOpeningTestPartition();
                value.openings = [value.openings[5]!];
                return value;
              })(),
            }).success,
        ],
      ]), { arch: true, gap: true }, "a fixed void and a purely relational opening both stay valid");
  });
});

describe("AutoMovieEngineBuiltEnvironment space shells", (): void => {
  /**
   * Query an authored closed shell with an atrium void and retain declared fidelity and unsupported downstream section gaps.
   *
   * Scenarios:
   * 1. A shelled hall with an atrium void: a point in the room is inside, a point in the void is **outside**, a point beyond the hall is outside, and a point on the hall's own face, edge and corner is inside — the corner case being the one a bare solid-angle test gets wrong.
   * 2. Signed shell volume matches outer box minus void within 1e-9 cubic metres.
   * 3. A space states its volume once: carrying cells beside a shell is refused.
   * 4. A shell is held to what makes its inside a fact — too few vertices, too few triangles, a ragged index count, an index naming no vertex, a degenerate facet, an unmatched directed edge, a doubled facet, and a shell wound inside out are each refused.
   * 5. `fidelity` is a closed word, may not be declared by a space that states no volume, and folds over descendants: a faceted hall makes its own building faceted, a volume-less subtree is `unstated`.
   * 6. Quantity contributor/total volume match 336 within 1e-6, and the faceted space produces its unsupported curvature gap beside the exact-declared twin.
   * 7. The drafter cannot section a shell and says so: a cut sheet of the shelled hall draws no region for it and carries an `unsupported` gap naming the subject, while the same sheet of a celled hall draws the region and raises no such gap. A sheet that does draw a faceted space owns up to that under the same subject the take-off uses, so the two artifacts cannot disagree about whether a dome was drawn or approximated.
   * 8. Either spelling answers one set of questions: `builtSpaceStatesVolume` and `builtSpaceIsConvex` read a shell, one cell, several cells and nothing at all without any caller counting cells for itself.
   * 9. Missing-vertex triples give zero volume and false containment; the existing repeated-index facet mutation preserves the tested inside/outside answers without NaN poisoning.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls shell and descendant containment, signed volume, spelling/convexity/fidelity readers, building admission, quantity take-off and drawing derivation. Literal point Booleans, volumes, selected gap subject/status/reason fragments, region counts and malformed-shell path membership expose filled atrium voids, lost boundary admission, absent-volume confusion or downstream gaps presented as solved geometry.
   * @evidence contracts/development/testing.md#independent-expectations Authored boxes give 10*4*10-4*4*4=336 m3 under volume tolerance 1e-9 and quantity tolerance 1e-6; explicit face/edge/corner/void points supply independent membership expectations. Hand-written index/vertex mutations and shell-versus-cell twins determine refusal/gap/region expectations. Fidelity labels are authored metadata, and selected region counts/gaps do not independently validate full drawing geometry, arbitrary shell topology or curved-space accuracy.
   * @evidence contracts/development/common.md#meaningful-documentation A hall shell with an atrium void exercises containment and subtraction of volume. Malformed shells and duplicate representations refuse, while quantity and section outputs expose the documented shell limits.
   */
  test("query an authored closed shell with an atrium void and retain declared fidelity and unsupported downstream section gaps", (): void => {
    const shelled: IAutoMovieBuiltEnvironment = builtSpaceShellTestWork({});
    assert.deepEqual(namedFacts([
        [
          "valid",
          (): boolean =>
            AutoMovieEngineArchitecture.validateBuiltEnvironment({ environment: shelled }).success,
        ],
        [
          "inTheRoom",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(shelled, "hall", { x: 1, y: 2, z: 1 }),
        ],
        [
          "inTheAtrium",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(shelled, "hall", {
              x: 5,
              y: 2,
              z: 5,
            }) === false,
        ],
        [
          "beyondTheHall",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(shelled, "hall", {
              x: 12,
              y: 2,
              z: 5,
            }) === false,
        ],
        [
          "onAFace",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(shelled, "hall", { x: 0, y: 2, z: 5 }),
        ],
        [
          "onAnEdge",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(shelled, "hall", { x: 0, y: 0, z: 5 }),
        ],
        [
          "inACorner",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(shelled, "hall", { x: 0, y: 0, z: 0 }),
        ],
        [
          "onTheAtriumWall",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(shelled, "hall", { x: 3, y: 2, z: 5 }),
        ],
        [
          "throughTheParent",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentContainsPoint(shelled, "whole", { x: 1, y: 2, z: 1 }),
        ],
      ]), {
        valid: true,
        inTheRoom: true,
        inTheAtrium: true,
        beyondTheHall: true,
        onAFace: true,
        onAnEdge: true,
        inACorner: true,
        onTheAtriumWall: true,
        throughTheParent: true,
      }, "a shelled hall holds its room and not its atrium");

    assert.ok(nclose(
        AutoMovieEngineBuiltEnvironment.spaceShellVolume(BUILT_SPACE_SHELL_TEST_HALL),
        10 * 4 * 10 - 4 * 4 * 4,
        1e-9,
      ), "the shell encloses the hall less its atrium, exactly");

    const cube: IAutoMovieSpaceShell = builtSpaceShellTestBoxShell(
      { x: 0, y: 0, z: 0 },
      { x: 2, y: 2, z: 2 },
    );
    {
        function refuse(shell: IAutoMovieSpaceShell): boolean {
          return (
            hasViolation(
              AutoMovieEngineArchitecture.validateBuiltEnvironment({
                environment: builtSpaceShellTestWork({ shell }),
              }),
              "range",
              ".shell",
            ) ||
            hasViolation(
              AutoMovieEngineArchitecture.validateBuiltEnvironment({
                environment: builtSpaceShellTestWork({ shell }),
              }),
              "type",
              ".shell",
            )
          );
        }
        assert.deepEqual(namedFacts([
            ["aWholeCubePasses", (): boolean => refuse(cube) === false],
            [
              "bothSpellingsAtOnce",
              (): boolean =>
                hasViolation(
                  AutoMovieEngineArchitecture.validateBuiltEnvironment({
                    environment: builtSpaceShellTestWork({
                      cells: [
                        {
                          id: "box",
                          planes: [
                            { normal: { x: 1, y: 0, z: 0 }, offset: 1 },
                            { normal: { x: -1, y: 0, z: 0 }, offset: 0 },
                            { normal: { x: 0, y: 1, z: 0 }, offset: 1 },
                            { normal: { x: 0, y: -1, z: 0 }, offset: 0 },
                          ],
                        },
                      ],
                    }),
                  }),
                  "type",
                  ".shell",
                ),
            ],
            [
              "tooFewVertices",
              (): boolean =>
                refuse({
                  vertices: cube.vertices.slice(0, 3),
                  triangles: [0, 1, 2, 0, 2, 1, 1, 2, 0, 2, 1, 0],
                }),
            ],
            [
              "tooFewTriangles",
              (): boolean =>
                refuse({ ...cube, triangles: cube.triangles.slice(0, 9) }),
            ],
            [
              "aRaggedIndexCount",
              (): boolean => refuse({ ...cube, triangles: [...cube.triangles, 0] }),
            ],
            [
              "anIndexNamingNoVertex",
              (): boolean =>
                refuse({
                  ...cube,
                  triangles: cube.triangles.map(
                    (index: number, at: number): number => (at === 0 ? 99 : index),
                  ),
                }),
            ],
            [
              "aDegenerateFacet",
              (): boolean =>
                refuse({
                  ...cube,
                  triangles: cube.triangles.map(
                    (index: number, at: number): number => (at === 1 ? 0 : index),
                  ),
                }),
            ],
            [
              "anUnmatchedEdge",
              (): boolean =>
                refuse({ ...cube, triangles: cube.triangles.slice(0, 33) }),
            ],
            [
              "aDoubledFacet",
              (): boolean =>
                refuse({
                  ...cube,
                  triangles: [...cube.triangles, ...cube.triangles.slice(0, 3)],
                }),
            ],
            [
              "aShellWoundInsideOut",
              (): boolean =>
                refuse(builtSpaceShellTestBoxShell({ x: 0, y: 0, z: 0 }, { x: 2, y: 2, z: 2 }, false)),
            ],
          ]), {
            aWholeCubePasses: true,
            bothSpellingsAtOnce: true,
            tooFewVertices: true,
            tooFewTriangles: true,
            aRaggedIndexCount: true,
            anIndexNamingNoVertex: true,
            aDegenerateFacet: true,
            anUnmatchedEdge: true,
            aDoubledFacet: true,
            aShellWoundInsideOut: true,
          }, "a shell is held to what makes its inside a fact");
    }

    const faceted: IAutoMovieBuiltEnvironment = builtSpaceShellTestWork({ fidelity: "faceted" });
    assert.deepEqual(namedFacts([
        [
          "facetedValidates",
          (): boolean =>
            AutoMovieEngineArchitecture.validateBuiltEnvironment({ environment: faceted }).success,
        ],
        [
          "exactValidates",
          (): boolean =>
            AutoMovieEngineArchitecture.validateBuiltEnvironment({ environment: builtSpaceShellTestWork({ fidelity: "exact" }) })
              .success,
        ],
        [
          "junkWordRefused",
          (): boolean =>
            hasViolation(
              AutoMovieEngineArchitecture.validateBuiltEnvironment({
                environment: builtSpaceShellTestWork({
                  fidelity: "approximate" as IAutoMovieBuiltSpace["fidelity"],
                }),
              }),
              "type",
              ".fidelity",
            ),
        ],
        [
          "nothingToApproximate",
          (): boolean => {
            const environment: IAutoMovieBuiltEnvironment = builtSpaceShellTestWork({});
            builtSpaceShellTestSpaceOf(environment, "whole").fidelity = "faceted";
            return hasViolation(
              AutoMovieEngineArchitecture.validateBuiltEnvironment({ environment }),
              "type",
              ".fidelity",
            );
          },
        ],
        [
          "theHallIsExactByDefault",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentSpaceFidelity(shelled, "hall") === "exact",
        ],
        [
          "theFacetedHallIsFaceted",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentSpaceFidelity(faceted, "hall") === "faceted",
        ],
        [
          "andSoIsTheBuildingOverIt",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentSpaceFidelity(faceted, "whole") === "faceted",
        ],
        [
          "aVolumelessSubtreeIsUnstated",
          (): boolean => {
            const environment: IAutoMovieBuiltEnvironment = builtSpaceShellTestWork({});
            delete builtSpaceShellTestSpaceOf(environment, "hall").shell;
            return (
              AutoMovieEngineBuiltEnvironment.environmentSpaceFidelity(environment, "whole") === "unstated"
            );
          },
        ],
      ]), {
        facetedValidates: true,
        exactValidates: true,
        junkWordRefused: true,
        nothingToApproximate: true,
        theHallIsExactByDefault: true,
        theFacetedHallIsFaceted: true,
        andSoIsTheBuildingOverIt: true,
        aVolumelessSubtreeIsUnstated: true,
      }, "a faceted volume says so, and says it for everything above it");

    assert.deepEqual(namedFacts([
        [
          "shellVolumeIsMeasured",
          (): boolean => {
            const finding: IAutoMovieQuantityFinding =
              AutoMovieEngineDrawing.measureAutoMovieQuantities({
                environment: shelled,
              }).findings.find(
                (entry: IAutoMovieQuantityFinding): boolean =>
                  entry.subject === "space-volume",
              )!;
            return (
              finding.contributors.some(
                (contributor: IAutoMovieQuantityContributor): boolean =>
                  contributor.owner === "hall" &&
                  nclose(contributor.value, 336, 1e-6),
              ) && nclose(finding.total, 336, 1e-6)
            );
          },
        ],
        [
          "anExactSpaceRaisesNoCurvatureGap",
          (): boolean =>
            AutoMovieEngineDrawing.measureAutoMovieQuantities({
              environment: shelled,
            }).gaps.some(
              (gap: IAutoMovieDrawingGap): boolean =>
                gap.subject === "curved-space-boundary",
            ) === false,
        ],
        [
          "aFacetedSpaceRaisesOne",
          (): boolean =>
            AutoMovieEngineDrawing.measureAutoMovieQuantities({
              environment: faceted,
            }).gaps.some(
              (gap: IAutoMovieDrawingGap): boolean =>
                gap.subject === "curved-space-boundary" &&
                gap.status === "unsupported" &&
                gap.reason.includes("hall"),
            ),
        ],
      ]), {
        shellVolumeIsMeasured: true,
        anExactSpaceRaisesNoCurvatureGap: true,
        aFacetedSpaceRaisesOne: true,
      }, "the take-off measures the shell and owns up to the facets");

    const celled: IAutoMovieBuiltEnvironment = builtSpaceShellTestWork({
      shell: undefined,
      cells: [
        {
          id: "box",
          planes: [
            { normal: { x: 1, y: 0, z: 0 }, offset: 10 },
            { normal: { x: -1, y: 0, z: 0 }, offset: 0 },
            { normal: { x: 0, y: 1, z: 0 }, offset: 4 },
            { normal: { x: 0, y: -1, z: 0 }, offset: 0 },
            { normal: { x: 0, y: 0, z: 1 }, offset: 10 },
            { normal: { x: 0, y: 0, z: -1 }, offset: 0 },
          ],
        },
      ],
    });
    const plan: IAutoMovieDrawingView = canonicalDrawingView({
      origin: { x: 0, y: 2, z: 0 },
    });
    assert.deepEqual(namedFacts([
        [
          "theShelledHallDrawsNoRegion",
          (): boolean =>
            AutoMovieEngineDrawing.deriveAutoMovieDrawing({
              environment: shelled,
              view: plan,
            }).regions.length === 0,
        ],
        [
          "andTheSheetNamesTheSubject",
          (): boolean =>
            AutoMovieEngineDrawing.deriveAutoMovieDrawing({
              environment: shelled,
              view: plan,
            }).gaps.some(
              (gap: IAutoMovieDrawingGap): boolean =>
                gap.subject === "shelled-space-section" &&
                gap.status === "unsupported",
            ),
        ],
        [
          "aCelledHallDrawsItsRegion",
          (): boolean =>
            AutoMovieEngineDrawing.deriveAutoMovieDrawing({
              environment: celled,
              view: plan,
            }).regions.length === 1,
        ],
        [
          "andRaisesNoSuchGap",
          (): boolean =>
            AutoMovieEngineDrawing.deriveAutoMovieDrawing({
              environment: celled,
              view: plan,
            }).gaps.some(
              (gap: IAutoMovieDrawingGap): boolean =>
                gap.subject === "shelled-space-section",
            ) === false,
        ],
        [
          "aDrawnFacetedRegionOwnsUpToItToo",
          (): boolean =>
            AutoMovieEngineDrawing.deriveAutoMovieDrawing({
              environment: builtSpaceShellTestWork({
                shell: undefined,
                cells: builtSpaceShellTestSpaceOf(celled, "hall").cells,
                fidelity: "faceted",
              }),
              view: plan,
            }).gaps.some(
              (gap: IAutoMovieDrawingGap): boolean =>
                gap.subject === "curved-space-boundary" &&
                gap.status === "unsupported" &&
                gap.reason.includes("hall"),
            ),
        ],
        [
          "andAnExactOneDoesNot",
          (): boolean =>
            AutoMovieEngineDrawing.deriveAutoMovieDrawing({
              environment: celled,
              view: plan,
            }).gaps.some(
              (gap: IAutoMovieDrawingGap): boolean =>
                gap.subject === "curved-space-boundary",
            ) === false,
        ],
      ]), {
        theShelledHallDrawsNoRegion: true,
        andTheSheetNamesTheSubject: true,
        aCelledHallDrawsItsRegion: true,
        andRaisesNoSuchGap: true,
        aDrawnFacetedRegionOwnsUpToItToo: true,
        andAnExactOneDoesNot: true,
      }, "a shell is a section the drafter cannot cut, and it says which");

    const twoCells: IAutoMovieBuiltEnvironment = builtSpaceShellTestWork({
      shell: undefined,
      cells: [
        ...builtSpaceShellTestSpaceOf(celled, "hall").cells,
        { ...builtSpaceShellTestSpaceOf(celled, "hall").cells[0]!, id: "second" },
      ],
    });
    assert.deepEqual(namedFacts([
        [
          "aShellIsAVolume",
          (): boolean => AutoMovieEngineBuiltEnvironment.spaceStatesVolume(builtSpaceShellTestSpaceOf(shelled, "hall")),
        ],
        [
          "aCellIsAVolume",
          (): boolean => AutoMovieEngineBuiltEnvironment.spaceStatesVolume(builtSpaceShellTestSpaceOf(celled, "hall")),
        ],
        [
          "aNameIsNot",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.spaceStatesVolume(builtSpaceShellTestSpaceOf(shelled, "whole")) === false,
        ],
        [
          "oneCellIsConvex",
          (): boolean => AutoMovieEngineBuiltEnvironment.spaceIsConvex(builtSpaceShellTestSpaceOf(celled, "hall")),
        ],
        [
          "twoCellsAreNot",
          (): boolean => AutoMovieEngineBuiltEnvironment.spaceIsConvex(builtSpaceShellTestSpaceOf(twoCells, "hall")) === false,
        ],
        [
          "aShellIsNot",
          (): boolean => AutoMovieEngineBuiltEnvironment.spaceIsConvex(builtSpaceShellTestSpaceOf(shelled, "hall")) === false,
        ],
        [
          "andNeitherIsANameWithNoCells",
          (): boolean => AutoMovieEngineBuiltEnvironment.spaceIsConvex(builtSpaceShellTestSpaceOf(shelled, "whole")) === false,
        ],
      ]), {
        aShellIsAVolume: true,
        aCellIsAVolume: true,
        aNameIsNot: true,
        oneCellIsConvex: true,
        twoCellsAreNot: true,
        aShellIsNot: true,
        andNeitherIsANameWithNoCells: true,
      }, "one set of questions, whichever spelling answered them");

    const dangling: IAutoMovieSpaceShell = {
      vertices: [],
      triangles: cube.triangles,
    };
    const flat: IAutoMovieSpaceShell = {
      vertices: cube.vertices,
      triangles: cube.triangles.map((index: number, at: number): number =>
        at === 1 ? 0 : index,
      ),
    };
    assert.deepEqual(namedFacts([
        [
          "danglingEnclosesNothing",
          (): boolean => nclose(AutoMovieEngineBuiltEnvironment.spaceShellVolume(dangling), 0, 0),
        ],
        [
          "danglingHoldsNothing",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.spaceContainsPoint(
              { id: "x", kind: "room", parent: null, cells: [], shell: dangling },
              { x: 1, y: 1, z: 1 },
            ) === false,
        ],
        [
          "aFlatFacetIsSkippedRatherThanSummed",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.spaceContainsPoint(
              { id: "x", kind: "room", parent: null, cells: [], shell: flat },
              { x: 1, y: 1, z: 1 },
            ),
        ],
        [
          "andWhatItLeavesOpenStaysOutside",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.spaceContainsPoint(
              { id: "x", kind: "room", parent: null, cells: [], shell: flat },
              { x: 9, y: 9, z: 9 },
            ) === false,
        ],
      ]), {
        danglingEnclosesNothing: true,
        danglingHoldsNothing: true,
        aFlatFacetIsSkippedRatherThanSummed: true,
        andWhatItLeavesOpenStaysOutside: true,
      }, "an unvalidated shell is read as the arithmetic says");
  });
});

describe("AutoMovieEngineBuiltEnvironment.convexCellVertices", (): void => {
  /**
   * Raw solved coordinates in lexicographic order for the unit-box corner oracle;
   * the caller compares metres with a half-nanometre tolerance.
   */
  function ordered(
    vertices: readonly IAutoMovieVector3[],
  ): Array<[number, number, number]> {
    return vertices
      .map((vertex: IAutoMovieVector3): [number, number, number] => [
        vertex.x,
        vertex.y,
        vertex.z,
      ])
      .sort(
        (
          left: [number, number, number],
          right: [number, number, number],
        ): number =>
          left[0] - right[0] || left[1] - right[1] || left[2] - right[2],
      );
  }

  /**
   * Solve convex-cell vertices and derive volume bounds from cells, shells or no
   * stated volume.
   *
   * Scenarios:
   *
   * 1. A unit cube produces eight ordered corners, each coordinate within 5e-10
   *    metres of its literal expected value.
   * 2. Six planes through the origin produce one retained point; this case observes
   *    deduplicated count rather than its coordinates.
   * 3. A plane whose normal is zero states no half-space and is skipped, so a cell
   *    carrying one is read from the planes that remain.
   * 4. A single half-space closes nothing and produces no corners at all.
   * 5. A celled space reports the extent of the corners its cells cut, a shelled
   *    space the extent of its own vertices, and a space stating neither reports
   *    nothing rather than a box at the origin.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls builtConvexCellVertices and builtSpaceVolumeBounds, observing ordered unit-cube coordinates, point/zero-normal/unbounded counts and cell/shell/null bounds. Duplicate cube corners, invented half-space extents, omitted volume spelling or wrong union extremes change these observations; this fixture does not isolate an independently solvable triple lying outside another plane.
   * @evidence contracts/development/testing.md#independent-expectations Six literal unit-box inequalities give all eight coordinate triples checked at 5e-10 metres; origin planes give count one, and adding a zero normal retains count eight. Local L-shaped cell endpoints and tetrahedron vertices fix their min/max through the original vclose tolerance. These are finite, well-conditioned examples rather than numerical certification of every admitted plane system.
   * @evidence contracts/development/common.md#meaningful-documentation Cube planes produce eight ordered vertices and intersecting planes can collapse to one point. Zero normals and an open half-space exercise degeneracies, and cell, shell and empty-space bounds stay distinct.
   */
  test("solve convex-cell vertices and derive volume bounds from cells, shells or no stated volume", (): void => {
    assert.ok(((): boolean => {
        const observed: [number, number, number][] = ordered(
          AutoMovieEngineBuiltEnvironment.convexCellVertices(
            canonicalBoxCell("cube", { x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 1 }),
          ),
        );
        return (
          Array.isArray(observed) &&
          observed.length === 8 &&
          Array.isArray(observed[0]!) &&
          observed[0]!.length === 3 &&
          typeof observed[0]![0]! === "number" &&
          nclose(observed[0]![0]!, 0, 5e-10) &&
          typeof observed[0]![1]! === "number" &&
          nclose(observed[0]![1]!, 0, 5e-10) &&
          typeof observed[0]![2]! === "number" &&
          nclose(observed[0]![2]!, 0, 5e-10) &&
          Array.isArray(observed[1]!) &&
          observed[1]!.length === 3 &&
          typeof observed[1]![0]! === "number" &&
          nclose(observed[1]![0]!, 0, 5e-10) &&
          typeof observed[1]![1]! === "number" &&
          nclose(observed[1]![1]!, 0, 5e-10) &&
          typeof observed[1]![2]! === "number" &&
          nclose(observed[1]![2]!, 1, 5e-10) &&
          Array.isArray(observed[2]!) &&
          observed[2]!.length === 3 &&
          typeof observed[2]![0]! === "number" &&
          nclose(observed[2]![0]!, 0, 5e-10) &&
          typeof observed[2]![1]! === "number" &&
          nclose(observed[2]![1]!, 1, 5e-10) &&
          typeof observed[2]![2]! === "number" &&
          nclose(observed[2]![2]!, 0, 5e-10) &&
          Array.isArray(observed[3]!) &&
          observed[3]!.length === 3 &&
          typeof observed[3]![0]! === "number" &&
          nclose(observed[3]![0]!, 0, 5e-10) &&
          typeof observed[3]![1]! === "number" &&
          nclose(observed[3]![1]!, 1, 5e-10) &&
          typeof observed[3]![2]! === "number" &&
          nclose(observed[3]![2]!, 1, 5e-10) &&
          Array.isArray(observed[4]!) &&
          observed[4]!.length === 3 &&
          typeof observed[4]![0]! === "number" &&
          nclose(observed[4]![0]!, 1, 5e-10) &&
          typeof observed[4]![1]! === "number" &&
          nclose(observed[4]![1]!, 0, 5e-10) &&
          typeof observed[4]![2]! === "number" &&
          nclose(observed[4]![2]!, 0, 5e-10) &&
          Array.isArray(observed[5]!) &&
          observed[5]!.length === 3 &&
          typeof observed[5]![0]! === "number" &&
          nclose(observed[5]![0]!, 1, 5e-10) &&
          typeof observed[5]![1]! === "number" &&
          nclose(observed[5]![1]!, 0, 5e-10) &&
          typeof observed[5]![2]! === "number" &&
          nclose(observed[5]![2]!, 1, 5e-10) &&
          Array.isArray(observed[6]!) &&
          observed[6]!.length === 3 &&
          typeof observed[6]![0]! === "number" &&
          nclose(observed[6]![0]!, 1, 5e-10) &&
          typeof observed[6]![1]! === "number" &&
          nclose(observed[6]![1]!, 1, 5e-10) &&
          typeof observed[6]![2]! === "number" &&
          nclose(observed[6]![2]!, 0, 5e-10) &&
          Array.isArray(observed[7]!) &&
          observed[7]!.length === 3 &&
          typeof observed[7]![0]! === "number" &&
          nclose(observed[7]![0]!, 1, 5e-10) &&
          typeof observed[7]![1]! === "number" &&
          nclose(observed[7]![1]!, 1, 5e-10) &&
          typeof observed[7]![2]! === "number" &&
          nclose(observed[7]![2]!, 1, 5e-10)
        );
      })(), "a unit cube's planes cut exactly its own eight corners");

    assert.deepEqual(namedFacts([
        [
          "six planes through one point cut that point once",
          (): boolean =>
            ordered(
              AutoMovieEngineBuiltEnvironment.convexCellVertices(
                canonicalBoxCell("point", { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }),
              ),
            ).length === 1,
        ],
        [
          "a plane with no normal states no half-space",
          (): boolean =>
            ordered(
              AutoMovieEngineBuiltEnvironment.convexCellVertices({
                id: "with-null-plane",
                planes: [
                  { normal: { x: 0, y: 0, z: 0 }, offset: 7 },
                  ...canonicalBoxCell("cube", { x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 1 })
                    .planes,
                ],
              }),
            ).length === 8,
        ],
        [
          "and one half-space closes nothing",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.convexCellVertices({
              id: "sky",
              planes: [{ normal: { x: 0, y: 1, z: 0 }, offset: 3 }],
            }).length === 0,
        ],
      ]), {
        "six planes through one point cut that point once": true,
        "a plane with no normal states no half-space": true,
        "and one half-space closes nothing": true,
      }, "degenerate and redundant planes are read for what they state");

    assert.deepEqual(namedFacts([
        [
          "a celled space measures the corners its planes cut",
          (): boolean => {
            const box: IAutoMovieSubjectBox | null =
              AutoMovieEngineBuiltEnvironment.spaceVolumeBounds({
                id: "hall",
                kind: "room",
                parent: null,
                cells: [
                  canonicalBoxCell("a", { x: 0, y: 0, z: 0 }, { x: 4, y: 3, z: 1 }),
                  canonicalBoxCell("b", { x: 0, y: 0, z: 1 }, { x: 1, y: 3, z: 4 }),
                ],
              });
            return (
              box !== null &&
              vclose(box.min, { x: 0, y: 0, z: 0 }) &&
              vclose(box.max, { x: 4, y: 3, z: 4 })
            );
          },
        ],
        [
          "a shelled space measures its own vertices",
          (): boolean => {
            const box: IAutoMovieSubjectBox | null =
              AutoMovieEngineBuiltEnvironment.spaceVolumeBounds({
                id: "hall",
                kind: "room",
                parent: null,
                cells: [],
                shell: {
                  vertices: [
                    { x: 0, y: 0, z: 0 },
                    { x: 1, y: 0, z: 0 },
                    { x: 0, y: 1, z: 0 },
                    { x: 0, y: 0, z: 1 },
                  ],
                  triangles: [0, 2, 1, 0, 3, 2, 0, 1, 3, 1, 2, 3],
                },
              });
            return (
              box !== null &&
              vclose(box.min, { x: 0, y: 0, z: 0 }) &&
              vclose(box.max, { x: 1, y: 1, z: 1 })
            );
          },
        ],
        [
          "a space stating no volume measures nothing",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.spaceVolumeBounds({
              id: "hall",
              kind: "zone",
              parent: null,
              cells: [],
            }) === null,
        ],
        [
          "and a space whose cell closes nothing measures nothing either",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.spaceVolumeBounds({
              id: "hall",
              kind: "room",
              parent: null,
              cells: [
                {
                  id: "sky",
                  planes: [{ normal: { x: 0, y: 1, z: 0 }, offset: 3 }],
                },
              ],
            }) === null,
        ],
      ]), {
        "a celled space measures the corners its planes cut": true,
        "a shelled space measures its own vertices": true,
        "a space stating no volume measures nothing": true,
        "and a space whose cell closes nothing measures nothing either": true,
      }, "both stated-volume spellings measure, and an unstated one measures nothing");
  });
});

describe("AutoMovieEngineBuiltEnvironment.environmentDescendantSpaces", (): void => {
  /**
   * One unit whose spaces nest three deep and are authored out of order.
   *
   * `wing` and `hall` sit directly under the root, `upper` above `hall`, and
   * `attic` and `gallery` above `upper`, so a fold that stopped at one level or
   * kept authored order would answer differently from this one.
   */
  function storeys(): IAutoMovieBuiltEnvironment {
    return {
      version: 1,
      id: "storeys",
      units: "meter",
      buildings: [{ id: "house", element: "house-root", space: "house" }],
      models: [],
      modelReferences: [],
      elements: [
        {
          id: "house-root",
          kind: "building",
          parent: null,
          transform: canonicalOriginTransform(),
          model: null,
          space: "house",
        },
      ],
      spaces: [
        { id: "wing", kind: "zone", parent: "house", cells: [] },
        { id: "gallery", kind: "room", parent: "upper", cells: [] },
        { id: "attic", kind: "room", parent: "upper", cells: [] },
        {
          id: "house",
          kind: "building",
          parent: null,
          cells: [canonicalBoxCell("shell", { x: 0, y: 0, z: 0 }, { x: 8, y: 9, z: 8 })],
        },
        { id: "upper", kind: "storey", parent: "hall", cells: [] },
        { id: "hall", kind: "storey", parent: "house", cells: [] },
      ],
      boundaries: [],
      openings: [],
      connectors: [],
      surfaces: [],
      walkable: [],
    };
  }

  /**
   * Query a stable-id logical subtree in code-unit order and refuse an undeclared
   * root.
   *
   * Scenarios:
   *
   * 1. A root names itself and everything beneath it, at every depth.
   * 2. A leaf names only itself, so descent has a floor rather than an exception.
   * 3. An intermediate space names its own subtree and nothing above or beside it.
   * 4. The order is code-unit order rather than authored order, so two callers
   *    comparing populations compare the same list.
   * 5. A space the record does not hold is refused by name rather than answered with
   *    an empty subtree, which would read as a real room containing nothing.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls builtEnvironmentDescendantSpaces for house, upper, gallery and the missing cellar, comparing the complete sorted root list, joined middle/leaf lists and named throw fragments. A one-level walk, authored-order output or ancestor/sibling inclusion changes these observations.
   * @evidence contracts/development/testing.md#independent-expectations The authored parent links place wing/hall under house and attic/gallery under upper, so explicit expected root, middle and leaf lists follow the graph without calling another descendant fold.
   * @evidence contracts/development/common.md#meaningful-documentation Root, intermediate and leaf IDs select their own subtrees in code-unit order. An unknown ID exercises the missing-space refusal.
   */
  test("query a stable-id logical subtree in code-unit order and refuse an undeclared root", (): void => {
    const record: IAutoMovieBuiltEnvironment = storeys();

    assert.deepEqual(AutoMovieEngineBuiltEnvironment.environmentDescendantSpaces(
        record,
        "house",
      ), ["attic", "gallery", "hall", "house", "upper", "wing"], "a root names its whole subtree in code-unit order");

    assert.deepEqual(namedFacts([
        [
          "a leaf names only itself",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentDescendantSpaces(
              record,
              "gallery",
            ).join(",") === "gallery",
        ],
        [
          "an intermediate space names its own subtree alone",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentDescendantSpaces(
              record,
              "upper",
            ).join(",") === "attic,gallery,upper",
        ],
        [
          "and an absent space is refused by name",
          (): boolean =>
            throwsError(
              (): string[] =>
                AutoMovieEngineBuiltEnvironment.environmentDescendantSpaces(
                  record,
                  "cellar",
                ),
              ["storeys", "cellar"],
            ),
        ],
      ]), {
        "a leaf names only itself": true,
        "an intermediate space names its own subtree alone": true,
        "and an absent space is refused by name": true,
      }, "descent has a floor and a middle, and refuses what it does not hold");
  });
});

describe("AutoMovieEngineBuiltEnvironment.environmentElementPartBounds refusals", (): void => {
  /** One unit box model, placed once under a group that draws nothing itself. */
  function pair(): IAutoMovieBuiltEnvironment {
    return {
      version: 1,
      id: "yard",
      units: "meter",
      buildings: [{ id: "yard", element: "yard-root", space: "yard-space" }],
      models: [box("crate-model")],
      modelReferences: [],
      elements: [
        {
          id: "yard-root",
          kind: "building",
          parent: null,
          transform: canonicalOriginTransform(),
          model: null,
          space: "yard-space",
        },
        {
          id: "crate",
          kind: "prop",
          parent: "yard-root",
          transform: {
            translation: { x: 2, y: 0, z: 3 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
          model: "crate-model",
          space: null,
        },
      ],
      spaces: [{ id: "yard-space", kind: "zone", parent: null, cells: [] }],
      boundaries: [],
      openings: [],
      connectors: [],
      surfaces: [],
      walkable: [],
    };
  }

  /** A one-metre cube whose single part is named for readable expectations. */
  function box(id: string): IAutoMovieModel {
    return {
      ...makeProp([
        primitivePart("block", { type: "box", width: 1, height: 1, depth: 1 }),
      ]),
      id,
    };
  }

  /**
   * Read per-part element boxes and distinguish a working box from undeclared and
   * transform-only null results.
   *
   * Scenarios:
   *
   * 1. An element the record does not hold answers `null`.
   * 2. A group element that stages no model answers `null` for the other reason.
   * 3. A placed unit box answers with the half-metre reach its own placement puts it
   *    at, so the refusals are read against a working positive rather than
   *    against a record nothing works on.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls builtEnvironmentElementPartBounds for crate, the actual modelless yard-root and the undeclared nowhere id. One returned part box with the selected min/max and the two null results expose omitted placement, invented group geometry or a lookup that fails for every input; no validation success or rendered box is asserted.
   * @evidence contracts/development/testing.md#independent-expectations The authored unit cube at (2,0,3) reaches (1.5,-0.5,2.5)..(2.5,0.5,3.5) under the original vclose tolerance, and its single drawn part determines count one. Explicit model-null and absent-id records determine the two null controls independently of the product's returned boxes.
   * @evidence contracts/development/common.md#meaningful-documentation A missing element and a model-free group each return null. The placed box gives positive part bounds at its authored location.
   */
  test("read per-part element boxes and distinguish a working box from undeclared and transform-only null results", (): void => {
    const record: IAutoMovieBuiltEnvironment = pair();
    const drawn: IAutoMovieSubjectBox[] | null =
      AutoMovieEngineBuiltEnvironment.environmentElementPartBounds(
        record,
        "crate",
      );

    assert.deepEqual(namedFacts([
        [
          "it reports one part",
          (): boolean => drawn !== null && drawn.length === 1,
        ],
        [
          "reaching half a metre either side of its placement",
          (): boolean =>
            drawn !== null &&
            vclose(drawn[0]!.min, { x: 1.5, y: -0.5, z: 2.5 }) &&
            vclose(drawn[0]!.max, { x: 2.5, y: 0.5, z: 3.5 }),
        ],
      ]), {
        "it reports one part": true,
        "reaching half a metre either side of its placement": true,
      }, "a placed unit box reports the one box its own part fills");

    assert.deepEqual({
        undeclared: AutoMovieEngineBuiltEnvironment.environmentElementPartBounds(
          record,
          "nowhere",
        ),
        group: AutoMovieEngineBuiltEnvironment.environmentElementPartBounds(
          record,
          "yard-root",
        ),
      }, { undeclared: null, group: null }, "an undeclared element and a group that draws nothing both answer null");
  });
});

describe("AutoMovieEngineBuiltEnvironment.environmentEnvelopeCorners", (): void => {
  /** One enclosing separation with a hand-written face frame. */
  function facade(props: {
    id: string;
    space: string;
    origin: { x: number; y: number; z: number };
    rotation: IAutoMovieQuaternion;
    outline: Array<{ x: number; y: number }>;
  }): IAutoMovieBuiltBoundary {
    return {
      id: props.id,
      kind: "wall",
      spaces: [props.space],
      elements: [],
      face: {
        origin: props.origin,
        rotation: props.rotation,
        outline: props.outline,
        thickness: 0.2,
      },
    };
  }

  /** The rectangle outline every small fixture below reuses. */
  function panel(width: number, height: number): Array<{ x: number; y: number }> {
    return [
      { x: 0, y: 0 },
      { x: width, y: 0 },
      { x: width, y: height },
      { x: 0, y: height },
    ];
  }

  /** One record shell holding hand-written spaces and boundaries. */
  function shell(props: {
    id: string;
    units: Array<{ id: string; space: string }>;
    spaces: IAutoMovieBuiltEnvironment["spaces"];
    boundaries: IAutoMovieBuiltBoundary[];
  }): IAutoMovieBuiltEnvironment {
    return {
      version: 1,
      id: props.id,
      units: "meter",
      buildings: props.units.map(
        (unit: {
          id: string;
          space: string;
        }): { id: string; element: string; space: string } => ({
          id: unit.id,
          element: `${unit.id}-root`,
          space: unit.space,
        }),
      ),
      models: [],
      modelReferences: [],
      elements: props.units.map(
        (unit: {
          id: string;
          space: string;
        }): {
          id: string;
          kind: string;
          parent: null;
          transform: IAutoMovieTransform;
          model: null;
          space: string;
        } => ({
          id: `${unit.id}-root`,
          kind: "building",
          parent: null,
          transform: canonicalOriginTransform(),
          model: null,
          space: unit.space,
        }),
      ),
      spaces: props.spaces,
      boundaries: props.boundaries,
      openings: [],
      connectors: [],
      surfaces: [],
      walkable: [],
    };
  }

  /**
   * Two building units whose facades meet at the world origin.
   *
   * A corner belongs to one envelope, so two works standing against each other
   * share a seam rather than a corner, and neither owes the other's observation.
   */
  function differentUnits(): IAutoMovieBuiltEnvironment {
    return shell({
      id: "neighbours",
      units: [
        { id: "a", space: "a-hall" },
        { id: "b", space: "b-hall" },
      ],
      spaces: [
        {
          id: "a-hall",
          kind: "room",
          parent: null,
          cells: [canonicalBoxCell("a-cell", { x: 0, y: 0, z: 0 }, { x: 4, y: 3, z: 6 })],
        },
        {
          id: "b-hall",
          kind: "room",
          parent: null,
          cells: [
            canonicalBoxCell("b-cell", { x: -4, y: 0, z: -6 }, { x: 0, y: 3, z: 0 }),
          ],
        },
      ],
      boundaries: [
        facade({
          id: "north-a",
          space: "a-hall",
          origin: { x: 4, y: 0, z: 0 },
          rotation: ENVELOPE_FIXTURE_FACE_ROTATION.halfTurnY,
          outline: panel(4, 3),
        }),
        facade({
          id: "west-b",
          space: "b-hall",
          origin: { x: 0, y: 0, z: 0 },
          rotation: ENVELOPE_FIXTURE_FACE_ROTATION.quarterY,
          outline: panel(6, 3),
        }),
      ],
    });
  }

  /**
   * One arealess separation sharing a point with a real one.
   *
   * Its own centroid is the meeting point, so nothing states which way its body
   * lies and the meeting cannot be classified either way.
   */
  function pointlessFacade(): IAutoMovieBuiltEnvironment {
    return shell({
      id: "pointless",
      units: [{ id: "a", space: "a-hall" }],
      spaces: [
        {
          id: "a-hall",
          kind: "room",
          parent: null,
          cells: [canonicalBoxCell("a-cell", { x: 0, y: 0, z: 0 }, { x: 4, y: 3, z: 6 })],
        },
      ],
      boundaries: [
        facade({
          id: "flat-x",
          space: "a-hall",
          origin: { x: 0, y: 0, z: 0 },
          rotation: ENVELOPE_FIXTURE_FACE_ROTATION.quarterMinusY,
          outline: panel(6, 3),
        }),
        facade({
          id: "pointless",
          space: "a-hall",
          origin: { x: 0, y: 0, z: 0 },
          rotation: ENVELOPE_FIXTURE_FACE_ROTATION.halfTurnY,
          outline: [
            { x: 0, y: 0 },
            { x: 0, y: 0 },
            { x: 0, y: 0 },
          ],
        }),
      ],
    });
  }

  /**
   * Two separations meeting with the second's body on the first's outward plane.
   *
   * The triangular face's centroid sits directly below the shared point, so the
   * direction from the corner into it is perpendicular to the other facade's
   * normal and the meeting turns neither out of nor into the envelope.
   */
  function flatTurn(): IAutoMovieBuiltEnvironment {
    return shell({
      id: "flat",
      units: [{ id: "a", space: "a-hall" }],
      spaces: [
        {
          id: "a-hall",
          kind: "room",
          parent: null,
          cells: [canonicalBoxCell("a-cell", { x: 0, y: 0, z: 0 }, { x: 4, y: 3, z: 6 })],
        },
      ],
      boundaries: [
        facade({
          id: "flat-x",
          space: "a-hall",
          origin: { x: 0, y: 0, z: 0 },
          rotation: ENVELOPE_FIXTURE_FACE_ROTATION.quarterMinusY,
          outline: panel(6, 3),
        }),
        facade({
          id: "tri-z",
          space: "a-hall",
          origin: { x: 1, y: 0, z: 0 },
          rotation: ENVELOPE_FIXTURE_FACE_ROTATION.halfTurnY,
          outline: [
            { x: 0, y: 0 },
            { x: 2, y: 0 },
            { x: 1, y: 3 },
          ],
        }),
      ],
    });
  }

  /**
   * Derive exterior and reentrant corners from adjacent facade frames within one
   * building unit.
   *
   * Scenarios:
   *
   * 1. The rectangle produces exactly its four corners, all exterior; its two
   *    parallel opposite-wall pairs contribute none under this query's exclusion
   *    rule.
   * 2. One corner's meeting point and outward bisector match hand-authored values
   *    under the existing vector tolerance.
   * 3. The L-shaped wing is a legal building whose six facades produce six corners:
   *    five exterior and exactly one re-entrant, standing in the notch.
   * 4. The rectangle/L-wing's complete expected populations exclude their nonmeeting
   *    facade pairs; no separate wall-thickness threshold pair is authored.
   * 5. Two facades of different building units produce nothing even when they share
   *    a point.
   * 6. A facade whose own centroid is the meeting point produces nothing, because
   *    there is no direction from the corner into its body to read.
   * 7. A meeting whose second body sits exactly on the first's outward plane
   *    produces nothing, because it turns neither way.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls builtEnvironmentEnvelopeCorners on rectangle/L-wing and the three explicit excluded-meeting fixtures, with L-wing admission checked separately. Complete id/kind/owner populations, selected position/normal/facade ids and zero result counts expose omitted reentrant classification, cross-unit pairing or guessed turns for arealess/flat meetings; the query reports CPU proximity proxies rather than proven edge intersections.
   * @evidence contracts/development/testing.md#independent-expectations Literal rectangular face frames give north-east (4,1.5,6) and bisector (sqrt(1/2),0,sqrt(1/2)); the authored L footprint gives six expected pairs with its only reentrant position (2,1.5,2), under the original vclose tolerance. Separate unit ids, zero-area centroid and the triangular flat-turn coordinates determine the three exclusions without using the corner output as an oracle.
   * @evidence contracts/development/common.md#meaningful-documentation The rectangular and L-shaped envelopes give the expected exterior and re-entrant corners. Cross-building faces and degenerate meeting directions exercise excluded pairs.
   */
  test("derive exterior and reentrant corners from adjacent facade frames within one building unit", (): void => {
    const rectangle: IAutoMovieBuiltEnvelopeCorner[] =
      AutoMovieEngineBuiltEnvironment.environmentEnvelopeCorners(
        canonicalRectangularBuilding(),
      );

    assert.deepEqual(rectangle.map((corner: IAutoMovieBuiltEnvelopeCorner): string[] => [
        corner.id,
        corner.kind,
        corner.building,
      ]), [
        ["wall-east+wall-north", "exterior", "house"],
        ["wall-east+wall-south", "exterior", "house"],
        ["wall-north+wall-west", "exterior", "house"],
        ["wall-south+wall-west", "exterior", "house"],
      ], "the rectangle owes one corner per pair of meeting walls");

    assert.deepEqual(namedFacts([
        [
          "the meeting point is the middle of the shared vertical edge",
          (): boolean => vclose(rectangle[0]!.position, { x: 4, y: 1.5, z: 6 }),
        ],
        [
          "and the bisector points off the envelope",
          (): boolean =>
            vclose(rectangle[0]!.normal, {
              x: Math.SQRT1_2,
              y: 0,
              z: Math.SQRT1_2,
            }),
        ],
        [
          "naming both walls in code-unit order",
          (): boolean =>
            rectangle[0]!.facades[0] === "wall-east" &&
            rectangle[0]!.facades[1] === "wall-north",
        ],
      ]), {
        "the meeting point is the middle of the shared vertical edge": true,
        "and the bisector points off the envelope": true,
        "naming both walls in code-unit order": true,
      }, "the north-east corner stands where its two walls meet");

    const wing: IAutoMovieBuiltEnvironment = canonicalLFootprintBuilding();

    assert.deepEqual(AutoMovieEngineArchitecture.validateBuiltEnvironment({ environment: wing })
        .success, true, "the L-shaped wing is a legal building");

    const notched: IAutoMovieBuiltEnvelopeCorner[] =
      AutoMovieEngineBuiltEnvironment.environmentEnvelopeCorners(wing);

    assert.deepEqual(notched.map((corner: IAutoMovieBuiltEnvelopeCorner): string[] => [
        corner.id,
        corner.kind,
      ]), [
        ["wall-0+wall-1", "exterior"],
        ["wall-0+wall-5", "exterior"],
        ["wall-1+wall-2", "exterior"],
        ["wall-2+wall-3", "reentrant"],
        ["wall-3+wall-4", "exterior"],
        ["wall-4+wall-5", "exterior"],
      ], "its notch is the one corner an observer walks into");

    assert.deepEqual(vclose(
        notched.find(
          (corner: IAutoMovieBuiltEnvelopeCorner): boolean =>
            corner.kind === "reentrant",
        )!.position,
        {
          x: 2,
          y: 1.5,
          z: 2,
        },
      ), true, "the re-entrant corner stands at the inside angle of the footprint");

    assert.deepEqual(namedFacts([
        [
          "two units touching at a point share no corner",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentEnvelopeCorners(
              differentUnits(),
            ).length === 0,
        ],
        [
          "a facade standing on its own meeting point contributes none",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentEnvelopeCorners(
              pointlessFacade(),
            ).length === 0,
        ],
        [
          "and a meeting that turns neither way contributes none",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentEnvelopeCorners(flatTurn())
              .length === 0,
        ],
      ]), {
        "two units touching at a point share no corner": true,
        "a facade standing on its own meeting point contributes none": true,
        "and a meeting that turns neither way contributes none": true,
      }, "a meeting that is not one building's own corner produces nothing");
  });
});

describe("AutoMovieEngineBuiltEnvironment.environmentEnvelopeFaces", (): void => {
  /**
   * One deliberately malformed record holding every separation that is not a
   * face.
   *
   * It includes an unknown space and an unowned separation, so no scenario asks
   * this extraction-only fixture to pass validation. Four omitted separations and
   * two awkward exposed faces distinguish membership, orientation and centroid
   * behavior.
   */
  function oddBoundaries(): IAutoMovieBuiltEnvironment {
    return {
      version: 1,
      id: "odd",
      units: "meter",
      buildings: [{ id: "house", element: "house-root", space: "hall" }],
      models: [],
      modelReferences: [],
      elements: [
        {
          id: "house-root",
          kind: "building",
          parent: null,
          transform: canonicalOriginTransform(),
          model: null,
          space: "hall",
        },
      ],
      spaces: [
        {
          id: "hall",
          kind: "room",
          parent: null,
          cells: [
            canonicalBoxCell("hall-cell", { x: 0, y: 0, z: 0 }, { x: 4, y: 3, z: 6 }),
          ],
        },
        {
          id: "annex",
          kind: "room",
          parent: "hall",
          cells: [
            canonicalBoxCell("annex-cell", { x: 4, y: 0, z: 0 }, { x: 6, y: 3, z: 6 }),
          ],
        },
      ],
      boundaries: [
        {
          id: "partition",
          kind: "wall",
          spaces: ["hall", "annex"],
          elements: [],
          face: {
            origin: { x: 4, y: 0, z: 6 },
            rotation: ENVELOPE_FIXTURE_FACE_ROTATION.quarterY,
            outline: [
              { x: 0, y: 0 },
              { x: 6, y: 0 },
              { x: 6, y: 3 },
              { x: 0, y: 3 },
            ],
            thickness: 0.2,
          },
        },
        {
          id: "logical",
          kind: "threshold",
          spaces: ["hall"],
          elements: [],
        },
        {
          id: "unbounded",
          kind: "wall",
          spaces: [],
          elements: [],
          face: {
            origin: { x: 0, y: 0, z: 0 },
            rotation: ENVELOPE_FIXTURE_FACE_ROTATION.keepZ,
            outline: [
              { x: 0, y: 0 },
              { x: 1, y: 0 },
              { x: 1, y: 1 },
            ],
            thickness: 0.2,
          },
        },
        {
          id: "orphan",
          kind: "wall",
          spaces: ["ghost"],
          elements: [],
          face: {
            origin: { x: 0, y: 0, z: 0 },
            rotation: ENVELOPE_FIXTURE_FACE_ROTATION.keepZ,
            outline: [
              { x: 0, y: 0 },
              { x: 1, y: 0 },
              { x: 1, y: 1 },
            ],
            thickness: 0.2,
          },
        },
        {
          id: "flipped",
          kind: "wall",
          spaces: ["hall"],
          elements: [],
          face: {
            origin: { x: 4, y: 0, z: 6 },
            rotation: ENVELOPE_FIXTURE_FACE_ROTATION.halfTurnY,
            outline: [
              { x: 0, y: 0 },
              { x: 4, y: 0 },
              { x: 4, y: 3 },
              { x: 0, y: 3 },
            ],
            thickness: 0.2,
          },
        },
        {
          id: "degenerate",
          kind: "wall",
          spaces: ["hall"],
          elements: [],
          face: {
            origin: { x: 0, y: 0, z: 6 },
            rotation: ENVELOPE_FIXTURE_FACE_ROTATION.keepZ,
            outline: [
              { x: 0, y: 0 },
              { x: 1, y: 0 },
              { x: 2, y: 0 },
            ],
            thickness: 0.2,
          },
        },
      ],
      openings: [],
      connectors: [],
      surfaces: [],
      walkable: [],
    };
  }

  /**
   * The exposed envelope is what encloses one space, read from its own geometry.
   *
   * An exposed separation names exactly one known space and carries a face. The
   * query classifies its transformed normal and uses a positive containment probe
   * to choose its sign; this box fixture supplies independently known
   * inward/outward directions.
   *
   * The inward-frame case separates the reported normal from the authored frame
   * direction. The ordinary wall/roof/floor kinds here do not independently
   * distinguish a normal classifier from a kind-based classifier.
   *
   * Scenarios:
   *
   * 1. The rectangular hall is a legal building, so the rule is read off a record
   *    the engine accepts.
   * 2. Its six enclosing separations come back in boundary-id order, each with the
   *    building and space that own it.
   * 3. Four wall faces read as `facade`, the ceiling slab as `roof`, and the ground
   *    slab as `underside`, from their normals alone.
   * 4. The east wall's world outline, centroid and outward normal equal the metres
   *    typed by hand from the fixture's own frame.
   * 5. A separation between two spaces, a separation carrying no face, one that
   *    encloses no space at all, and one citing a space the record does not hold
   *    are all absent, because none of the four is an exposed face of anything.
   * 6. A face whose authored `+Z` points into its own space is reported pointing out
   *    of it.
   * 7. A face whose outline encloses no area still reports a centroid, taken from
   *    the mean of its own points.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls real envelope extraction on an admitted rectangular hall and a deliberately malformed extraction-only record, observing ordered identities, aspect, transformed vertices, centroid and normal. This catches missing faces, wrong transforms and direction/classification errors without claiming validator admission for the malformed record.
   * @evidence contracts/development/testing.md#independent-expectations Hand-authored hall dimensions and the east-wall frame determine its four world corners and midpoint; cell interior versus exterior determines the normal, and horizontal up/down normals determine roof/underside. The degenerate line's authored points independently determine its mean; no output snapshot supplies these values.
   * @evidence contracts/development/common.md#meaningful-documentation The hall produces ordered facades, roof and slab. The east wall pins outline, centroid and outward direction, and internal, missing and area-free faces exercise selection and fallback.
   */
  test("the exposed envelope is what encloses one space, read from its own geometry", (): void => {
    const record: IAutoMovieBuiltEnvironment = canonicalRectangularBuilding();

    assert.deepEqual(AutoMovieEngineArchitecture.validateBuiltEnvironment({
        environment: record,
      }).success, true, "the rectangular hall is a legal building");

    const faces: IAutoMovieBuiltEnvelopeFace[] =
      AutoMovieEngineBuiltEnvironment.environmentEnvelopeFaces(record);

    assert.deepEqual(faces.map((face: IAutoMovieBuiltEnvelopeFace): string[] => [
        face.boundary,
        face.aspect,
        face.building,
        face.space,
      ]), [
        ["floor-slab", "underside", "house", "hall"],
        ["roof-top", "roof", "house", "hall"],
        ["wall-east", "facade", "house", "hall"],
        ["wall-north", "facade", "house", "hall"],
        ["wall-south", "facade", "house", "hall"],
        ["wall-west", "facade", "house", "hall"],
      ], "every enclosing separation is an exposed face, in boundary order");

    const east: IAutoMovieBuiltEnvelopeFace | undefined = faces.find(
      (face: IAutoMovieBuiltEnvelopeFace): boolean =>
        face.boundary === "wall-east",
    );

    assert.deepEqual(namedFacts([
        [
          "its outline runs from the north-east corner to the south-east one",
          (): boolean =>
            east !== undefined &&
            east.vertices.length === 4 &&
            vclose(east.vertices[0]!, { x: 4, y: 0, z: 6 }) &&
            vclose(east.vertices[1]!, { x: 4, y: 0, z: 0 }) &&
            vclose(east.vertices[2]!, { x: 4, y: 3, z: 0 }) &&
            vclose(east.vertices[3]!, { x: 4, y: 3, z: 6 }),
        ],
        [
          "its centroid is the middle of that rectangle",
          (): boolean =>
            east !== undefined && vclose(east.centroid, { x: 4, y: 1.5, z: 3 }),
        ],
        [
          "and it faces away from the hall",
          (): boolean =>
            east !== undefined && vclose(east.normal, { x: 1, y: 0, z: 0 }),
        ],
        [
          "carrying its own kind and thickness",
          (): boolean =>
            east !== undefined &&
            east.kind === "wall" &&
            nclose(east.thickness, 0.2, 0),
        ],
      ]), {
        "its outline runs from the north-east corner to the south-east one": true,
        "its centroid is the middle of that rectangle": true,
        "and it faces away from the hall": true,
        "carrying its own kind and thickness": true,
      }, "the east wall is placed and turned exactly as its frame says");

    assert.deepEqual(namedFacts([
        [
          "the ceiling slab's normal is world up",
          (): boolean =>
            vclose(
              faces.find(
                (face: IAutoMovieBuiltEnvelopeFace): boolean =>
                  face.boundary === "roof-top",
              )!.normal,
              {
                x: 0,
                y: 1,
                z: 0,
              },
            ),
        ],
        [
          "the ground slab's normal is world down",
          (): boolean =>
            vclose(
              faces.find(
                (face: IAutoMovieBuiltEnvelopeFace): boolean =>
                  face.boundary === "floor-slab",
              )!.normal,
              {
                x: 0,
                y: -1,
                z: 0,
              },
            ),
        ],
      ]), {
        "the ceiling slab's normal is world up": true,
        "the ground slab's normal is world down": true,
      }, "the roof faces up and the floor faces down");

    const odd: IAutoMovieBuiltEnvelopeFace[] =
      AutoMovieEngineBuiltEnvironment.environmentEnvelopeFaces(oddBoundaries());

    assert.deepEqual(odd.map((face: IAutoMovieBuiltEnvelopeFace): string => face.boundary), ["degenerate", "flipped"], "only the two exposed separations of the odd record are faces");

    assert.deepEqual(namedFacts([
        [
          "the inward-wound face points out of the hall",
          (): boolean =>
            vclose(
              odd.find(
                (face: IAutoMovieBuiltEnvelopeFace): boolean =>
                  face.boundary === "flipped",
              )!.normal,
              {
                x: 0,
                y: 0,
                z: 1,
              },
            ),
        ],
        [
          "the arealess face reports the mean of its own points",
          (): boolean =>
            vclose(
              odd.find(
                (face: IAutoMovieBuiltEnvelopeFace): boolean =>
                  face.boundary === "degenerate",
              )!.centroid,
              {
                x: 1,
                y: 0,
                z: 6,
              },
            ),
        ],
      ]), {
        "the inward-wound face points out of the hall": true,
        "the arealess face reports the mean of its own points": true,
      }, "an inward frame is reported outward, and a flat outline still has a centre");
  });
});

describe("AutoMovieEngineBuiltEnvironment station placement", (): void => {
  /** One located separation on the north side of the four-by-six hall. */
  function locatedWall(): IAutoMovieBuiltEnvironment["boundaries"][number] {
    return {
      id: "located",
      kind: "wall",
      spaces: ["hall"],
      elements: [],
      face: {
        origin: { x: 0, y: 0, z: 6 },
        rotation: ENVELOPE_FIXTURE_FACE_ROTATION.keepZ,
        outline: [
          { x: 0, y: 0 },
          { x: 4, y: 0 },
          { x: 4, y: 3 },
          { x: 0, y: 3 },
        ],
        thickness: 0.2,
      },
    };
  }

  /** How many stations came back and how many of them found a place to stand. */
  function unplaced(stations: ReadonlyArray<{ pose: unknown }>): {
    count: number;
    placed: number;
  } {
    return {
      count: stations.length,
      placed: stations.filter(
        (station: { pose: unknown }): boolean => station.pose !== null,
      ).length,
    };
  }

  /** One building unit wrapped around one hand-written logical space. */
  function room(
    space: IAutoMovieBuiltSpace,
    openings: IAutoMovieBuiltOpening[] = [],
    boundaries: IAutoMovieBuiltEnvironment["boundaries"] = [],
  ): IAutoMovieBuiltEnvironment {
    return {
      version: 1,
      id: "placement",
      units: "meter",
      buildings: [{ id: "house", element: "house-root", space: space.id }],
      models: [],
      modelReferences: [],
      elements: [
        {
          id: "house-root",
          kind: "building",
          parent: null,
          transform: canonicalOriginTransform(),
          model: null,
          space: space.id,
        },
      ],
      spaces: [space],
      boundaries,
      openings,
      connectors: [],
      surfaces: [],
      walkable: [],
    };
  }

  /**
   * The tetrahedron on the origin and the three unit axes.
   *
   * Its bounding box is the unit cube, whose centre sums to `1.5` against a
   * closing plane at `1`, so the box centre is outside the solid.
   */
  function tetrahedron(): IAutoMovieBuiltSpace {
    return {
      id: "hall",
      kind: "room",
      parent: null,
      cells: [],
      shell: {
        vertices: [
          { x: 0, y: 0, z: 0 },
          { x: 1, y: 0, z: 0 },
          { x: 0, y: 1, z: 0 },
          { x: 0, y: 0, z: 1 },
        ],
        // Every face wound counter-clockwise seen from outside the solid.
        triangles: [0, 2, 1, 0, 3, 2, 0, 1, 3, 1, 2, 3],
      },
    };
  }

  /**
   * A room whose section narrows toward its floor, cut by `x <= y`.
   *
   * Its box centre lies exactly on that cut and is inside; the reading height one
   * point six metres up is not, so the anchor stays the centre.
   */
  function wedge(): IAutoMovieBuiltSpace {
    return {
      id: "hall",
      kind: "room",
      parent: null,
      cells: [
        {
          id: "wedge-cell",
          planes: [
            ...canonicalBoxCell("box", { x: 0, y: 0, z: 0 }, { x: 4, y: 4, z: 2 }).planes,
            { normal: { x: 1, y: -1, z: 0 }, offset: 0 },
          ],
        },
      ],
    };
  }

  /**
   * An L whose bounding-box centre falls in its own notch.
   *
   * The long arm runs four metres in x and one in z; the short arm one metre in x
   * and three more in z. The box centre at `(2, ·, 2)` is in neither.
   */
  function notched(): IAutoMovieBuiltSpace {
    return {
      id: "hall",
      kind: "room",
      parent: null,
      cells: [
        // A half-space five metres under the floor closes no volume and holds no
        // point of the room, so the anchor walk must pass over it to reach the arm.
        { id: "below", planes: [{ normal: { x: 0, y: 1, z: 0 }, offset: -5 }] },
        canonicalBoxCell("long", { x: 0, y: 0, z: 0 }, { x: 4, y: 3, z: 1 }),
        canonicalBoxCell("short", { x: 0, y: 0, z: 1 }, { x: 1, y: 3, z: 4 }),
      ],
    };
  }

  /** A stated volume that is one point, closed by six planes through the origin. */
  function pointVolume(): IAutoMovieBuiltSpace {
    return {
      id: "hall",
      kind: "room",
      parent: null,
      cells: [canonicalBoxCell("point", { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 })],
    };
  }

  /**
   * A room whose two openings are each unreachable for a different reason.
   *
   * `gap` is declared on a separation that states no face, so nothing says where
   * its mouth is. `distant-gap` has a face fifty metres east of the room, so its
   * mouth is real and every step of the ladder toward the room's centre is still
   * outside the room.
   */
  function withFacelessOpening(): IAutoMovieBuiltEnvironment {
    return room(
      {
        id: "hall",
        kind: "room",
        parent: null,
        cells: [canonicalBoxCell("hall-cell", { x: 0, y: 0, z: 0 }, { x: 4, y: 3, z: 6 })],
      },
      [
        { id: "gap", kind: "passage", boundary: "logical", fill: null },
        { id: "distant-gap", kind: "passage", boundary: "distant", fill: null },
      ],
      [
        { id: "logical", kind: "threshold", spaces: ["hall"], elements: [] },
        locatedWall(),
        {
          id: "distant",
          kind: "wall",
          spaces: ["hall"],
          elements: [],
          face: {
            origin: { x: 50, y: 0, z: 0 },
            rotation: ENVELOPE_FIXTURE_FACE_ROTATION.keepZ,
            outline: [
              { x: 0, y: 0 },
              { x: 4, y: 0 },
              { x: 4, y: 3 },
              { x: 0, y: 3 },
            ],
            thickness: 0.2,
          },
        },
      ],
    );
  }

  /**
   * Where an interior station stands is settled against the room, not assumed.
   *
   * Extent centres, reading-height positions and corners can lie outside non-box
   * spaces. These cases distinguish a missing extent, a shell whose centre is
   * outside, a height fallback and a convex-cell anchor fallback.
   *
   * Stations that cannot acquire a valid eye/target retain identity with a null
   * pose. The point volume holds no eye 0.25 m inside itself; faceless and
   * distant thresholds retain membership without a pose.
   *
   * Scenarios:
   *
   * 1. A space whose cells close no volume keeps eight interior stations and one
   *    threshold, placing none because there is no extent to lay them out in.
   * 2. A shelled space whose bounding-box centre falls outside its own solid places
   *    none either, since a shell carries no cell to take a point from.
   * 3. A space narrowing toward its floor keeps the box centre (2, 2, 1) as the
   *    anchor its corners aim at when the reading height would leave it. That
   *    centre lies on the `x <= y` cut, so the centre stations have no pose, and
   *    the `-x -z` corner walks (2t, t) at y = 2 until it is 0.25 m from the z =
   *    0 wall, standing at (0.5, 2, 0.25).
   * 4. A space with two bounded cells after an unbounded cell takes its anchor from
   *    the first bounded cell when the box centre falls in its notch, and the
   *    seam between the cells is no wall the anchor must keep clear of.
   * 5. A space whose stated volume is a single point places no station, because no
   *    point of it is 0.25 m from its own boundary.
   * 6. An opening on a separation carrying no face keeps its threshold station and
   *    reports no place to stand, and so does an opening whose face stands so far
   *    off the room that its walk reaches the room only past 0.8 of the way.
   * 7. An opening in a space with no extent at all keeps its threshold station
   *    without the opening ever being placed, because there is no anchor to walk
   *    toward.
   * 8. A 0.6 m wardrobe filling the hall's `-x -z` corner moves that corner's eye
   *    along its diagonal to (0.6, 1.5, 0.9), the nearest point exactly 0.3 m
   *    clear of it in plan, and leaves every other station where it was.
   * 9. A wardrobe filling a whole one-metre room leaves all eight stations with null
   *    poses.
   * 10. Without obstacles, with no obstacle, and with a low table under the eye
   *     height, every pose is identical.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls actual station derivation on unbounded cells, a tetrahedral shell, a wedge, a notched cell union, a point volume and unreachable thresholds, observing retained counts, null poses and hand-authored anchor/target coordinates. It catches unplaced stations disappearing or bounding-box assumptions placing an invalid eye.
   * @evidence contracts/development/testing.md#independent-expectations The unit tetrahedron excludes its box centre because x + y + z = 1.5 exceeds one; x <= y excludes the wedge eye at x=2,y=1.6 while admitting its centre at y=2, and the wedge corner's 0.25 m clearance from z = 0 along (2t, t) gives t = 0.25. The notch's first bounded cell has centre (2, 1.5, 0.5), 0.5 m from its outer walls. A point volume is within 0.25 m of itself everywhere; these are analytic inputs rather than saved station output.
   * @evidence contracts/development/common.md#meaningful-documentation Unbounded, shelled, narrowing, disconnected and point spaces exercise distinct station anchors. Openings retain threshold stations when a face or extent is absent.
   */
  test("where an interior station stands is settled against the room, not assumed", (): void => {
    assert.deepEqual(unplaced(
        AutoMovieEngineBuiltEnvironment.spaceObservationStations(
          room(
            {
              id: "hall",
              kind: "room",
              parent: null,
              cells: [
                {
                  id: "sky",
                  planes: [{ normal: { x: 0, y: 1, z: 0 }, offset: 3 }],
                },
              ],
            },
            [{ id: "gap", kind: "passage", boundary: "located", fill: null }],
            [locatedWall()],
          ),
          "hall",
        ),
      ), { count: 9, placed: 0 }, "a space that closes no volume keeps its stations and places none");

    assert.deepEqual(unplaced(
        AutoMovieEngineBuiltEnvironment.spaceObservationStations(
          room(tetrahedron()),
          "hall",
        ),
      ), { count: 8, placed: 0 }, "a shell whose box centre is outside itself places nothing");

    assert.deepEqual(namedFacts([
        [
          "a space narrowing toward its floor keeps its box centre",
          (): boolean => {
            const stations: IAutoMovieSpaceObservationStation[] =
              AutoMovieEngineBuiltEnvironment.spaceObservationStations(
                room(wedge()),
                "hall",
              );
            return (
              stations[0]!.pose === null &&
              vclose(stations[4]!.pose!.target, { x: 2, y: 2, z: 1 }) &&
              vclose(stations[4]!.pose!.position, { x: 0.5, y: 2, z: 0.25 })
            );
          },
        ],
        [
          "a space whose box centre is in its own notch uses its first cell",
          (): boolean =>
            vclose(
              AutoMovieEngineBuiltEnvironment.spaceObservationStations(
                room(notched()),
                "hall",
              )[0]!.pose!.position,
              { x: 2, y: 1.5, z: 0.5 },
            ),
        ],
      ]), {
        "a space narrowing toward its floor keeps its box centre": true,
        "a space whose box centre is in its own notch uses its first cell": true,
      }, "an anchor is taken from the room rather than from its box");

    const point: IAutoMovieSpaceObservationStation[] =
      AutoMovieEngineBuiltEnvironment.spaceObservationStations(
        room(pointVolume()),
        "hall",
      );
    assert.deepEqual([
        point.length,
        point.filter(
          (station: IAutoMovieSpaceObservationStation): boolean =>
            station.role === "center",
        ).length,
        point.filter(
          (station: IAutoMovieSpaceObservationStation): boolean =>
            station.role === "corner",
        ).length,
      ], [8, 4, 4], "a point volume retains four centres and four corners");

    assert.deepEqual(unplaced(point), { count: 8, placed: 0 }, "a point-sized volume has nowhere 0.25 m inside itself to stand");

    const faceless: IAutoMovieSpaceObservationStation[] =
      AutoMovieEngineBuiltEnvironment.spaceObservationStations(
        withFacelessOpening(),
        "hall",
      );

    assert.deepEqual(faceless
        .filter(
          (station: IAutoMovieSpaceObservationStation): boolean =>
            station.role === "threshold",
        )
        .map(
          (
            station: IAutoMovieSpaceObservationStation,
          ): (
            | string
            | {
                position: IAutoMovieVector3;
                direction: IAutoMovieVector3;
                target: IAutoMovieVector3;
              }
            | null
          )[] => [station.id, station.pose],
        ), [
        ["threshold-distant-gap", null],
        ["threshold-gap", null],
      ], "an unreachable opening keeps its threshold station, unplaced");

    // The four-by-six hall reads at 1.5 m, half its height, so its anchor is
    // (2, 1.5, 3) and its -x -z corner eye walks (2t, 3t) from (0, 1.5, 0)
    // toward it. The 0.6 m wardrobe's rounded expansion by 0.3 m holds that walk
    // until z = 0.9, where x = 0.6 and t = 0.3: the eye is then 0.3 m past its
    // z = 0.6 face and 0.6 m from either wall.
    const hall: IAutoMovieBuiltEnvironment = room({
      id: "hall",
      kind: "room",
      parent: null,
      cells: [canonicalBoxCell("hall-cell", { x: 0, y: 0, z: 0 }, { x: 4, y: 3, z: 6 })],
    });
    const bare: IAutoMovieSpaceObservationStation[] =
      AutoMovieEngineBuiltEnvironment.spaceObservationStations(hall, "hall");
    const cornered: IAutoMovieSpaceObservationStation[] =
      AutoMovieEngineBuiltEnvironment.spaceObservationStations(hall, "hall", {
        obstacles: [{ min: { x: 0, y: 0, z: 0 }, max: { x: 0.6, y: 2, z: 0.6 } }],
      });
    assert.deepEqual(namedFacts([
        [
          "the corner's eye stands exactly 0.3 m past the wardrobe",
          (): boolean =>
            vclose(
              cornered[4]!.pose!.position,
              { x: 0.6, y: 1.5, z: 0.9 },
              1e-9,
            ) && vclose(cornered[4]!.pose!.target, { x: 2, y: 1.5, z: 3 }),
        ],
        [
          "every other station keeps its pose",
          (): boolean =>
            cornered.length === bare.length &&
            cornered.every(
              (
                station: IAutoMovieSpaceObservationStation,
                index: number,
              ): boolean =>
                index === 4 ||
                JSON.stringify(station) === JSON.stringify(bare[index]),
            ),
        ],
      ]), {
        "the corner's eye stands exactly 0.3 m past the wardrobe": true,
        "every other station keeps its pose": true,
      }, "a corner wardrobe moves only its corner's eye, to the nearest clear point");

    assert.deepEqual(unplaced(
        AutoMovieEngineBuiltEnvironment.spaceObservationStations(
          room({
            id: "hall",
            kind: "room",
            parent: null,
            cells: [
              canonicalBoxCell("hall-cell", { x: 0, y: 0, z: 0 }, { x: 1, y: 3, z: 1 }),
            ],
          }),
          "hall",
          {
            obstacles: [
              { min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 2.2, z: 1 } },
            ],
          },
        ),
      ), { count: 8, placed: 0 }, "a wardrobe filling a small room leaves every station unplaced");

    assert.deepEqual([
        AutoMovieEngineBuiltEnvironment.spaceObservationStations(hall, "hall", {
          obstacles: [],
        }),
        AutoMovieEngineBuiltEnvironment.spaceObservationStations(hall, "hall", {
          obstacles: [
            { min: { x: 0, y: 0, z: 0 }, max: { x: 4, y: 0.75, z: 6 } },
          ],
        }),
      ].map((stations: IAutoMovieSpaceObservationStation[]): string =>
        JSON.stringify(stations),
      ), [JSON.stringify(bare), JSON.stringify(bare)], "no obstacle, or one below the eye height, moves no eye");
  });
});

describe("AutoMovieEngineBuiltEnvironment.spaceObservationStations", (): void => {
  /**
   * Whether each station in order stands at its expected metre, by station id.
   *
   * Positions are building metres and use the shared vector comparison. Null
   * expects a station present with no pose; the owning entry separately requires
   * the full named population, so a missing station cannot pass by an empty
   * iteration.
   */
  function placedAt(
    stations: ReadonlyArray<{
      id: string;
      pose: { position: IAutoMovieVector3 } | null;
    }>,
    expected: ReadonlyArray<IAutoMovieVector3 | null>,
  ): Record<string, boolean> {
    return namedFacts(
      stations.map(
        (
          station: { id: string; pose: { position: IAutoMovieVector3 } | null },
          index: number,
        ): readonly [string, () => boolean] =>
          [
            station.id,
            (): boolean => {
              const want: IAutoMovieVector3 | null = expected[index] ?? null;
              return (
                stations.length === expected.length &&
                (want === null
                  ? station.pose === null
                  : station.pose !== null && vclose(station.pose.position, want))
              );
            },
          ] as const,
      ),
    );
  }

  /** The hall with one uncut passage added through its east wall. */
  function withSideHatch(): IAutoMovieBuiltEnvironment {
    const record: IAutoMovieBuiltEnvironment = canonicalRectangularBuilding();
    return {
      ...record,
      openings: [
        ...record.openings,
        {
          id: "hatch-east",
          kind: "passage",
          boundary: "wall-east",
          fill: null,
        },
      ],
    };
  }

  /** The hall with one child space that carries a name and no volume. */
  function withNamedWing(): IAutoMovieBuiltEnvironment {
    const record: IAutoMovieBuiltEnvironment = canonicalRectangularBuilding();
    return {
      ...record,
      spaces: [
        ...record.spaces,
        { id: "west-wing", kind: "zone", parent: "hall", cells: [] },
      ],
    };
  }

  /**
   * Derive the ordered interior-station population from a room's volume and
   * openings.
   *
   * The contract supplies four outward centre stations, four inward corner
   * stations and one threshold per opening. Extra openings add membership; an
   * unplaceable station remains in the population with a null pose.
   *
   * Literal box coordinates independently check eye/target placement. The
   * additional product containment call checks consistency with the shared volume
   * reader rather than serving as an independent oracle for that reader.
   *
   * Scenarios:
   *
   * 1. The rectangular hall owes exactly nine stations, in one deterministic order:
   *    four from its centre, four from its corners, one at its door.
   * 2. Every one of those positions equals the metres derived by hand from the
   *    room's own extent, and each is inside the room's own stated volume: a
   *    corner eye walks the diagonal from (0, 0) toward the centre (2, 3) until
   *    it is 0.25 m from both walls, which the x wall reaches last, at t = 0.125,
   *    so it stands at (0.25, 0.375); the door's eye walks from (2, 0) until it
   *    is 0.25 m from its own wall.
   * 3. Selected centre stations look along horizontal axes, and selected corner and
   *    threshold directions point back toward the centre.
   * 4. A second opening on the same room adds a tenth station, so the population
   *    follows the topology rather than a fixed count. An uncut opening is placed
   *    from its host face, since a passage with no void still has an arrival.
   * 5. The L-shaped wing owes eight stations and no threshold. Its box centre (2, 2)
   *    is the L's inner corner, on its boundary, so the centre stations have no
   *    pose rather than moving off it; the three outer corners stand 0.25 m from
   *    both walls; and the corner of its bounding box that falls in the notch is
   *    present with no pose, because its diagonal reaches the room only at that
   *    inner corner, past the 0.8 reach.
   * 6. A space that states no volume is a name rather than a room and owes nothing.
   * 7. A space the record does not hold is refused by name.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls actual station derivation and observes ordered identities, literal metre positions, outward/inward aim, added threshold membership, a retained unplaced notch corner, empty semantic population and unknown-space Error. It catches fixed counts, wrong role order and off-shape extent assumptions.
   * @evidence contracts/development/testing.md#independent-expectations A 4 by 3 by 6 metre box has midpoint (2, 1.5, 3); Pascal's 0.25 m wall clearance along the corner diagonal (2t, 3t) gives t = 0.125 and the corner (0.25, 0.375), along a door's normal gives 0.25 m, and normalized diagonal offsets give the expected aim. Authored opening ids and L-cell inequalities determine added membership and the absent notch pose. Product containment is only a consistency observation and rendered visibility is unobserved.
   * @evidence contracts/development/common.md#meaningful-documentation The rectangular hall pins ordered station positions and look directions. Another opening adds a threshold, the L-shaped wing has none, and unbounded names and unknown spaces have separate outcomes.
   */
  test("derive the ordered interior-station population from a room's volume and openings", (): void => {
    const record: IAutoMovieBuiltEnvironment = canonicalRectangularBuilding();
    const hall: IAutoMovieBuiltSpace = record.spaces[0]!;
    const stations: IAutoMovieSpaceObservationStation[] =
      AutoMovieEngineBuiltEnvironment.spaceObservationStations(record, "hall");

    assert.deepEqual(stations.map(
        (station: IAutoMovieSpaceObservationStation): (string | null)[] => [
          station.id,
          station.role,
          station.opening,
        ],
      ), [
        ["center-x-minus", "center", null],
        ["center-x-plus", "center", null],
        ["center-z-minus", "center", null],
        ["center-z-plus", "center", null],
        ["corner-x-minus-z-minus", "corner", null],
        ["corner-x-minus-z-plus", "corner", null],
        ["corner-x-plus-z-minus", "corner", null],
        ["corner-x-plus-z-plus", "corner", null],
        ["threshold-door-main", "threshold", "door-main"],
      ], "the hall owes its nine interior stations in a fixed order");

    assert.deepEqual(placedAt(stations, [
        { x: 2, y: 1.5, z: 3 },
        { x: 2, y: 1.5, z: 3 },
        { x: 2, y: 1.5, z: 3 },
        { x: 2, y: 1.5, z: 3 },
        { x: 0.25, y: 1.5, z: 0.375 },
        { x: 0.25, y: 1.5, z: 5.625 },
        { x: 3.75, y: 1.5, z: 0.375 },
        { x: 3.75, y: 1.5, z: 5.625 },
        { x: 2, y: 1.5, z: 0.25 },
      ]), {
        "center-x-minus": true,
        "center-x-plus": true,
        "center-z-minus": true,
        "center-z-plus": true,
        "corner-x-minus-z-minus": true,
        "corner-x-minus-z-plus": true,
        "corner-x-plus-z-minus": true,
        "corner-x-plus-z-plus": true,
        "threshold-door-main": true,
      }, "every station stands at the metre it was derived to stand at");

    assert.deepEqual(stations.every(
        (station: IAutoMovieSpaceObservationStation): boolean =>
          station.pose !== null &&
          AutoMovieEngineBuiltEnvironment.spaceContainsPoint(
            hall,
            station.pose.position,
          ),
      ), true, "and every one of them stands inside the hall itself");

    assert.deepEqual(namedFacts([
        [
          "the centre station aimed at decreasing x reaches past the west wall",
          (): boolean =>
            vclose(stations[0]!.pose!.direction, { x: -1, y: 0, z: 0 }) &&
            vclose(stations[0]!.pose!.target, { x: -4, y: 1.5, z: 3 }),
        ],
        [
          "the centre station aimed at increasing z reaches past the north wall",
          (): boolean =>
            vclose(stations[3]!.pose!.direction, { x: 0, y: 0, z: 1 }) &&
            vclose(stations[3]!.pose!.target, { x: 2, y: 1.5, z: 9 }),
        ],
        [
          "the south-west corner looks diagonally across the room",
          (): boolean =>
            vclose(stations[4]!.pose!.direction, {
              x: 2 / Math.hypot(2, 3),
              y: 0,
              z: 3 / Math.hypot(2, 3),
            }) && vclose(stations[4]!.pose!.target, { x: 2, y: 1.5, z: 3 }),
        ],
        [
          "and the doorway looks straight into it",
          (): boolean =>
            vclose(stations[8]!.pose!.direction, { x: 0, y: 0, z: 1 }),
        ],
      ]), {
        "the centre station aimed at decreasing x reaches past the west wall": true,
        "the centre station aimed at increasing z reaches past the north wall": true,
        "the south-west corner looks diagonally across the room": true,
        "and the doorway looks straight into it": true,
      }, "the centre looks out along the axes and everything else looks back at it");

    const sideStations: IAutoMovieSpaceObservationStation[] =
      AutoMovieEngineBuiltEnvironment.spaceObservationStations(
        withSideHatch(),
        "hall",
      );
    assert.deepEqual(sideStations.length, 10, "a second opening adds one station to the full population");
    assert.deepEqual(placedAt(
        sideStations.filter(
          (station: IAutoMovieSpaceObservationStation): boolean =>
            station.role === "threshold",
        ),
        [
          { x: 2, y: 1.5, z: 0.25 },
          { x: 3.75, y: 1.5, z: 3 },
        ],
      ), {
        "threshold-door-main": true,
        "threshold-hatch-east": true,
      }, "a second opening adds its own threshold, placed from its host face");

    const wing: IAutoMovieBuiltEnvironment = canonicalLFootprintBuilding();

    assert.deepEqual(placedAt(
        AutoMovieEngineBuiltEnvironment.spaceObservationStations(wing, "hall"),
        [
          null,
          null,
          null,
          null,
          { x: 0.25, y: 1.5, z: 0.25 },
          { x: 0.25, y: 1.5, z: 3.75 },
          { x: 3.75, y: 1.5, z: 0.25 },
          null,
        ],
      ), {
        "center-x-minus": true,
        "center-x-plus": true,
        "center-z-minus": true,
        "center-z-plus": true,
        "corner-x-minus-z-minus": true,
        "corner-x-minus-z-plus": true,
        "corner-x-plus-z-minus": true,
        "corner-x-plus-z-plus": true,
      }, "the notch corner keeps its identity and reports no place to stand");

    assert.deepEqual(namedFacts([
        [
          "a purely semantic container has no interior population",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.spaceObservationStations(
              withNamedWing(),
              "west-wing",
            ).length === 0,
        ],
        [
          "and a space the record does not hold is named in the refusal",
          (): boolean =>
            throwsError(
              (): IAutoMovieSpaceObservationStation[] =>
                AutoMovieEngineBuiltEnvironment.spaceObservationStations(
                  record,
                  "cellar",
                ),
              ["hall-house", "cellar"],
            ),
        ],
      ]), {
        "a purely semantic container has no interior population": true,
        "and a space the record does not hold is named in the refusal": true,
      }, "a space that bounds nothing owes nothing, and an absent one is refused");
  });
});

describe("AutoMovieEngineBuiltEnvironment.environmentUnclaimedElements", (): void => {
  function place(x: number, y: number, z: number): IAutoMovieTransform {
    return {
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  function boxModel(id: string): IAutoMovieModel {
    return {
      ...makeProp([
        primitivePart(`${id}-box`, {
          type: "box",
          width: 1,
          height: 1,
          depth: 1,
        }),
      ]),
      id,
    };
  }

  /**
   * One residence whose two units answer the rule from both sides.
   *
   * The residence root is claimed by the great hall, while the garden root
   * carries no space. Both are transform-only groups; descendants distinguish
   * hierarchy reach from direct logical-space assignment and drawn-model
   * membership.
   */
  function environment(): IAutoMovieBuiltEnvironment {
    return {
      version: 1,
      id: "residence",
      units: "meter",
      buildings: [
        { id: "residence", element: "residence-root", space: "great-hall" },
        { id: "garden", element: "garden-wall-root", space: "garden" },
      ],
      models: [boxModel("cube-model")],
      modelReferences: [],
      elements: [
        {
          id: "residence-root",
          kind: "building",
          parent: null,
          transform: place(0, 0, 0),
          model: null,
          space: "great-hall",
        },
        {
          id: "great-hall-chair",
          kind: "furniture",
          parent: "residence-root",
          transform: place(1, 0, 0),
          model: null,
          space: "great-hall",
        },
        {
          id: "great-hall-chair-seat",
          kind: "furniture",
          parent: "great-hall-chair",
          transform: place(1, 0.5, 0),
          model: "cube-model",
          space: null,
        },
        {
          id: "outer-wall",
          kind: "wall",
          parent: "residence-root",
          transform: place(3, 0.5, 0),
          model: "cube-model",
          space: null,
        },
        {
          id: "wall-buttress",
          kind: "structure",
          parent: "outer-wall",
          transform: place(4, 0.5, 0),
          model: "cube-model",
          space: null,
        },
        {
          id: "garden-wall-root",
          kind: "building",
          parent: null,
          transform: place(10, 0, 0),
          model: null,
          space: null,
        },
        {
          id: "garden-wall",
          kind: "wall",
          parent: "garden-wall-root",
          transform: place(10, 0.5, 0),
          model: "cube-model",
          space: null,
        },
      ],
      spaces: [
        { id: "great-hall", kind: "room", parent: null, cells: [] },
        { id: "garden", kind: "room", parent: null, cells: [] },
      ],
      boundaries: [],
      openings: [],
      connectors: [],
      surfaces: [],
      walkable: [],
    };
  }

  /**
   * The logical-space index names hierarchy roots with no space assignment.
   *
   * Logical spaces index the element hierarchy without having to claim every
   * exterior or structural element. A child remains reachable through its parent,
   * while an unassigned root needs a separate listing.
   *
   * The admitted fixture contains two transform-only roots, claimed and
   * unclaimed, plus unclaimed descendants under both a drawn parent and a group.
   * Rendered model membership cannot substitute for these authored parent/space
   * links.
   *
   * Scenarios:
   *
   * 1. A unit root no space claims is named even though its building unit owns it.
   * 2. A unit root a space claims is not named: that space lists it.
   * 3. An element with a parent is never named, whether or not a space claims it and
   *    whether or not the builder drew its parent, because its parent lists it.
   * 4. The fixture carrying all three is a legal building, so the rule is read off a
   *    record the engine accepts rather than off an invented one.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Validates the authored environment and calls the actual unclaimed-element query, requiring exactly the namespaced garden root and excluding each claimed or parented neighbor. It catches listing unassigned descendants as detached roots or silently omitting an unassigned group root.
   * @evidence contracts/development/testing.md#independent-expectations Literal parent and space links leave garden-wall-root as the sole element with neither a parent nor a space assignment, while its building unit still owns it. The environment id supplies the expected namespace; expected ids do not come from lowered scene output or the query itself.
   * @evidence contracts/development/common.md#meaningful-documentation A legal work distinguishes an unclaimed unit root, a claimed root and a child element. Only the unclaimed root enters the list.
   */
  test("the logical-space index names hierarchy roots with no space assignment", (): void => {
    const record: IAutoMovieBuiltEnvironment = environment();

    assert.deepEqual(AutoMovieEngineArchitecture.validateBuiltEnvironment({
        environment: record,
      }).success, true, "the fixture is a legal building");

    assert.deepEqual(AutoMovieEngineBuiltEnvironment.environmentUnclaimedElements(record), ["residence/garden-wall-root"], "only a root no space claims is left over");

    assert.deepEqual(namedFacts([
        [
          "a root a space claims is not left over",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentUnclaimedElements(
              record,
            ).includes("residence/residence-root") === false,
        ],
        [
          "an unassigned element under a drawn parent is not left over",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentUnclaimedElements(
              record,
            ).includes("residence/wall-buttress") === false,
        ],
        [
          "an unassigned element under a group is not left over either",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentUnclaimedElements(
              record,
            ).includes("residence/great-hall-chair-seat") === false,
        ],
        [
          "and neither is an element a space claims outright",
          (): boolean =>
            AutoMovieEngineBuiltEnvironment.environmentUnclaimedElements(
              record,
            ).includes("residence/great-hall-chair") === false,
        ],
      ]), {
        "a root a space claims is not left over": true,
        "an unassigned element under a drawn parent is not left over": true,
        "an unassigned element under a group is not left over either": true,
        "and neither is an element a space claims outright": true,
      }, "every other element is named by something else");
  });
});
