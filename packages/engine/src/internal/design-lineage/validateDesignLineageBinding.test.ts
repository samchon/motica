import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieDesignLineage, IAutoMovieConstraintValidation } from "@automovie/interface";


import { validateDesignLineageBinding } from "./validateDesignLineageBinding";

const lineage = (subjects: string[], derived: string[]): IAutoMovieDesignLineage =>
  ({
    subjects: subjects.map((id: string) => ({ id })),
    derived: derived.map((id: string) => ({ id })),
  }) as unknown as IAutoMovieDesignLineage;
const paths = (result: IAutoMovieConstraintValidation): string[] =>
  result.success ? [] : result.errors.map((violation) => violation.path);

void test("binds subjects to published identities and keeps derived ids apart", (): void => {
  assert.equal(validateDesignLineageBinding({ lineage: lineage(["house"], ["plan"]), known: ["house"] }).success, true);
});

void test("refuses an unpublished subject and a derived id that collides", (): void => {
  const result: IAutoMovieConstraintValidation = validateDesignLineageBinding({
    lineage: lineage(["house", "shed"], ["plan", "house"]),
    known: ["house"],
  });
  assert.deepEqual(paths(result), ["$input.subjects[1].id", "$input.derived[1].id"]);
});
