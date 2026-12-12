import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { admitDrawControlPasses } from "./admitDrawControlPasses";
import { requireVideoValue } from "../test/requireVideoValue";

describe("admitDrawControlPasses", (): void => {
  test("keeps the named guide passes in request order", (): void => {
    assert.deepEqual(requireVideoValue(admitDrawControlPasses(["pose", "depth"])), ["pose", "depth"]);
    assert.deepEqual(requireVideoValue(admitDrawControlPasses([])), []);
  });

  test("refuses beauty as the film itself, a name that is no guide pass and a repeat", (): void => {
    const cases: IRefusal[] = [
      { passes: ["beauty"], index: 0, reason: /is the film itself/u },
      { passes: ["faces"], index: 0, reason: /"faces" is not a guide pass/u },
      { passes: ["pose", "pose"], index: 1, reason: /"pose" is named twice/u },
    ];
    for (const { passes, index, reason } of cases) {
      const result: ReturnType<typeof admitDrawControlPasses> = admitDrawControlPasses(passes);
      assert.equal(result.success, false);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.path, `$input.controls.passes[${index}]`);
      assert.match(result.errors[0]?.reason ?? "", reason);
    }
  });
});

interface IRefusal {
  passes: string[];
  index: number;
  reason: RegExp;
}
