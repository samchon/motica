import { AutoMovieRenderCapture } from "@automovie/render";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type { AutoMovieCliInspectTypes } from "../../inspect/AutoMovieCliInspectTypes";
import { formatInspectorUrl } from "./formatInspectorUrl";
import { readInspectHostOptions } from "./readInspectHostOptions";

describe("formatInspectorUrl", () => {
  test("keeps a bare URL and encodes query pairs in order", () => {
    const base: string = "http://127.0.0.1:8080/";
    const cases: readonly [
      readonly AutoMovieCliInspectTypes.QueryPair[],
      string,
    ][] = [
      [[], base],
      [
        [["parts", "hero/torso"], ["at", "1 2"]],
        base + "?parts=hero%2Ftorso&at=1+2",
      ],
    ];
    for (const [query, expected] of cases)
      assert.equal(formatInspectorUrl(base, query), expected);
  });

  test("retains repeated keys and distinguishes a literal plus from a space", () => {
    assert.equal(
      formatInspectorUrl("http://127.0.0.1:8080/", [
        ["tag", "A+B"],
        ["tag", "A B"],
        ["tag", "café & tea"],
      ]),
      "http://127.0.0.1:8080/?tag=A%2BB&tag=A+B&tag=caf%C3%A9+%26+tea",
    );
  });

  void test("prints the inspector request without host options and preserves the capture request grammar", () => {
    const input = AutoMovieRenderCapture.readArguments([
      "--module", "film.ts", "--port", "5174", "--props", "floor and wall.json",
      "--subject", "a&b c", "--parts", "hero/**", "--color", "hero/arm=ff8800",
      "--views", "front@ortho;0,1.6,4:0,1,0", "--at", "0.5,1.25",
    ]);
    const { request } = readInspectHostOptions(input);
    assert.deepEqual([...request.keys()], ["subject", "parts", "color", "views", "at"]);
    const planned = AutoMovieRenderCapture.parsePlanRequest(request);
    const base = "http://127.0.0.1:5174/";
    const address = formatInspectorUrl(base, AutoMovieRenderCapture.formatPlanRequest(planned));
    assert.equal(
      address,
      base + "?subject=a%26b+c&at=0.5%2C1.25&views=front%40ortho%3B0%2C1.6%2C4%3A0%2C1%2C0" +
        "&parts=hero%2F**&color=hero%2Farm%3Dff8800",
    );
    const readback = AutoMovieRenderCapture.parsePlanRequest(new URL(address).searchParams);
    assert.deepEqual(readback, planned);
    assert.deepEqual(readback.sampling, { kind: "at", seconds: [0.5, 1.25] });
    assert.deepEqual(readback.inspection.parts, ["hero/**"]);
    assert.deepEqual(readback.inspection.color, [{ pattern: "hero/arm", color: 0xff8800 }]);
  });
});
