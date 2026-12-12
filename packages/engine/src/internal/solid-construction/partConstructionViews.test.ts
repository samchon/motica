import type {
  IAutoMovieConstructionSource,
  IAutoMovieViewPart,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { ConstructionNativeContinuation } from "../test/engine/construction/ConstructionNativeContinuation";
import { partConstructionViews } from "./partConstructionViews";

describe("partConstructionViews", (): void => {
  function view(source: string): IAutoMovieConstructionSource {
    return { type: "source", name: "arm", source };
  }
  function refused(
    result: ReturnType<typeof partConstructionViews>,
    source: string,
    reason: string,
  ): void {
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors.length, 1);
    assert.equal(result.errors[0]!.domain, "geometry");
    assert.equal(result.errors[0]!.kind, "construction");
    assert.equal(result.errors[0]!.severity, "error");
    assert.equal(result.errors[0]!.path, "$input.source");
    assert.equal(result.errors[0]!.value, source);
    assert.equal(result.errors[0]!.reason, reason);
    assert.ok(result.errors[0]!.fix.includes("arm"));
  }

  test("reads the invocation's evaluated part under the source's key", (): void => {
    const arm: IAutoMovieViewPart = ConstructionNativeContinuation.source("arm", 64, 16);
    const read: ReturnType<typeof partConstructionViews> =
      partConstructionViews(view("key"), new Map([["key", arm]]));
    assert.deepEqual(read, { success: true, value: arm });
    assert.equal(read.value, arm);
  });

  test("refuses an empty key", (): void => {
    refused(partConstructionViews(view(""), new Map()), "",
      "an evaluated source needs a nonempty invocation key");
  });

  test("refuses a key the invocation does not hold", (): void => {
    const reason: string = "evaluated source key is absent from this invocation";
    refused(partConstructionViews(view("key")), "key", reason);
    refused(partConstructionViews(view("key"), new Map()), "key", reason);
  });

  test("refuses a part under another name", (): void => {
    const leg: IAutoMovieViewPart = ConstructionNativeContinuation.source("leg", 64, 16);
    refused(
      partConstructionViews(view("key"), new Map([["key", leg]])),
      "key",
      "evaluated source key does not name arm",
    );
  });
});
