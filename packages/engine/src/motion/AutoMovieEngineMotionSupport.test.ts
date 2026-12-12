import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import {
  AutoMovieEngineMotionSupport,
  AutoMovieEngineQuaternion,
} from "../index";
import {
  type IAutoMovieLinkBody,
  type IAutoMovieMotionSupport,
  type IAutoMovieTransform,
  type IAutoMovieVector3,
} from "@automovie/interface";

describe("AutoMovieEngineMotionSupport", (): void => {
  /** A link body whose shapes do not participate in the mass calculation. */
  function body<Link extends string>(
    link: Link,
    mass: number,
    centre: IAutoMovieVector3 | null,
  ): IAutoMovieLinkBody<Link> {
    return { link, body: { mass, centerOfMass: centre }, shapes: [], parts: [] };
  }

  /** Unwrap a successful support result. */
  function value<Value>(
    result: IAutoMovieMotionSupport.IResult<Value>,
  ): Value {
    if (!result.success) throw new Error(result.errors[0]!.reason);
    return result.value;
  }

  /**
   * Read world mass centres and the signed margin of static support.
   *
   * Scenarios:
   *
   * 1. Two link masses transform from scaled link centres to world points.
   *    A massless link never queries its frame. The total is the weighted mean.
   * 2. A positive mass with an absent centre refuses before any frame read.
   *    Zero total mass refuses a combined centre.
   * 3. A square keeps its extreme contacts and their heights. Its signed
   *    margins cover the centre, edge, exterior and corner, including a large
   *    translation and a reversed vertex order.
   * 4. Three planted contacts give the distance to the triangle's nearest edge.
   *    A segment and point have no interior. Empty support gives −Infinity.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the world mass placement, refusals, convex support and signed metre outcomes.
   * @evidence contracts/development/testing.md#behavioral-verification Calls four prepared public readers on literal link frames, contact points and mass centres.
   * @evidence contracts/development/testing.md#independent-expectations A quarter turn and weighted mean give the mass centres. Projection to the square and triangle edges and segment endpoints gives the signed distances.
   */
  test("measures mass centres, support polygons and signed margins", (): void => {
    const centre = AutoMovieEngineMotionSupport.prepareCentre();
    const masses = AutoMovieEngineMotionSupport.prepareMasses([
      body("trunk", 6, { x: 0, y: 0, z: 0.5 }),
      body("drawn", 0, null),
      body("neck", 2, { x: 0, y: 0.5, z: 0 }),
    ]);
    const trunk: IAutoMovieTransform = {
      translation: { x: 1, y: 1, z: 0 },
      rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
      scale: { x: 1, y: 1, z: 2 },
    };
    const neck: IAutoMovieTransform = {
      translation: { x: 0, y: 1, z: 2 },
      rotation: AutoMovieEngineQuaternion.identity(),
      scale: { x: 1, y: 2, z: 1 },
    };
    for (const height of [1, 2, 1]) {
      const points: IAutoMovieMotionSupport.IMass[] = value(
        masses((link): IAutoMovieTransform => {
          if (link === "drawn") throw new Error("massless link requested");
          return link === "neck"
            ? neck
            : { ...trunk, translation: { ...trunk.translation, y: height } };
        }),
      );
      const total: IAutoMovieMotionSupport.IMass = value(centre(points));
      assert.ok(
        points.length === 2 &&
          points[0]!.mass === 6 &&
          vclose(points[0]!.centre, { x: 2, y: height, z: 0 }, 1e-12) &&
          points[1]!.mass === 2 &&
          vclose(points[1]!.centre, { x: 0, y: 2, z: 2 }, 1e-12) &&
          total.mass === 8 &&
          vclose(
            total.centre,
            { x: 1.5, y: (6 * height + 4) / 8, z: 0.5 },
            1e-12,
          ),
        `place the two mass centres with the trunk at y = ${height}`,
      );
    }
    const refused = AutoMovieEngineMotionSupport.prepareMasses([
      body("trunk", 6, { x: 0, y: 0, z: 0 }),
      body("neck", 2, null),
      body("tail", 1, null),
    ]);
    const rejected = refused((): never => { throw new Error("a refused body requested a frame"); });
    if (rejected.success) assert.fail("both positive masses lack a centre");
    assert.deepEqual(
      rejected.errors.map(({ domain, path, reason }) => [domain, path, reason]),
      [
        ["constraint", "$input[1].body.centerOfMass", "the body of link neck declares no centre of mass"],
        ["constraint", "$input[2].body.centerOfMass", "the body of link tail declares no centre of mass"],
      ],
      "every positive mass without a centre refuses before placing any link",
    );
    const empty = centre([]);
    if (empty.success) assert.fail("zero mass has no centre");
    assert.deepEqual(empty.errors.map(({ kind, path, value, reason }) => [kind, path, value, reason]),
      [["range", "$input", 0, "no mass carries the centre"]]);

    const polygon = AutoMovieEngineMotionSupport.preparePolygon();
    const corners: IAutoMovieVector3[] = [
      { x: -1, y: 0, z: -1 },
      { x: 1, y: 0.1, z: -1 },
      { x: 1, y: 0.2, z: 1 },
      { x: -1, y: 0.3, z: 1 },
    ];
    const square: IAutoMovieVector3[] = polygon([
      corners[2]!,
      { x: 0, y: 0.5, z: 0 },
      corners[0]!,
      corners[3]!,
      corners[1]!,
    ]);
    assert.ok(
      square.length === 4 &&
        square.every((point, i): boolean => vclose(point, corners[i]!, 1e-15)),
      "the square keeps the extreme contacts in counter-clockwise XZ order",
    );
    const margin = AutoMovieEngineMotionSupport.prepareMargin(square);
    for (const [x, z, expected] of [
      [0, 0, 1],
      [0.5, 0, 0.5],
      [1, 0.25, 0],
      [2, 0, -1],
      [2, 2, -Math.SQRT2],
    ])
      assert.ok(
        nclose(margin({ x: x!, y: 7, z: z! }), expected!, 1e-15),
        `square margin at (${x}, ${z})`,
      );
    const shift: number = 2 ** 30;
    const distant = AutoMovieEngineMotionSupport.prepareMargin(
      square.map(({ x, y, z }) => ({ x: x + shift, y, z: z + shift })).reverse(),
    );
    assert.ok(
      nclose(distant({ x: shift, y: 1, z: shift }), 1, 1e-15),
      "the reversed square still has one metre inside at large world coordinates",
    );

    const prepareMargin = AutoMovieEngineMotionSupport.prepareMargin;
    const triangle = prepareMargin(
      polygon([corners[0]!, corners[1]!, corners[2]!]),
    );
    const segment = prepareMargin(polygon([corners[0]!, corners[1]!]));
    const point = prepareMargin(polygon([corners[0]!]));
    const centreProbe: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    assert.ok(
      nclose(triangle({ x: 0.5, y: 1, z: 0 }), 0.5 / Math.SQRT2, 1e-15) &&
        nclose(segment(centreProbe), -1, 1e-15) &&
        nclose(segment({ x: 2, y: 1, z: -1 }), -1, 1e-15) &&
        nclose(segment({ x: 0, y: 1, z: -1 }), 0, 1e-15) &&
        nclose(point(centreProbe), -Math.SQRT2, 1e-15) &&
        prepareMargin([])(centreProbe) === -Infinity,
      "triangle, segment, point and empty support",
    );
  });
});
