import assert from "node:assert/strict";
import { test } from "vitest";
import { prepare } from "../engineViewSectionField/prepare";
import { validate } from "./validate";

function prepared() {
  const made = prepare(
    [[3, 1, 0], [2, 0, 0], [4, 0, 0], [1, 0, 0]],
    [[0.2, 0, 0], [0.4, 0, 0], [0.6, 0, 0], [0.3, 0, 0]],
  );
  if (!made.success) throw new Error(made.errors[0]?.reason);
  return made.value;
}

test("certifies a preparation against its own numeric copy", (): void => {
  assert.equal(validate(prepared()), null);
});

test("names a failure or the first differing quarter", (): void => {
  const field = prepared();
  assert.equal(validate({ ...field, geometry: { ...field.geometry, failure: "refused" } }), "refused");
  assert.match(validate({ ...field, geometry: { ...field.geometry, quarters: field.geometry.quarters.slice(0, 3) } })!, /four explicit/);
  const quarters = field.geometry.quarters.map((arc) => ({ ...arc }));
  quarters[1] = { ...quarters[1]!, guides: [quarters[1]!.guides[0], quarters[1]!.guides[1] + 1e-12] };
  assert.match(validate({ ...field, geometry: { ...field.geometry, quarters } })!, /quarter 1 are malformed or differ/);
});
