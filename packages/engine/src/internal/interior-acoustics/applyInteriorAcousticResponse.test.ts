import { nclose, throwsError } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { createInteriorAcousticTestInputs } from "../test/engine/audio/createInteriorAcousticTestInputs";
import { applyInteriorAcousticResponse as outcome } from "./applyInteriorAcousticResponse";
import { deriveInteriorAcousticResponse } from "./deriveInteriorAcousticResponse";
import { test12ValuesClose } from "../test/engine/test12ValuesClose";

function applyInteriorAcousticResponse(props: Parameters<typeof outcome>[0]): Float32Array {
  const response: ReturnType<typeof outcome> = outcome(props);
  assert.ok(response.success, response.success ? undefined : response.errors.map(({ reason }) => reason).join("\n"));
  return response.value;
}

function roomRefused(props: Parameters<typeof outcome>[0], reason: string): boolean {
  const response: ReturnType<typeof outcome> = outcome(props);
  assert.equal(response.success, false);
  assert.deepEqual(response.value, props.samples);
  return response.errors.some((error) => error.reason.includes(reason));
}

describe("applyInteriorAcousticResponse", (): void => {
  test("material absorption changes the derived T60 and the complete bounded impulse tail on the existing 100 Hz kernel clock", (): void => {
    const {
      digest,
      profile,
      request,
    }: ReturnType<typeof createInteriorAcousticTestInputs> =
      createInteriorAcousticTestInputs();

    const reflective: ReturnType<
      typeof deriveInteriorAcousticResponse
    > = deriveInteriorAcousticResponse({
      sourceSpace: "room-a",
      listenerSpace: "room-a",
      inputRevision: digest,
      request: request(0.2),
      profile,
    });

    const absorptive: ReturnType<
      typeof deriveInteriorAcousticResponse
    > = deriveInteriorAcousticResponse({
      sourceSpace: "room-a",
      listenerSpace: "room-a",
      inputRevision: digest,
      request: request(0.8),
      profile,
    });

    if (reflective.value.type !== "available" || absorptive.value.type !== "available")
      throw new Error("positive material twins unexpectedly lacked responses");

    const reflectivePcm: ReturnType<
      typeof applyInteriorAcousticResponse
    > = applyInteriorAcousticResponse({
      samples: Float32Array.from([1, 0]),
      channels: 1,
      sampleRate: 100,
      response: reflective,
    });

    const absorptivePcm: ReturnType<
      typeof applyInteriorAcousticResponse
    > = applyInteriorAcousticResponse({
      samples: Float32Array.from([1, 0]),
      channels: 1,
      sampleRate: 100,
      response: absorptive,
    });

    function tailEnergy(pcm: Float32Array): number {
      return pcm
        .slice(1)
        .reduce(
          (sum: number, sample: number): number => sum + Math.abs(sample),
          0,
        );
    }

    assert.deepEqual({
        reflectiveT60: nclose(reflective.value.reverberationTimeSeconds!, 0.805),
        absorptiveT60: nclose(absorptive.value.reverberationTimeSeconds!, 0.20125),
        ordered:
          reflective.value.reverberationTimeSeconds! >
          absorptive.value.reverberationTimeSeconds!,
        longerTail: reflectivePcm.length > absorptivePcm.length,
        greaterTailEnergy: tailEnergy(reflectivePcm) > tailEnergy(absorptivePcm),
      }, {
        reflectiveT60: true,
        absorptiveT60: true,
        ordered: true,
        longerTail: true,
        greaterTailEnergy: true,
      }, "material absorption changes both the Sabine result and the audible bounded tail");
  });

  test("PCM clock, shape and path-specific facts refuse their invalid boundaries while the response basis remains supported", (): void => {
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

    const dry: Float32Array = Float32Array.from([1, 0]);

    assert.deepEqual([
        same.success ? "available" : same.value.type,
        across.success ? "available" : across.value.type,
      ], ["available", "available"], "both arranged room-response bases are available before invalidating facts");

    assert.ok(same.success && same.value.type === "available");
    assert.ok(across.success && across.value.type === "available");
    const availableSame = { ...same, value: same.value };
    const availableAcross = { ...across, value: across.value };

    assert.deepEqual({
        zeroChannels: throwsError(
          (): Float32Array =>
            applyInteriorAcousticResponse({
              samples: dry,
              channels: 0,
              sampleRate: 100,
              response: availableSame,
            }),
          "channels must be positive",
        ),
        zeroRate: throwsError(
          (): Float32Array =>
            applyInteriorAcousticResponse({
              samples: dry,
              channels: 1,
              sampleRate: 0,
              response: availableSame,
            }),
          "sample rate",
        ),
        incompleteFrame: throwsError(
          (): Float32Array =>
            applyInteriorAcousticResponse({
              samples: Float32Array.from([1]),
              channels: 2,
              sampleRate: 100,
              response: availableSame,
            }),
          "complete frames",
        ),
        emptyPcm: throwsError(
          (): Float32Array =>
            applyInteriorAcousticResponse({
              samples: new Float32Array(),
              channels: 1,
              sampleRate: 100,
              response: availableSame,
            }),
          "must not be empty",
        ),
        nullTransmission: roomRefused({
              samples: dry,
              channels: 1,
              sampleRate: 100,
              response: { ...availableAcross, value: { ...availableAcross.value, transmissionGain: null } },
            },
          "transmission gain",
        ),
        negativeTransmission: roomRefused({
              samples: dry,
              channels: 1,
              sampleRate: 100,
              response: { ...availableAcross, value: { ...availableAcross.value, transmissionGain: -1 } },
            },
          "transmission gain",
        ),
        excessTransmission: roomRefused({
              samples: dry,
              channels: 1,
              sampleRate: 100,
              response: { ...availableAcross, value: { ...availableAcross.value, transmissionGain: 2 } },
            },
          "transmission gain",
        ),
        nullReverberation: roomRefused({
              samples: dry,
              channels: 1,
              sampleRate: 100,
              response: {
                ...availableSame,
                value: { ...availableSame.value, reverberationTimeSeconds: null },
              },
            },
          "reverberation time",
        ),
        zeroReverberation: roomRefused({
              samples: dry,
              channels: 1,
              sampleRate: 100,
              response: { ...availableSame, value: { ...availableSame.value, reverberationTimeSeconds: 0 } },
            },
          "reverberation time",
        ),
        nullRatio: roomRefused({
              samples: dry,
              channels: 1,
              sampleRate: 100,
              response: { ...availableSame, value: { ...availableSame.value, directToDiffuseRatio: null } },
            },
          "direct-to-diffuse ratio",
        ),
        zeroRatio: roomRefused({
              samples: dry,
              channels: 1,
              sampleRate: 100,
              response: { ...availableSame, value: { ...availableSame.value, directToDiffuseRatio: 0 } },
            },
          "direct-to-diffuse ratio",
        ),
      }, {
        zeroChannels: true,
        zeroRate: true,
        incompleteFrame: true,
        emptyPcm: true,
        nullTransmission: true,
        negativeTransmission: true,
        excessTransmission: true,
        nullReverberation: true,
        zeroReverberation: true,
        nullRatio: true,
        zeroRatio: true,
      }, "PCM application refuses invalid clocks, shapes, and path-specific facts");
  });

  test("supported room paths retain an impulse onset and add a delayed tail without changing the caller's dry buffer", (): void => {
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

    const outdoor: ReturnType<
      typeof deriveInteriorAcousticResponse
    > = deriveInteriorAcousticResponse({
      sourceSpace: null,
      listenerSpace: null,
      inputRevision: digest,
      request: null,
      profile,
    });

    if (!same.success || !across.success)
      throw new Error("positive acoustic responses unexpectedly unavailable");

    const dry: Float32Array = Float32Array.from([1, 0]);

    const wet: Float32Array = applyInteriorAcousticResponse({
      samples: dry,
      channels: 1,
      sampleRate: 100,
      response: same,
    });

    const transmitted: Float32Array =
      applyInteriorAcousticResponse({
        samples: dry,
        channels: 1,
        sampleRate: 100,
        response: across,
      });

    const outdoors: Float32Array =
      applyInteriorAcousticResponse({
        samples: dry,
        channels: 1,
        sampleRate: 100,
        response: outdoor,
      });

    assert.ok(test12ValuesClose(
        {
          wetStartsDry: wet[0],
          wetHasTail:
            wet.length > dry.length &&
            wet.slice(1).some((x: number): boolean => x !== 0),
          transmitted: nclose(transmitted[0]!, 0.1),
          outdoorBytes: Buffer.from(outdoors.buffer).equals(
            Buffer.from(dry.buffer),
          ),
        },
        {
          wetStartsDry: 1,
          wetHasTail: true,
          transmitted: true,
          outdoorBytes: true,
        },
      ), "the bounded tier adds a finite tail, transmits across rooms, and copies outdoors");
    assert.ok(test12ValuesClose(Array.from(dry), [1, 0]), "supported paths retain their borrowed dry samples");
  });
});
