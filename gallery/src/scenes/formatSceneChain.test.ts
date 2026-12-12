import assert from "node:assert/strict";
import { test } from "vitest";

import type { IPlaygroundComposition } from "../playground/structures/IPlaygroundComposition";
import { SceneBuild } from "./data/SceneBuild";
import { formatSceneChain } from "./formatSceneChain";

test("the generated composition admits each fitted piece independently", (): void => {
  const composition: IPlaygroundComposition = {
    version: 3,
    seed: "fitted-costume-source",
    performers: [SceneBuild.person("ser", "m1", 0, 0, 0, [])],
    mutuals: [],
    objects: [
      SceneBuild.fitted("piece", "cuirass", "ser", "chest"),
      SceneBuild.fitted("helmet", "closedHelmet", "ser", "head"),
      SceneBuild.fitted("other-helmet", "closedHelmet", "missing", "head"),
    ],
  };
  const code: string = formatSceneChain(composition, {
    rows: {}, mutuals: [], frames: [], formats: [],
  });
  assert.match(code, /const piece_ = readResult\(archetypes\.AutoMovieArchetypeArmour\.create\(/);
  assert.match(code, /piece_ === null \? \{\} : \{ chest: piece_ \}/);
  assert.match(code, /helmet === null \? \{\} : \{ head: helmet \}/);
  assert.match(code, /readResult\(archetypes\.AutoMovieArchetypeArmour\.assembleCostumeArmour\(.*pieces: serCostumePieces/);
  assert.match(code, /for \(const piece of serCostume\) if \(!\(piece\.model === piece_ \|\| piece\.model === helmet\)\)/);
  assert.match(code, /piece_Fitting === undefined \? null :/);
  assert.match(code, /"worn\.subject"/);
  assert.match(code, /const other_helmet: archetypes\.AutoMovieArchetypeArmour\.IAssemblyModel \| null = null;/);
  assert.match(code, /props: props\.filter\(\(prop\): prop is IAutoMovieMotionHumanProp => prop !== null\)/);
});
