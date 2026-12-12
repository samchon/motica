import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionJointTiming } from "@automovie/interface";

import type {
  IAgreeMotionJointTimingRole,
} from "./IAgreeMotionJointTimingRole";
import { agreeMotionJointTiming } from "./agreeMotionJointTiming";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test(
  "agrees shared phase endings and refuses inconsistent or invalid role timing",
  () => {
    const helped: IAgreeMotionJointTimingRole = {
      subject: "helped",
      start: 2.0,
      needs: [
        { name: "clasped", least: 0.55 },
        { name: "standing", least: 0.55 },
        { name: "seated", least: 0.5 },
      ],
    };
    const helper: IAgreeMotionJointTimingRole = {
      subject: "helper",
      start: 2.2,
      needs: [
        { name: "clasped", least: 0.9 },
        { name: "standing", least: 0.4 },
        { name: "seated", least: 0.6 },
      ],
    };

    const agreed: IAutoMovieMotionJointTiming = requireMotionValue(agreeMotionJointTiming([
      helped,
      helper,
    ]));
    const expected: IAutoMovieMotionJointTiming.IPhase[] = [
      { name: "clasped", start: 2.0, end: 3.1 },
      { name: "standing", start: 3.1, end: 3.65 },
      { name: "seated", start: 3.65, end: 4.25 },
    ];
    assert.ok(
      agreed.phases.length === expected.length &&
      agreed.phases.every(
        (p: IAutoMovieMotionJointTiming.IPhase, i: number): boolean =>
          p.name === expected[i]!.name &&
          nclose(p.start, expected[i]!.start, 1e-12) &&
          nclose(p.end, expected[i]!.end, 1e-12),
      ),
      "each phase lasts its slowest role's need",
    );
    assert.deepEqual(
      agreed.starts,
      {
        helped: 2.0,
        helper: 2.2,
      },
      "set-out seconds",
    );

    const turned: IAutoMovieMotionJointTiming = requireMotionValue(agreeMotionJointTiming([
      helped,
      {
        ...helper,
        needs: [
          { name: "clasped", least: 0.9 },
          { name: "turned", least: 0.3 },
          { name: "standing", least: 0.4 },
        ],
      },
    ]));
    assert.deepEqual(
      turned.phases.map(
        (p: IAutoMovieMotionJointTiming.IPhase): string => p.name,
      ),
      ["clasped", "turned", "standing", "seated"],
      "a lone phase follows its predecessor",
    );
    assert.ok(
      nclose(turned.phases[1]!.end - turned.phases[1]!.start, 0.3, 1e-12),
      "a lone phase lasts its one need",
    );

    function refusedOnNeeds(roles: IAgreeMotionJointTimingRole[]): boolean {
      const result: ReturnType<typeof agreeMotionJointTiming> = agreeMotionJointTiming(roles);
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.location?.subject, "helper");
      assert.equal(result.errors[0]?.location?.filmTime, 2.2);
      return result.errors[0]?.kind === "parameter" && result.errors[0]?.axis === "needs";
    }
    assert.ok(
      refusedOnNeeds([
        helped,
        {
          ...helper,
          needs: [
            { name: "standing", least: 0.4 },
            { name: "clasped", least: 0.9 },
          ],
        },
      ]),
      "phases in different orders are refused",
    );
    assert.ok(
      refusedOnNeeds([
        helped,
        { ...helper, needs: [{ name: "clasped", least: -0.1 }] },
      ]),
      "a negative need is refused",
    );
  },
);
