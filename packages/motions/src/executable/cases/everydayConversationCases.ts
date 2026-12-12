import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRandom,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanConversation,
  IAutoMovieMotionHumanGaze,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanConversation } from "../../everyday/AutoMovieMotionHumanConversation";
import { AutoMovieMotionHumanEveryday } from "../../everyday/AutoMovieMotionHumanEveryday";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { FamilyCaseKit } from "./FamilyCaseKit";
import type { everydayCaseKit } from "./internal/everydayCaseKit";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * The conversation gaze rows, the planned glances of `a` played as looks
 * (`AutoMovieMotionHumanEveryday.look`) while the others stand:
 *
 * - `everyday-conversation-pair`: `a` and `b` face each other 1.4 m apart;
 *   `a` speaks for 2.5 s, then listens for 2.5 s (`AutoMovieMotionHumanConversation.gaze`).
 * - `everyday-conversation-group`: `b` and `c` stand ahead to either side of
 *   `a`; `a` speaks to `b`, then to `c`, then listens to `b`
 *   (`AutoMovieMotionHumanConversation.groupGaze`).
 *
 * Each reports the standard everyday verdicts on `a`, and the group its head
 * turned toward the addressee's side, by at least 5 degrees of yaw, at each
 * turn's middle.
 * Parameter c: The body and its case name suffix.
 * Returns: The cases.
 */
export function everydayConversationCases(
  c: everydayCaseKit.IContext,
): IMotionCaptureCase[] {
  const out: IMotionCaptureCase[] = [];
  const eyes: number = c.body.measure.eyeHeight;
  // The pair: `b` 1.4 m ahead, facing back.
  {
    const name: string = `everyday-conversation-pair${c.suffix}`;
    const turns: IAutoMovieMotionHumanConversation.ITurn[] = [
      { speaker: "a", start: 0.3, end: 2.8 },
      { speaker: "b", start: 2.8, end: 5.3 },
    ];
    const glances: ReturnType<typeof AutoMovieMotionHumanConversation.gaze> =
      AutoMovieMotionHumanConversation.gaze({
        subject: "a",
        partner: "b",
        turns,
        random: random(`${name}-a`),
        eyes,
      });
    if (!glances.success) out.push(FamilyCaseKit.declined(name, glances));
    const performance: IAutoMovieMotionHumanPerformance.IView | null =
      glances.success ? FamilyCaseKit.attempt(out, name, () =>
        FamilyCaseKit.perform(
          "conversation",
          [
            { subject: "a", body: c.body },
            { subject: "b", body: c.body, at: { x: 0, y: 0, z: 1.4 }, yaw: 180 },
          ],
          {
            type: "parallel",
            parts: [
              looks(glances.value, 5.3).node,
              AutoMovieMotionHumanChain.subject("b").play({
                name: "stand",
                template: AutoMovieMotionHumanEveryday.stand,
                params: { hold: 5.3 },
              }).node,
            ],
          },
        ),
      ) : null;
    if (performance !== null && glances.success)
      out.push({
        name,
        times: FamilyCaseKit.times(
          performance,
          0.25,
          glances.value.map((g, i) => [g.start, `glance ${i + 1}`] satisfies [number, string]),
        ),
        performers: [
          FamilyCaseKit.figure(performance, c.man, "a"),
          FamilyCaseKit.figure(performance, c.man, "b"),
        ],
        verdicts: everydayVerdicts.standard(performance, "a", c.body),
      });
  }
  // The group: `b` ahead to the left, `c` ahead to the right.
  {
    const name: string = `everyday-conversation-group${c.suffix}`;
    const turns: IAutoMovieMotionHumanConversation.IGroupTurn[] = [
      { speaker: "a", addressee: "b", start: 0.3, end: 1.8 },
      { speaker: "a", addressee: "c", start: 1.8, end: 3.3 },
      { speaker: "b", addressee: "a", start: 3.6, end: 5.1 },
    ];
    const glances: ReturnType<typeof AutoMovieMotionHumanConversation.groupGaze> =
      AutoMovieMotionHumanConversation.groupGaze({
        subject: "a",
        participants: ["a", "b", "c"],
        turns,
        random: random(`${name}-a`),
        eyes,
      });
    const others: [string, IAutoMovieVector3][] = [
      ["b", { x: 1.15, y: 0, z: 2.1 }],
      ["c", { x: -1.15, y: 0, z: 2.1 }],
    ];
    if (!glances.success) out.push(FamilyCaseKit.declined(name, glances));
    const performance: IAutoMovieMotionHumanPerformance.IView | null =
      glances.success ? FamilyCaseKit.attempt(out, name, () =>
        FamilyCaseKit.perform(
          "conversation",
          [
            { subject: "a", body: c.body },
            ...others.map(([subject, at]) => ({ subject, body: c.body, at, yaw: 180 })),
          ],
          {
            type: "parallel",
            parts: [
              looks(glances.value, 5.1).node,
              ...others.map(
                ([subject]) =>
                  AutoMovieMotionHumanChain.subject(subject).play({
                    name: "stand",
                    template: AutoMovieMotionHumanEveryday.stand,
                    params: { hold: 5.1 },
                  }).node,
              ),
            ],
          },
        ),
      ) : null;
    if (performance !== null) {
      const bones = performance.bones("a");
      // The head's forward yaw, degrees, positive toward the performer's left.
      function yaw(t: number): number {
        const ahead: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          bones(t)[AutoMovieEngineBoneIndex.head]!.worldRotation,
          { x: 0, y: 0, z: 1 },
        );
        return (Math.atan2(ahead.x, ahead.z) * 180) / Math.PI;
      }
      const verdicts: IMotionCaptureCase.IVerdict[] = everydayVerdicts.standard(
        performance,
        "a",
        c.body,
      );
      for (const turn of turns) {
        const toward: string = turn.speaker === "a"
          ? turn.addressee
          : turn.speaker;
        const side: number = others.find(([s]) => s === toward)![1].x > 0
          ? 1
          : -1;
        const turned: number = side * yaw((turn.start + turn.end) / 2);
        verdicts.push({
          name: `head turned toward ${toward} in the turn from ${turn.start} s`,
          passed: turned >= 5,
          detail: `${turned.toFixed(1)} deg (at least 5.0 deg)`,
        });
      }
      out.push({
        name,
        times: FamilyCaseKit.times(
          performance,
          0.25,
          turns.map(
            (t) => [(t.start + t.end) / 2, `to ${t.addressee}`] satisfies [number, string],
          ),
        ),
        performers: ["a", "b", "c"].map((id) =>
          FamilyCaseKit.figure(performance, c.man, id),
        ),
        verdicts,
      });
    }
  }
  return out;
}

/*
 * A participant's glances played as looks from quiet standing: a stand fills
 * each gap, and a glance that holds lasts to the next one or the end.
 */
function looks(
  glances: readonly IAutoMovieMotionHumanGaze.ILayer[],
  end: number,
): AutoMovieMotionHumanChain {
  let chain: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject("a");
  let cursor: number = 0;
  glances.forEach((glance: IAutoMovieMotionHumanGaze.ILayer, i: number): void => {
    if (cursor < glance.start)
      chain = chain.play({
        name: "stand",
        template: AutoMovieMotionHumanEveryday.stand,
        params: { hold: glance.start - cursor },
      });
    const until: number = glance.end ?? glances[i + 1]?.start ?? end;
    chain = chain.play({
      name: "look",
      template: AutoMovieMotionHumanEveryday.look,
      params: { target: glance.target, recruit: "head", duration: until - glance.start },
    });
    cursor = until;
  });
  return chain;
}

/*
 * A participant's seeded stream.
 */
function random(seed: string) {
  return AutoMovieEngineRandom.createRandom(
    AutoMovieEngineRandom.deriveSeed(seed),
  );
}
