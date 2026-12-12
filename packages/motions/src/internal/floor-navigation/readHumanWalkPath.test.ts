import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineNavigationMesh } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieMotionHumanVerdictInspection } from "../../audit/AutoMovieMotionHumanVerdictInspection";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanLocomotion } from "../../locomotion/AutoMovieMotionHumanLocomotion";
import { AutoMovieMotionHumanPerformance } from "../../perform/AutoMovieMotionHumanPerformance";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { readHumanWalkPath } from "./readHumanWalkPath";

function flatFloor(): AutoMovieEngineNavigationMesh.IProps {
  const points: readonly IAutoMovieVector3[] = [
    { x: 0, y: 0, z: 0 },
    { x: 10, y: 0, z: 0 },
    { x: 10, y: 0, z: 10 },
    { x: 0, y: 0, z: 10 },
  ];
  return {
    area: {
      outer: {
        points,
        plan: points.map((p: IAutoMovieVector3) => ({ x: p.x, y: p.z })),
        doubleArea: 200,
      },
      holes: [],
    },
    radius: 0.3,
    height: 1.7,
  };
}

function flatFloorMesh(): AutoMovieEngineNavigationMesh.IPrepared {
  const result = AutoMovieEngineNavigationMesh.prepare(flatFloor());
  if (!result.success || result.value === null) throw new Error("expected valid flat floor mesh");
  return result.value;
}

describe("readHumanWalkPath", () => {
  test("omits the starting waypoint and returns the remaining continuous floor waypoints", () => {
    const mesh: AutoMovieEngineNavigationMesh.IProps = JSON.parse(JSON.stringify(flatFloor()));
    const from: IAutoMovieVector3 = { x: 1, y: 0, z: 1 };
    const to: IAutoMovieVector3 = { x: 7, y: 0, z: 8 };
    const path = readHumanWalkPath({ mesh, from, to });
    assert.ok(path.success && path.value.type === "complete");
    assert.deepEqual(path.value.route.origin, from);
    assert.ok(vclose(path.value.route.waypoints.at(-1)!, to, 1e-6));
  });

  test("keeps a real route prefix when the requested destination is off the mesh", () => {
    const mesh = flatFloorMesh();
    const from: IAutoMovieVector3 = { x: 2, y: 0, z: 2 };
    const stationary = readHumanWalkPath({ mesh, from, to: from });
    assert.ok(!stationary.success && stationary.value?.type === "unavailable");
    assert.deepEqual(stationary.errors.map(({ path }) => path), ["$input.path"]);
    const to = { x: 50, y: 0, z: 2 };
    const attempted = readHumanWalkPath({ mesh, from, to });
    assert.ok(!attempted.success && attempted.value?.type === "partial");
    assert.deepEqual(attempted.errors[0]?.location?.point, to);
    const waypoints = [attempted.value.route.origin, ...attempted.value.route.waypoints];
    for (let index = 1; index < waypoints.length; ++index)
      assert.equal(mesh.clear(waypoints[index - 1]!, waypoints[index]!), true);
    assert.ok(waypoints.at(-1)!.x > from.x && waypoints.at(-1)!.x < 10);
  });

  test("the public navigation template walks, settles and publishes every failed destination witness", async () => {
    const body = await humanFixtureBody("m-average");
    const subject = "walker";
    const mesh = flatFloorMesh();
    const from: IAutoMovieVector3 = { x: 2, y: 0, z: 2 };
    const to: IAutoMovieVector3 = { x: 50, y: 0, z: 2 };
    const attempt = mesh.route(from, to);
    assert.ok(!attempt.success && attempt.value?.type === "partial");
    const second = { x: 48, y: 0, z: 2 };
    const diagnosticMesh: Pick<AutoMovieEngineNavigationMesh.IPrepared, "route"> = {
      route: () => ({
        ...attempt,
        errors: [...attempt.errors, {
          domain: "route",
          kind: "unreachable",
          severity: "error",
          path: "$input.to",
          end: "to",
          expected: "a walkable approach",
          reason: "The adjacent staged destination is beyond the same floor boundary.",
          value: second,
          fix: "Move the staged destination onto the floor.",
          location: { point: second },
        }],
      }),
    };
    const composition = AutoMovieMotionHumanChain.subject(subject).play({
      name: "navigate",
      template: AutoMovieMotionHumanLocomotion.navigate,
      params: { mesh: diagnosticMesh, from, to, wait: 0.4, seconds: 12, hold: 1 },
    }).node;
    const take = AutoMovieMotionHumanPerformance.prepare({
      seed: "partial walk to a floor boundary",
      performers: [{
        subject, body, at: from, yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }],
      composition,
    });
    assert.ok(!take.success);
    assert.deepEqual(take.errors.map(({ axis, location }) =>
      [axis, location?.filmTime, location?.point]), [
      ["to", 0.4, to],
      ["to", 0.4, second],
    ]);
    const segment = take.value.segments(subject)[0]!;
    assert.ok(segment.motion.events.some(({ name }) => name === "routeLimit"));
    assert.ok(segment.motion.events.every(({ name }) => name !== "arrive"));
    const performed = take.value.pose(subject);
    const arrived = performed(12.4).root!.translation;
    assert.ok(arrived.x > from.x + 2 && arrived.x < 10);
    assert.ok(vclose(performed(13.1).root!.translation, arrived, 1e-6));
    const findings = AutoMovieMotionHumanVerdictInspection.readPreparedMotion({
      performance: take.value, start: 0.15, end: 0.5,
    });
    assert.deepEqual(findings.map(({ location }) => [location?.filmTime, location?.point]), [
      [0.25, to],
      [0.25, second],
    ]);
    assert.deepEqual(AutoMovieMotionHumanVerdictInspection.readPreparedMotion({
      performance: take.value, start: 0.5,
    }), []);
  });

  test("walks a shorter on-mesh approach when the authored clock cannot reach the safe route limit", async () => {
    const body = await humanFixtureBody("m-average");
    const subject = "walker";
    const from = { x: 2, y: 0, z: 2 };
    const to = { x: 50, y: 0, z: 2 };
    const seconds = 2.25;
    const take = AutoMovieMotionHumanPerformance.prepare({
      seed: "short route attempt",
      performers: [{ subject, body, at: from, yaw: 90, proficiency: { type: "level", level: "trained" } }],
      composition: AutoMovieMotionHumanChain.subject(subject).play({
        name: "navigate", template: AutoMovieMotionHumanLocomotion.navigate,
        params: { mesh: flatFloor(), from, to, seconds, hold: 0.5 },
      }).node,
    });
    if (take.success) assert.fail("the destination is outside the floor and the safe route exceeds the window");
    assert.deepEqual(take.errors.map(({ axis }) => axis), ["to", "seconds"]);
    const motion = take.value.segments(subject)[0]!.motion;
    assert.ok(motion.events.some(({ name, time }) => name === "routeLimit" && time <= seconds));
    const pose = take.value.pose(subject);
    const limit = pose(seconds).root!.translation;
    assert.ok(limit.x > from.x + 0.3 && limit.x < 9);
    assert.ok(vclose(pose(seconds + 0.4).root!.translation, limit, 1e-6));
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Stage a public navigated action whose two authored endpoints both miss the fixed mesh.
   * @evidence contracts/development/testing.md#independent-expectations The mesh runs from zero to ten metres. Neither a negative start nor a fifty-metre destination belongs to it; both findings survive and the original standing performer supplies playback.
   */
  test("performance reports both rejected endpoints and keeps the standing entry", async () => {
    const body = await humanFixtureBody("m-average");
    const subject: string = "walker";
    const mesh = flatFloorMesh();
    const composition = AutoMovieMotionHumanChain.subject(subject).play({
      name: "navigate", template: AutoMovieMotionHumanLocomotion.navigate,
      params: { mesh, from: { x: -2, y: 0, z: 2 }, to: { x: 50, y: 0, z: 50 }, seconds: 2 },
    }).node;
    const take = AutoMovieMotionHumanPerformance.prepare({
      seed: "both invalid route endpoints",
      performers: [{
        subject, body, at: { x: 2, y: 0, z: 2 }, yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }],
      composition,
    });
    if (take.success) assert.fail("neither endpoint is walkable");
    assert.deepEqual(take.errors.map(({ kind, axis, performer }) => [kind, axis, performer]), [
      ["reach", "from", subject],
      ["reach", "to", subject],
    ]);
    const read = take.value.pose(subject);
    assert.ok(Object.values(read(0).root!.translation).every(Number.isFinite));
    assert.deepEqual(read(2), read(0));
  });
});
