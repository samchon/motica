import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanAuditMotion,
  IAutoMovieMotionHumanAuditPartner,
  IAutoMovieMotionHumanBody,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { auditStanceMotion } from "../test/motions/auditStanceMotion";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { prepareHumanColliderPlacement } from "../collider-placement/prepareHumanColliderPlacement";
import { readHumanAuditSampleTimes } from "../motion-audit-timing/readHumanAuditSampleTimes";
import type { IEnteringFrame } from "./auto-movie-motion-human-audit-tangle-margin/IEnteringFrame";
import { prepareEnteringFrame } from "./auto-movie-motion-human-audit-tangle-margin/prepareEnteringFrame";
import { prepareTravel } from "./auto-movie-motion-human-audit-tangle-margin/prepareTravel";
import type { IHumanAuditPartnerPlaced } from "./IHumanAuditPartnerPlaced";
import type { IHumanAuditPartners } from "./IHumanAuditPartners";
import { measureHumanAuditPartnerPair } from "./measureHumanAuditPartnerPair";
import { placeHumanAuditPartners } from "./placeHumanAuditPartners";

describe("placeHumanAuditPartners", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  // Twelve average men in the quiet stance for 1 s, read at 4 Hz: a row of
  // ten two metres apart, and two beside it of whom the first walks into the
  // second at 1 m/s from a metre away, standing in its place at the end.
  const times: number[] = readHumanAuditSampleTimes(0, 1, 4);
  const people: IAutoMovieMotionHumanAuditPartner.IPerson[] = Array.from(
    { length: 12 },
    (_: unknown, i: number): IAutoMovieMotionHumanAuditPartner.IPerson => ({
      subject: `p${i}`,
      body,
    }),
  );
  const at = (i: number, t: number) =>
    i === 0
      ? { x: 1 - t, y: 0, z: -3 }
      : i === 1
        ? { x: 0, y: 0, z: -3 }
        : { x: 2 * (i - 2), y: 0, z: 0 };
  const reads: Map<string, number> = new Map();
  const motion: IAutoMovieMotionHumanAuditMotion = {
    end: 1,
    segments: () => [],
    bones: (subject: string): ((t: number) => IAutoMovieResolvedBones) => {
      const i: number = Number(subject.slice(1));
      const read = auditStanceMotion(body, { shift: (t: number) => at(i, t) }).bones(subject);
      return (t: number): IAutoMovieResolvedBones => {
        reads.set(subject, (reads.get(subject) ?? 0) + 1);
        return read(t);
      };
    },
  };
  const { placed, candidates }: IHumanAuditPartners = placeHumanAuditPartners(motion, people, times);

  test("reads and places each person once per sample, however many partners", () => {
    assert.deepEqual(
      people.map(({ subject }) => reads.get(subject)),
      people.map(() => times.length),
    );
  });

  test("measures the meeting pairs as every sample read densely would, and finds no other", () => {
    // The dense reading every pair once read: both people placed at every
    // sample, every sample read.
    const dense: IHumanAuditPartnerPlaced[] = people.map((person: IAutoMovieMotionHumanAuditPartner.IPerson) => {
      const frame = prepareEnteringFrame(body.tangle);
      const place = prepareHumanColliderPlacement(body);
      const bones = motion.bones(person.subject);
      const frames: IEnteringFrame[] = times.map((t: number) => frame(place(bones(t))));
      return {
        person,
        model: body.tangle,
        frames,
        travelled: prepareTravel(body.tangle)(frames.map(({ placed }) => placed)),
      };
    });
    const every: Uint8Array = new Uint8Array(times.length).fill(1);
    const met: Map<string, IAutoMovieMotionHumanAuditPartner.IResult> = new Map(
      candidates.map(({ one, other, meets }) => {
        const result: ReturnType<typeof measureHumanAuditPartnerPair> =
          measureHumanAuditPartnerPair(placed[one]!, placed[other]!, times, meets);
        assert.ok(result.success);
        return [`${one}+${other}`, result.value];
      }),
    );
    let deep: number = 0;
    for (let i: number = 0; i < people.length; ++i)
      for (let j: number = i + 1; j < people.length; ++j) {
        const result: ReturnType<typeof measureHumanAuditPartnerPair> =
          measureHumanAuditPartnerPair(dense[i]!, dense[j]!, times, every);
        assert.ok(result.success);
        const reference: IAutoMovieMotionHumanAuditPartner.IResult = result.value;
        assert.deepEqual(met.get(`${i}+${j}`) ?? { worst: { value: 0, time: 0, where: "none" }, pairs: [] }, reference);
        deep = Math.max(deep, reference.worst.value);
      }
    // The two who meet pass deeper than a quarter of the chest's depth, the
    // row's neighbours two metres apart never meet.
    assert.ok(deep > body.measure.chestDepth / 4);
    assert.deepEqual(
      candidates.map(({ one, other }) => [one, other]),
      [[0, 1]],
    );
  });

  test("keeps a placed frame only where its person meets another", () => {
    const pair = candidates[0]!;
    for (let k: number = 0; k < times.length; ++k) {
      assert.equal(placed[0]!.frames[k] !== undefined, pair.meets[k] === 1);
      for (let p: number = 2; p < people.length; ++p) assert.equal(placed[p]!.frames[k], undefined);
    }
  });
});
