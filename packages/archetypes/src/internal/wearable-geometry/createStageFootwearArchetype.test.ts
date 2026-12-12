import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieAffordance } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { UP } from "../world-axes/UP";
import { STAGE_FOOTWEAR_HEEL_SEAT } from "./STAGE_FOOTWEAR_HEEL_SEAT";
import { STAGE_FOOTWEAR_PROFILES } from "./STAGE_FOOTWEAR_PROFILES";
import { createStageFootwearArchetype } from "./createStageFootwearArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createStageFootwearArchetype", (): void => {
  for (const kind of ["shoe", "sock"] satisfies ("shoe" | "sock")[])
    test(`walls the ${kind}'s drawn foot cavity and seats the heel on its sole`, (): void => {
      const model: Extract<ReturnType<typeof createStageFootwearArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"] =
        requireArchetypeFixture(createStageFootwearArchetype({ kind }, 37));
      const { length, width, height }: typeof model.dimensions = model.dimensions;
      assert.ok(
        length !== undefined && width !== undefined && height !== undefined,
        "every drawn dimension",
      );
      const wall: number = STAGE_FOOTWEAR_PROFILES[kind].thickness;
      const half: number = length / 2;
      assert.ok(nclose(model.properties.mass, STAGE_FOOTWEAR_PROFILES[kind].mass));
      // The cavity between the walls is the drawn foot.
      assert.ok(nclose(archetypeExtent(model, "x", ["left-upper"]).low, width / 2));
      assert.ok(nclose(archetypeExtent(model, "x", ["right-upper"]).high, -width / 2));
      assert.ok(nclose(archetypeExtent(model, "z", ["toe"]).low, half));
      assert.ok(nclose(archetypeExtent(model, "z", ["heel"]).high, -half));
      assert.ok(nclose(archetypeExtent(model, "y", ["sole"]).high, wall));
      assert.ok(nclose(archetypeExtent(model, "y", ["toe"]).high, wall + height));
      assert.ok(nclose(archetypeExtent(model, "x", ["sole"]).size, width + 2 * wall));

      const wear: IAutoMovieAffordance = model.affordance("wear");
      assert.ok(
        vclose(wear.frame.translation, { x: 0, y: wall, z: -half + STAGE_FOOTWEAR_HEEL_SEAT }),
      );
      assert.ok(vclose(AutoMovieEngineQuaternion.rotateVector(wear.frame.rotation, UP), UP));
      for (const [id, sign] of [
        ["heelLeft", 1],
        ["heelRight", -1],
      ] satisfies ["heelLeft" | "heelRight", number][]) {
        const heel: IAutoMovieAffordance = model.affordance(id);
        assert.ok(
          vclose(heel.frame.translation, {
            x: (sign * (width + wall)) / 2,
            y: wall + height,
            z: -half + STAGE_FOOTWEAR_HEEL_SEAT,
          }),
          id,
        );
        assert.ok(
          vclose(AutoMovieEngineQuaternion.rotateVector(heel.frame.rotation, UP), {
            x: sign,
            y: 0,
            z: 0,
          }),
          `${id}'s palm on the wall's outer face`,
        );
      }
      const pull: ReturnType<typeof archetypeExtent> = archetypeExtent(model, "z", ["pull"]);
      assert.ok(pull.high < -half - wall, "the pull loop stands behind the heel");
      assert.ok(
        nclose(model.affordance("hold").frame.translation.z, (pull.low + pull.high) / 2),
      );
    });
});
