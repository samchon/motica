import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieViewConic } from "@automovie/interface";

import { read } from "../engineViewConic/read";
import { prepare } from "../engineViewSectionField/prepare";
import { evaluate } from "./evaluate";

function prepared() {
  const made = prepare(
    [[3, 1, 0], [2, 0, 0], [4, 0, 0], [1, 0, 0]],
    [[0.2, 0, 0], [0.4, 0, 0], [0.6, 0, 0], [0.3, 0, 0]],
  );
  if (!made.success) throw new Error(made.errors[0]?.reason);
  return made.value;
}

test("keeps the numeric phase jet of conic and G2 rays", (): void => {
  const field = prepared();
  const phases: number[] = [0.7, 2.3];
  field.geometry.quarters.forEach((arc, q) => {
    if (arc.start !== null) phases.push((q * Math.PI) / 2 + arc.start.angle / 2);
    if (arc.end !== null) phases.push((q * Math.PI) / 2 + Math.PI / 2 - arc.end.angle / 2);
  });
  assert.ok(phases.length > 2);
  for (const phi of phases) {
    const ray: IAutoMovieViewConic.IRay = read(field.geometry, phi)!;
    const reading = evaluate(field, ray);
    if (!reading.success) return assert.fail(`${phi}: ${reading.errors[0]?.reason}`);
    assert.equal(reading.value[0], ray.radial[0]);
    assert.equal(reading.value[2], ray.radial[1]);
    assert.equal(reading.value[5], ray.radial[2]);
  }
});

test("refuses an unsupported ray descriptor", (): void => {
  const field = prepared();
  const ray: IAutoMovieViewConic.IRay = read(field.geometry, 0.7)!;
  assert.equal(evaluate(field, { ...ray, quarter: 4 }).success, false);
  assert.equal(evaluate(field, { ...ray, native: null }).success, false);
  assert.equal(evaluate(field, { ...ray, kind: "start", position: "interior", clock: null }).success, false);
});

test("refuses a G2 ray on a quarter without that end", (): void => {
  const field = prepared();
  const q: number = field.source.quarters.findIndex((arc) => arc.start === null);
  assert.ok(q >= 0);
  const ray: IAutoMovieViewConic.IRay = read(field.geometry, (q * Math.PI) / 2 + 0.3)!;
  const unsupported = evaluate(field, { ...ray, kind: "start", position: "interior", clock: 0 });
  assert.equal(unsupported.success, false);
  assert.match(unsupported.errors[0]!.reason, /no corresponding source preparation/);
});
