import assert from "node:assert/strict";
import type {
  IAutoMovieRenderSubject,
  IAutoMovieSemanticMask,
  IAutoMovieSemanticMaskEntry,
  IAutoMovieSemanticMaskError,
} from "@automovie/interface";
import { describe, test } from "vitest";
import { modelsFixture } from "../internal/test/engine/modelsFixture";
import { sceneFixture } from "../internal/test/engine/sceneFixture";
import { AutoMovieEngineRenderSemanticMask } from "./AutoMovieEngineRenderSemanticMask";
import { AutoMovieEngineSemanticMaskMaxEntries } from "./AutoMovieEngineSemanticMaskMaxEntries";

interface ISemanticMaskVerificationCase {
  input: unknown;
  kind: IAutoMovieSemanticMaskError["kind"];
  path: string;
}

/** The five-node tower scene with its box models. */
function subject(): IAutoMovieRenderSubject {
  return {
    scene: sceneFixture(),
    models: modelsFixture(),
  };
}

function maskOf(input: IAutoMovieRenderSubject = subject()): IAutoMovieSemanticMask {
  const result = AutoMovieEngineRenderSemanticMask.deriveAutoMovieSemanticMask(input);
  assert.ok(result.success, JSON.stringify(result));
  return result.value;
}

describe("AutoMovieEngineRenderSemanticMask", (): void => {
  /**
   * `deriveSemanticMask` gives every drawable of a render subject its own colour
   * under its own id, so a pixel can be read back as the thing it shows.
   *
   * Scenarios, on the tower scene of five nodes:
   *
   * 1. The mask is of protocol `automovie.semantic-mask.v2` on a black background.
   * 2. The mask has five entries in ascending id order and five distinct colours.
   * 3. The same subject gives the same digest; a scene of six nodes gives a mask of
   *    six entries and another digest.
   * 4. Two nodes of one id are two claimants of one semantic id and are refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the protocol and black background, ordered distinct entries, count and digest changes, and duplicate identity refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the Engine semantic-mask owner with typed tower subjects and reads the generated records and digest, then submits a repeated node id.
   * @evidence contracts/development/testing.md#independent-expectations Five authored nodes and one added node determine the expected cardinalities. Entry order and color uniqueness are checked directly. Reusing the same id creates two ownership claims and must produce the indicated refusal.
   */
  test("deriveSemanticMask gives every drawable of a render subject its own colour under its own id, so a pixel can be read back as the thing it shows", (): void => {
    const mask: IAutoMovieSemanticMask = maskOf();
    assert.deepEqual([mask.protocol, mask.background], ["automovie.semantic-mask.v2", "#000000"], "protocol and background");
    const ids: string[] = mask.entries.map(
      (entry: IAutoMovieSemanticMaskEntry): string => entry.id,
    );
    assert.ok(ids.length === 5 &&
        ids.every(
          (id: string, index: number): boolean =>
            index === 0 || ids[index - 1]! < id,
        ) &&
        new Set(
          mask.entries.map((entry: IAutoMovieSemanticMaskEntry): string =>
            JSON.stringify(entry.color),
          ),
        ).size === 5, "five entries, sorted, each in its own colour");
    const grown: IAutoMovieSemanticMask =
      maskOf({
        scene: sceneFixture({ extra: true }),
        models: modelsFixture(),
      });
    assert.ok(maskOf()
        .digest === mask.digest &&
        grown.entries.length === 6 &&
        grown.digest !== mask.digest, "a stable digest and a larger mask");
    const duplicate = sceneFixture().nodes[0]!;
    const result = AutoMovieEngineRenderSemanticMask.deriveAutoMovieSemanticMask({
      scene: { ...sceneFixture(), nodes: [duplicate, duplicate] },
      models: modelsFixture(),
    });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    const error = result.errors[0];
    assert.ok(error?.kind === "duplicate-identity");
    assert.equal(error.semanticId, `node:${duplicate.id}`);
  });

  test("admits the palette limit and reports the budget required beyond it", (): void => {
    const limit: number = AutoMovieEngineSemanticMaskMaxEntries;
    const required: number = limit + 1;
    assert.ok(AutoMovieEngineRenderSemanticMask.admitAutoMovieSemanticMaskCapacity(limit).success);
    const result = AutoMovieEngineRenderSemanticMask.admitAutoMovieSemanticMaskCapacity(required);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    const error = result.errors[0];
    assert.ok(error !== undefined);
    assert.equal(error.kind, "capacity");
    assert.equal(error.required, required);
    assert.equal(error.limit, limit);
  });

  test("serializes the same verified palette after its entries are reordered", (): void => {
    const mask: IAutoMovieSemanticMask = maskOf();
    const sidecar =
      AutoMovieEngineRenderSemanticMask.renderAutoMovieSemanticMaskSidecar({
        ...mask,
        entries: [...mask.entries].reverse(),
      });
    assert.ok(sidecar.success);
    assert.equal(sidecar.value, `${JSON.stringify(mask, null, 2)}\n`);
    const decoded: unknown = JSON.parse(sidecar.value);
    assert.deepEqual(
      AutoMovieEngineRenderSemanticMask.verifyAutoMovieSemanticMask(decoded),
      { success: true, value: mask },
    );
  });

  test("reports unsupported, malformed and tampered masks without emitting a sidecar", (): void => {
    const mask: IAutoMovieSemanticMask = maskOf();
    const [entry, ...remaining] = mask.entries;
    assert.ok(entry);
    const cases: readonly ISemanticMaskVerificationCase[] = [
      { input: null, kind: "invalid", path: "$input" },
      {
        input: { ...mask, version: 1, protocol: "automovie.semantic-mask.v1" },
        kind: "unsupported", path: "$input.version",
      },
      {
        input: { ...mask, protocol: "foreign.semantic-mask.v2" },
        kind: "unsupported", path: "$input.protocol",
      },
      { input: { ...mask, entries: {} }, kind: "invalid", path: "$input.entries" },
      {
        input: { ...mask, entries: [{ ...entry, extra: true }, ...remaining] },
        kind: "invalid", path: "$input.entries[0]",
      },
      {
        input: { ...mask, entries: [{ ...entry, nodes: [false] }, ...remaining] },
        kind: "invalid", path: "$input.entries[0].nodes[0]",
      },
      {
        input: { ...mask, entries: [{ ...entry, label: "altered label" }, ...remaining] },
        kind: "digest-mismatch", path: "$input.digest",
      },
    ];
    for (const { input, kind, path } of cases) {
      const result =
        AutoMovieEngineRenderSemanticMask.verifyAutoMovieSemanticMask(input);
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors.length, 1);
      assert.equal(result.errors[0]!.kind, kind);
      assert.equal(result.errors[0]!.path, path);
      assert.deepEqual(
        AutoMovieEngineRenderSemanticMask.renderAutoMovieSemanticMaskSidecar(
          input,
        ),
        result,
      );
    }
  });
});
