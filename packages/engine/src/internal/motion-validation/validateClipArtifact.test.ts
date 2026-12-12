import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieChannel,
  IAutoMovieClip,
  IAutoMovieConstraintViolation,
  IAutoMovieTrack,
} from "@automovie/interface";

import { validateClipArtifact } from "./validateClipArtifact";

const NODE_TRACK: IAutoMovieTrack = {
  channel: { kind: "node", node: "hips", path: "translation" },
  interpolation: "linear",
  times: [0, 2],
  values: [0, 0, 0, 1, 0, 0],
};

const POINTER_TRACK: IAutoMovieTrack = {
  channel: { kind: "pointer", pointer: "/lights/key/intensity", valueType: "scalar" },
  interpolation: "linear",
  times: [0, 2],
  values: [0, 1],
};

function clip(duration: number, tracks: IAutoMovieTrack[]): IAutoMovieClip {
  return { id: "c", name: null, duration, loop: "none", tracks };
}

function check(
  value: IAutoMovieClip,
  channelGate?: Parameters<typeof validateClipArtifact>[3],
): IAutoMovieConstraintViolation[] {
  const violations: IAutoMovieConstraintViolation[] = [];
  validateClipArtifact(value, "$c", violations, channelGate);
  return violations;
}

describe("validateClipArtifact", (): void => {
  test("a positive duration with distinct in-range node tracks admits nothing", (): void => {
    assert.deepEqual(
      check(
        clip(2, [
          NODE_TRACK,
          { ...NODE_TRACK, channel: { kind: "node", node: "hips", path: "scale" } },
        ]),
      ),
      [],
    );
  });

  test("a zero duration is one exclusive-bound range finding", (): void => {
    assert.deepEqual(check(clip(0, [])), [
      {
        kind: "range",
        path: "$c.duration",
        expected: "clip duration must be > 0, but was 0",
        value: 0,
        severity: "error",
      },
    ]);
  });

  test("a repeated channel is reported once, at the later track", (): void => {
    assert.deepEqual(
      check(clip(2, [NODE_TRACK, NODE_TRACK])).map(({ kind, path }) => [kind, path]),
      [["type", "$c.tracks[1].channel"]],
    );
  });

  test("the default gate refuses a non-node channel before the track's shape faults", (): void => {
    assert.deepEqual(
      check(clip(2, [{ ...POINTER_TRACK, times: [0, 3] }])).map(({ kind, path }) => [kind, path]),
      [
        ["type", "$c.tracks[0].channel.kind"],
        ["temporal", "$c.tracks[0].times[1]"],
      ],
    );
  });

  test("shape faults are prefixed with the track and its field", (): void => {
    const [fault] = check(clip(2, [{ ...NODE_TRACK, times: [0, 3] }]));
    assert.equal(fault?.path, "$c.tracks[0].times[1]");
    assert.match(fault?.expected ?? "", /^track /);
  });

  test("a supplied gate replaces the node requirement", (): void => {
    const gated: string[] = [];
    assert.deepEqual(
      check(clip(2, [POINTER_TRACK]), (_channel: IAutoMovieChannel, path: string): void => {
        gated.push(path);
      }),
      [],
    );
    assert.deepEqual(gated, ["$c.tracks[0].channel"]);
  });

  test("a channel repeated with its fields in another order is still one target", (): void => {
    assert.deepEqual(
      check(
        clip(2, [
          NODE_TRACK,
          { ...NODE_TRACK, channel: { path: "translation", node: "hips", kind: "node" } },
        ]),
      ).map(({ kind, path, expected }) => [kind, path, expected]),
      [["type", "$c.tracks[1].channel", "clip track channel \"node:hips:translation\" must be unique"]],
    );
  });

  test("one pointer written as two value types is one target", (): void => {
    assert.deepEqual(
      check(
        clip(2, [POINTER_TRACK, { ...POINTER_TRACK, channel: { kind: "pointer", pointer: "/lights/key/intensity", valueType: "vec2" }, values: [0, 0, 1, 1] }]),
        (): void => {},
      ).map(({ kind, path }) => [kind, path]),
      [["type", "$c.tracks[1].channel"]],
    );
  });
});

