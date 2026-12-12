import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEntryState,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { footwearEntryFixture } from "../test/motions/authoring/footwearEntryFixture";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { prepareWardrobeFoot } from "./prepareWardrobeFoot";

test("reports an absent chair before solving a seated shoe transfer", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const { entry, shoe }: ReturnType<typeof footwearEntryFixture> = footwearEntryFixture(body);
  const result: ReturnType<typeof prepareWardrobeFoot> = prepareWardrobeFoot({
    ...entry,
    params: { prop: shoe.subject },
    entry: {
      ...entry.entry,
      supports: [
        ...entry.entry.supports.filter(
          ({ kind }: IAutoMovieMotionHumanEntryState.ISupport): boolean => kind !== "seat",
        ),
        { part: "seat", kind: "seat", support: { kind: "prop", subject: "chair" } },
      ],
    },
  }, "right", "left", false);
  assert.ok(!result.success);
  assert.equal(result.errors[0]!.value, "chair");
  assert.equal(result.errors[0]!.location?.filmTime, entry.entry.time);
});
