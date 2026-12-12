import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieAcousticRequest,
  IAutoMovieAcousticResponseProfile,
} from "@automovie/interface";

import { createInteriorAcousticTestInputs } from "../test/engine/audio/createInteriorAcousticTestInputs";
import { applyInteriorAcousticResponse } from "./applyInteriorAcousticResponse";
import { deriveInteriorAcousticResponse } from "./deriveInteriorAcousticResponse";

describe("deriveInteriorAcousticResponse", (): void => {
  test("unavailable analysis, revision mismatch and malformed room inputs are refused before a response can be consumed", (): void => {
    const {
      digest,
      profile,
      request,
    }: ReturnType<typeof createInteriorAcousticTestInputs> =
      createInteriorAcousticTestInputs();

    const unresolved: ReturnType<
      typeof deriveInteriorAcousticResponse
    > = deriveInteriorAcousticResponse({
      sourceSpace: "room-a",
      listenerSpace: null,
      inputRevision: digest,
      request: null,
      profile,
    });

    const dry: Float32Array = Float32Array.from([1, 0]);
    const retained = applyInteriorAcousticResponse({
      samples: dry,
      channels: 1,
      sampleRate: 100,
      response: unresolved,
    });
    assert.equal(unresolved.success, false);
    assert.equal(unresolved.value.type, "unsupported");
    assert.equal(retained.success, false);
    assert.deepEqual(retained.errors, unresolved.errors);
    assert.deepEqual(retained.value, dry);

    function refuses(
      read: () => ReturnType<typeof deriveInteriorAcousticResponse>,
      path: string,
      reason: string,
    ): boolean {
      const result: ReturnType<typeof deriveInteriorAcousticResponse> = read();
      return !result.success && result.value.type === "not-run" &&
        result.errors.some((error): boolean => error.path === path && error.reason.includes(reason));
    }
    assert.deepEqual({
        unavailable: !retained.success,
        revision: refuses(
          (): ReturnType<
            typeof deriveInteriorAcousticResponse
          > =>
            deriveInteriorAcousticResponse({
              sourceSpace: "room-a",
              listenerSpace: "room-a",
              inputRevision:
                "sha256:2222222222222222222222222222222222222222222222222222222222222222" as string,
              request: request(),
              profile,
            }),
          "$input.request.inputRevision", "revision",
        ),
      }, { unavailable: true, revision: true }, "unavailable response and mismatched revisions are refused");

    function derive(
      values: Partial<{
        sourceSpace: string | null;
        listenerSpace: string | null;
        inputRevision: string;
        request: IAutoMovieAcousticRequest | null;
        profile: IAutoMovieAcousticResponseProfile;
      }> = {},
    ): ReturnType<typeof deriveInteriorAcousticResponse> {
      return deriveInteriorAcousticResponse({
        sourceSpace: "room-a",
        listenerSpace: "room-a",
        inputRevision: digest,
        request: request(),
        profile,
        ...values,
      });
    }

    function failureType(response: ReturnType<typeof derive>): "unsupported" | "not-run" | undefined {
      if (response.success) return undefined;
      assert.ok(response.errors.length > 0);
      return response.value.type;
    }

    assert.deepEqual({
        badRevision: refuses(
          (): ReturnType<typeof derive> =>
            derive({
              inputRevision: "not-a-digest" as string,
            }),
          "$input.inputRevision", "SHA-256",
        ),
        otherOutdoorEndpoint:
          failureType(
            derive({ sourceSpace: null, listenerSpace: "room-a", request: null }),
          ) === "unsupported",
        missingAnalysis: failureType(derive({ request: null })) === "not-run",
        subjectMismatch: refuses(
          (): ReturnType<typeof derive> =>
            derive({ request: { ...request(), subject: "room-b" } }),
          "$input.request.subject", "does not match source space",
        ),
        missingSource:
          failureType(derive({ request: { ...request(), sources: [] } })) ===
          "unsupported",
        missingReceiver:
          failureType(derive({ request: { ...request(), receivers: [] } })) ===
          "unsupported",
        coincident: refuses(
          (): ReturnType<typeof derive> =>
            derive({
              request: {
                ...request(),
                receivers: [{ id: "listener", position: { x: 0, y: 0, z: 0 } }],
              },
            }),
          "$input.request.receivers[0].position", "inverse square law has no value",
        ),
        noPartition:
          failureType(
            derive({
              listenerSpace: "room-b",
              request: { ...request(), partitions: [] },
            }),
          ) === "unsupported",
      }, {
        badRevision: true,
        otherOutdoorEndpoint: true,
        missingAnalysis: true,
        subjectMismatch: true,
        missingSource: true,
        missingReceiver: true,
        coincident: true,
        noPartition: true,
      }, "room-response derivation refuses every unresolved or malformed input boundary");
  });

  test("room identities select shared Sabine results, outdoor copying, adopted outcomes and unresolved gaps", (): void => {
    const {
      digest,
      profile,
      request,
    }: ReturnType<typeof createInteriorAcousticTestInputs> =
      createInteriorAcousticTestInputs();

    const same: ReturnType<
      typeof deriveInteriorAcousticResponse
    > = deriveInteriorAcousticResponse({
      sourceSpace: "room-a",
      listenerSpace: "room-a",
      inputRevision: digest,
      request: request(),
      profile,
    });

    const across: ReturnType<
      typeof deriveInteriorAcousticResponse
    > = deriveInteriorAcousticResponse({
      sourceSpace: "room-a",
      listenerSpace: "room-b",
      inputRevision: digest,
      request: request(),
      profile,
    });

    assert.deepEqual({
        sameStatus: same.success ? "available" : same.value.type,
        samePath: same.success ? same.value.path : null,
        reverberation: same.value.type === "available"
          ? nclose(same.value.reverberationTimeSeconds!, 0.322)
          : false,
        ratio: same.value.type === "available" && same.value.directToDiffuseRatio! > 0,
        acrossStatus: across.success ? "available" : across.value.type,
        acrossPath: across.success ? across.value.path : null,
        transmission: across.value.type === "available"
          ? nclose(across.value.transmissionGain!, 0.1)
          : false,
      }, {
        sameStatus: "available",
        samePath: "same-room",
        reverberation: true,
        ratio: true,
        acrossStatus: "available",
        acrossPath: "different-room",
        transmission: true,
      }, "same-room and cross-room paths consume the shared Sabine analysis");

    const outdoor: ReturnType<
      typeof deriveInteriorAcousticResponse
    > = deriveInteriorAcousticResponse({
      sourceSpace: null,
      listenerSpace: null,
      inputRevision: digest,
      request: null,
      profile,
    });

    const unresolved: ReturnType<
      typeof deriveInteriorAcousticResponse
    > = deriveInteriorAcousticResponse({
      sourceSpace: "room-a",
      listenerSpace: null,
      inputRevision: digest,
      request: null,
      profile,
    });

    const adopted: ReturnType<
      typeof deriveInteriorAcousticResponse
    > = deriveInteriorAcousticResponse({
      sourceSpace: "room-a",
      listenerSpace: "room-b",
      inputRevision: digest,
      request: null,
      profile: {
        kind: "adopted-response",
        id: "external-ir",
        asset: "assets/ir.wav",
        digest,
        sampleRate: 48_000,
        roomMappings: [
          { source: "room-a", listener: "room-b", response: "a-to-b" },
        ],
      },
    });

    assert.deepEqual({
        outdoor: outdoor.success ? outdoor.value.path : null,
        unresolved:
          !unresolved.success && unresolved.value.type === "unsupported"
            ? unresolved.value.path
            : "wrong",
        adopted: adopted.success ? "available" : adopted.value.type,
      }, { outdoor: "outdoor", unresolved: null, adopted: "not-run" }, "outdoor, unresolved, and adopted-byte paths stay distinct");

    const gap: ReturnType<
      typeof deriveInteriorAcousticResponse
    > = deriveInteriorAcousticResponse({
      sourceSpace: "room-a",
      listenerSpace: "room-a",
      inputRevision: digest,
      request: request(0),
      profile,
    });

    assert.deepEqual(gap.success ? "available" : gap.value.type, "unsupported", "a room without a bounded diffuse result remains unsupported");
  });
});
