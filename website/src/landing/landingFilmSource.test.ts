import assert from "node:assert/strict";
import { test } from "vitest";

import { SCENES } from "@automovie/gallery";
import type { IScene } from "@automovie/gallery";

import type { ILandingFilm } from "./ILandingFilm";
import { LANDING_FILM } from "./LANDING_FILM";
import { landingFilmSource } from "./landingFilmSource";

/** Find the actual scene the landing page stages. */
function round(): IScene {
  const scene = SCENES.find(({ id }) => id === "kickboxing-round");
  assert.ok(scene?.composition, "the landing round is composed");
  return scene;
}

test("the landing modules print the full round with the published defences", () => {
  const sources = landingFilmSource(round(), LANDING_FILM);
  assert.equal(sources.length, 2);
  const [first, second] = sources.map((source) => source.join("\n"));
  assert.equal(first!.match(/\.play\(/gu)?.length, 16);
  assert.equal(second!.match(/\.play\(/gu)?.length, 17);
  assert.match(first!, /AutoMovieMotionHumanStrike\.defend/u);
  for (const kind of ["sway", "parry", "cover", "check"])
    assert.ok(first!.includes(`kind: "${kind}"`), `the first exchange uses ${kind}`);
  assert.ok(second!.includes('import { firstExchange } from "./firstExchange";'));
  for (const kind of ["roll", "highBlock"])
    assert.ok(second!.includes(`kind: "${kind}"`), `the second exchange uses ${kind}`);
  assert.ok(second!.includes('of: "kr-ko", event: "impact"'));
  assert.match(second!, /@evidence \S+#s01-b05/u);
});

test("the landing source refuses a screenplay that leaves an action between beats", () => {
  assert.throws(() => landingFilmSource(round(), {
    ...LANDING_FILM,
    beats: LANDING_FILM.beats.map((beat): ILandingFilm.IBeat => beat.anchor === "s01-b01"
      ? { ...beat, spans: { ...beat.spans, blu: [0, 2] } }
      : beat),
  }), /s01-b02 must start blu's chain at action 3/u);
});
