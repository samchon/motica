import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import { AutoMovieHumanCanonicalBody } from "@automovie/human";
import type {
  IAutoMovieMotionHumanGrasp,
  IAutoMoviePhysicalShape,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { m1 } from "../../executable/population/human-parameters/internal/m1";
import { prepareHumanGraspHand } from "../grasp-target/prepareHumanGraspHand";
import { prepareHumanGripPalmClear } from "./prepareHumanGripPalmClear";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
const identity: IAutoMovieRigidTransform = {
  position: zero,
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};

describe("prepareHumanGripPalmClear", () => {
  const canonical = AutoMovieHumanCanonicalBody.prepare(m1, {
    id: "m1-heel-pinch",
    mass: 75,
  });
  const body = AutoMovieMotionHumanBody.create(
    canonical.skeleton,
    canonical.profile,
  );
  const leftWall = box("upper", 0.0675, 0.0345, 0, 0.006, 0.0225, 0.182);
  const sole = box("sole", 0, 0.006, 0, 0.0735, 0.006, 0.182);
  const heel = box("heel", 0, 0.0345, -0.176, 0.0615, 0.0225, 0.006);
  const target: IAutoMovieMotionHumanGrasp.ITarget = {
    point: { x: 0.0675, y: 0.057, z: -0.155 },
    approach: { x: -1, y: 0, z: 0 },
    axis: { x: 0, y: -1, z: 0 },
    width: 0.012,
    grip: "precision",
    colliders: [leftWall, sole, heel].map((shape) => ({
      shape,
      frame: identity,
    })),
  };
  const nominal = prepareHumanGraspHand(body, "left")(target);
  const palm = body.colliders.segments.find(({ bone }) => bone === "leftHand")!;
  const materialGap = AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
    palm.shapes[0]!,
    leftWall,
  );
  function palmFrame(wrist: typeof nominal): IAutoMovieRigidTransform {
    return AutoMovieEngineRigidTransform.prepareCompose({
      position: wrist.point,
      rotation: wrist.rotation,
    })({ position: palm.offset, rotation: palm.rotation });
  }

  it("moves the palm out of every part by the least translation and keeps the heel pinch", () => {
    const read = prepareHumanGripPalmClear(body, "left", target);
    const corrected: typeof nominal = requireMotionValue(read(nominal));
    const gaps = (wrist: typeof nominal): number[] =>
      target.colliders.map(({ shape }) =>
        AutoMovieEnginePhysics.preparePhysicalShapePairDistance(palm.shapes[0]!, shape)(
          palmFrame(wrist),
          identity,
        ),
      );

    // The palm starts inside the wall, ends outside every part and rests on
    // one of their surfaces, its rotation kept.
    assert.ok(materialGap(palmFrame(nominal), identity) < -0.005);
    assert.ok(gaps(corrected).every((gap) => gap > -AutoMovieEngineFilmTolerance.RIGID - 1e-9));
    assert.ok(Math.abs(Math.min(...gaps(corrected))) < 1e-6);
    assert.equal(corrected.rotation, nominal.rotation);
    // Sliding the palm out along the wall's outward normal past its outer face
    // clears it too, so the least translation is no longer than that slide.
    const outward = { x: 1, y: 0, z: 0 };
    const slide: number =
      AutoMovieEnginePhysics.preparePhysicalShapeSpan(leftWall)(identity, outward)[1] -
      AutoMovieEnginePhysics.preparePhysicalShapeSpan(palm.shapes[0]!)(palmFrame(nominal), outward)[0];
    const move: number = Math.hypot(
      corrected.point.x - nominal.point.x,
      corrected.point.y - nominal.point.y,
      corrected.point.z - nominal.point.z,
    );
    assert.ok(move > 0 && move <= slide + 1e-9);
    // A palm already clear is returned as given.
    assert.equal(requireMotionValue(read(corrected)), corrected);
  });

  it("returns a wrist whose palm enters nothing unchanged", () => {
    const far: typeof nominal = {
      point: { x: nominal.point.x + 0.5, y: nominal.point.y, z: nominal.point.z },
      rotation: nominal.rotation,
    };
    assert.equal(requireMotionValue(prepareHumanGripPalmClear(body, "left", target)(far)), far);
  });

  it("moves the palm out of two walls by the least translation meeting both", () => {
    // Two plates meeting at a right angle about the palm: the least move
    // clearing both is the vector sum of the two separations along their
    // normals, each the palm's depth in its plate, so its length is their
    // hypotenuse (closed form, since the normals are orthogonal).
    const frame = palmFrame(nominal);
    const along = (local: IAutoMovieVector3): IAutoMovieVector3 =>
      AutoMovieEngineRigidTransform.preparePoint(frame)(local);
    const plate = (id: string, at: IAutoMovieVector3, half: IAutoMovieVector3): IAutoMoviePhysicalShape => ({
      kind: "box",
      id,
      material: "rigid",
      transform: { position: at, rotation: frame.rotation },
      halfExtents: half,
    });
    const shapes: IAutoMoviePhysicalShape[] = [
      plate("a", along({ x: 0.03, y: 0, z: 0 }), { x: 0.01, y: 0.2, z: 0.2 }),
      plate("b", along({ x: 0, y: 0.03, z: 0 }), { x: 0.2, y: 0.01, z: 0.2 }),
    ];
    const pairs = shapes.map((shape) =>
      AutoMovieEnginePhysics.prepareShapePairContact(palm.shapes[0]!, shape),
    );
    const depths = pairs.map((pair) => -pair(frame, identity).distance);
    assert.ok(depths.every((depth) => depth > 0.002));
    // Two plates with no faces for the pads to pinch refuse the pinch, and the
    // refusal reports the least move, millimetres.
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(prepareHumanGripPalmClear(body, "left", {
          ...target,
          colliders: shapes.map((shape) => ({ shape, frame: identity })),
    })(nominal));
    assert.equal(refusal.kind, "reach");
    assert.ok(
      Math.abs(
        (refusal.value as number) - 1000 * Math.hypot(depths[0]!, depths[1]!),
      ) < 1e-3,
    );
  });

  it("refuses a palm correction whose digits cannot pinch the material", () => {
    const position = AutoMovieEngineRigidTransform.preparePoint(
      palmFrame(nominal),
    )({ x: 0.015, y: 0, z: 0 });
    const obstruction: IAutoMoviePhysicalShape = {
      kind: "sphere",
      id: "obstruction",
      material: "rigid",
      transform: { ...identity, position },
      radius: 0.008,
    };
    const read = prepareHumanGripPalmClear(body, "left", {
      ...target,
      colliders: [{ shape: obstruction, frame: identity }],
    });

    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(read(nominal));
    assert.deepEqual([finding.kind, finding.axis], ["reach", "hand"]);
  });
});

function box(
  id: string,
  x: number,
  y: number,
  z: number,
  halfX: number,
  halfY: number,
  halfZ: number,
): IAutoMoviePhysicalShape {
  return {
    kind: "box",
    id,
    material: "rigid",
    transform: { ...identity, position: { x, y, z } },
    halfExtents: { x: halfX, y: halfY, z: halfZ },
  };
}
