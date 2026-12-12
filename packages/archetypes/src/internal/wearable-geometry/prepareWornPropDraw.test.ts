import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieArchetypeBand } from "../../core/IAutoMovieArchetypeBand";
import type { IWornPropDrawPrepareResult } from "./IWornPropDrawPrepareResult";
import { WORN_PROP_DRAW_BANDS } from "./WORN_PROP_DRAW_BANDS";
import type { WornPropDrawDimension } from "./WornPropDrawDimension";
import type { WornPropDrawKind } from "./WornPropDrawKind";
import { prepareWornPropDraw } from "./prepareWornPropDraw";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("prepareWornPropDraw", (): void => {
  for (const kind of ["watch", "hat", "spectacles", "helmet"] satisfies WornPropDrawKind[])
    test(`draws every ${kind} dimension inside its band`, (): void => {
      const { d }: IWornPropDrawPrepareResult<"wear"> = requireArchetypeFixture(prepareWornPropDraw<"wear">(
        kind,
        {},
        11,
      ));
      for (const dimension of ["width", "depth", "height", "mass"] satisfies WornPropDrawDimension[]) {
        const band: IAutoMovieArchetypeBand = WORN_PROP_DRAW_BANDS[kind][dimension];
        assert.ok(
          d[dimension] >= band.minimum && d[dimension] <= band.maximum,
          `${dimension} ${d[dimension]}`,
        );
      }
    });

  test("keeps a caller's in-band dimension and draws the rest", (): void => {
    const { d }: IWornPropDrawPrepareResult<"wear"> = requireArchetypeFixture(prepareWornPropDraw<"wear">(
      "watch",
      { width: 0.036 },
      3,
    ));
    assert.equal(d.width, 0.036);
    // The Casio's height and mass are read single values.
    assert.equal(d.height, 0.0085);
    assert.equal(d.mass, 0.021);
  });

  test("refuses a dimension outside its band", (): void => {
    assertArchetypeRefused(
      prepareWornPropDraw<"wear">("watch", { width: 0.5 }),
      { archetype: "wearable", axis: "width", value: 0.5 },
    );
  });
});
