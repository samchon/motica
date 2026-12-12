import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { validatePayloadClosure } from "./validatePayloadClosure";

type Props = Parameters<typeof validatePayloadClosure>[0];

describe("validatePayloadClosure", (): void => {
  test("borrows resolved sidecars and decodes data URIs in declared buffer order", (): void => {
    const resident: Uint8Array = Uint8Array.of(8, 9);
    const result: Uint8Array[] = validatePayloadClosure({
      format: "gltf",
      bin: null,
      buffers: [
        { uri: "mesh.bin", byteLength: 2 },
        { uri: "data:application/octet-stream;base64,AQID", byteLength: 3 },
        { uri: "mesh.bin", byteLength: 2 },
      ],
      bufferViews: [{ buffer: 1, byteOffset: 1, byteLength: 2 }],
      images: [{ uri: "skin.png" }, { bufferView: 0 }],
      resolveResource: (uri: string): Uint8Array | null => (uri === "mesh.bin" || uri === "skin.png" ? resident : null),
    });
    assert.equal(result.length, 3);
    assert.equal(result[0], resident);
    assert.deepEqual(result[1], Uint8Array.of(1, 2, 3));
    assert.equal(result[2], resident);
  });

  test("refuses unresolved, empty or mismatched resources", (): void => {
    const base: Props = { format: "gltf", bin: null, buffers: [], bufferViews: [], images: [] };
    const resolve = (uri: string): Uint8Array | null => (uri === "pair.bin" ? Uint8Array.of(1, 2) : uri === "empty.png" ? new Uint8Array() : null);
    const refusals: [Partial<Props>, string][] = [
      [{ buffers: [{ uri: "gone.bin", byteLength: 1 }] }, 'External buffer "gone.bin" has no builder-resolved resident bytes.'],
      [{ buffers: [{ uri: "pair.bin", byteLength: 3 }] }, 'External buffer "pair.bin" has 2 bytes, not declared byteLength 3.'],
      [
        { buffers: [{ uri: "data:application/octet-stream;base64,AQID", byteLength: 2 }] },
        "buffers[0] data URI has 3 bytes, not declared byteLength 2.",
      ],
      [{ images: [{ uri: "empty.png" }] }, 'External image "empty.png" has no non-empty builder-resolved resident bytes.'],
      [{ images: [{ uri: "gone.png" }] }, 'External image "gone.png" has no non-empty builder-resolved resident bytes.'],
      [{ buffers: [{ byteLength: 1 }] }, "buffers[0] cannot use the GLB BIN chunk in this container."],
    ];
    for (const [props, message] of refusals)
      assert.throws(() => validatePayloadClosure({ ...base, ...props, resolveResource: resolve }), { message });
  });

  test("admits up to three BIN padding bytes and keeps them outside the declared view extent", (): void => {
    const bin: Uint8Array = Uint8Array.of(9, 8, 7, 6, 5, 0, 0, 0);
    const input: Props = {
      format: "glb",
      bin,
      buffers: [{ byteLength: 5 }],
      bufferViews: [{ buffer: 0, byteOffset: 2, byteLength: 3 }],
      images: [],
    };
    assert.equal(validatePayloadClosure(input)[0], bin);
    assert.throws(
      () => validatePayloadClosure({ ...input, bufferViews: [{ buffer: 0, byteOffset: 2, byteLength: 4 }] }),
      { message: "bufferViews[0] range 2..6 exceeds buffers[0].byteLength 5." },
    );
    for (const byteLength of [4, 9])
      assert.throws(() => validatePayloadClosure({ ...input, buffers: [{ byteLength }], bufferViews: [] }), {
        message: `GLB BIN chunk length 8 does not cover buffers[0].byteLength ${byteLength} with at most three padding bytes.`,
      });
  });

  test("binds the BIN chunk to the first buffer of a binary container alone", (): void => {
    const bin: Uint8Array = Uint8Array.of(1);
    const glb: Props = { format: "glb", bin, buffers: [], bufferViews: [], images: [] };
    assert.throws(() => validatePayloadClosure(glb), { message: "GLB contains a BIN chunk but declares no buffer." });
    assert.throws(
      () =>
        validatePayloadClosure({
          ...glb,
          buffers: [{ uri: "data:application/octet-stream;base64,AQ==", byteLength: 1 }],
        }),
      { message: "GLB BIN chunk is orphaned because buffers[0] declares an external URI." },
    );
    assert.throws(
      () => validatePayloadClosure({ ...glb, buffers: [{ byteLength: 1 }, { byteLength: 1 }] }),
      { message: "buffers[1] cannot use the GLB BIN chunk in this container." },
    );
    assert.throws(() => validatePayloadClosure({ ...glb, bin: null, buffers: [{ byteLength: 1 }] }), {
      message: "buffers[0] declares 1 byte but the GLB has no BIN chunk.",
    });
  });
});
