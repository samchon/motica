import assert from "node:assert/strict";
import { nclose, vclose } from "@automovie/config";
import type { IAutoMovieBuiltConnector, IAutoMovieBuiltEnvironment, IAutoMovieBuiltRoute, IAutoMovieCrowdAgent, IAutoMovieEnvironment, IAutoMovieFollowPathMotion, IAutoMovieSurface, IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";
import { AutoMovieArchetypeEnvironment } from "../../../archetypes/src/environments/AutoMovieArchetypeEnvironment";
import { planRingClearance } from "../internal/test/architecture/planRingClearance";
import { AutoMovieEngineBuiltRoute } from "./AutoMovieEngineBuiltRoute";

describe("AutoMovieEngineBuiltRoute.plan", (): void => {
  /*
   * The mover every case plans for unless it says otherwise: a 0.25 m radius,
   * 1.7 m tall, at second 0.
   */
  const MOVER: Pick<IAutoMovieBuiltRoute.IProps, "radius" | "height" | "at"> = {
    radius: 0.25,
    height: 1.7,
    at: 0,
  };

  /*
   * The hall's floor ring: 10 m by 6 m at ground level.
   */
  const HALL: readonly IAutoMovieVector3[] = [
    { x: 0, y: 0, z: 0 },
    { x: 10, y: 0, z: 0 },
    { x: 10, y: 0, z: 6 },
    { x: 0, y: 0, z: 6 },
  ];

  /*
   * A 1 m square column centred on x = 5, between the column test's two ends.
   */
  const COLUMN: readonly IAutoMovieVector3[] = [
    { x: 4.5, y: 0, z: 2.5 },
    { x: 5.5, y: 0, z: 2.5 },
    { x: 5.5, y: 0, z: 3.5 },
    { x: 4.5, y: 0, z: 3.5 },
  ];

  /*
   * A crate staged in the hall's far corner, clear of the column route.
   */
  const CRATE: readonly IAutoMovieVector3[] = [
    { x: 8.5, y: 0, z: 4.5 },
    { x: 9, y: 0, z: 4.5 },
    { x: 9, y: 0, z: 5 },
    { x: 8.5, y: 0, z: 5 },
  ];

  /*
   * The stair flight's plan footprint: its 1 m wide run from x = 1 to 3.5 at
   * z = 1, the gallery's stairwell and the hall floor it stands over.
   */
  const FLIGHT: readonly IAutoMovieVector3[] = [
    { x: 1, y: 0, z: 0.5 },
    { x: 3.5, y: 0, z: 0.5 },
    { x: 3.5, y: 0, z: 1.5 },
    { x: 1, y: 0, z: 1.5 },
  ];

  /*
   * A hall with a column, an office through a 0.9 m by 2.1 m doorway in a 0.2 m
   * wall, a gallery 3 m up a stair, and a closet behind a door without a
   * connector.
   */
  function levels(options: ILevelsOptions = {}): IAutoMovieBuiltEnvironment {
    const column: readonly IAutoMovieVector3[] | null =
      options.column === undefined ? COLUMN : options.column;
    const door: IAutoMovieBuiltConnector = {
      id: "door",
      kind: "passage",
      from: "hall",
      to: "office",
      bidirectional: true,
      route: [
        { x: 10, y: 0, z: 3 },
        { x: 10.2, y: 0, z: 3 },
      ],
      width: 0.9,
      clearHeight: 2.1,
      elements: [],
      ...(options.doorOpensAt === undefined
        ? {}
        : { availableFrom: options.doorOpensAt }),
      ...(options.doorDrive === undefined
        ? {}
        : {
            operation: {
              carriages: [],
              states: [{ id: "run", carriages: [], drive: options.doorDrive }],
              state: "run",
            },
          }),
    };
    const connectors: IAutoMovieBuiltConnector[] = [
      door,
      {
        id: "stair",
        kind: "stair",
        from: "hall",
        to: "gallery",
        bidirectional: true,
        route: [
          { x: 1, y: 0, z: 1 },
          { x: 3.5, y: 3, z: 1 },
        ],
        width: 1,
        clearHeight: 2.1,
        elements: [],
      },
    ];
    /*
     * The floor, made available only at second 5 when the options name its
     * space.
     */
    function timed(
      entry: IAutoMovieBuiltEnvironment["surfaces"][number],
    ): IAutoMovieBuiltEnvironment["surfaces"][number] {
      return options.laterFloor === entry.space
        ? { ...entry, surface: { ...entry.surface, availableStart: 5 } }
        : entry;
    }
    return {
      version: 1,
      id: "route",
      units: "meter",
      buildings: [{ id: "unit", element: "root", space: "site" }],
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
          space: "site",
        },
      ],
      spaces: [
        { id: "site", kind: "building", parent: null, cells: [] },
        { id: "hall", kind: "room", parent: "site", cells: [] },
        {
          id: "office",
          kind: "room",
          parent: "site",
          cells:
            options.lowDoorSide === true
              ? [box("low", 10, 11, 2), box("high", 11, 15, 3)]
              : [],
        },
        { id: "gallery", kind: "room", parent: "site", cells: [] },
        { id: "closet", kind: "room", parent: "site", cells: [] },
      ],
      boundaries: [
        {
          id: "closet-wall",
          kind: "wall",
          spaces: ["hall", "closet"],
          elements: [],
        },
      ],
      openings: [
        { id: "closet-door", kind: "door", boundary: "closet-wall", fill: null },
      ],
      connectors:
        options.reverseConnectors === true ? connectors.reverse() : connectors,
      surfaces: [
        timed(
          floor("hall", "hall-floor", HALL, column === null ? [] : [column], 0),
        ),
        timed(
          floor(
            "office",
            "office-floor",
            [
              { x: 10.2, y: 0, z: 0 },
              { x: 14, y: 0, z: 0 },
              { x: 14, y: 0, z: 6 },
              { x: 10.2, y: 0, z: 6 },
            ],
            [],
            0,
          ),
        ),
        floor("gallery", "gallery-floor", HALL, [FLIGHT], 3),
        floor(
          "closet",
          "closet-floor",
          [
            { x: 0, y: 0, z: -2 },
            { x: 4, y: 0, z: -2 },
            { x: 4, y: 0, z: -0.2 },
            { x: 0, y: 0, z: -0.2 },
          ],
          [],
          0,
        ),
      ],
      walkable: ["hall-floor", "office-floor", "gallery-floor", "closet-floor"],
    };
  }

  /*
   * Variations of the fixture.
   */
  interface ILevelsOptions {
    /*
     * The column hole's ring, or null for no hole; the authored ring when absent.
     */
    column?: readonly IAutoMovieVector3[] | null;

    /*
     * Declare the connectors in reverse order.
     */
    reverseConnectors?: boolean;

    /*
     * The second the door opens; open throughout when absent.
     */
    doorOpensAt?: number;

    /*
     * The drive of the door's current operating state; no operation when absent.
     */
    doorDrive?: "forward" | "reverse" | "still";

    /*
     * The space whose floor becomes available only at second 5.
     */
    laterFloor?: "hall" | "office";

    /*
     * Give the office a volume 2 m high for its first metre past the door and 3
     * m high beyond.
     */
    lowDoorSide?: boolean;
  }

  test("reads a future boundary only when an unavailable endpoint needs it", (): void => {
    const environment: IAutoMovieBuiltEnvironment = levels();
    const existing: IAutoMovieSurface = environment.surfaces.find(
      (entry): boolean => entry.surface.id === "office-floor",
    )!.surface;
    const polygon: IAutoMovieVector3[] = existing.polygon;
    let boundaryReads: number = 0;
    const pending: IAutoMovieSurface = {
      ...existing,
      id: "office-later",
      availableStart: 5,
      get polygon(): IAutoMovieVector3[] {
        ++boundaryReads;
        return polygon;
      },
    };
    const props: IAutoMovieBuiltRoute.IProps = {
      ...MOVER,
      from: { space: "office", point: { x: 12, y: 0, z: 2 } },
      to: { space: "office", point: { x: 13, y: 0, z: 3 } },
      at: 0,
      tolerance: 0,
    };
    const route: IAutoMovieBuiltRoute.IResult = AutoMovieEngineBuiltRoute.plan({
      ...environment,
      connectors: [],
      surfaces: [...environment.surfaces, { space: "office", surface: pending }],
      walkable: [...environment.walkable, pending.id],
    }, props);
    assert.equal(route.success, true);
    assert.ok(nclose(route.value.route.length, Math.SQRT2, 1e-9));
    assert.equal(boundaryReads, 0);

    const unavailable: IAutoMovieBuiltRoute.IResult = AutoMovieEngineBuiltRoute.plan({
      ...environment,
      connectors: [],
      surfaces: [{ space: "office", surface: pending }],
      walkable: [pending.id],
    }, props);
    assert.equal(unavailable.success, false);
    assert.equal(unavailable.value, null);
    assert.deepEqual(unavailable.errors.map(({ kind, path }) => ({ kind, path })), [
      { kind: "unavailable", path: "$input.from.point" },
      { kind: "unavailable", path: "$input.to.point" },
    ]);
    assert.ok(unavailable.errors.every((error): boolean =>
      error.kind === "unavailable" && error.surface === pending.id && error.availableFrom === 5));
    assert.equal(boundaryReads, 1);
  });

  /*
   * One level walkable floor patch.
   */
  function floor(
    space: string,
    id: string,
    polygon: readonly IAutoMovieVector3[],
    holes: readonly (readonly IAutoMovieVector3[])[],
    height: number,
  ): IAutoMovieBuiltEnvironment["surfaces"][number] {
    return {
      space,
      surface: {
        id,
        kind: "floor",
        polygon: [...polygon],
        ...(holes.length === 0
          ? {}
          : {
              holes: holes.map(
                (hole: readonly IAutoMovieVector3[]): IAutoMovieVector3[] => [
                  ...hole,
                ],
              ),
            }),
        height: { kind: "constant", value: height },
      },
    };
  }

  /*
   * An axis-aligned cell spanning x in [low, high], z in [-1, 7] and y in
   * [0, top].
   */
  function box(
    id: string,
    low: number,
    high: number,
    top: number,
  ): IAutoMovieBuiltEnvironment["spaces"][number]["cells"][number] {
    return {
      id,
      planes: [
        { normal: { x: -1, y: 0, z: 0 }, offset: -low },
        { normal: { x: 1, y: 0, z: 0 }, offset: high },
        { normal: { x: 0, y: -1, z: 0 }, offset: 0 },
        { normal: { x: 0, y: 1, z: 0 }, offset: top },
        { normal: { x: 0, y: 0, z: -1 }, offset: 1 },
        { normal: { x: 0, y: 0, z: 1 }, offset: 7 },
      ],
    };
  }

  /*
   * An L-shaped room whose reflex corner (2, 2) is a passage's stop, joined to a
   * yard. The room's ring starts at the given vertex index.
   */
  function notched(start: number): IAutoMovieBuiltEnvironment {
    const ell: IAutoMovieVector3[] = [
      { x: 0, y: 0, z: 0 },
      { x: 4, y: 0, z: 0 },
      { x: 4, y: 0, z: 2 },
      { x: 2, y: 0, z: 2 },
      { x: 2, y: 0, z: 4 },
      { x: 0, y: 0, z: 4 },
    ];
    const base: IAutoMovieBuiltEnvironment = levels();
    return {
      ...base,
      spaces: [
        { id: "site", kind: "building", parent: null, cells: [] },
        { id: "ell", kind: "room", parent: "site", cells: [] },
        { id: "yard", kind: "room", parent: "site", cells: [] },
      ],
      boundaries: [],
      openings: [],
      connectors: [
        {
          id: "gate",
          kind: "passage",
          from: "ell",
          to: "yard",
          bidirectional: true,
          route: [
            { x: 2, y: 0, z: 2 },
            { x: 6, y: 0, z: 6 },
          ],
          width: 1,
          clearHeight: 2.1,
          elements: [],
        },
      ],
      surfaces: [
        floor(
          "ell",
          "ell-floor",
          [...ell.slice(start), ...ell.slice(0, start)],
          [],
          0,
        ),
        floor(
          "yard",
          "yard-floor",
          [
            { x: 5, y: 0, z: 5 },
            { x: 8, y: 0, z: 5 },
            { x: 8, y: 0, z: 8 },
            { x: 5, y: 0, z: 8 },
          ],
          [],
          0,
        ),
      ],
      walkable: ["ell-floor", "yard-floor"],
    };
  }

  function expectRoute(
    result: IAutoMovieBuiltRoute.IResult,
  ): IAutoMovieBuiltRoute.IRoute {
    if (result.success === false)
      throw new Error(`expected a route, got ${JSON.stringify(result)}`);
    assert.ok(result.value.type === "complete");
    return result.value.route;
  }

  /*
   * The blockers of an unreachable refusal that reached exactly the given
   * spaces, or null for any other result.
   */
  function blockersOf(
    result: IAutoMovieBuiltRoute.IResult,
    reached: readonly string[],
  ): IAutoMovieBuiltRoute.IBlocker[] | null {
    if (result.success !== false) return null;
    const error: IAutoMovieBuiltRoute.IError | undefined = result.errors[0];
    if (error?.kind !== "unreachable" || !sameList(error.reached, reached)) return null;
    return error.blockers;
  }

  /*
   * A route's legs as `floor:<space>` or `<kind>:<connector>`, or the refusal
   * type.
   */
  function legKinds(result: IAutoMovieBuiltRoute.IResult): string[] {
    if (result.success === false) return result.errors.map(({ kind }) => kind);
    assert.ok(result.value.type === "complete");
    return result.value.route.legs.map((leg: IAutoMovieBuiltRoute.ILeg): string =>
      leg.type === "floor"
        ? `floor:${leg.space}`
        : `${leg.kind}:${leg.connector}`,
    );
  }

  /*
   * Two results are routes with the same legs and the same waypoints.
   */
  function sameLegs(
    a: IAutoMovieBuiltRoute.IResult,
    b: IAutoMovieBuiltRoute.IResult,
  ): boolean {
    return (
      a.success === true &&
      b.success === true &&
      a.value.type === "complete" &&
      b.value.type === "complete" &&
      sameList(legKinds(a), legKinds(b)) &&
      samePolyline(a.value.route.waypoints, b.value.route.waypoints)
    );
  }

  function samePolyline(
    a: readonly IAutoMovieVector3[],
    b: readonly IAutoMovieVector3[],
  ): boolean {
    return (
      a.length === b.length &&
      a.every((point: IAutoMovieVector3, index: number): boolean =>
        vclose(point, b[index]!, 1e-12),
      )
    );
  }

  function polylineLength(points: readonly IAutoMovieVector3[]): number {
    let length: number = 0;
    for (let index: number = 1; index < points.length; ++index)
      length += Math.hypot(
        points[index]!.x - points[index - 1]!.x,
        points[index]!.y - points[index - 1]!.y,
        points[index]!.z - points[index - 1]!.z,
      );
    return length;
  }

  function sameList(a: readonly string[], b: readonly string[]): boolean {
    return (
      a.length === b.length &&
      a.every((v: string, i: number): boolean => v === b[i])
    );
  }

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Check both dimensions individually and together, then allow zero headroom.
   * @evidence contracts/development/testing.md#behavioral-verification The public route returns both authored violations without preparing connectors and still creates the point-to-itself route.
   * @evidence contracts/development/testing.md#independent-expectations A zero radius cannot give edge clearance and a negative height cannot represent required headroom.
   */
  test("reports independent authored dimensions before placement", (): void => {
    const environment: IAutoMovieBuiltEnvironment = levels();
    const unprepared: IAutoMovieBuiltEnvironment = {
      ...environment,
      get connectors(): IAutoMovieBuiltConnector[] {
        throw new Error("dimension admission must not prepare connectors");
      },
    };
    const point: IAutoMovieVector3 = { x: 13, y: 0, z: 3 };
    const office: IAutoMovieBuiltRoute.IEnd = { space: "office", point };
    const props: IAutoMovieBuiltRoute.IProps = {
      ...MOVER,
      from: office,
      to: office,
      tolerance: -1,
    };
    const refused: IAutoMovieBuiltRoute.IResult =
      AutoMovieEngineBuiltRoute.plan(unprepared, {
        ...props,
        radius: 0,
        height: -1,
      });
    assert.equal(refused.success, false);
    assert.equal("data" in refused, false);
    assert.equal(refused.value, null);
    assert.deepEqual(refused.errors, [
      {
        domain: "constraint",
        kind: "range",
        severity: "error",
        path: "$input.radius",
        value: 0,
        expected: "A positive clearance radius in metres",
        reason: `a route through built environment "${environment.id}" needs a positive radius, but was given 0`,
        fix: "Set $input.radius to a positive number of metres, such as half the mover's width",
      },
      {
        domain: "constraint",
        kind: "range",
        severity: "error",
        path: "$input.height",
        value: -1,
        expected: "A nonnegative headroom requirement in metres",
        reason: `a route through built environment "${environment.id}" needs a nonnegative height, but was given -1`,
        fix: "Set $input.height to the mover's height in metres, or to 0 to require no additional headroom",
      },
    ]);

    const heightOnly: IAutoMovieBuiltRoute.IResult =
      AutoMovieEngineBuiltRoute.plan(unprepared, { ...props, height: -1 });
    assert.equal(heightOnly.success, false);
    assert.deepEqual(heightOnly.errors, [refused.errors[1]]);

    const radiusOnly: IAutoMovieBuiltRoute.IResult =
      AutoMovieEngineBuiltRoute.plan(unprepared, { ...props, radius: 0 });
    assert.equal(radiusOnly.success, false);
    assert.deepEqual(radiusOnly.errors, [refused.errors[0]]);

    const zeroHeight: IAutoMovieBuiltRoute.IResult =
      AutoMovieEngineBuiltRoute.plan(environment, { ...props, height: 0 });
    assert.ok(zeroHeight.success && zeroHeight.value.type === "complete");
    assert.equal(zeroHeight.value.route.legs.length, 0);
    assert.equal(zeroHeight.value.route.waypoints.length, 1);
    assert.ok(vclose(zeroHeight.value.route.waypoints[0]!, point));
    assert.ok(nclose(zeroHeight.value.route.length, 0));
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Check the largest finite and unbounded radius against a bounded floor.
   * @evidence contracts/development/testing.md#behavioral-verification Plans through the public route owner with the same point on the same floor.
   * @evidence contracts/development/testing.md#independent-expectations A disc wider than the entire floor fits neither endpoint. The request still has the route domain's ordinary cramped finding.
   */
  test("reports both cramped endpoints when the radius exceeds the whole floor", (): void => {
    const environment: IAutoMovieBuiltEnvironment = levels();
    const point: IAutoMovieVector3 = { x: 13, y: 0, z: 3 };
    const end: IAutoMovieBuiltRoute.IEnd = { space: "office", point };
    for (const radius of [Number.MAX_VALUE, Infinity]) {
      const result: IAutoMovieBuiltRoute.IResult =
        AutoMovieEngineBuiltRoute.plan(environment, {
          ...MOVER,
          from: end,
          to: end,
          radius,
          tolerance: 0,
        });
      assert.equal(result.success, false);
      assert.equal(result.value, null);
      assert.deepEqual(
        result.errors.map((error) => [error.kind, error.path, error.location?.point]),
        [
          ["cramped", "$input.from.point", point],
          ["cramped", "$input.to.point", point],
        ],
      );
    }
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Address the missing start and goal independently.
   * @evidence contracts/development/testing.md#behavioral-verification Both references throw through the route owner with admitted and refused dimensions.
   * @evidence contracts/development/testing.md#independent-expectations The fixture has no logical space named missing, so the thrown message must name the environment and that id.
   */
  test("an undeclared endpoint space remains a programmer error", (): void => {
    const environment: IAutoMovieBuiltEnvironment = levels();
    const point: IAutoMovieVector3 = { x: 13, y: 0, z: 3 };
    const office: IAutoMovieBuiltRoute.IEnd = { space: "office", point };
    const missing: IAutoMovieBuiltRoute.IEnd = { space: "missing", point };
    const props: IAutoMovieBuiltRoute.IProps = {
      ...MOVER,
      from: office,
      to: office,
      tolerance: 0,
    };
    for (const overrides of [
      { from: missing },
      { to: missing },
      { from: missing, radius: 0, height: -1 },
      { to: missing, radius: 0, height: -1 },
    ])
      assert.throws(
        (): IAutoMovieBuiltRoute.IResult =>
          AutoMovieEngineBuiltRoute.plan(environment, { ...props, ...overrides }),
        {
          message: `built environment "${environment.id}" has no logical space "missing"`,
        },
      );
  });

  /**
   * Plan clear routes through built environments, resolve equal routes the same
   * way whatever the record order, read time and height, and refuse unreachable
   * goals by cause.
   *
   * Scenarios:
   *
   * 1. Office to gallery crosses a doorway connector and a stair in that order, ends
   *    at both given points, carries each floor's height, and feeds the
   *    follow-path and crowd-goal contracts unchanged. The stair leg starts one
   *    radius before the flight's foot, because the flight is an obstacle on the
   *    hall floor, and no hall segment comes within the radius of it.
   * 2. A route past a square column keeps the 0.25 m radius off every hall and
   *    column edge, is no shorter than the closed-form tangent-and-arc route and
   *    within 1% of it.
   * 3. That column is centred on the route's line, so both sides tie; the route
   *    takes the lower-x side, and it is unchanged with the column ring rotated
   *    and reversed, the column staged as an obstacle instead of a hole beside a
   *    crate in either order, and the connectors reversed. A connector stop on a
   *    reflex floor corner steps off the same way whatever vertex the floor ring
   *    starts at.
   * 4. A goal off the floor, a goal 0.1 m from a wall, a doorway narrower than the
   *    disc, a door without a connector and a floor closed by an obstacle are
   *    each refused with their own type and blocker; a zero radius throws.
   * 5. Time: a door that opens at second 2 is a closed connector at second 1 and is
   *    walked through at second 2; a start on a floor available only later is
   *    unavailable, and a hall floor available only later leaves the door's hall
   *    stop an unavailable landing.
   * 6. Height and drive: a mover taller than the 2.1 m door meets a low connector;
   *    an office whose volume is 2 m high beside the door gives a 2.05 m mover a
   *    low landing there and a low-headroom start; a door driven in reverse is a
   *    one-way connector into the office and still walked out of it.
   */
  test("plan clear routes through built environments, resolve equal routes the same way whatever the record order, read time and height, and refuse unreachable goals by cause", (): void => {
    const radius: number = 0.25;
    const environment: IAutoMovieBuiltEnvironment = levels();

    // 1. Reachability across a doorway and a stair.
    const climb: IAutoMovieBuiltRoute.IRoute = expectRoute(
      AutoMovieEngineBuiltRoute.plan(environment, {
        ...MOVER,
        from: { space: "office", point: { x: 13, y: 0, z: 3 } },
        to: { space: "gallery", point: { x: 8, y: 0, z: 1 } },
        tolerance: 0.01,
      }),
    );
    assert.deepEqual(climb.legs.map((leg: IAutoMovieBuiltRoute.ILeg): string =>
        leg.type === "floor"
          ? `floor:${leg.space}`
          : `${leg.kind}:${leg.connector}`,
      ), [
        "floor:office",
        "passage:door",
        "floor:hall",
        "stair:stair",
        "floor:gallery",
      ], "office to gallery runs floor, door, floor, stair, floor");
    assert.ok(vclose(climb.waypoints[0]!, { x: 13, y: 0, z: 3 }) &&
        vclose(climb.waypoints[climb.waypoints.length - 1]!, {
          x: 8,
          y: 3,
          z: 1,
        }), "the route starts and ends at the given points on their floors");
    assert.ok(((): boolean => {
        const door: IAutoMovieBuiltRoute.ILeg = climb.legs[1]!;
        return (
          door.waypoints.length === 2 &&
          vclose(door.waypoints[0]!, { x: 10.2 + radius, y: 0, z: 3 }) &&
          vclose(door.waypoints[1]!, { x: 10 - radius, y: 0, z: 3 })
        );
      })(), "the doorway leg steps one radius onto each floor through the wall");
    assert.ok(((): boolean => {
        const stair: IAutoMovieBuiltRoute.ILeg = climb.legs[3]!;
        return (
          vclose(stair.waypoints[0]!, { x: 1 - radius, y: 0, z: 1 }) &&
          vclose(stair.waypoints[stair.waypoints.length - 1]!, {
            x: 3.5 + radius,
            y: 3,
            z: 1,
          })
        );
      })(), "the stair leg runs from one radius before its foot to one radius past the stairwell rim");
    assert.ok(((): boolean => {
        const hall: IAutoMovieBuiltRoute.ILeg = climb.legs[2]!;
        return hall.waypoints.every(
          (point: IAutoMovieVector3, index: number): boolean =>
            index === 0 ||
            planRingClearance(FLIGHT, hall.waypoints[index - 1]!, point) >=
              radius - 1e-9,
        );
      })(), "no hall segment comes within the radius of the stair flight");
    assert.ok(nclose(climb.length, polylineLength(climb.waypoints), 1e-9), "the total is the 3D length of the waypoint polyline");
    const steering: IAutoMovieCrowdAgent["goal"] = climb.waypoints;
    const following: IAutoMovieFollowPathMotion.IProps["waypoints"] =
      climb.waypoints;
    assert.deepEqual([(steering as readonly IAutoMovieVector3[]).length, following.length], [climb.waypoints.length, climb.waypoints.length], "the waypoints are what a crowd goal and a followed path take");

    // 2. Clearance round a column, against the closed form.
    const from: IAutoMovieVector3 = { x: 5, y: 0, z: 0.5 };
    const to: IAutoMovieVector3 = { x: 5, y: 0, z: 5.5 };
    const pass: IAutoMovieBuiltRoute.IRoute = expectRoute(
      AutoMovieEngineBuiltRoute.plan(environment, {
        ...MOVER,
        from: { space: "hall", point: from },
        to: { space: "hall", point: to },
        tolerance: 0.05,
      }),
    );
    assert.ok(pass.waypoints.every(
        (point: IAutoMovieVector3, index: number): boolean =>
          index === 0 ||
          [HALL, COLUMN].every(
            (ring: readonly IAutoMovieVector3[]): boolean =>
              planRingClearance(ring, pass.waypoints[index - 1]!, point) >=
              radius - 1e-9,
          ),
      ), "every segment keeps the radius off the hall walls and the column");
    // From (5, 0.5) the route is tangent to the radius circle round the corner
    // (4.5, 2.5), arcs to the column's west face, runs its 1 m side at
    // x = 4.25 and mirrors to (5, 5.5).
    const reach: number = Math.hypot(0.5, 2);
    const tangent: number = Math.sqrt(reach * reach - radius * radius);
    const arc: number =
      Math.atan2(2, -0.5) + Math.asin(radius / reach) - Math.PI / 2;
    const exact: number = 1 + 2 * (tangent + radius * arc);
    assert.ok(pass.length >= exact - 1e-9 && pass.length <= exact * 1.01, "the clear route is the tangent-and-arc length within 1%");

    // 3. Ties resolve by plan coordinates, not by record order.
    assert.ok(pass.waypoints
        .slice(1, -1)
        .every((point: IAutoMovieVector3): boolean => point.x < 5), "of two equal sides the route takes the lower-x one");
    const staged: IAutoMovieBuiltRoute.IObstacle[] = [
      { space: "hall", footprint: COLUMN },
      { space: "hall", footprint: CRATE },
    ];
    const cases: [
      IAutoMovieBuiltEnvironment,
      IAutoMovieBuiltRoute.IObstacle[],
    ][] = [
      [
        levels({ column: [...COLUMN.slice(2), ...COLUMN.slice(0, 2)].reverse() }),
        [],
      ],
      [levels({ column: null }), staged],
      [levels({ column: null }), [...staged].reverse()],
      [levels({ reverseConnectors: true }), []],
    ];
    const variants: IAutoMovieBuiltRoute.IRoute[] = cases.map(
      ([variant, obstacles]: [
        IAutoMovieBuiltEnvironment,
        IAutoMovieBuiltRoute.IObstacle[],
      ]): IAutoMovieBuiltRoute.IRoute =>
        expectRoute(
          AutoMovieEngineBuiltRoute.plan(variant, {
            ...MOVER,
            from: { space: "hall", point: from },
            to: { space: "hall", point: to },
            tolerance: 0.05,
            obstacles,
          }),
        ),
    );
    assert.ok(variants.every((variant: IAutoMovieBuiltRoute.IRoute): boolean =>
        samePolyline(variant.waypoints, pass.waypoints),
      ), "rotating or reversing the column, staging it as an obstacle in either order beside a crate or reversing the connectors changes nothing");
    const notches: IAutoMovieBuiltRoute.IRoute[] = [0, 3].map(
      (start: number): IAutoMovieBuiltRoute.IRoute =>
        expectRoute(
          AutoMovieEngineBuiltRoute.plan(notched(start), {
            ...MOVER,
            from: { space: "ell", point: { x: 0.5, y: 0, z: 3.5 } },
            to: { space: "yard", point: { x: 7, y: 0, z: 7 } },
            tolerance: 0,
          }),
        ),
    );
    assert.ok(samePolyline(notches[0]!.waypoints, notches[1]!.waypoints) &&
        vclose(notches[0]!.legs[1]!.waypoints[0]!, {
          x: 2 - radius,
          y: 0,
          z: 2,
        }), "a stop on a reflex corner steps off the same way whatever vertex the ring starts at");

    // 4. Refusals by cause.
    const office: IAutoMovieBuiltRoute.IEnd = {
      space: "office",
      point: { x: 13, y: 0, z: 3 },
    };
    const hallEnd: IAutoMovieBuiltRoute.IEnd = {
      space: "hall",
      point: { x: 2, y: 0, z: 3 },
    };
    const rejected: IAutoMovieBuiltRoute.IResult = AutoMovieEngineBuiltRoute.plan(
      environment,
      {
        ...MOVER,
        from: { space: "office", point: { x: 20, y: 0, z: 3 } },
        to: { space: "office", point: { x: 13.9, y: 0, z: 3 } },
        tolerance: 0,
      },
    );
    assert.equal(rejected.success, false);
    assert.equal(rejected.value, null);
    assert.deepEqual(
      rejected.errors.map(({ kind, path }) => [kind, path]),
      [["offFloor", "$input.from.point"], ["cramped", "$input.to.point"]],
      "both independent endpoint failures are reported in walking order",
    );
    const outside: IAutoMovieBuiltRoute.IResult = AutoMovieEngineBuiltRoute.plan(
      environment,
      {
        ...MOVER,
        from: office,
        to: { space: "office", point: { x: 20, y: 0, z: 3 } },
        tolerance: 0,
      },
    );
    const outsideError: IAutoMovieBuiltRoute.IError | undefined =
      outside.success ? undefined : outside.errors[0];
    assert.ok(outsideError?.kind === "offFloor" &&
        outsideError.end === "to" &&
        outsideError.space === "office", "a goal beyond the office floor is off-floor");
    assert.ok(!outside.success && outside.value?.type === "partial");
    const officePrefix: IAutoMovieBuiltRoute.IRoute = outside.value.route;
    assert.ok(vclose(officePrefix.waypoints[0]!, office.point));
    assert.ok(vclose(officePrefix.waypoints.at(-1)!, { x: 14 - MOVER.radius, y: 0, z: 3 }, 1e-8));
    const cramped: IAutoMovieBuiltRoute.IResult = AutoMovieEngineBuiltRoute.plan(
      environment,
      {
        ...MOVER,
        from: office,
        to: { space: "office", point: { x: 13.9, y: 0, z: 3 } },
        tolerance: 0,
      },
    );
    const crampedError: IAutoMovieBuiltRoute.IError | undefined =
      cramped.success ? undefined : cramped.errors[0];
    assert.ok(crampedError?.kind === "cramped" &&
        nclose(crampedError.clearance, 0.1, 1e-9), "a goal 0.1 m from the wall is cramped and says how close");
    const narrow: IAutoMovieBuiltRoute.IBlocker[] | null = blockersOf(
      AutoMovieEngineBuiltRoute.plan(environment, {
        ...MOVER,
        from: office,
        to: hallEnd,
        radius: 0.5,
        tolerance: 0,
      }),
      ["office"],
    );
    assert.ok(narrow?.length === 1 &&
        narrow[0]!.type === "narrow-connector" &&
        narrow[0]!.connector === "door" &&
        nclose(narrow[0]!.width, 0.9), "a 0.9 m doorway refuses a 1 m disc as a narrow connector");
    const closet: IAutoMovieBuiltRoute.IBlocker[] | null = blockersOf(
      AutoMovieEngineBuiltRoute.plan(environment, {
        ...MOVER,
        from: hallEnd,
        to: { space: "closet", point: { x: 2, y: 0, z: -1 } },
        tolerance: 0,
      }),
      ["gallery", "hall", "office"],
    );
    assert.deepEqual(closet, [
        {
          type: "opening-without-connector",
          opening: "closet-door",
          from: "hall",
          to: "closet",
        },
      ], "a door with no connector is named as the blocker");
    const split = AutoMovieEngineBuiltRoute.plan(environment, {
        ...MOVER,
        from: office,
        to: hallEnd,
        tolerance: 0,
        obstacles: [
          {
            space: "office",
            footprint: [
              { x: 11.5, y: 0, z: -1 },
              { x: 11.7, y: 0, z: -1 },
              { x: 11.7, y: 0, z: 5.7 },
              { x: 11.5, y: 0, z: 5.7 },
            ],
          },
        ],
    });
    assert.deepEqual(blockersOf(split, ["office"]), [{ type: "floor-split", space: "office" }], "a partition leaving a 0.3 m gap splits the office floor");
    assert.equal(split.success, false);
    assert.ok(split.value?.type === "partial");
    const prefix: IAutoMovieBuiltRoute.IRoute = split.value.route;
    assert.ok(prefix.length > 0);
    assert.ok(vclose(prefix.waypoints[0]!, office.point));
    assert.ok(prefix.waypoints.every((point) => point.x >= 11.7 + MOVER.radius - 1e-8));
    assert.ok(prefix.legs.every((leg) => leg.type === "floor" && leg.space === "office"));

    // 5. Time.
    const timed: IAutoMovieBuiltEnvironment = levels({ doorOpensAt: 2 });
    assert.deepEqual(blockersOf(
        AutoMovieEngineBuiltRoute.plan(timed, {
          ...MOVER,
          from: office,
          to: hallEnd,
          tolerance: 0,
          at: 1,
        }),
        ["office"],
      ), [{ type: "closed-connector", connector: "door", availableFrom: 2 }], "a door opening at second 2 is closed at second 1");
    assert.deepEqual(legKinds(
        AutoMovieEngineBuiltRoute.plan(timed, {
          ...MOVER,
          from: office,
          to: hallEnd,
          tolerance: 0,
          at: 2,
        }),
      ), ["floor:office", "passage:door", "floor:hall"], "the same door is walked through at second 2");
    const lateOffice: IAutoMovieBuiltRoute.IResult =
      AutoMovieEngineBuiltRoute.plan(levels({ laterFloor: "office" }), {
        ...MOVER,
        from: office,
        to: hallEnd,
        tolerance: 0,
      });
    const lateError: IAutoMovieBuiltRoute.IError | undefined =
      lateOffice.success ? undefined : lateOffice.errors[0];
    assert.ok(lateError?.kind === "unavailable" &&
        lateError.end === "from" &&
        lateError.surface === "office-floor" &&
        lateError.availableFrom === 5, "a start on a floor available at second 5 is unavailable at second 0");
    assert.deepEqual(blockersOf(
        AutoMovieEngineBuiltRoute.plan(levels({ laterFloor: "hall" }), {
          ...MOVER,
          from: office,
          to: { space: "gallery", point: { x: 8, y: 0, z: 1 } },
          tolerance: 0,
        }),
        ["office"],
      ), [
        {
          type: "unavailable-landing",
          connector: "door",
          space: "hall",
          surface: "hall-floor",
          availableFrom: 5,
        },
      ], "a hall floor available at second 5 leaves the door's hall stop unavailable");

    // 6. Height and drive.
    assert.deepEqual(blockersOf(
        AutoMovieEngineBuiltRoute.plan(environment, {
          ...MOVER,
          from: office,
          to: hallEnd,
          tolerance: 0,
          height: 2.2,
        }),
        ["office"],
      ), [{ type: "low-connector", connector: "door", clearHeight: 2.1 }], "a 2.2 m mover meets the 2.1 m door as a low connector");
    const lowOffice: IAutoMovieBuiltEnvironment = levels({ lowDoorSide: true });
    assert.deepEqual(blockersOf(
        AutoMovieEngineBuiltRoute.plan(lowOffice, {
          ...MOVER,
          from: hallEnd,
          to: office,
          tolerance: 0,
          height: 2.05,
        }),
        ["gallery", "hall"],
      ), [
        { type: "low-landing", connector: "door", space: "office" },
        {
          type: "opening-without-connector",
          opening: "closet-door",
          from: "hall",
          to: "closet",
        },
      ], "a 2.05 m mover finds the office's 2 m end beside the door a low landing");
    const lowStart: IAutoMovieBuiltRoute.IResult = AutoMovieEngineBuiltRoute.plan(
      lowOffice,
      {
        ...MOVER,
        from: { space: "office", point: { x: 10.6, y: 0, z: 3 } },
        to: hallEnd,
        tolerance: 0,
        height: 2.05,
      },
    );
    const lowError: IAutoMovieBuiltRoute.IError | undefined =
      lowStart.success ? undefined : lowStart.errors[0];
    assert.ok(lowError?.kind === "lowHeadroom" &&
        lowError.end === "from" &&
        lowError.space === "office", "a 2.05 m mover cannot start under the 2 m end");
    assert.ok(sameLegs(
        AutoMovieEngineBuiltRoute.plan(lowOffice, {
          ...MOVER,
          from: office,
          to: hallEnd,
          tolerance: 0,
        }),
        AutoMovieEngineBuiltRoute.plan(environment, {
          ...MOVER,
          from: office,
          to: hallEnd,
          tolerance: 0,
        }),
      ), "the 1.7 m mover walks that office as before");
    const reversed: IAutoMovieBuiltEnvironment = levels({ doorDrive: "reverse" });
    assert.deepEqual(blockersOf(
        AutoMovieEngineBuiltRoute.plan(reversed, {
          ...MOVER,
          from: hallEnd,
          to: office,
          tolerance: 0,
        }),
        ["gallery", "hall"],
      ), [
        {
          type: "one-way-connector",
          connector: "door",
        },
        {
          type: "opening-without-connector",
          opening: "closet-door",
          from: "hall",
          to: "closet",
        },
      ], "a door driven in reverse is a one-way connector into the office");
    assert.deepEqual(legKinds(
        AutoMovieEngineBuiltRoute.plan(reversed, {
          ...MOVER,
          from: office,
          to: hallEnd,
          tolerance: 0,
        }),
      ), ["floor:office", "passage:door", "floor:hall"], "and is walked out of the office");
  });
});

describe("AutoMovieEngineBuiltRoute.plan large rooms", (): void => {
  /*
   * One room whose single floor is the outer ring with the columns as holes.
   */
  function hall(
    outer: readonly IAutoMovieVector3[],
    columns: readonly IAutoMovieVector3[][],
  ): IAutoMovieBuiltEnvironment {
    return {
      version: 1,
      id: "columns",
      units: "meter",
      buildings: [{ id: "unit", element: "root", space: "site" }],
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
          space: "site",
        },
      ],
      spaces: [
        { id: "site", kind: "building", parent: null, cells: [] },
        { id: "hall", kind: "room", parent: "site", cells: [] },
      ],
      boundaries: [],
      openings: [],
      connectors: [],
      surfaces: [
        {
          space: "hall",
          surface: {
            id: "hall-floor",
            kind: "floor",
            polygon: [...outer],
            holes: columns.map(
              (column: readonly IAutoMovieVector3[]): IAutoMovieVector3[] => [
                ...column,
              ],
            ),
            height: { kind: "constant", value: 0 },
          },
        },
      ],
      walkable: ["hall-floor"],
    };
  }

  /**
   * Plan diagonally across a 40 m hall standing on a staggered grid of 100 square
   * columns, the case the planner's spatial index of floor edges exists for.
   *
   * Scenarios:
   *
   * 1. The route joins the two given corners of the hall.
   * 2. Every segment keeps the 0.25 m radius off the hall's walls and off every one
   *    of the 100 columns, checked against each ring directly. An index that
   *    skipped a nearby edge would let a segment graze a column.
   */
  test("plan diagonally across a 40 m hall standing on a staggered grid of 100 square columns, the case the planner's spatial index of floor edges exists for", (): void => {
    const radius: number = 0.25;
    const columns: IAutoMovieVector3[][] = [];
    for (let i: number = 0; i < 10; ++i)
      for (let j: number = 0; j < 10; ++j) {
        const x: number = 2 + i * 4 + (j % 2) * 0.7;
        const z: number = 2 + j * 4 + (i % 3) * 0.4;
        columns.push([
          { x, y: 0, z },
          { x: x + 0.6, y: 0, z },
          { x: x + 0.6, y: 0, z: z + 0.6 },
          { x, y: 0, z: z + 0.6 },
        ]);
      }
    const outer: IAutoMovieVector3[] = [
      { x: 0, y: 0, z: 0 },
      { x: 40, y: 0, z: 0 },
      { x: 40, y: 0, z: 40 },
      { x: 0, y: 0, z: 40 },
    ];
    const result: IAutoMovieBuiltRoute.IResult = AutoMovieEngineBuiltRoute.plan(
      hall(outer, columns),
      {
        from: { space: "hall", point: { x: 0.5, y: 0, z: 0.5 } },
        to: { space: "hall", point: { x: 39.5, y: 0, z: 39.3 } },
        radius,
        height: 1.7,
        at: 0,
        tolerance: 0.01,
      },
    );
    if (result.success === false)
      throw new Error(`expected a route, got ${JSON.stringify(result)}`);
    assert.ok(result.value.type === "complete");
    const waypoints: IAutoMovieVector3[] = result.value.route.waypoints;
    assert.ok(vclose(waypoints[0]!, { x: 0.5, y: 0, z: 0.5 }) &&
        vclose(waypoints[waypoints.length - 1]!, { x: 39.5, y: 0, z: 39.3 }), "the route joins the two corners");
    assert.ok(waypoints.every(
        (point: IAutoMovieVector3, index: number): boolean =>
          index === 0 ||
          [outer, ...columns].every(
            (ring: readonly IAutoMovieVector3[]): boolean =>
              planRingClearance(ring, waypoints[index - 1]!, point) >=
              radius - 1e-9,
          ),
      ), "every segment keeps the radius off the walls and all 100 columns");
  });
});

describe("AutoMovieEngineBuiltRoute.plan stock buildings", (): void => {
  /*
   * The stair run from (1, 1.5) to (5, 1.5), 1 m wide, in plan.
   */
  const FLIGHT: readonly IAutoMovieVector3[] = [
    { x: 1, y: 0, z: 1 },
    { x: 5, y: 0, z: 1 },
    { x: 5, y: 0, z: 2 },
    { x: 1, y: 0, z: 2 },
  ];

  /*
   * The stock building of the floor-plan unit: a hall, an office through a door
   * that swings open by second 0.9, and a 20-step stair to an upper
   * hall.
   */
  function stockBuilding(): ReturnType<
    typeof AutoMovieArchetypeEnvironment.building
  > {
    return AutoMovieArchetypeEnvironment.building({
      type: "levels",
      levels: [
        {
          id: "ground",
          rooms: {
            hall: {
              type: "rectangle",
              value: { x: 0, z: 0, width: 6, depth: 4 },
            },
            office: {
              type: "rectangle",
              value: { x: 6, z: 1, width: 3, depth: 2 },
            },
          },
          openings: [
            {
              id: "door",
              kind: "door",
              between: { from: "hall", to: "office" },
              swing: { from: 0, to: 0.9, degrees: 90 },
            },
          ],
        },
        {
          id: "upper",
          elevation: 3.4,
          rooms: {
            hall: {
              type: "rectangle",
              value: { x: 0, z: 0, width: 6, depth: 4 },
            },
          },
        },
      ],
      stairs: [
        {
          id: "main",
          from: { level: "ground", room: "hall" },
          to: { level: "upper", room: "hall" },
          run: { from: { x: 1, z: 1.5 }, to: { x: 5, z: 1.5 } },
          width: 1,
          steps: 20,
        },
      ],
    });
  }

  /*
   * Does every segment of the polyline keep at least the radius in plan from
   * every edge of the rings?
   */
  function clearOf(
    rings: readonly (readonly IAutoMovieVector3[])[],
    points: readonly IAutoMovieVector3[],
    radius: number,
  ): boolean {
    return points.every(
      (point: IAutoMovieVector3, index: number): boolean =>
        index === 0 ||
        rings.every(
          (ring: readonly IAutoMovieVector3[]): boolean =>
            planRingClearance(ring, points[index - 1]!, point) >= radius - 1e-9,
        ),
    );
  }

  /**
   * Plan through the stock building as a writer would: its swinging door is a
   * passage that opens with the leaf, and its stair flight is never walked
   * under.
   *
   * Scenarios:
   *
   * 1. The office's door swings 90 degrees from second 0 to 0.9, so it clears the
   *    doorway at second 0.9. Its passage connector opens then, like its
   *    threshold surface.
   * 2. At second 0.5 the office is refused with the door as a closed connector.
   * 3. At second 1 the office reaches the upper hall through the door and the stair
   *    as floor, passage, floor, stair and floor legs, and every floor leg keeps
   *    the radius off its surface's edges.
   * 4. The ground hall leg runs from the door to the foot of the stair, whose
   *    straight line passes under the flight; it keeps the radius off the
   *    flight's footprint instead.
   */
  test("plan through the stock building as a writer would: its swinging door is a passage that opens with the leaf, and its stair flight is never walked under", (): void => {
    const radius: number = 0.25;
    const assembled: ReturnType<typeof AutoMovieArchetypeEnvironment.create> =
      AutoMovieArchetypeEnvironment.create({
        id: "route-test",
        items: { home: { use: stockBuilding(), at: { x: 0, y: 0, z: 0 } } },
      });
    assert.equal(assembled.success, true);
    const site: IAutoMovieEnvironment = assembled.value;
    const stock: IAutoMovieBuiltEnvironment = site.builtEnvironments[0]!;
    const door: IAutoMovieBuiltConnector | undefined = stock.connectors.find(
      (connector: IAutoMovieBuiltConnector): boolean =>
        connector.id === "ground/door",
    );
    assert.ok(door !== undefined &&
        door.kind === "passage" &&
        door.from === "ground/hall" &&
        door.to === "ground/office" &&
        nclose(door.availableFrom!, 0.9, 1e-12), "the swinging door is a passage between the hall and the office, open from second 0.9");
    const props: Omit<IAutoMovieBuiltRoute.IProps, "at"> = {
      from: { space: "ground/office", point: { x: 7.5, y: 0, z: 2 } },
      to: { space: "upper/hall", point: { x: 3, y: 0, z: 3.2 } },
      radius,
      height: 1.7,
      tolerance: 0.01,
    };

    const early: IAutoMovieBuiltRoute.IResult = AutoMovieEngineBuiltRoute.plan(
      stock,
      { ...props, at: 0.5 },
    );
    const earlyError: IAutoMovieBuiltRoute.IError | undefined =
      early.success ? undefined : early.errors[0];
    assert.ok(earlyError?.kind === "unreachable" &&
        earlyError.reached.join() === "ground/office" &&
        earlyError.blockers.length === 1 &&
        earlyError.blockers[0]!.type === "closed-connector" &&
        earlyError.blockers[0]!.connector === "ground/door", "before the leaf clears the doorway the door is a closed connector");

    const result: IAutoMovieBuiltRoute.IResult = AutoMovieEngineBuiltRoute.plan(
      stock,
      { ...props, at: 1 },
    );
    if (result.success === false)
      throw new Error(`expected a route, got ${JSON.stringify(result)}`);
    assert.ok(result.value.type === "complete");
    const tour: IAutoMovieBuiltRoute.IRoute = result.value.route;
    assert.deepEqual(tour.legs.map((leg: IAutoMovieBuiltRoute.ILeg): string =>
        leg.type === "floor"
          ? `floor:${leg.space}`
          : `${leg.kind}:${leg.connector}`,
      ), [
        "floor:ground/office",
        "passage:ground/door",
        "floor:ground/hall",
        "stair:stairs/main",
        "floor:upper/hall",
      ], "the stock office reaches the upper hall by its door and stair");
    assert.ok(tour.legs.every((leg: IAutoMovieBuiltRoute.ILeg): boolean => {
        if (leg.type !== "floor") return true;
        const surface: IAutoMovieSurface = stock.surfaces.find(
          (entry: IAutoMovieBuiltEnvironment["surfaces"][number]): boolean =>
            entry.surface.id === leg.surface,
        )!.surface;
        return clearOf(
          [surface.polygon, ...(surface.holes ?? [])],
          leg.waypoints,
          radius,
        );
      }), "every stock floor leg keeps the radius off its surface's edges");
    assert.ok(clearOf([FLIGHT], tour.legs[2]!.waypoints, radius), "the ground hall leg keeps the radius off the stair flight's footprint");
  });
});
