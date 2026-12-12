import { qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieQuaternion, IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";
import { AutoMovieArchetypePaper } from "../../props/AutoMovieArchetypePaper";
import { assertArchetypeSurface } from "../test/archetypes/assertArchetypeSurface";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("AutoMovieArchetypePaper.create", (): void => {
  test("lays a sheet's face flat on the sheet, its top toward model -Z", (): void => {
    for (const seed of [1, 2, 3])
      assertArchetypeSurface(requireArchetypeFixture(AutoMovieArchetypePaper.create({ format: "sheet" }, seed)), "face", {
        x: 0,
        y: 0,
        z: -1,
      });
  });

  test("prints a folded map's face on the panel its fold turns, keeping its place on the panel at any fold", (): void => {
    const map = requireArchetypeFixture(AutoMovieArchetypePaper.create({ format: "foldedMap" }));
    const fold = map.affordance("fold");
    assert.equal(fold.kind, "hinge");
    assert.deepEqual(fold.parts, ["panel"]);
    assert.equal(map.affordance("face").rides, "fold");
    /** The face's frame in the panel's own frame. */
    function onPanel(degrees: number): { translation: IAutoMovieVector3; rotation: IAutoMovieQuaternion } {
      const posed = requireArchetypeFixture(map.articulate({ fold: degrees }));
      const panel: IAutoMovieTransform | null | undefined = posed.parts.find(({ id }) => id === "panel")?.transform;
      assert.ok(panel, "the panel is placed");
      const face = posed.affordance("face").frame;
      const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(panel.rotation);
      return {
        translation: AutoMovieEngineQuaternion.rotateVector(inverse, AutoMovieEngineVector3.subtract(face.translation, panel.translation)),
        rotation: AutoMovieEngineQuaternion.multiply(inverse, face.rotation),
      };
    }
    const rest = onPanel(0);
    for (const degrees of [45, 90, 180]) {
      const posed = onPanel(degrees);
      assert.ok(vclose(posed.translation, rest.translation, 1e-9), `${degrees} position`);
      assert.ok(qclose(posed.rotation, rest.rotation, 1e-9), `${degrees} reading frame`);
    }
    assert.ok(!vclose(requireArchetypeFixture(map.articulate({ fold: 90 })).affordance("face").frame.translation, map.affordance("face").frame.translation, 1e-6), "the fold moves the face");
  });
});
