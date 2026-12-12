import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanVerdicts } from "@automovie/interface";

import { inspectHumanVerdictReport } from "./inspectHumanVerdictReport";

describe("inspectHumanVerdictReport", () => {
  // Performers whose names and paths count their reads.
  const crowd = (count: number): { performers: IAutoMovieMotionHumanVerdicts.IPerformer[]; reads: () => number } => {
    let reads: number = 0;
    const performers = Array.from({ length: count }, (_: unknown, i: number) => {
      const subject: string = `p${i}`;
      const path: string = `/people/${String(count - i).padStart(4, "0")}`;
      return {
        get subject(): string {
          ++reads;
          return subject;
        },
        get path(): string {
          ++reads;
          return path;
        },
        airborne: false,
      };
    });
    return { performers, reads: () => reads };
  };
  const finding = (
    check: string,
    subject: string,
    value: number,
    time: number,
    where: string = "here",
  ): IAutoMovieMotionHumanVerdicts.IFinding => ({ check, subject, act: "", instance: 0, value, limit: 0.01, time, where });
  const report = (findings: IAutoMovieMotionHumanVerdicts.IFinding[]): IAutoMovieMotionHumanVerdicts.IReport => ({
    clean: findings.length === 0,
    findings,
    unended: [],
  });

  test("groups by bound and subject in first-finding order, keeping the worst and earliest", () => {
    const { performers } = crowd(4);
    const packet = inspectHumanVerdictReport(
      report([
        finding("partner", "p2+p3", 0.02, 1),
        finding("floor", "p1", 0.03, 2),
        finding("partner", "p2+p3", 0.05, 3),
        finding("partner", "p2+p3", 0.05, 0.5),
        finding("timing", "p0", 0, 0, "a"),
        finding("floor", "p1", 0.01, 0),
        finding("timing", "p0", 0, 0, "b"),
      ]),
      performers,
    );
    assert.deepEqual(
      packet.findings.map(({ key, paths, witness }) => [key, paths, witness]),
      [
        [
          "p2+p3",
          ["/people/0001", "/people/0002"],
          {
            rank: 0.05,
            time: { filmTime: 0.5 },
            measurements: [
              { name: "partner", value: 0.05, limit: 0.01, unit: "m" },
              { name: "seconds", value: 0.5, unit: "s" },
            ],
          },
        ],
        [
          "p1",
          ["/people/0003"],
          {
            rank: 0.03,
            time: { filmTime: 2 },
            measurements: [
              { name: "floor", value: 0.03, limit: 0.01, unit: "m" },
              { name: "seconds", value: 2, unit: "s" },
            ],
          },
        ],
        ["p0", ["/people/0004"], { rank: 2, measurements: [{ name: "faults", value: 2, unit: "faults" }] }],
      ],
    );
    assert.equal(packet.findings[2]!.message, "p0 timing: a; b");
  });

  test("names a subject that is both a performer and a pair by the one met first", () => {
    const performers: IAutoMovieMotionHumanVerdicts.IPerformer[] = [
      { subject: "a", path: "/a", airborne: false },
      { subject: "b", path: "/b", airborne: false },
      { subject: "a+b", path: "/ab", airborne: false },
      { subject: "c", path: "/c", airborne: false },
    ];
    const named = (subject: string) =>
      inspectHumanVerdictReport(report([finding("partner", subject, 1, 0)]), performers).findings[0]!.paths;
    assert.deepEqual(named("a+b"), ["/a", "/b"]);
    assert.deepEqual(named("b+c"), ["/b", "/c"]);
    assert.throws(() => named("c+a"), /names no performer or pair given/);
  });

  test("reads the performers a bounded number of times per finding, however many", () => {
    // Each finding names a pair of the last performers, the farthest a
    // search in report order would walk.
    const read = (count: number, findings: number): number => {
      const { performers, reads } = crowd(count);
      const named = Array.from({ length: findings }, (_: unknown, f: number) =>
        finding("partner", `p${count - 2}+p${count - 1}`, f, f),
      );
      inspectHumanVerdictReport(report(named), performers);
      return reads();
    };
    for (const count of [12, 300]) assert.ok(read(count, 41) - read(count, 1) <= 40 * 4);
  });
});
