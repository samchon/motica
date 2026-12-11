import { AutoMovieEngineFilmTolerance, AutoMovieEngineVector3 } from "@automovie/engine";
import { strict as assert } from "node:assert";

import type { checkSceneTakes } from "./checkSceneTakes";
import { requireSceneResult } from "./requireSceneResult";

/** The handler and the cart share the animals' displayed routes. */
export const checkAnimalDraft: checkSceneTakes.IReader = {
  scene: "dog-and-ox",
  takes: [0],
  read: ({ performance }): void => {
    const dog: ReturnType<typeof performance.site> = performance.site("dog", "lead");
    const ox: ReturnType<typeof performance.site> = performance.site("ox", "hitch");
    const cart: ReturnType<typeof performance.site> = performance.site("ox-cart", "coupling");
    const end = Math.min(2, performance.end);
    assert(AutoMovieEngineVector3.distance(requireSceneResult(dog(0)).position, requireSceneResult(dog(end)).position) > 0.5);
    assert(AutoMovieEngineVector3.distance(requireSceneResult(cart(0)).position, requireSceneResult(cart(end)).position) > 0.5);
    for (const time of [0, end / 2, end]) {
      const gap: number = AutoMovieEngineVector3.distance(requireSceneResult(ox(time)).position, requireSceneResult(cart(time)).position);
      assert(gap <= AutoMovieEngineFilmTolerance.SITE, `The cart coupling misses the posed ox at ${time} s`);
    }
  },
};
