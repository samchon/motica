import type {
  IAutoMovieHumanBodyTree,
  IAutoMovieLoftContract,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { humanBodyTreeRealize } from "./humanBodyTreeRealize";

test("a missing view source reaches the body tree with its original invocation key", (): void => {
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [];
  const tree: IAutoMovieHumanBodyTree.IOutput = humanBodyTreeRealize(
    "body",
    { type: "source", name: "arm", source: "arm.left" },
    { count: 8, tolerance: 0.01, grazing: 0.1, gap: 1 },
    diagnostics,
    new Map(),
  );
  assert.deepEqual(tree.chains, []);
  assert.deepEqual(tree.body.faces, []);
  assert.equal(diagnostics.length, 1);
  const record: IAutoMovieLoftContract.IDiagnostic = diagnostics[0]!;
  assert.equal(record.producer, "tree.arm");
  assert.equal(record.contract, "source");
  assert.equal(record.findings?.length, 1);
  const finding: NonNullable<typeof record.findings>[number] = record.findings![0]!;
  assert.equal(finding.domain, "geometry");
  assert.equal(finding.kind, "construction");
  assert.equal(finding.severity, "error");
  assert.equal(finding.path, "$input.source");
  assert.equal(finding.value, "arm.left");
  assert.equal(finding.reason, "evaluated source arm.left is absent from this invocation");
  assert.equal(record.detail, finding.reason);
  assert.match(finding.fix, /arm\.left/);
});
