import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieEnvironmentModule, IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeElevator } from "../../architecture/AutoMovieArchetypeElevator";
import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import { buildLiftEnvironment } from "./buildLiftEnvironment";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const CAR = requireArchetypeFixture(AutoMovieArchetypeElevator.create(undefined, 7));
/** A shaft at (10, 2, 5) turned a quarter about +Y, so local (x, z) lies at world (z, -x). */
const FRAME: IAutoMovieTransform = {
  translation: { x: 10, y: 2, z: 5 },
  rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
  scale: { x: 1, y: 1, z: 1 },
};
const CONTEXT: IAutoMovieEnvironmentModule.IContext = {
  id: "atrium/lift",
  seed: undefined,
  frame: FRAME,
  anchor: (id: string) => {
    throw new Error(`no anchor ${id}`);
  },
};
const STOPS = [
  { id: "lobby", height: 0 },
  { id: "mezzanine", height: 4 },
  { id: "roof", height: 9 },
];
const FIRST: AutoMovieArchetypeEnvironment.ILiftKey = { seconds: 0, stop: "lobby", doors: "open" };
const [GAP, DEPTH] = [0.05, 1.5];
const build = (gap: number = GAP) => buildLiftEnvironment({ context: CONTEXT, car: CAR, gap, landingDepth: DEPTH, stops: STOPS, first: FIRST });

/** The car's box part extents, read from its own geometry. */
function box(id: string): { width: number; height: number; depth: number } {
  const part = CAR.parts.find((candidate) => candidate.id === id);
  assert.ok(part?.geometry.type === "primitive" && part.geometry.shape.type === "box", id);
  return part.geometry.shape;
}
function measure(affordance: "entrance" | "floor", key: "width" | "height" | "depth"): number {
  const value = CAR.affordance(affordance)[key];
  assert.ok(typeof value === "number", `${affordance}.${key}`);
  return value;
}
const close = (a: number, b: number, what: string): void => assert.ok(Math.abs(a - b) <= 1e-12, `${what}: ${a} is not ${b}`);

test("refuses a sill gap no wider than the cab leaf, and admits one just wider", (): void => {
  const leaf: number = box("leftDoor-leaf").depth;
  const refused = build(leaf);
  assert.ok(!refused.success);
  assert.equal(refused.value, null);
  assert.equal(refused.errors[0]?.reason, `Lift atrium/lift gap must exceed the cab leaf thickness of ${leaf} metres.`);
  assert.ok(build(leaf + 1e-9).success);
});

test("sizes the shaft from the cab's floor, aperture, wall and the gap, and cuts one door row per stop", (): void => {
  const { environment } = requireArchetypeFixture(build());
  const wall: number = box("side-left").width;
  const aperture: number = measure("entrance", "width");
  const door: number = measure("entrance", "height");
  const shaftWidth: number = 2 * (Math.max(measure("floor", "width") / 2 + wall, aperture) + GAP + wall);
  const [front] = environment.boundaries;
  assert.ok(front?.face);
  const xs = front.face.outline.map(({ x }) => x);
  close(Math.max(...xs) - Math.min(...xs), shaftWidth, "shaft width");
  const bottom: number = 0 - wall;
  for (const [k, { id, height }] of STOPS.entries()) {
    const opening = environment.openings[k];
    assert.equal(opening?.id, `stops/${id}/opening`);
    assert.ok(opening?.profile);
    const ys = opening.profile.outline.map(({ y }) => y);
    close(Math.min(...ys), height - bottom, `${id} sill row`);
    close(Math.max(...ys) - Math.min(...ys), door, `${id} door height`);
    assert.equal(opening?.operation?.state, id === "lobby" ? "open" : "closed", id);
  }
});

test("runs one prismatic carriage over the full rise and seats middle landings at their fraction of it", (): void => {
  const [connector] = requireArchetypeFixture(build()).environment.connectors;
  assert.ok(connector?.operation);
  assert.deepEqual(connector.landings, [{ space: "stops/mezzanine", at: 4 / 9 }]);
  const [carriage] = connector.operation.carriages;
  assert.ok(carriage?.motion.kind === "prismatic");
  assert.equal(carriage.motion.max, 9);
  assert.deepEqual(
    connector.operation.states.map(({ id, carriages }) => [id, carriages[0]?.value]),
    [["lobby", 0], ["mezzanine", 4], ["roof", 9]],
  );
  assert.equal(connector.operation.state, "lobby");
});

test("anchors each sill on the shaft axis and its approach a gap and landing out along the turned +Z", (): void => {
  const { anchors, environment } = requireArchetypeFixture(build());
  for (const { id, height } of STOPS) {
    const sill = anchors[id];
    const approach = anchors[`${id}/approach`];
    assert.ok(sill && approach, id);
    assert.deepEqual(sill.rotation, FRAME.rotation);
    close(sill.translation.x, 10, `${id} sill x`);
    close(sill.translation.y, 2 + height, `${id} sill y`);
    close(sill.translation.z, 5, `${id} sill z`);
    close(approach.translation.x, 10 + GAP + DEPTH, `${id} approach x`);
    close(approach.translation.z, 5, `${id} approach z`);
  }
  assert.deepEqual(environment.walkable, STOPS.map(({ id }) => `atrium/lift/stops/${id}/floor`));
});
