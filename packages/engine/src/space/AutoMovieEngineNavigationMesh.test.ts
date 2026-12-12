import assert from "node:assert/strict";
import { nclose, vclose } from "@automovie/config";
import type {
  AutoMovieViolationKind,
  IAutoMovieFootprint,
  IAutoMovieVector3,
} from "@automovie/interface";
import { describe, test } from "vitest";
import { navigationMeshFixture } from "../internal/test/engine/space/navigationMeshFixture";
import { AutoMovieEngineMath } from "../math/AutoMovieEngineMath";
import { AutoMovieEngineNavigationMesh } from "./AutoMovieEngineNavigationMesh";
import { AutoMovieEngineSpace } from "./AutoMovieEngineSpace";

describe("AutoMovieEngineNavigationMesh routes", (): void => {
  /**
   * Routes use a fixed conservative mesh, with separate walking and link costs.
   *
   * Scenarios:
   * 1. An overhead prism at exact headroom leaves a direct walk.
   * 2. A blocking prism gives the analytic shortest detour and nearest point.
   * 3. A directed link crosses a split mesh and its reverse fails.
   * 4. Mesh and route admission identify the failed input.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Separates direct, detour, discontinuous crossing and refusal behaviors on the admitted horizontal mesh.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the engine export and reads polygons, nearest points, walking clearance, route corners, lengths, links and refusals.
   * @evidence contracts/development/testing.md#independent-expectations A square of half-width 1 expands the obstacle to [3,7] x [2,8]. Each end leg of the shortest detour has offsets (1,3), and the horizontal leg is 4 m. The two end legs and link on the split route have lengths 1, 4 and 1 m.
   */
  test("routes use a fixed conservative mesh, with separate walking and link costs", (): void => {
    const { point, rectangle } = navigationMeshFixture;
    const area: IAutoMovieFootprint = {
      outer: AutoMovieEngineSpace.footprintRing(rectangle(0, 0, 10, 10)),
      holes: [],
    };
    const body: AutoMovieEngineNavigationMesh.IProps = {
      area,
      radius: 1,
      height: 2,
    };
    const from: IAutoMovieVector3 = point(2, 5);
    const to: IAutoMovieVector3 = point(8, 5);
    const footprint: readonly IAutoMovieVector3[] = rectangle(4, 3, 6, 7);
    const open = AutoMovieEngineNavigationMesh.prepare({
      ...body,
      ground: 3,
      obstacles: [{ footprint, bottom: 5 }],
    });
    if (!open.success) throw new Error(open.errors[0]?.reason);
    assert.ok(open.value !== null);
    const straight = open.value.route({ ...from, y: 3 }, { ...to, y: 3 });
    if (!straight.success) throw new Error(straight.errors[0]?.reason);
    assert.ok(straight.value.type === "complete");
    assert.deepEqual(open.value.polygons.length, 1, "one inset rectangle");
    assert.ok(vclose(open.value.polygons[0]![0]!, { x: 1, y: 3, z: 1 }, 1e-12), "closed inset corner");
    assert.deepEqual(straight.value.route.waypoints.length, 2, "a straight walk has two points");
    assert.ok(nclose(straight.value.route.length, 6, 1e-12), "direct length");

    const blocked = AutoMovieEngineNavigationMesh.prepare({
      ...body,
      obstacles: [{ footprint }],
    });
    if (!blocked.success) throw new Error(blocked.errors[0]?.reason);
    assert.ok(blocked.value !== null);
    const walk = blocked.value.route(from, to);
    if (!walk.success) throw new Error(walk.errors[0]?.reason);
    assert.ok(walk.value.type === "complete");
    assert.deepEqual(walk.value.route.waypoints.length, 4, "two bends");
    assert.ok(vclose(walk.value.route.waypoints[1]!, point(3, 2), 1e-12) &&
        vclose(walk.value.route.waypoints[2]!, point(7, 2), 1e-12), "equal detours pick the lower z bends");
    assert.ok(nclose(walk.value.route.length, 4 + 2 * Math.sqrt(10), 1e-12), "shortest detour length");
    assert.deepEqual(blocked.value.clear(from, to), false, "obstacle blocks the chord");
    assert.deepEqual(blocked.value.clear(point(3, 2), point(7, 2)), true, "clearance includes tangency");
    const nearest: IAutoMovieVector3 | null = blocked.value.nearest(
      { x: 5, y: 1.5, z: 5 },
      2.5,
    );
    assert.ok(nearest !== null && vclose(nearest, point(3, 5), 1e-12), "leftmost nearest point at inclusive 3D distance");
    assert.deepEqual(blocked.value.nearest({ x: 5, y: 1.5, z: 5 }, 2.49), null, "distance bound");
    assert.ok((() => {
      const result = blocked.value.route(point(0, 5), to);
      return !result.success &&
        result.errors[0]?.kind === "offFloor" &&
        result.errors[0].path === "$input.from";
    })(), "start off mesh");
    const elevated: IAutoMovieVector3 = { ...to, y: 1 };
    const grounded = blocked.value.route(from, elevated);
    assert.equal(grounded.success, false);
    assert.equal(grounded.errors[0]?.kind, "offFloor");
    assert.equal(grounded.errors[0]?.path, "$input.to");
    assert.deepEqual(grounded.errors[0]?.location?.point, elevated);
    assert.deepEqual(grounded.value, { type: "partial", route: walk.value.route });
    const offStart: IAutoMovieVector3 = point(0, 5);
    const offGoal: IAutoMovieVector3 = elevated;
    const bothOutside = blocked.value.route(offStart, offGoal);
    assert.equal(bothOutside.success, false);
    assert.equal(bothOutside.value, null);
    assert.deepEqual(
      bothOutside.errors.map((error) => [error.kind, error.path, error.location?.point]),
      [
        ["offFloor", "$input.from", offStart],
        ["offFloor", "$input.to", offGoal],
      ],
    );
    const aboveStart: IAutoMovieVector3 = { ...from, y: 1 };
    const stationary: AutoMovieEngineNavigationMesh.IRouteResult =
      blocked.value.route(from, aboveStart);
    assert.equal(stationary.success, false);
    assert.deepEqual(stationary.value, { type: "unavailable", origin: from });
    assert.equal(stationary.errors[0]?.kind, "offFloor");
    assert.deepEqual(stationary.errors[0]?.location?.point, aboveStart);

    const barrier: readonly IAutoMovieVector3[] = rectangle(4, 0, 6, 10);
    const link: AutoMovieEngineNavigationMesh.ILink = {
      id: "crossing",
      from: point(3, 5),
      to: point(7, 5),
    };
    const linked = AutoMovieEngineNavigationMesh.prepare({
      ...body,
      obstacles: [{ footprint: barrier }],
      links: [link],
    });
    if (!linked.success) throw new Error(linked.errors[0]?.reason);
    assert.ok(linked.value !== null);
    const crossed = linked.value.route(from, to);
    if (!crossed.success) throw new Error(crossed.errors[0]?.reason);
    assert.ok(crossed.value.type === "complete");
    assert.deepEqual(crossed.value.route.links, [{ waypoint: 1, link: link.id }], "departure waypoint identifies the link");
    assert.ok(nclose(crossed.value.route.length, 6, 1e-12), "length includes the crossing");
    const reversed = linked.value.route(to, from);
    assert.equal(reversed.success, false, "a one-way link cannot be reversed");
    assert.equal(reversed.errors[0]?.kind, "unreachable");
    assert.deepEqual(reversed.value, {
      type: "partial",
      route: { waypoints: [to, link.to], links: [], length: 1 },
    }, "the preview stops at the closest point of the reached side");
    const shortcuts = AutoMovieEngineNavigationMesh.prepare({
      ...body,
      links: [{ ...link, cost: 0, both: true }],
    });
    if (!shortcuts.success) throw new Error(shortcuts.errors[0]?.reason);
    assert.ok(shortcuts.value !== null);
    const shortcut = shortcuts.value.route(to, from);
    if (!shortcut.success) throw new Error(shortcut.errors[0]?.reason);
    assert.ok(shortcut.value.type === "complete");
    assert.deepEqual(shortcut.value.route.links, [{ waypoint: 1, link: link.id }], "discounted link beats a clear chord in reverse");

    const holed = AutoMovieEngineNavigationMesh.prepare({
      ...body,
      area: { ...area, holes: [AutoMovieEngineSpace.footprintRing(footprint)] },
    });
    if (!holed.success) throw new Error(holed.errors[0]?.reason);
    assert.ok(holed.value !== null);
    assert.deepEqual(holed.value.clear(from, to), false, "a hole also blocks the chord");
    assert.ok((() => {
      const result = AutoMovieEngineNavigationMesh.prepare({
        ...body,
        area: {
          ...area,
          outer: AutoMovieEngineSpace.footprintRing([
            point(0, 0),
            point(0, 10),
            point(10, 10),
          ]),
        },
      });
      return (
        !result.success &&
        result.errors[0]?.kind === "topology" &&
        result.errors[0].path === "$input.area.outer"
      );
    })(), "unsupported outer outline");
    assert.ok((() => {
      const result = AutoMovieEngineNavigationMesh.prepare({
        ...body,
        radius: 0,
      });
      return (
        !result.success &&
        result.errors[0]?.kind === "range" &&
        result.errors[0].path === "$input.radius"
      );
    })(), "zero radius");
    assert.ok((() => {
      const result = AutoMovieEngineNavigationMesh.prepare({
        ...body,
        radius: 5,
      });
      return !result.success &&
        result.errors[0]?.kind === "topology" &&
        result.errors[0].path === "$input.area";
    })(), "no positive-area inset");
    assert.ok((() => {
      const result = AutoMovieEngineNavigationMesh.prepare({
        ...body,
        links: [{ ...link, from: point(0, 5) }],
      });
      return (
        !result.success &&
        result.errors[0]?.kind === "topology" &&
        result.errors[0].path === "$input.links[0].from"
      );
    })(), "off-mesh link");
  });
});

describe("AutoMovieEngineNavigationMesh shared strip clearance", (): void => {
  /**
   * Walking clearance includes both closed strips along their common X boundary.
   *
   * Scenarios:
   * 1. Together the two strips cover a vertical segment in either direction.
   * 2. Moving one representable X value into either strip leaves part blocked.
   * 3. Opposite finite extrema produce an overflowing segment step with no walk.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the shared strip boundary, its neighbors and an overflowing segment step.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public walking clearance query on the seam, its adjacent values and an unwalkable chord.
   * @evidence contracts/development/testing.md#independent-expectations Radius 1 expands the two obstacles to meet at x = 9 and z = 5. The west strip admits z from 5 to 9 and the east strip admits z from 1 to 5.
   */
  test("walking clearance includes both closed strips along their common X boundary", (): void => {
    const { point, rectangle } = navigationMeshFixture;
    const mesh = AutoMovieEngineNavigationMesh.prepare({
      area: {
        outer: AutoMovieEngineSpace.footprintRing(rectangle(0, 0, 20, 10)),
        holes: [],
      },
      radius: 1,
      height: 2,
      obstacles: [
        { footprint: rectangle(4, 0, 8, 4) },
        { footprint: rectangle(10, 6, 14, 10) },
      ],
    });
    if (!mesh.success) throw new Error(mesh.errors[0]?.reason);
    assert.ok(mesh.value !== null);
    const seam: number = 9;
    for (const x of [
      AutoMovieEngineMath.adjacentFloat64(seam, false),
      seam,
      AutoMovieEngineMath.adjacentFloat64(seam, true),
    ]) {
      const near: IAutoMovieVector3 = point(x, 2);
      const far: IAutoMovieVector3 = point(x, 8);
      assert.deepEqual([mesh.value.clear(near, far), mesh.value.clear(far, near)], [x === seam, x === seam], `closed strips at x = ${x}`);
    }
    assert.deepEqual(mesh.value.clear(point(-Number.MAX_VALUE, 5), point(Number.MAX_VALUE, 5)), false, "overflowing segment step stays blocked");
  });
});

describe("AutoMovieEngineNavigationMesh numeric admission", (): void => {
  /**
   * Refuse mesh dimensions and input coordinates that cannot describe a route.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the preparation and query admission boundaries in a horizontal mesh.
   * @evidence contracts/development/testing.md#behavioral-verification Submits invalid body dimensions, a prism, a ring, a crossing, and query positions through the engine exports.
   * @evidence contracts/development/testing.md#independent-expectations Names each bad input in the refusal and uses the mesh's exact x = 1 inset boundary for the valid unbounded nearest query.
   */
  test("refuse mesh dimensions and input coordinates that cannot describe a route", (): void => {
    const corners: readonly IAutoMovieVector3[] = [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 10 },
      { x: 10, y: 0, z: 10 },
      { x: 10, y: 0, z: 0 },
    ];
    const props: AutoMovieEngineNavigationMesh.IProps = {
      area: { outer: AutoMovieEngineSpace.footprintRing(corners), holes: [] },
      radius: 1,
      height: 2,
    };
    const start: IAutoMovieVector3 = { x: 2, y: 0, z: 5 };
    const end: IAutoMovieVector3 = { x: 8, y: 0, z: 5 };
    const bad: readonly [
      AutoMovieViolationKind,
      string,
      Partial<AutoMovieEngineNavigationMesh.IProps>,
    ][] = [
      ["range", "radius", { radius: Infinity }],
      ["range", "height", { height: Infinity }],
      ["range", "ground", { ground: Infinity }],
      ["range", "step", { step: Infinity }],
      [
        "topology",
        "area.outer",
        {
          area: {
            outer: AutoMovieEngineSpace.footprintRing(
              corners.map((corner) =>
                corner.x === 10 ? { ...corner, x: Infinity } : corner,
              ),
            ),
            holes: [],
          },
        },
      ],
      ["topology", "obstacles[0]", { obstacles: [{ footprint: corners, top: NaN }] }],
      [
        "range",
        "links[0].cost",
        { links: [{ id: "crossing", from: start, to: end, cost: Infinity }] },
      ],
    ];
    for (const [kind, axis, input] of bad) {
      const result = AutoMovieEngineNavigationMesh.prepare({
        ...props,
        ...input,
      });
      if (result.success) throw new Error(`accepted invalid ${axis}`);
      assert.deepEqual(
        result.errors.map((error) => [error.kind, error.path]),
        [[kind, `$input.${axis}`]],
        axis,
      );
    }
    const several = AutoMovieEngineNavigationMesh.prepare({
      ...props,
      radius: 0,
      height: -1,
      links: [{ id: "crossing", from: start, to: end, cost: -1 }],
    });
    assert.equal(several.success, false);
    assert.deepEqual(
      several.errors.map((error) => [error.kind, error.path]),
      [
        ["range", "$input.radius"],
        ["range", "$input.height"],
        ["range", "$input.links[0].cost"],
      ],
    );

    const prepared = AutoMovieEngineNavigationMesh.prepare(props);
    if (!prepared.success) throw new Error(prepared.errors[0]?.reason);
    assert.ok(prepared.value !== null);
    const mesh = prepared.value;
    const nonfinite: IAutoMovieVector3 = { ...start, x: Infinity };
    assert.deepEqual(mesh.nearest(nonfinite, Infinity), null, "nonfinite nearest point");
    assert.deepEqual(mesh.clear(nonfinite, end), false, "nonfinite segment");
    const route = mesh.route(nonfinite, end);
    if (route.success) throw new Error("accepted a nonfinite departure");
    assert.equal(route.value, null);
    assert.deepEqual(
      route.errors.map((error) => [error.kind, error.path]),
      [["offFloor", "$input.from"]],
      "nonfinite departure",
    );
    assert.deepEqual(mesh.nearest({ x: 0, y: 0, z: 5 }, Infinity), { x: 1, y: 0, z: 5 }, "unbounded distance to a finite point");
  });
});

describe("AutoMovieEngineNavigationMesh staggered walls", (): void => {
  function checkRoutes(
    mesh: AutoMovieEngineNavigationMesh.IPrepared,
    expected: readonly IAutoMovieVector3[],
    length?: number,
  ): void {
    for (const path of [expected, [...expected].reverse()]) {
      const route = mesh.route(path[0]!, path[path.length - 1]!);
      if (!route.success) throw new Error(route.errors[0]?.reason);
      assert.ok(route.value.type === "complete");
      assert.ok(route.value.route.waypoints.length === path.length &&
          route.value.route.waypoints.every((waypoint, i) =>
            vclose(waypoint, path[i]!, 1e-12),
          ), "wall clearance at every bend");
      if (length !== undefined)
        assert.ok(nclose(route.value.route.length, length, 1e-12), "shortest local length");
    }
  }

  function rectangle(
    left: number,
    near: number,
    right: number,
    far: number,
  ): readonly IAutoMovieVector3[] {
    return [
      point(left, near),
      point(left, far),
      point(right, far),
      point(right, near),
    ];
  }

  function point(x: number, z: number): IAutoMovieVector3 {
    return { x, y: 0, z };
  }

  /**
   * Walk an alternating passage between two walls that meet opposite boundaries.
   *
   * Scenarios:
   * 1. A full crossing reaches each body-clearance corner in travel order.
   * 2. Departure and arrival can sit on portal planes, including a required turn
   *    at either endpoint. A walk along one portal plane stays direct.
   * 3. A local detour in a long corridor takes only the selected wall's corners.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the corridor, its endpoint planes, and the local detour.
   * @evidence contracts/development/testing.md#behavioral-verification Queries the public mesh in both directions, tests direct coverage and checks every detour waypoint and length.
   * @evidence contracts/development/testing.md#independent-expectations Expanded wall edges are exactly one metre from their authored coordinates. The short detour has two diagonal legs with components 1 and 5 and a four-metre middle leg.
   */
  test("walk an alternating passage between two walls that meet opposite boundaries", (): void => {
    const mesh = AutoMovieEngineNavigationMesh.prepare({
      area: {
        outer: AutoMovieEngineSpace.footprintRing(rectangle(0, 0, 20, 10)),
        holes: [],
      },
      radius: 1,
      height: 2,
      obstacles: [
        { footprint: rectangle(4, 0, 6, 6) },
        { footprint: rectangle(12, 4, 14, 10) },
      ],
    });
    if (!mesh.success) throw new Error(mesh.errors[0]?.reason);
    assert.ok(mesh.value !== null);
    const paths: readonly (readonly IAutoMovieVector3[])[] = [
      [
        point(2, 2),
        point(3, 7),
        point(7, 7),
        point(11, 3),
        point(15, 3),
        point(18, 8),
      ],
      [point(7, 8), point(11, 3), point(15, 3), point(15, 8)],
      [point(11, 8), point(11, 3), point(15, 3), point(18, 8)],
    ];
    for (const path of paths) checkRoutes(mesh.value, path);
    const seam: readonly IAutoMovieVector3[] = [point(11, 8), point(11, 2)];
    assert.ok(mesh.value.clear(seam[0]!, seam[1]!), "same portal plane is direct");
    checkRoutes(mesh.value, seam);

    const wallCount: number = 64;
    const longMesh = AutoMovieEngineNavigationMesh.prepare({
      area: {
        outer: AutoMovieEngineSpace.footprintRing(
          rectangle(0, 0, wallCount * 8 + 6, 10),
        ),
        holes: [],
      },
      radius: 1,
      height: 2,
      obstacles: Array.from({ length: wallCount }, (_, index) => {
        const x: number = 4 + index * 8;
        return {
          footprint:
            index % 2 === 0
              ? rectangle(x, 0, x + 2, 6)
              : rectangle(x, 4, x + 2, 10),
        };
      }),
    });
    if (!longMesh.success) throw new Error(longMesh.errors[0]?.reason);
    assert.ok(longMesh.value !== null);
    const x: number = 4 + 42 * 8;
    const detour: readonly IAutoMovieVector3[] = [
      point(x - 2, 2),
      point(x - 1, 7),
      point(x + 3, 7),
      point(x + 4, 2),
    ];
    assert.ok(!longMesh.value.clear(detour[0]!, detour[3]!), "wall blocks the local segment");
    checkRoutes(longMesh.value, detour, 2 * Math.hypot(1, 5) + 4);
  });
});
