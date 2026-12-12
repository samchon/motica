import assert from "node:assert/strict";
import type { IAutoMovieHumanVisemeWeights } from "@automovie/interface";
import { test } from "vitest";

import { HUMAN_CAPTURE_VISEMES } from "./HUMAN_CAPTURE_VISEMES";
import type { IHumanCapturePhrase } from "./IHumanCapturePhrase";
import { prepareHumanCapturePhrase } from "./prepareHumanCapturePhrase";

test("the line articulates every isolated mouth on the dialogue clock", (): void => {
  const phrase: IHumanCapturePhrase = prepareHumanCapturePhrase("speaker");
  const peaks: Set<string> = new Set();
  for (let frame: number = 0; frame < phrase.frames; ++frame) {
    const weights: IAutoMovieHumanVisemeWeights = phrase.at(frame);
    let peak: number = 0;
    let strongest: string = "";
    for (const [name, weight] of Object.entries(weights))
      if (weight > peak) {
        strongest = name;
        peak = weight;
      }
    peaks.add(strongest);
  }
  assert.deepEqual(peaks, new Set(HUMAN_CAPTURE_VISEMES));
});
