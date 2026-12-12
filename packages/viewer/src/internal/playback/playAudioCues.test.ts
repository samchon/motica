import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { playAudioCues } from "./playAudioCues";

describe("playAudioCues", (): void => {
  test("wires each active cue through gain and panner with exact start parameters and stops idempotently", (): void => {
    interface IStarted {
      buffer: AudioBuffer | null;
      playbackRate: number;
      gain: number;
      pan: number;
      startArgs: readonly [number, number, number];
      stopped: number;
      disconnected: number;
      chain: string[];
    }
    const started: IStarted[] = [];
    const destination = { name: "destination" } as unknown as AudioDestinationNode;
    const context = {
      currentTime: 10,
      destination,
      createBufferSource: (): AudioBufferSourceNode => {
        const entry: IStarted = {
          buffer: null,
          playbackRate: 1,
          gain: 1,
          pan: 0,
          startArgs: [0, 0, 0],
          stopped: 0,
          disconnected: 0,
          chain: [],
        };
        started.push(entry);
        const source = {
          get buffer(): AudioBuffer | null {
            return entry.buffer;
          },
          set buffer(value: AudioBuffer | null) {
            entry.buffer = value;
          },
          playbackRate: {
            get value(): number {
              return entry.playbackRate;
            },
            set value(value: number) {
              entry.playbackRate = value;
            },
          },
          connect: (target: { name?: string }): unknown => {
            entry.chain.push(target.name ?? "node");
            return target;
          },
          start: (when: number, offset: number, duration: number): void => {
            entry.startArgs = [when, offset, duration];
          },
          stop: (): void => {
            entry.stopped += 1;
            if (entry.stopped === 1 && started.indexOf(entry) === 0)
              throw new Error("already ended");
          },
          disconnect: (): void => {
            entry.disconnected += 1;
          },
        };
        return source as unknown as AudioBufferSourceNode;
      },
      createGain: (): GainNode => {
        const entry: IStarted = started[started.length - 1]!;
        const node = {
          name: "gain",
          gain: {
            set value(value: number) {
              entry.gain = value;
            },
          },
          connect: (target: { name?: string }): unknown => {
            entry.chain.push(target.name ?? "node");
            return target;
          },
        };
        return node as unknown as GainNode;
      },
      createStereoPanner: (): StereoPannerNode => {
        const entry: IStarted = started[started.length - 1]!;
        const node = {
          name: "panner",
          pan: {
            set value(value: number) {
              entry.pan = value;
            },
          },
          connect: (target: { name?: string }): unknown => {
            entry.chain.push(target.name ?? "node");
            return target;
          },
        };
        return node as unknown as StereoPannerNode;
      },
    } as unknown as AudioContext;

    const bufferA = { duration: 10 } as unknown as AudioBuffer;
    const bufferB = { duration: 4 } as unknown as AudioBuffer;
    const bufferC = { duration: 4 } as unknown as AudioBuffer;
    const playback = playAudioCues({
      context,
      decoded: { a: bufferA, b: bufferB, c: bufferC },
      cues: [
        { asset: "a", seconds: 0, gain: 0.5, offsetSeconds: 1 },
        { asset: "missing", seconds: 4, gain: 1 },
        { asset: "b", seconds: 5, gain: 0.8, durationSeconds: 2, rate: 0.5, pan: -0.75 },
        { asset: "c", seconds: 0, gain: 1, durationSeconds: 1 },
      ],
      seconds: 2,
      rate: 2,
    });

    assert(!playback.success && playback.value !== null);
    assert.equal(playback.errors[0]?.path, "cues[1].asset");
    const stop = playback.value;
    assert.equal(started.length, 2);
    assert.equal(started[0]!.buffer, bufferA);
    assert.equal(started[0]!.playbackRate, 2);
    assert.equal(started[0]!.gain, 0.5);
    assert.equal(started[0]!.pan, 0);
    // start.delay=0, start.offset=3, start.duration=3.5, source duration = 3.5 * 2 = 7
    assert.deepEqual(started[0]!.startArgs, [10, 3, 7]);
    assert.deepEqual(started[0]!.chain, ["gain", "panner", "destination"]);

    assert.equal(started[1]!.buffer, bufferB);
    assert.equal(started[1]!.playbackRate, 1);
    assert.equal(started[1]!.gain, 0.8);
    assert.equal(started[1]!.pan, -0.75);
    // start.delay=1.5, start.offset=0, start.duration=1, source duration = 1 * 1 = 1
    assert.deepEqual(started[1]!.startArgs, [11.5, 0, 1]);
    assert.deepEqual(started[1]!.chain, ["gain", "panner", "destination"]);

    // Stopping continues past an already-ended source and is idempotent on repeat calls.
    stop();
    stop();
    assert.equal(started[0]!.stopped, 1);
    assert.equal(started[0]!.disconnected, 1);
    assert.equal(started[1]!.stopped, 1);
    assert.equal(started[1]!.disconnected, 1);
  });
});
