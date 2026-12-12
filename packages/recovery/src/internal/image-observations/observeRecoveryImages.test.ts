import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryImageInput } from "@automovie/interface";

import { recoveryReasons } from "../test/recoveryReasons";
import { recoveryImageFixture } from "../test/recovery/recoveryImageFixture";
import { observeRecoveryImages } from "./observeRecoveryImages";

describe("observeRecoveryImages", (): void => {
  test("observes fixed-background RGB support and refuses invalid masks", (): void => {
    /** An independently authored malformed pixel or camera input. */
    interface RecoveryImageMutation {
      name: string;
      make: (value: IAutoMovieRecoveryImageInput) => void;
      reason: string;
      retained?: number;
    }

    const input: IAutoMovieRecoveryImageInput = recoveryImageFixture();
    const result: ReturnType<typeof observeRecoveryImages> =
      observeRecoveryImages(input);
    assert.equal(
      result.type,
      "complete",
      "supported image observation completes",
    );
    assert.ok(result.success && result.value !== null);
    for (const view of result.value.views) {
      assert.equal(view.rows.length, 400, "every occupied row retained");
      assert.equal(
        nclose(view.rows[0].yMm, 0.125) && nclose(view.rows[view.rows.length - 1].yMm, 99.875),
        true,
        "row chart preserves physical pixel centres",
      );
      assert.equal(
        nclose(view.quantizationMm, 0.125),
        true,
        "quantization remains conditional half pitch",
      );
    }
    const first: (typeof result.value.views)[number]["rows"][number] =
      result.value.views[0].rows[0];
    const t: number = first.yMm / 100;
    const radius: number = 18 + 8 * t - 12 * t * t + 5 * t * t * t;
    const centre: number = 2 - 4 * t + 2 * t * t;
    assert.equal(
      Math.abs(first.lowerMm - (centre - radius)) <= 0.125 &&
        Math.abs(first.upperMm - (centre + radius)) <= 0.125,
      true,
      "left and right supports locate analytic pixel cells",
    );
    result.value.views[0].camera.principalPointPx[0] = 999;
    assert.equal(
      input.views[0].camera.principalPointPx[0],
      128,
      "result camera metadata does not alias input",
    );
    const threshold: IAutoMovieRecoveryImageInput = recoveryImageFixture();
    threshold.background.threshold = 210;
    assert.equal(
      observeRecoveryImages(threshold).type,
      "complete",
      "foreground includes exact threshold",
    );
    threshold.background.threshold = 211;
    assert.equal(
      observeRecoveryImages(threshold).type,
      "refused",
      "adjacent colour below threshold stays background",
    );
    const diagonal: IAutoMovieRecoveryImageInput = recoveryImageFixture();
    for (const view of diagonal.views) {
      view.rgb8.fill(240);
      for (let row: number = 100; row < 104; row++)
        view.rgb8[3 * (row * view.width + row)] = 0;
    }
    assert.equal(
      observeRecoveryImages(diagonal).type,
      "complete",
      "diagonal occupied cells retain eight-connected support",
    );
    for (const channel of [1, 2]) {
      for (const view of diagonal.views) {
        view.rgb8.fill(240);
        for (let row: number = 100; row < 104; row++)
          view.rgb8[3 * (row * view.width + row) + channel] = 220;
      }
      assert.equal(
        observeRecoveryImages(diagonal).type,
        "complete",
        `exact threshold in channel ${channel} establishes foreground`,
      );
    }
    const tiny: IAutoMovieRecoveryImageInput = {
      ...input,
      background: { rgb: [0, 127, 255], threshold: 20 },
      budget: { maxPixels: 108, maxViews: 3, maxRows: 12 },
      views: input.views.map(
        (view: (typeof input.views)[number]): (typeof input.views)[number] => ({
          ...view,
          width: 6,
          height: 6,
          rgb8: new Uint8Array(108),
          camera: { ...view.camera, principalPointPx: [3, 5] },
        }),
      ),
    };
    for (let channel: number = 0; channel < 3; channel++) {
      for (const view of tiny.views)
        for (let at: number = 0; at < view.rgb8.length; at += 3)
          view.rgb8.set(tiny.background.rgb, at);
      for (const distance of [0.5, 20, 20.5, 255]) {
        tiny.background.threshold = distance;
        for (let value: number = 0; value < 256; value++) {
          for (const view of tiny.views)
            for (let row: number = 1; row <= 4; row++)
              for (let column: number = 1; column <= 4; column++)
                view.rgb8[3 * (row * 6 + column) + channel] = value;
          assert.deepStrictEqual(
            observeRecoveryImages(tiny).type,
            Math.abs(value - tiny.background.rgb[channel]) >= distance
              ? "complete"
              : "refused",
            `channel ${channel}, byte ${value}, threshold ${distance} follows the declared distance predicate`,
          );
        }
      }
    }
    const variants: RecoveryImageMutation[] = [
      {
        name: "empty",
        make: (value: IAutoMovieRecoveryImageInput): void => {
          value.views[0].rgb8.fill(240);
        },
        reason: "insufficient-support",
        retained: 2,
      },
      {
        name: "border",
        make: (value: IAutoMovieRecoveryImageInput): void => {
          value.views[0].rgb8[0] = 0;
        },
        reason: "clipped-foreground",
        retained: 2,
      },
      {
        name: "hole",
        make: (value: IAutoMovieRecoveryImageInput): void => {
          value.views[0].rgb8.fill(
            240,
            3 * (100 * 256 + 128),
            3 * (100 * 256 + 129),
          );
        },
        reason: "unsupported-support",
        retained: 2,
      },
      {
        name: "missing row",
        make: (value: IAutoMovieRecoveryImageInput): void => {
          value.views[0].rgb8.fill(240, 3 * 100 * 256, 3 * 101 * 256);
        },
        reason: "unsupported-support",
        retained: 2,
      },
      {
        name: "disconnected consecutive rows",
        make: (value: IAutoMovieRecoveryImageInput): void => {
          const view: (typeof value.views)[number] = value.views[0];
          view.rgb8.fill(240);
          for (let row: number = 100; row < 108; row++) {
            const first: number = row < 104 ? 50 : 180;
            for (let column: number = first; column < first + 20; column++)
              view.rgb8[3 * (row * view.width + column)] = 0;
          }
        },
        reason: "invalid-pixel-support",
        retained: 2,
      },

      {
        name: "pixel budget",
        make: (value: IAutoMovieRecoveryImageInput): void => {
          value.budget.maxPixels = 1;
        },
        reason: "budget-exhausted",
      },
      {
        name: "row budget",
        make: (value: IAutoMovieRecoveryImageInput): void => {
          value.budget.maxRows = 10;
        },
        reason: "budget-exhausted",
      },
      {
        name: "view budget",
        make: (value: IAutoMovieRecoveryImageInput): void => {
          value.budget.maxViews = 2;
        },
        reason: "invalid-capture",
      },
      {
        name: "truncated RGB view",
        make: (value: IAutoMovieRecoveryImageInput): void => {
          value.views[0].rgb8 = value.views[0].rgb8.subarray(0, -1);
        },
        reason: "invalid-capture: RGB8 length",
        retained: 2,
      },
      {
        name: "background channel above a byte",
        make: (value: IAutoMovieRecoveryImageInput): void => {
          value.background.rgb[0] = 256;
        },
        reason: "invalid-capture: fixed RGB background",
      },
      {
        name: "background threshold above a byte",
        make: (value: IAutoMovieRecoveryImageInput): void => {
          value.background.threshold = 256;
        },
        reason: "invalid-capture: fixed RGB background",
      },
      {
        name: "missing object identity",
        make: (value: IAutoMovieRecoveryImageInput): void => {
          value.objectId = " ";
        },
        reason: "invalid-capture: named object",
      },
      {
        name: "duplicate view identity",
        make: (value: IAutoMovieRecoveryImageInput): void => {
          value.views[1].id = value.views[0].id;
        },
        reason: "invalid-capture: distinct view identities",
        retained: 1,
      },
    ];
    const unrefused: string[] = [];
    for (const variant of variants) {
      const malformed: IAutoMovieRecoveryImageInput = recoveryImageFixture();
      variant.make(malformed);
      const refusal: ReturnType<
        typeof observeRecoveryImages
      > = observeRecoveryImages(malformed);
      if (
        refusal.success ||
        refusal.type !== (variant.retained === undefined ? "refused" : "partial") ||
        (refusal.value?.views.length ?? 0) !== (variant.retained ?? 0) ||
        !recoveryReasons(refusal).some((message: string): boolean =>
          message.includes(variant.reason),
        )
      )
        unrefused.push(
          `${variant.name}: ${refusal.type} ${recoveryReasons(refusal).join(" ")}`,
        );
    }
    assert.deepStrictEqual(
      unrefused,
      [],
      "invalid captures retain their admission causes",
    );
    for (const invalid of [0, -1]) {
      const malformed: IAutoMovieRecoveryImageInput = recoveryImageFixture();
      malformed.budget.maxPixels = invalid;
      assert.equal(
        observeRecoveryImages(malformed).type,
        "refused",
        `invalid pixel budget ${invalid} refuses before scanning`,
      );
    }
    for (const invalid of [0, -1]) {
      const malformed: IAutoMovieRecoveryImageInput = recoveryImageFixture();
      malformed.budget.maxViews = invalid;
      assert.equal(
        observeRecoveryImages(malformed).type,
        "refused",
        `invalid view budget ${invalid} refuses before scanning`,
      );
    }
    for (const invalid of [0, -1]) {
      const malformed: IAutoMovieRecoveryImageInput = recoveryImageFixture();
      malformed.budget.maxRows = invalid;
      assert.equal(
        observeRecoveryImages(malformed).type,
        "refused",
        `invalid row budget ${invalid} refuses before scanning`,
      );
    }
    for (const offset of [1e20, Number.MAX_VALUE]) {
      const overflow: IAutoMovieRecoveryImageInput = recoveryImageFixture();
      overflow.views[0].camera.principalPointPx[0] = offset;
      const refusal = observeRecoveryImages(overflow);
      assert.ok(!refusal.success && refusal.type === "partial");
      assert.equal(refusal.errors[0]?.path, "$input.views[0].camera");
      assert.deepEqual(refusal.value.views.map(({ id }) => id), ["view.1", "view.2"]);
    }
    const underflow: IAutoMovieRecoveryImageInput = recoveryImageFixture();
    underflow.views[0].camera.pixelPitchMm = Number.MIN_VALUE;
    const refusal = observeRecoveryImages(underflow);
    assert.ok(!refusal.success && refusal.type === "partial");
    assert.equal(refusal.errors[0]?.path, "$input.views[0].camera");
    assert.equal(refusal.value.views.length, 2);
    const controller: AbortController = new AbortController();
    controller.abort();
    assert.equal(
      observeRecoveryImages(input, {
        cancelled: (): boolean => controller.signal.aborted,
      }).type,
      "cancelled",
      "pre-aborted observation is cancelled",
    );
    const failed = observeRecoveryImages(input, {
      onProgress: (): void => {
        throw new Error("observer failure");
      },
    });
    assert.ok(!failed.success && failed.type === "failed");
    assert.deepEqual(failed.value?.views.map(({ id }) => id), ["view.0"]);
    assert.equal(failed.errors[0]?.reason, "observer failure");
  });

  test("retains measured views and their sibling findings when a later scan is cancelled", (): void => {
    const input = recoveryImageFixture();
    input.views[2].pixelProvenance = "";
    const controller: AbortController = new AbortController();
    const result = observeRecoveryImages(input, {
      cancelled: (): boolean => controller.signal.aborted,
      onProgress: (phase: string, completed: number): void => {
        if (phase === "image-support" && completed === 1) controller.abort();
      },
    });
    assert.ok(!result.success && result.type === "cancelled");
    assert.deepEqual(result.value?.views.map(({ id }) => id), ["view.0"]);
    assert.deepEqual(result.errors.map(({ kind, path }) => [kind, path]), [
      ["admission", "$input.views[2]"],
      ["cancelled", "orthographic-images-v1"],
    ]);
  });
});
