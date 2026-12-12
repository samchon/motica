import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { AutoMovieMotionHumanAuthoring } from "./AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanDefaults } from "./AutoMovieMotionHumanDefaults";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

/**
 * An act overrides a default only with a citation, and the override holds for
 * the context its part is passed beneath alone
 * (`AutoMovieMotionHumanDefaults.override`).
 *
 * Scenarios:
 *
 * 1. Overriding the hand-over overlap with 0.4 s returns a part with no
 *    track, event, contact or claim whose one use is the override, cited and
 *    overridden; a reading on the context over that part reads 0.4 s with
 *    the same basis.
 * 2. The context without the part, and another occurrence, still read the
 *    entry.
 * 3. An empty citation is refused on `overrides[0].citation`, and a key given
 *    twice on `overrides[1].key`, each with one repair.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the override, its scope and each refused axis.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the owner on two contexts of a stored body and reads the part, the readings and the refusals.
 * @evidence contracts/development/testing.md#independent-expectations The overriding value and citation are the test's own, so every reading is compared with what the test declared.
 */
describe("defaults override", (): void => {
  test("An act overrides a default only with a citation, and the override holds for the context its part is passed beneath alone (`AutoMovieMotionHumanDefaults.override`)", async (): Promise<void> => {
    const body: Awaited<ReturnType<typeof humanFixtureBody>> = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { seed: "one" });
    const other: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { seed: "two" });
    const citation: string = "test: a slower partner";
    const mismatched: ReturnType<typeof AutoMovieMotionHumanDefaults.override> =
      AutoMovieMotionHumanDefaults.override(context, {
        overrides: [
          { key: "handover.overlap", value: [], citation },
          { key: "reach.recourse", value: 0.4, citation },
        ],
      });
    assert.ok(!mismatched.success);
    assert.deepEqual(
      mismatched.errors.map((error: IAutoMovieMotionError): string => error.axis),
      ["overrides[0].value", "overrides[1].value"],
    );
    const part: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanDefaults.override(context, {
        overrides: [{ key: "handover.overlap", value: 0.4, citation }],
      }));
    const read: IAutoMovieMotionHumanDefault.IValued =
      AutoMovieMotionHumanDefaults.value(
        AutoMovieMotionHumanAuthoring.over(context, [part]),
        { key: "handover.overlap" },
      );
    assert.ok(part.tracks.length === 0 &&
        part.events.length === 0 &&
        part.contacts.length === 0 &&
        part.claims.length === 0 &&
        part.defaults.length === 1 &&
        part.defaults[0]!.key === "handover.overlap" &&
        part.defaults[0]!.value === 0.4 &&
        part.defaults[0]!.overridden &&
        read.value === 0.4 &&
        read.use.overridden &&
        read.use.source.type === "cited" &&
        read.use.source.citation === citation, "the override's part reports it and a later reading takes it");
    assert.ok([context, other].every(
        (without: IAutoMovieMotionHumanActionContext): boolean =>
          AutoMovieMotionHumanDefaults.value(without, {
            key: "handover.overlap",
          }).value ===
          AutoMovieMotionHumanDefaults.ENTRIES["handover.overlap"].value,
      ), "the context without the part and another occurrence read the entry");

    function refused(
      title: string,
      overrides: readonly IAutoMovieMotionHumanDefault.IOverride[],
      axis: string,
    ): void {
      const result: ReturnType<typeof AutoMovieMotionHumanDefaults.override> =
        AutoMovieMotionHumanDefaults.override(context, { overrides });
      assert.ok(!result.success, title);
      assert.equal(result.value, null, title);
      assert.equal(result.errors.length, 1, title);
      const found: (typeof result.errors)[number] = result.errors[0]!;
      assert.ok(
          found.kind === "parameter" &&
          found.axis === axis &&
          found.fix.split(/[.!?](\s|$)/).filter((s: string): boolean => s.trim() !== "").length ===
            1, title);
    }
    refused(
      "an empty citation is refused",
      [{ key: "grip.open", value: 0.3, citation: " " }],
      "overrides[0].citation",
    );
    refused(
      "a key given twice is refused",
      [
        { key: "grip.open", value: 0.3, citation: "a" },
        { key: "grip.open", value: 0.4, citation: "b" },
      ],
      "overrides[1].key",
    );
    const invalid: ReturnType<typeof AutoMovieMotionHumanDefaults.override> =
      AutoMovieMotionHumanDefaults.override(context, {
        overrides: [
          { key: "grip.open", value: 0.3, citation: " " },
          { key: "grip.open", value: 0.4, citation: "" },
        ],
      });
    assert.ok(!invalid.success);
    assert.equal(invalid.value, null);
    assert.deepEqual(
      invalid.errors.map((error: IAutoMovieMotionError): string => error.axis),
      ["overrides[0].citation", "overrides[1].citation", "overrides[1].key"],
    );
  });
});
