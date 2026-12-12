import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanFootFrame,
  IAutoMovieHumanFootInterimAnkleSource,
  IAutoMovieHumanFootPart,
  IAutoMovieHumanLegWalk,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { M_AVERAGE } from "../../test/people/M_AVERAGE";
import { humanBodyAnatomyResolve } from "../../body-anatomy/body-anatomy/humanBodyAnatomyResolve";
import { humanFootBreadthMeasure } from "../foot-breadth/humanFootBreadthMeasure";
import { humanFootInterimPrepare } from "./humanFootInterimPrepare";
import { humanFootPartSource } from "../foot-part/humanFootPartSource";
import { humanSiteControlsPrepare } from "../../calibration/site-controls/humanSiteControlsPrepare";
import { humanSiteDefinitionPublish } from "../../calibration/site-definition/humanSiteDefinitionPublish";


const foot: IAutoMovieHumanFootPart.IInput = {
  name: "foot.left",
  heel: [0, 0, 0],
  along: [1, 0, 0],
  height: 20,
  length: 200,
  poles: [0, 1],
  side: "left",
  order: 16,
  gap: 10,
  metatarsal: {
    span: [80, 120],
    breadth: 40,
    supports: { lateral: 25, medial: 15 },
    transverseScale: 1,
  },
  sites: [0.4, 0.6].map<IAutoMovieHumanFootPart.IInputSite>((share) => ({
    site: share === 0.4 ? "near" : "far",
    law: {
      share,
      edges: [25, 25, -20, -15],
      fullness: { type: "shoulder", shoulder: 0.4 },
    },
  })),
};

void test("reads the same authored millimetre breadth from controls and from a published foot", () => {
  const controls = humanSiteControlsPrepare(humanFootPartSource(foot));
  const published = humanSiteDefinitionPublish(controls);
  assert.ok(controls.controls);
  assert.ok(published.part);
  const measured = humanFootBreadthMeasure(foot, [], controls);
  assert.ok(measured.success);
  assert.ok(measured.value.breadth >= 40 - 1e-8);
  assert.deepEqual(humanFootBreadthMeasure(foot, [], published), measured);
  const refused: ReturnType<typeof humanFootBreadthMeasure> = humanFootBreadthMeasure(foot, [], {
    ...published,
    controls: null,
    diagnostics: [{
      producer: "view.foot.left",
      level: 2,
      contract: "control admission",
      detail: "The retained controls refused this outline.",
    }],
  });
  if (refused.success) assert.fail("The retained outline refusal was ignored.");
  assert.equal(refused.value, null);
  assert.deepEqual(refused.errors.map(({ path, reason }) => [path, reason]), [
    ["$input.definition", "The retained controls refused this outline."],
  ]);
});

void test("rejects a displaced ankle without reading the fallback or completing the retained leg", () => {
  const published = humanSiteDefinitionPublish(
    humanSiteControlsPrepare(humanFootPartSource(foot)),
  );
  const part = published.part;
  assert.ok(part);
  const ankleStation: number = 80;
  const completed: IAutoMovieHumanLegWalk.IDefinition = { ...published, ankleStation };
  const retained: IAutoMovieHumanFootInterimAnkleSource = {
    ankleStation,
    source: {
      part: {
        name: part.name,
        get axis(): IAutoMovieViewPart["axis"] {
          return assert.fail("The explicitly retained axis should own this read.");
        },
      },
      axis: part.axis,
      complete: () => assert.fail("An invalid ankle must not request the complete leg."),
    },
  };
  const dimensions: IAutoMovieHumanFootFrame.IDimensions = { length: 200, breadth: 40, ankle: 60 };
  const measures = humanBodyAnatomyResolve(M_AVERAGE.params);
  const anchor = part.axis.at(ankleStation).origin;
  const displaced: AutoMovieVector3Tuple = [anchor[0], anchor[1], anchor[2] - 1];
  for (const source of [completed, retained, { ...completed, ...retained }])
    assert.throws(
      () => humanFootInterimPrepare("left", dimensions, displaced, source, measures, 1),
      /The left public ankle misses its actual leg source by 1 mm/u,
    );
  assert.throws(
    () => humanFootInterimPrepare("left", dimensions, displaced, { ...completed, part: null }, measures, 1),
    /The left foot needs its actual prepared leg source/u,
  );
});
