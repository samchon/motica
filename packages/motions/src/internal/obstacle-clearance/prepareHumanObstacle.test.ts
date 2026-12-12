import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieQuaternion,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanObstacle } from "./prepareHumanObstacle";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
const SCALE: IAutoMovieVector3 = { x: 1, y: 1, z: 1 };

function kerbContext(
  affordances: readonly IAutoMovieAffordance[],
  yaw: number = 0,
): Parameters<typeof prepareHumanObstacle>[0] {
  const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(yaw);
  return {
    offset: 2,
    prop(subject: string): IAutoMovieMotionHumanPropReader {
      assert.equal(subject, "kerb");
      return {
        prop: {
          subject: "kerb",
          frame: { position: { x: 1, y: 0.1, z: 3 }, rotation },
          points: {},
          affordances: [...affordances],
        },
        frame(t: number) {
          assert.equal(t, 2);
          return { position: { x: 1, y: 0.1, z: 3 }, rotation };
        },
      };
    },
  };
}

describe("prepareHumanObstacle", () => {
  test("measures height and depth from edge/top affordances and picks the near side facing the performer", () => {
    const read: NonNullable<ReturnType<typeof prepareHumanObstacle>["value"]> = requireMotionValue(prepareHumanObstacle(
      kerbContext([
        {
          id: "edge",
          kind: "surface",
          frame: { translation: { x: 0, y: 0.2, z: 0.15 }, rotation: IDENTITY, scale: SCALE },
          extent: null,
        },
        {
          id: "top",
          kind: "surface",
          frame: { translation: { x: 0, y: 0.2, z: 0 }, rotation: IDENTITY, scale: SCALE },
          extent: null,
          depth: 0.3,
        },
      ]),
      "kerb",
    ));

    // Default / approaching from +Z front (z = 4) sees near edge z = 3.15; approaching from behind (z = 2) sees far edge 3.15 - 0.3 = 2.85.
    const front: ReturnType<typeof read> = read({ x: 1, y: 0.1, z: 4 });
    assert.ok(nclose(front.height, 0.2, 1e-12));
    assert.ok(nclose(front.depth, 0.3, 1e-12));
    assert.ok(vclose(front.at, { x: 1, y: 0.1, z: 3.15 }, 1e-12));

    const rear: ReturnType<typeof read> = read({ x: 1, y: 0.1, z: 2 });
    assert.ok(vclose(rear.at, { x: 1, y: 0.1, z: 2.85 }, 1e-12));
  });

  test("refuses props missing edge/top, missing depth, or having non-positive height/depth", () => {
    function check(result: ReturnType<typeof prepareHumanObstacle>): void {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
      assert.equal(result.value, null);
      assert.equal(finding.kind, "affordance");
      assert.equal(finding.axis, "obstacle");
      assert.equal(finding.value, "kerb");
      assert.equal(finding.location?.filmTime, 2);
    }
    check(prepareHumanObstacle(kerbContext([]), "kerb"));
    check(prepareHumanObstacle(
      kerbContext([
        {
          id: "edge",
          kind: "surface",
          frame: { translation: { x: 0, y: 0.2, z: 0 }, rotation: IDENTITY, scale: SCALE },
          extent: null,
        },
      ]),
      "kerb",
    ));
    check(prepareHumanObstacle(
      kerbContext([
        {
          id: "top",
          kind: "surface",
          frame: { translation: { x: 0, y: 0, z: 0 }, rotation: IDENTITY, scale: SCALE },
          extent: null,
        },
        {
          id: "bar",
          kind: "bar",
          frame: { translation: { x: 0, y: 0, z: 0 }, rotation: IDENTITY, scale: SCALE },
          extent: null,
          aperture: 0.1,
        },
      ]),
      "kerb",
    ));
  });
});
