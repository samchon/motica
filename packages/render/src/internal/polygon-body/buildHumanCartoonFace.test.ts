import assert from "node:assert/strict";
import { describe, test } from "vitest";
import * as THREE from "three";

import { AutoMovieRenderHumanCartoon } from "../../scene/AutoMovieRenderHumanCartoon";
import { readCollisionTopology } from "../collision-inspection/readCollisionTopology";
import { buildHumanCartoonFace } from "./buildHumanCartoonFace";

/** A 0.2 m cube head whose front is the plane x = 0.1. */
const head: AutoMovieRenderHumanCartoon.IHeadBounds = {
  min: [-0.1, -0.1, -0.1],
  max: [0.1, 0.1, 0.1],
  frontAt: (y: number, z: number): number | undefined => (Math.abs(y) <= 0.1 && Math.abs(z) <= 0.1 ? 0.1 : undefined),
};

function centre(face: THREE.Object3D, name: string): THREE.Vector3 {
  const part: THREE.Object3D | undefined = face.getObjectByName(name);
  assert.ok(part instanceof THREE.Mesh);
  part.geometry.computeBoundingBox();
  return part.geometry.boundingBox?.getCenter(new THREE.Vector3()) ?? new THREE.Vector3(NaN, NaN, NaN);
}

describe("buildHumanCartoonFace", (): void => {
  test("keeps each mounted face mark closed through expression and jaw changes", (): void => {
    const expressions: AutoMovieRenderHumanCartoon.IExpression[] = [
      { units: [] },
      { units: [{ unit: "lipCornerPuller", side: "both", intensity: 0.8 }] },
      { units: [{ unit: "browLowerer", side: "both", intensity: 0.8 }] },
    ];
    for (const expression of expressions)
      for (const opening of [0, 20]) {
        const face: ReturnType<typeof buildHumanCartoonFace> =
          buildHumanCartoonFace(head, expression, { jaw: { opening } });
        try {
          for (const mark of face.object.children) {
            assert.ok(mark instanceof THREE.Mesh);
            assert.equal(
              readCollisionTopology(mark.geometry)?.closed,
              true,
              `${mark.name} with ${opening} mm jaw opening`,
            );
          }
        } finally {
          face.dispose();
        }
      }
  });

  test("draws a neutral face of nose, eyes and pupils seated on the head front, the left eye at +Z", (): void => {
    const face: ReturnType<typeof buildHumanCartoonFace> = buildHumanCartoonFace(head);
    try {
      assert.equal(face.object.name, "human.cartoon.face");
      for (const name of ["nose", "eye.left", "eye.right", "pupil.left", "pupil.right"])
        assert.ok(face.object.getObjectByName(`human.cartoon.${name}`) !== undefined, name);
      assert.ok(centre(face.object, "human.cartoon.eye.left").z > 0 && centre(face.object, "human.cartoon.eye.right").z < 0);
      assert.ok(centre(face.object, "human.cartoon.nose").x >= 0.1);
      assert.deepEqual(face.unsupported, []);
    } finally {
      face.dispose();
    }
  });

  test("moves the pupils with gaze and reports actions it does not draw", (): void => {
    const neutral: ReturnType<typeof buildHumanCartoonFace> = buildHumanCartoonFace(head);
    const looking: ReturnType<typeof buildHumanCartoonFace> = buildHumanCartoonFace(
      head,
      { units: [], mouth: { lips: { lipPucker: 0.5 } } },
      { eyes: { left: { horizontal: 20 }, right: { horizontal: 20 } } },
    );
    try {
      assert.notDeepEqual(centre(looking.object, "human.cartoon.pupil.left").toArray(), centre(neutral.object, "human.cartoon.pupil.left").toArray());
      assert.deepEqual(looking.unsupported, ["lipPucker"]);
    } finally {
      neutral.dispose();
      looking.dispose();
    }
  });

  test("uses the public action names and discloses an unsupported external name", (): void => {
    const first: "innerBrowRaiser" = AutoMovieRenderHumanCartoon.SUPPORTED_UNITS[0];
    assert.equal(first, "innerBrowRaiser");
    const supported: ReturnType<typeof buildHumanCartoonFace> = buildHumanCartoonFace(head, {
      units: AutoMovieRenderHumanCartoon.SUPPORTED_UNITS.map(
        (unit: AutoMovieRenderHumanCartoon.ActionUnit): AutoMovieRenderHumanCartoon.IUnitIntensity => ({
          unit, side: "both", intensity: 0.5,
        }),
      ),
    });
    const external: ReturnType<typeof buildHumanCartoonFace> = buildHumanCartoonFace(head, {
      // @ts-expect-error External JavaScript can supply a numeric FACS name.
      units: [{ unit: "AU12", side: "both", intensity: 0.5 }],
    });
    try {
      assert.deepEqual(supported.unsupported, []);
      assert.deepEqual(external.unsupported, ["AU12"]);
    } finally {
      supported.dispose();
      external.dispose();
    }
  });

  test("refuses empty bounds, an intensity outside [0, 1] and a repeated unit and side", (): void => {
    assert.throws((): unknown => buildHumanCartoonFace({ ...head, max: [-0.1, 0.1, 0.1] }), /positive polygon head bounds/u);
    assert.throws((): unknown => buildHumanCartoonFace(head, { units: [{ unit: "jawDrop", intensity: 2, side: "both" }] }), /\[0, 1\]/u);
    assert.throws(
      (): unknown => buildHumanCartoonFace(head, { units: [{ unit: "jawDrop", intensity: 0.5, side: "left" }, { unit: "jawDrop", intensity: 0.25, side: "left" }] }),
      /repeats an action unit and side/u,
    );
  });
});
