import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import { CAR_RECIPE_UNITS } from "./CAR_RECIPE_UNITS";
import { layoutCarBody } from "./layoutCarBody";
import { shellCarBody } from "./shellCarBody";

type Shell = ReturnType<AutoMovieArchetypeBuilder<AutoMovieArchetypeCar.Affordance, AutoMovieArchetypeCar.Dimension>["build"]>;

const BODY: Readonly<Partial<Record<AutoMovieArchetypeCar.Dimension, number>>> = {
  wheelbase: 2.8,
  length: 4.8,
  width: 1.8,
  height: 1.45,
  seatHeight: 0.27,
  bonnetSwing: 60,
};

function shell(kind: AutoMovieArchetypeCar.Kind, d: Readonly<Partial<Record<AutoMovieArchetypeCar.Dimension, number>>>): Shell {
  const builder = new AutoMovieArchetypeBuilder<AutoMovieArchetypeCar.Affordance, AutoMovieArchetypeCar.Dimension>({
    id: "car",
    name: "car",
    material: "steel",
    draw: new AutoMovieArchetypeDrawSession<AutoMovieArchetypeCar.Dimension>("car", CAR_RECIPE_UNITS, undefined),
  });
  shellCarBody(builder, layoutCarBody(kind, 1, d));
  return builder.build(1000);
}

function near(actual: number | undefined, expected: number): void {
  assert.ok(actual !== undefined, `${expected} is stated`);
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);
}

function nearVector(actual: IAutoMovieVector3, x: number, y: number, z: number): void {
  near(actual.x, x);
  near(actual.y, y);
  near(actual.z, z);
}

function part(car: Shell, id: string): IAutoMovieModelPart {
  const found: IAutoMovieModelPart | undefined = car.parts.find(
    (candidate: IAutoMovieModelPart): boolean => candidate.id === id,
  );
  assert.ok(found !== undefined, `${id} is built`);
  return found;
}

/** A box part's size and centre. */
function box(car: Shell, id: string): { size: IAutoMovieVector3; at: IAutoMovieVector3 } {
  const { geometry, transform } = part(car, id);
  assert.ok(geometry.type === "primitive" && geometry.shape.type === "box", `${id} is a box`);
  assert.ok(transform !== null, `${id} is placed`);
  const { width, height, depth } = geometry.shape;
  return { size: { x: width, y: height, z: depth }, at: transform.translation };
}

function origin(car: Shell, id: string): IAutoMovieVector3 {
  const { transform } = part(car, id);
  assert.ok(transform !== null, `${id} is placed`);
  return transform.translation;
}

describe("shellCarBody", (): void => {
  // The sedan's layout: front 2.314, rear -2.486, floor 0.3, belt 0.921, firewall 1.2119, back -1.2376.
  const sedan: Shell = shell("sedan", BODY);

  test("lays the floor bumper to tail under the cabin's floor plane", (): void => {
    const floor = box(sedan, "floor");
    nearVector(floor.size, 1.8, 0.12, 4.8);
    nearVector(floor.at, 0, 0.24, -0.086);
  });

  test("stands the bumper's face from the floor to 0.5 m at the front", (): void => {
    const bumper = box(sedan, "bumper");
    nearVector(bumper.size, 1.8, 0.2, 0.12);
    nearVector(bumper.at, 0, 0.4, 2.254);
  });

  test("centres the bonnet lid between its 0.75 m leading edge and the belt at the windscreen's foot", (): void => {
    nearVector(origin(sedan, "bonnet-lid"), 0, 0.8505, 1.76295);
  });

  test("hinges the lid at its rear edge on the belt through the drawn swing", (): void => {
    const hinge: IAutoMovieAffordance = sedan.affordance("bonnet");
    assert.equal(hinge.kind, "hinge");
    nearVector(hinge.frame.translation, 0, 0.951, 1.2119);
    assert.equal(hinge.travel, 60);
    assert.deepEqual(hinge.parts, ["bonnet-lid"]);
  });

  test("hooks the bonnet's grip on the middle of the lid's leading edge, facing the opener ahead and riding the hinge", (): void => {
    const grip: IAutoMovieAffordance = sedan.affordance("bonnetGrip");
    assert.deepEqual([grip.kind, grip.grip, grip.rides], ["handle", "hook", "bonnet"]);
    // The lid's leading edge runs 0.75 to 0.78 m up at the front, 2.314 m ahead.
    nearVector(grip.frame.translation, 0, 0.765, 2.314);
    nearVector(AutoMovieArchetypeFrame.axis(grip.frame, "y"), 0, 0, 1);
    nearVector(AutoMovieArchetypeFrame.axis(grip.frame, "x"), 1, 0, 0);
    near(grip.aperture, 0.03);
    near(grip.length, 0.12);
  });

  test("roofs the cabin from 0.35 m behind the firewall to the back, on four pillars", (): void => {
    const roof = box(sedan, "roof");
    nearVector(roof.size, 1.8, 0.04, 2.0995);
    nearVector(roof.at, 0, 1.43, -0.18785);
    for (const pillar of ["pillar-front-left", "pillar-front-right", "pillar-rear-left", "pillar-rear-right"])
      part(sedan, pillar);
  });

  test("raises a pickup's bonnet edge with its bed rail, keeping the sedan's drop below the belt", (): void => {
    const pickup: Shell = shell("pickup", { ...BODY, bedLength: 1.8, bedFloor: 0.75, bedDepth: 0.5 });
    // Belt 1.25 m, the leading edge 0.171 m below it.
    const lid: IAutoMovieVector3 = origin(pickup, "bonnet-lid");
    near(lid.y, (1.079 + 1.25 + 0.03) / 2);
    nearVector(pickup.affordance("bonnet").frame.translation, 0, 1.28, 1.2119);
  });
});
