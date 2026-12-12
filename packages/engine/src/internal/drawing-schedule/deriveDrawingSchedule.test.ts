import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieDrawingSchedule, IAutoMovieDrawingScheduleRow } from "@automovie/interface";

import { canonicalDrawingEnvironment } from "../test/engine/canonicalDrawingEnvironment";

import { deriveDrawingSchedule } from "./deriveDrawingSchedule";

function readSchedule(input: Parameters<typeof deriveDrawingSchedule>[0]): IAutoMovieDrawingSchedule {
  const result = deriveDrawingSchedule(input);
  assert.ok(result.success);
  return result.value;
}

const marks = (schedule: IAutoMovieDrawingSchedule): string[][] =>
  schedule.rows.map((row: IAutoMovieDrawingScheduleRow): string[] => [row.mark, ...row.members]);

void test("groups like openings into one row and marks rows per kind", (): void => {
  const environment = canonicalDrawingEnvironment();
  environment.openings.push({ ...environment.openings[2]!, id: "vent-2" });
  const schedule: IAutoMovieDrawingSchedule = readSchedule({ environment, subject: "opening" });
  assert.equal(schedule.protocol, "automovie.drawing-schedule.v1");
  assert.equal(schedule.total, 4);
  assert.deepEqual(marks(schedule), [["door-01", "front-door"], ["vent-01", "vent", "vent-2"], ["window-01", "oculus"]]);
  assert.equal(schedule.rows[1]!.count, 2);
});

void test("keeps each space in its own row", (): void => {
  const schedule: IAutoMovieDrawingSchedule = readSchedule({ environment: canonicalDrawingEnvironment(), subject: "space" });
  assert.equal(schedule.rows.length, 3);
  assert.ok(schedule.rows.every((row: IAutoMovieDrawingScheduleRow): boolean => row.count === 1));
});

void test("orders connector rows by kind and digests the same inputs identically", (): void => {
  const schedule: IAutoMovieDrawingSchedule = readSchedule({ environment: canonicalDrawingEnvironment(), subject: "connector" });
  assert.deepEqual(marks(schedule), [["ramp-01", "service-ramp"], ["stair-01", "roof-stair"]]);
  assert.equal(schedule.digest, readSchedule({ environment: canonicalDrawingEnvironment(), subject: "connector" }).digest);
});
