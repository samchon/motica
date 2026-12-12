import assert from "node:assert/strict";
import { nclose } from "@automovie/config";
import { describe, it } from "vitest";
import type {
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeSphere,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../../math/AutoMovieEngineQuaternion";
import type { AutoMovieEnginePhysicsFaceContactTypes } from "../../../physics/AutoMovieEnginePhysicsFaceContactTypes";
import { preparePhysicalShapeFaceContact } from "./preparePhysicalShapeFaceContact";

function admitFace(
  face: IAutoMovieRigidTransform,
  outline: readonly IAutoMovieVector3[],
): AutoMovieEnginePhysicsFaceContactTypes.PrepareShape {
  const prepared = preparePhysicalShapeFaceContact(face, outline);
  assert.ok(prepared.success, JSON.stringify(prepared));
  return prepared.value;
}

it("keeps the signed sphere support and refuses lateral separation for either outline winding", () => {
  const face: IAutoMovieRigidTransform = {
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  };
  const sphere: IAutoMoviePhysicalShapeSphere = {
    id: "ball",
    kind: "sphere",
    material: "solid",
    radius: 0.5,
    transform: face,
  };
  const outline: IAutoMovieVector3[] = [
    { x: -1, y: 0, z: -1 },
    { x: 1, y: 0, z: -1 },
    { x: 1, y: 0, z: 1 },
    { x: -1, y: 0, z: 1 },
  ];
  for (const points of [outline, [...outline].reverse()]) {
    const read = admitFace(face, points)(sphere);
    assert.deepEqual(read({ ...face, position: { x: 0, y: 0.25, z: 0 } }), {
      point: { x: 0, y: 0, z: 0 },
      clearance: -0.25,
    });
    assert.equal(read({ ...face, position: { x: 2, y: 0.25, z: 0 } }), undefined);
  }
});

/**
 * Read actual solid clearance against finite supports in one metre-scale world
 * frame.
 *
 * @evidence contracts/development/testing.md#independent-expectations Uses authored planes and extents with analytic sphere or box distances. The broad sole's expected penetration is 0.05 metres, and the disconnected lobe fixture touches without penetration.
 */
describe("preparePhysicalShapeFaceContact finite supports", () => {
  const IDENTITY: IAutoMovieRigidTransform = {
    position: { x: 0, y: 0, z: 0 },
    rotation: AutoMovieEngineQuaternion.identity(),
  };
  const box: IAutoMoviePhysicalShape = {
    id: "box",
    material: "fixture",
    kind: "box",
    transform: {
      position: { x: 0, y: 0.3, z: 0 },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(45),
    },
    halfExtents: { x: 1, y: 0.05, z: 0.25 },
  };
  const circle: AutoMovieEnginePhysicsFaceContactTypes.Shape = {
    kind: "cylinder",
    transform: { ...IDENTITY, position: { x: 0, y: 0.2, z: 0 } },
    height: 0.4,
    radius: 0.15,
  };

  /** A closed rectangle in the fixture's material plane. */
  function rectangle(x0: number, x1: number, z0: number, z1: number): IAutoMovieVector3[] {
    return [
      { x: x0, y: 0, z: z0 },
      { x: x1, y: 0, z: z0 },
      { x: x1, y: 0, z: z1 },
      { x: x0, y: 0, z: z1 },
    ];
  }

  it("reports penetration at a narrow patch between sphere samples", () => {
    const sphere: IAutoMoviePhysicalShape = {
      id: "sphere",
      kind: "sphere",
      material: "fixture",
      transform: { ...IDENTITY, position: { x: 0.5, y: 0.5, z: 0.5 } },
      radius: 1,
    };
    const gap = admitFace(IDENTITY, rectangle(0.508, 0.51, 0.508, 0.51))(sphere)(IDENTITY);
    assert.ok(gap !== undefined && nclose(gap.clearance, 0.5 - Math.sqrt(1 - 2 * 0.008 ** 2), 1e-12));
  });

  it("clips a tipped box to a distant reversed patch", () => {
    const clipped = admitFace(IDENTITY, rectangle(0.65, 0.7, -0.1, 0.1).reverse())(box)(IDENTITY);
    assert.ok(clipped !== undefined && nclose(clipped.clearance, 0.3 + 0.65 - 0.05 * Math.SQRT2, 1e-12));
  });

  it("retains the full witness patch under a broad sole", () => {
    const broad = admitFace(IDENTITY, rectangle(-0.05, 0.05, -0.1, 0.1))({ ...box, transform: IDENTITY })(IDENTITY);
    assert.equal(broad?.patch?.length, 4);
    assert.ok(nclose(broad!.clearance, -0.05, 1e-12));
  });

  it("touches an off-centre patch with a flat cap and clears a diagonal one", () => {
    const touch = admitFace(IDENTITY, rectangle(0.1, 0.12, -0.02, 0.02))(circle)(IDENTITY);
    assert.ok(touch !== undefined && Math.abs(touch.clearance) < 1e-12);
    assert.equal(admitFace(IDENTITY, rectangle(0.12, 0.14, 0.12, 0.14))(circle)(IDENTITY), undefined);
  });

  it("leaves a concave cutout clear while one lobe bears the sphere", () => {
    const concave: IAutoMovieVector3[] = [
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
      { x: 1, y: 0, z: 0.3 },
      { x: 0.3, y: 0, z: 0.3 },
      { x: 0.3, y: 0, z: 1 },
      { x: 0, y: 0, z: 1 },
    ];
    const read = admitFace(IDENTITY, concave)({
      id: "sphere",
      kind: "sphere",
      material: "fixture",
      transform: IDENTITY,
      radius: 0.1,
    });
    assert.equal(read({ ...IDENTITY, position: { x: 0.5, y: 0.1, z: 0.5 } }), undefined);
    const lobe = read({ ...IDENTITY, position: { x: 0.15, y: 0.1, z: 0.5 } });
    assert.ok(lobe !== undefined && nclose(lobe.clearance, 0, 1e-12));
  });
});
