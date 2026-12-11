import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieHumanBodyCalibration, IAutoMovieHumanCalibrationBone, IAutoMovieHumanJointCentres, IAutoMovieHumanLimbFrame, IAutoMovieLoftChain } from "@automovie/interface";

import { humanLimbFrameLayers } from "../../kinematics/limb-frame/humanLimbFrameLayers";
import { humanJointCentresDerive } from "./humanJointCentresDerive";

function accepted(...args: Parameters<typeof humanJointCentresDerive>): NonNullable<ReturnType<typeof humanJointCentresDerive>["value"]> {
  const result: ReturnType<typeof humanJointCentresDerive> = humanJointCentresDerive(...args);
  assert.ok(result.success);
  return result.value;
}

describe("humanJointCentresDerive", () => {
  const S: number = 1750;
  const skeleton: IAutoMovieHumanCalibrationBone[] = [
    bone("hips", null, [0, 900, 0], [0, 1000, 0]),
    bone("spine", "hips", [0, 1000, 0], [0, 1200, 0]),
    bone("chest", "spine", [0, 1200, 0], [0, 1400, 0]),
    bone("head", "chest", [0, 1500, 0], [0, 1500, 0], [0, 1700, 0]),
    bone("leftUpperLeg", "hips", [100, 900, 0], [100, 500, 0]),
    bone("leftFoot", "leftUpperLeg", [100, 80, 0], [100, 40, 120]),
    bone("leftMidfoot", "leftFoot", [100, 40, 120], [100, 30, 160]),
    bone("leftToe2Proximal", "leftMidfoot", [100, 20, 200], [100, 20, 220]),
  ];

  test("keeps the bind skeleton's bones and order, adding a radius to each", () => {
    const joints: IAutoMovieHumanJointCentres.IJoint[] = accepted(calibration(skeleton, [column("trunk", [800, 1100, 1450])]));
    assert.deepEqual(
      joints.map((j: IAutoMovieHumanJointCentres.IJoint): IAutoMovieHumanCalibrationBone => ({
        bone: j.bone,
        parent: j.parent,
        position: j.position,
        toward: j.toward,
        tip: j.tip,
      })),
      skeleton,
    );
  });

  test("takes a trunk bone's radius from the trunk's girth", () => {
    const joints: IAutoMovieHumanJointCentres.IJoint[] = accepted(calibration(skeleton, [column("trunk", [800, 1100, 1450])]));
    // A section through 16 points on a 100 mm circle has a girth radius just under 100.
    for (const name of ["hips", "spine", "chest"]) {
      const radius: number = radiusOf(joints, name);
      assert.ok(radius > 97 && radius <= 100, `${name} ${radius}`);
    }
  });

  test("gives the head without a head mass half its segment's length", () => {
    const joints: IAutoMovieHumanJointCentres.IJoint[] = accepted(calibration(skeleton, [column("trunk", [800, 1100, 1450])]));
    assert.equal(radiusOf(joints, "head"), 100);
  });

  test("gives a limb that is not lofted its stature girth as a radius", () => {
    const joints: IAutoMovieHumanJointCentres.IJoint[] = accepted(calibration(skeleton, [column("trunk", [800, 1100, 1450])]));
    assert.equal(radiusOf(joints, "leftUpperLeg"), (0.3 * S) / (2 * Math.PI));
    assert.equal(radiusOf(joints, "leftFoot"), ((0.14 * S) / (2 * Math.PI)) * 0.6);
    assert.equal(radiusOf(joints, "leftMidfoot"), ((0.14 * S) / (2 * Math.PI)) * 0.6 * 0.8);
    assert.equal(radiusOf(joints, "leftToe2Proximal"), (0.03 * S) / (2 * Math.PI));
  });

  test("measures a lofted limb by its own chain at the section nearest the segment's middle", () => {
    const joints: IAutoMovieHumanJointCentres.IJoint[] = accepted(
      calibration(skeleton, [column("trunk", [800, 1100, 1450]), column("leg.left", [500, 700, 900], 60)]),
    );
    const radius: number = radiusOf(joints, "leftUpperLeg");
    assert.ok(radius > 58 && radius <= 60, `${radius}`);
  });

  test("refuses a calibration without a skeleton or a trunk", () => {
    assert.throws(
      () => humanJointCentresDerive({ stature: S, chains: [], events: [], poles: [], apertures: [], eyes: [] }),
      /^Error: The calibration carries no skeleton$/,
    );
    assert.throws(() => humanJointCentresDerive(calibration(skeleton, [])), /^Error: Stickman skeleton needs the trunk chain$/);
  });

  function calibration(bones: IAutoMovieHumanCalibrationBone[], chains: IAutoMovieLoftChain[]): IAutoMovieHumanBodyCalibration {
    return { stature: S, chains, events: [], poles: [], apertures: [], eyes: [], skeleton: bones };
  }
});

function radiusOf(joints: readonly IAutoMovieHumanJointCentres.IJoint[], name: string): number {
  return joints.find((j: IAutoMovieHumanJointCentres.IJoint): boolean => j.bone === name)?.radius ?? NaN;
}

function bone(
  name: string,
  parent: string | null,
  position: [number, number, number],
  toward: [number, number, number],
  tip: [number, number, number] | null = null,
): IAutoMovieHumanCalibrationBone {
  return { bone: name, parent, position, toward, tip };
}

/** A vertical chain of round sections about the y axis at the given heights. */
function column(name: string, stations: number[], radius: number = 100): IAutoMovieLoftChain {
  const count: number = 16;
  const samples: IAutoMovieHumanLimbFrame.ISample[] = stations.map(
    (station: number): IAutoMovieHumanLimbFrame.ISample => ({
      station,
      frame: { origin: [0, station, 0], u: [1, 0, 0], v: [0, 0, 1] },
      ring: Array.from({ length: count }, (_: unknown, m: number): AutoMovieVector3Tuple => {
        const phase: number = (2 * Math.PI * m) / count;
        return [radius * Math.cos(phase), station, radius * Math.sin(phase)];
      }),
    }),
  );
  return { name, basis: "spline", order: count, samples: count, rule: "arclength", layers: humanLimbFrameLayers(samples, count) };
}
