import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanAuditPartner,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";

import { auditStanceMotion } from "../test/motions/auditStanceMotion";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { readHumanAuditSampleTimes } from "../motion-audit-timing/readHumanAuditSampleTimes";
import { NANOMETRE } from "./auto-movie-motion-human-audit-tangle-margin/NANOMETRE";
import type { IHumanAuditPartnerPlaced } from "./IHumanAuditPartnerPlaced";
import type { IHumanAuditPartnerRecord } from "./IHumanAuditPartnerRecord";
import { placeHumanAuditPartners } from "./placeHumanAuditPartners";
import { prepareHumanAuditPartnerRecord } from "./prepareHumanAuditPartnerRecord";

describe("prepareHumanAuditPartnerRecord", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  // Two average men in the quiet stance, five samples over 1 s, placed by the
  // audit itself; only their travel is then replaced with hand-set values.
  const times: number[] = readHumanAuditSampleTimes(0, 1, 4);
  const people: IAutoMovieMotionHumanAuditPartner.IPerson[] = [
    { subject: "a", body },
    { subject: "b", body },
  ];
  const placed: IHumanAuditPartnerPlaced[] = placeHumanAuditPartners(
    auditStanceMotion(body),
    people,
    times,
  ).placed;
  const one: IHumanAuditPartnerPlaced = placed[0]!;
  const other: IHumanAuditPartnerPlaced = placed[1]!;
  const parts: number = other.model.parts.length;
  // The probing person's part 1 moves 0.1 m per sample and its part 0 a
  // hundred metres; the other's part 2 moves 0.2 m per sample.
  const travel = (rate: (part: number) => number): Float64Array[] =>
    times.map((_: number, k: number): Float64Array =>
      Float64Array.from({ length: parts }, (_: unknown, p: number) => rate(p) * k),
    );
  const from: IHumanAuditPartnerPlaced = {
    ...one,
    travelled: travel((p: number) => (p === 1 ? 0.1 : p === 0 ? 100 : 0)),
  };
  const to: IHumanAuditPartnerPlaced = {
    ...other,
    travelled: travel((p: number) => (p === 2 ? 0.2 : 0)),
  };
  const record: IHumanAuditPartnerRecord = prepareHumanAuditPartnerRecord(
    { from, to },
    1 * parts + 2,
    times.length,
  );

  test("starts due at the first sample with the nanometre a first depth must pass", () => {
    assert.equal(record.due, 0);
    assert.equal(record.recorded, NANOMETRE);
  });

  test("advances over the two indexed parts' summed travel, 0.3 m per sample", () => {
    // Sample 1 has moved 0.3 m < 0.5 m and is certified; sample 2 has moved
    // 0.6 m and is the first one read again.
    assert.deepEqual(record.advance(0, 0.5), { success: true, value: 2 });
    assert.deepEqual(record.advance(1, 0.5), { success: true, value: 3 });
    // 1.2 m to the last sample stays under a 2 m margin: past the grid's end.
    assert.deepEqual(record.advance(0, 2), { success: true, value: times.length });
  });

  test("reads the next sample where the margin certifies nothing or the grid ends", () => {
    assert.deepEqual(record.advance(0, 0), { success: true, value: 1 });
    assert.deepEqual(record.advance(times.length - 1, 2), { success: true, value: times.length });
  });
});
