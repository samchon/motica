import assert from "node:assert/strict";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { describe, test } from "vitest";
import { qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineArchitecture,
  AutoMovieEngineBuiltEnvironment,
  AutoMovieEngineBuiltEnvironmentWorkflow,
  AutoMovieEngineQuaternion,
  AutoMovieEngineSequence,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltOpening,
  IAutoMovieClip,
  IAutoMovieEnvironment,
  IAutoMovieEnvironmentModule,
  IAutoMovieMovablePanel,
  IAutoMovieOpeningPanelPlacement,
  IAutoMovieOpeningSweep,
  IAutoMovieQuaternion,
  IAutoMovieStageSetPiece,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import { createEnvironment } from "../environment-assembly/createEnvironment";
import { buildingFrame } from "./buildingFrame";
import { createBuilding } from "./createBuilding";

const FACADE: AutoMovieArchetypeEnvironment.IBuildingProps = {
  type: "exterior",
  footprint: { type: "rectangle", value: { x: 0, z: 0, width: 6, depth: 4 } },
  height: 7,
};

function context(frame: IAutoMovieTransform): IAutoMovieEnvironmentModule.IContext {
  return {
    id: "house",
    seed: undefined,
    frame,
    anchor: (name: string) => {
      throw new Error(`no anchor ${name}`);
    },
  };
}

function about(axis: [number, number, number], degrees: number): IAutoMovieTransform["rotation"] {
  return AutoMovieEngineQuaternion.prepareAxisAngle(AutoMovieEngineVector3.create(...axis))(degrees);
}

test("admits an upright yawed unit-scale placement", (): void => {
  const contribution = requireArchetypeFixture(createBuilding(FACADE)(context(buildingFrame({ x: 1, y: 0, z: 2 }, about([0, 1, 0], 135)))));
  assert.equal(contribution.builtEnvironments?.[0]?.id, "house");
});

test("refuses a tilted or scaled placement", (): void => {
  const module = createBuilding(FACADE);
  const tilted = module(context(buildingFrame({ x: 0, y: 0, z: 0 }, about([1, 0, 0], 5))));
  assert.ok(!tilted.success && tilted.value === null);
  assert.match(tilted.errors[0]!.reason, /^building "house" requires an upright unit-scale placement$/);
  const scaled = module(context({ ...buildingFrame({ x: 0, y: 0, z: 0 }), scale: { x: 1, y: 2, z: 1 } }));
  assert.ok(!scaled.success && scaled.value === null);
  assert.match(scaled.errors[0]!.reason, /requires an upright unit-scale placement/);
});

test("refuses an invalid plan when the module is created, before placement", (): void => {
  const result = createBuilding({ type: "levels", levels: [] })(context(buildingFrame({ x: 0, y: 0, z: 0 })));
  assert.ok(!result.success && result.value === null);
  assert.match(result.errors[0]!.reason, /^building\.levels is empty$/);
});

test("plans once and places the same plan at each placement", (): void => {
  const module = createBuilding(FACADE);
  const here = requireArchetypeFixture(module(context(buildingFrame({ x: 0, y: 0, z: 0 }))));
  const there = requireArchetypeFixture(module(context(buildingFrame({ x: 5, y: 0, z: 0 }))));
  assert.deepEqual(here.models, there.models);
});

describe("createBuilding door operations", (): void => {
  // Both hinge sides through one partition and both out to the yard, each with its own swing and window.
  const swings: Readonly<Record<string, number>> = { a: 90, b: 80, c: 60, d: 45 };
  const environment: IAutoMovieEnvironment = requireArchetypeFixture(createEnvironment({
    id: "doors",
    items: {
      house: {
        use: createBuilding({
          type: "levels",
          levels: [
            {
              id: "ground",
              rooms: {
                west: { type: "rectangle", value: { x: 0, z: 0, width: 4, depth: 4 } },
                east: { type: "rectangle", value: { x: 4, z: 0, width: 4, depth: 4 } },
              },
              openings: [
                { id: "a", kind: "door", between: { from: "west", to: "east" }, offset: -1, door: { hinge: "right" }, swing: { from: 0, to: 1, degrees: swings.a! } },
                { id: "b", kind: "door", between: { from: "east", to: "west" }, offset: -1, door: { hinge: "left" }, swing: { from: 0.5, to: 1.5, degrees: swings.b! } },
                { id: "c", kind: "door", between: { from: "west", to: null }, edge: { from: { x: 0, z: 0 }, to: { x: 4, z: 0 } }, door: { hinge: "left" }, swing: { from: 0, to: 2, degrees: swings.c! } },
                { id: "d", kind: "door", between: { from: "east", to: null }, edge: { from: { x: 4, z: 0 }, to: { x: 8, z: 0 } }, door: { hinge: "right" }, swing: { from: 1, to: 2, degrees: swings.d! } },
              ],
            },
          ],
        }),
      },
    },
  }));
  const building: IAutoMovieBuiltEnvironment = environment.builtEnvironments[0]!;
  const doors: IAutoMovieBuiltOpening[] = building.openings.filter((opening) => opening.kind === "door");

  test("states each door's leaf as one closed revolute panel opening by its authored swing", (): void => {
    assert.ok(AutoMovieEngineArchitecture.validateBuiltEnvironment({ environment: building }).success);
    assert.equal(doors.length, 4);
    for (const opening of doors) {
      const operation = opening.operation;
      assert.ok(operation !== undefined && operation.panels.length === 1, opening.id);
      const panel: IAutoMovieMovablePanel = operation.panels[0]!;
      assert.equal(panel.id, "leaf");
      assert.equal(panel.element, opening.fill);
      assert.ok(panel.motion.kind === "revolute" && panel.motion.min === 0 && panel.motion.max > 0, opening.id);
      assert.equal(operation.state, "closed");
      assert.deepEqual(operation.states.map(({ id }) => id), ["closed", "open"]);
      assert.equal(operation.states[0]!.panels[0]!.value, 0);
      assert.ok(Math.abs(operation.states[1]!.panels[0]!.value - (swings[opening.id.split("/")[1]!]! * Math.PI) / 180) <= 1e-12, opening.id);
    }
  });

  test("keeps each leaf inside its swept envelope through its swing clip and opens it to the clip's end", (): void => {
    for (const opening of doors) {
      const node: string = `${building.id}/${opening.fill!}`;
      const panel: IAutoMovieMovablePanel = opening.operation!.panels[0]!;
      const piece: IAutoMovieStageSetPiece = environment.stage.set.find((entry) => entry.node === node)!;
      const clip: IAutoMovieClip = environment.runtime.objectMotions.find((entry) => entry.id === `${node}/swing`)!;
      const sample = AutoMovieEngineSequence.prepareSampleClip(clip);
      const [start, end] = clip.tracks[0]!.times as [number, number];
      const sweep: IAutoMovieOpeningSweep = AutoMovieEngineBuiltEnvironment.openingSweepEnvelope(building, opening.id)[0]!;
      const turns: IAutoMovieQuaternion[] = [0, 0.25, 0.5, 0.75, 1].map((fraction: number): IAutoMovieQuaternion => {
        const [x, y, z, w] = sample.sample(start + fraction * (end - start))[0]!.value;
        return { x: x!, y: y!, z: z!, w: w! };
      });
      for (const turn of turns)
        for (const corner of [
          { x: 0, y: 0, z: 0 },
          { x: panel.width, y: 0, z: 0 },
          { x: panel.width, y: panel.height, z: 0 },
          { x: 0, y: panel.height, z: 0 },
        ]) {
          const point: IAutoMovieVector3 = AutoMovieEngineVector3.add(piece.position, AutoMovieEngineQuaternion.rotateVector(turn, corner));
          for (const axis of ["x", "y", "z"] as const)
            assert.ok(sweep.min[axis] - 1e-9 <= point[axis] && point[axis] <= sweep.max[axis] + 1e-9, `${opening.id} ${axis}`);
        }
      const open: IAutoMovieOpeningPanelPlacement = AutoMovieEngineBuiltEnvironment.openingPanelPlacements(building, opening.id, "open")[0]!;
      assert.ok(qclose(open.rotation, turns[4]!, 1e-9) && vclose(open.position, piece.position, 1e-9), opening.id);
    }
  });

  test("lowers each closed leaf where the same record without operations stages it", (): void => {
    const bare: IAutoMovieBuiltEnvironment = { ...building, openings: building.openings.map(({ operation: _, ...rest }) => rest) };
    const lowered = requireArchetypeFixture(AutoMovieEngineBuiltEnvironmentWorkflow.lowerBuiltEnvironment(building)).set!;
    const reference = requireArchetypeFixture(AutoMovieEngineBuiltEnvironmentWorkflow.lowerBuiltEnvironment(bare)).set!;
    for (const opening of doors) {
      const node: string = `${building.id}/${opening.fill!}`;
      const staged: IAutoMovieStageSetPiece = lowered.find((entry) => entry.node === node)!;
      const expected: IAutoMovieStageSetPiece = reference.find((entry) => entry.node === node)!;
      assert.ok(vclose(staged.position, expected.position, 1e-12) && qclose(staged.rotation!, expected.rotation!, 1e-12), opening.id);
    }
  });
});
