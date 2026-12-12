import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEdgeRescue,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanEdgeRescueRescue } from "../motion-vocabulary/choreography/HumanEdgeRescue";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { planEdgeRescue } from "./planEdgeRescue";
import { prepareEdgeRescueScene } from "./prepareEdgeRescueScene";
import type { IEdgeRescueTimeline } from "./IEdgeRescueTimeline";
import { edgeRescueTimeline } from "./edgeRescueTimeline";

const geometry: Omit<IEdgeRescueTimeline, "holds"> = {
  lip: { x: 2, y: 3, z: 5 },
  reach: 0.5,
  out: { x: 0, y: 0, z: 1 },
  along: { x: 1, y: 0, z: 0 },
  hold: 1.2,
  grip: { x: 2, y: 2.35, z: 5.5 },
};

test("places the caught grip on the free-fall and haul clock", () => {
  const scene = edgeRescueTimeline({ ...geometry, holds: true });
  const catchAt: number = 1.2 + Math.sqrt((2 * 0.65) / 9.80665);
  near(scene.release, 1.2);
  near(scene.caught, catchAt);
  near(scene.haul, catchAt + 0.3);
  near(scene.kneel, catchAt + 2.3);
  near(scene.end, catchAt + 3.5);

  samePoint(scene.gripAt(scene.caught), { x: 2, y: 2.35, z: 5.5 });
  // Rise and retreat each span one metre, so the middle of the haul reaches their join.
  samePoint(scene.gripAt(scene.haul + 1), { x: 2, y: 3.35, z: 5.5 });
  samePoint(scene.gripAt(scene.end + 0.5), { x: 2, y: 3.35, z: 4.5 });
});

test("ends a missed catch at the otherwise shared arrest boundary", () => {
  const missed = edgeRescueTimeline({ ...geometry, holds: false });
  const caught = edgeRescueTimeline({ ...geometry, holds: true });
  assert.equal(missed.caught, caught.caught);
  assert.equal(missed.end, caught.haul);
  assert.equal(missed.holds, false);
});

test("casts reciprocal partners for the same authored rescue", () => {
  const scene = { ledge: "ledge", edge: "lip", outcome: "missed" } as const;
  const cast = { rescuer: "lead", faller: "guest" };
  assert.deepEqual(humanEdgeRescueRescue.roles, ["rescuer", "faller"]);
  for (const [role, partner] of [["rescuer", "guest"], ["faller", "lead"]] as const)
    assert.deepEqual(humanEdgeRescueRescue.act(role, scene, cast), {
      name: "edgeRescue",
      params: { ...scene, role, partner },
    });
});

test("reports an absent lip on the acting role at its film offset", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const params: IAutoMovieMotionHumanEdgeRescue.IParams = {
    ledge: "wall", edge: "lip", role: "rescuer", partner: "guest",
  };
  const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanEdgeRescue.IParams> = motionActionContext(body, params, {
    subject: "lead",
    offset: 2.5,
    props: [{
      subject: "wall",
      points: {},
      frame: { position: geometry.lip, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    }],
  });
  const result: ReturnType<typeof prepareEdgeRescueScene> =
    prepareEdgeRescueScene(context, params, body, body);
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0]!.kind, "reach");
  assert.equal(result.errors[0]!.axis, "edge");
  assert.equal(result.errors[0]!.value, "lip");
  assert.deepEqual(result.errors[0]!.location, { subject: "lead", filmTime: 2.5 });
});

test("returns the same short hold refusal for each rescue role before publishing a plan", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const entry: IAutoMovieMotionHumanPosture = motionActionContext(body, {}).entry.posture;
  for (const role of humanEdgeRescueRescue.roles) {
    const partner: string = role === "rescuer" ? "faller" : "rescuer";
    const params: IAutoMovieMotionHumanEdgeRescue.IParams = {
      ledge: "wall", edge: "lip", role, partner, hold: 0.1,
    };
    const result: ReturnType<typeof planEdgeRescue> = planEdgeRescue(motionActionContext(body, params, {
      subject: role,
      offset: 3,
      partners: [{
        subject: partner,
        body,
        plan: { end: 5, events: [], contacts: [], posture: (): IAutoMovieMotionHumanPosture => entry },
      }],
      props: [{
        subject: "wall",
        points: {},
        frame: { position: geometry.lip, rotation: { x: 0, y: 0, z: 0, w: 1 } },
        affordances: [{
          id: "lip",
          kind: "ledge",
          extent: null,
          frame: {
            translation: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
        }],
      }],
    }));
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.equal(result.errors.length, 1);
    assert.equal(result.errors[0]!.axis, "hold");
    assert.equal(result.errors[0]!.value, 0.1);
    assert.deepEqual(result.errors[0]!.location, { subject: role, filmTime: 3 });
  }
});

function samePoint(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  near(actual.x, expected.x);
  near(actual.y, expected.y);
  near(actual.z, expected.z);
}

function near(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} differs from ${expected}`);
}
