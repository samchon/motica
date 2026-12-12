import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieFluidDomain } from "@automovie/interface";
import { derivedId } from "./derivedId";

const DOMAIN: Pick<IAutoMovieFluidDomain, "id" | "sources" | "drains"> = {
  id: "floor",
  sources: [{ id: "bath/tap", column: 0, row: 0, flowRate: 0, start: 0, end: null }],
  drains: [{ id: "bath/gully", column: 0, row: 0, flowRate: 0, start: 0, end: null, sillLevel: 0 }],
};

void test("names a lowered source or drain zone/port", (): void => {
  const source: ReturnType<typeof derivedId> = derivedId("bath", "gully", DOMAIN, "source");
  const drain: ReturnType<typeof derivedId> = derivedId("bath", "tap", DOMAIN, "drain");
  assert.deepEqual(source, { success: true, value: "bath/gully" });
  assert.deepEqual(drain, { success: true, value: "bath/tap" });
});

void test("refuses a name the domain already declares for that kind", (): void => {
  const source: ReturnType<typeof derivedId> = derivedId("bath", "tap", DOMAIN, "source");
  const drain: ReturnType<typeof derivedId> = derivedId("bath", "gully", DOMAIN, "drain");
  assert.equal(source.success, false);
  assert.equal(drain.success, false);
  assert.equal(source.value, null);
  assert.equal(drain.value, null);
  assert.equal(source.errors[0]?.path, "$input.domain.sources[0].id");
  assert.equal(drain.errors[0]?.path, "$input.domain.drains[0].id");
  assert.equal(source.errors[0]?.value, "bath/tap");
  assert.equal(drain.errors[0]?.value, "bath/gully");
  assert.match(source.errors[0]!.reason, /already declares a source named "bath\/tap"/);
  assert.match(drain.errors[0]!.reason, /already declares a drain named "bath\/gully"/);
});
