import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMoviePhysicalShape } from "@automovie/interface";


import { createHumanObjectProp } from "./createHumanObjectProp";

describe("createHumanObjectProp", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const quarterZ = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(90);

  test("extracts affordance points, rotated normals, shapes, articulation callbacks, and moving contact points", () => {
    const sphere: IAutoMoviePhysicalShape = {
      id: "knob",
      material: "brass",
      kind: "sphere",
      radius: 0.03,
      transform: { position: { x: 0, y: 0, z: 0 }, rotation: identity },
    };

    const prop = createHumanObjectProp(
      "door",
      {
        hasArticulations: true,
        affordances: [
          {
            id: "handle",
            kind: "handle",
            frame: { translation: { x: 0.8, y: 1.0, z: 0 }, rotation: quarterZ, scale: { x: 1, y: 1, z: 1 } },
            extent: null,
          },
        ],
        shapes: () => [sphere],
        articulate: (state) => ({
          affordances: [
            {
              id: "handle",
              kind: "handle",
              frame: {
                translation: { x: 0.8, y: 1.0, z: state.swing ?? 0 },
                rotation: identity,
                scale: { x: 1, y: 1, z: 1 },
              },
              extent: null,
            },
          ],
        }),
      },
      { at: { x: 1, y: 0, z: -2 }, yaw: 0, fixed: true },
      undefined,
      (id) => (t, state) => ({
        translation: { x: id === "handle" ? 1.8 : 0, y: 1.0 + 0.1 * t, z: -2 + (state.swing ?? 0) },
        rotation: identity,
        scale: { x: 1, y: 1, z: 1 },
      }),
    );

    assert.equal(prop.subject, "door");
    assert.equal(prop.fixed, true);
    assert.equal(prop.hasArticulations, true);
    assert.equal(prop.shapes?.length, 1);
    assert.ok(vclose(prop.points.handle!.point, { x: 0.8, y: 1.0, z: 0 }, 1e-12));
    assert.ok(vclose(prop.points.handle!.normal, { x: -1, y: 0, z: 0 }, 1e-12));
    const posed = prop.articulate!({ swing: 0.4 });
    assert.ok("success" in posed && posed.success);
    assert.equal(posed.value.affordances[0]!.frame.translation.z, 0.4);
    assert.equal(prop.point!("unknown")(1, {}), undefined);
    assert.ok(
      vclose(
        prop.point!("handle")(2, { swing: 0.3 })!.point,
        { x: 1.8, y: 1.2, z: -1.7 },
        1e-12,
      ),
    );
  });
});
