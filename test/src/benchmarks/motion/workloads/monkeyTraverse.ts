import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanApparatus,
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanVerdicts,
} from "@automovie/motions";
import { strict as assert } from "node:assert";

import { humanFixtureBody } from "../../../internal/motions/humanFixtureBody";
import { motionActionContext } from "../../../internal/motions/motionActionContext";
import { testAffordance } from "../../../internal/motions/testAffordance";

/**
 * Benchmark workload: a placed crawl along a level rope, its hanging
 * continuation and their refusals.
 *
 * Its assertions accept the take, so a refused or changed take fails the arm.
 */
export async function monkeyTraverse(): Promise<void> {
  const body = await humanFixtureBody("m-average");
  const subject = "climber";
  const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  const line: IAutoMovieVector3 = {
    x: 0,
    y: body.measure.shoulderHeight + body.measure.upperArm,
    z: body.measure.footLength,
  };
  const rope: IAutoMovieMotionHumanProp = {
    subject: "rope",
    fixed: true,
    frame: { position: origin, rotation: AutoMovieEngineQuaternion.identity() },
    points: {},
    affordances: [
      testAffordance("line", "bar", line, undefined, { length: 3.8 }),
      testAffordance("other", "bar", line, undefined, { length: 3.8 }),
    ],
  };
  const params: AutoMovieMotionHumanApparatus.IMonkeyTraverse = {
    rope: rope.subject,
    line: "line",
    along: 0.75,
  };
  const remaining: AutoMovieMotionHumanApparatus.IMonkeyTraverse = {
    ...params,
    entry: "hanging",
    along: 0.44,
  };
  const tilted: IAutoMovieMotionHumanProp = {
    ...rope,
    affordances: [
      testAffordance(
        "line",
        "bar",
        line,
        AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(10),
        { length: 3.8 },
      ),
    ],
  };
  const context = motionActionContext(body, params, { props: [rope] });
  const course = AutoMovieMotionHumanBase.prepareRopeTraverse(context, {
    ...params,
    kind: "traverse",
    style: "hang",
    along: 0.25,
  });
  assert.ok(course.success, course.success ? undefined : course.errors.map(({ reason }) => reason).join("\n"));
  const handsOnly = course.value;
  assert.ok(handsOnly.phases.time("grip") > 0);
  assert.deepEqual(handsOnly.base.contacts.filter(({ end }) => end === 1).map(({ part, kind }) =>
    ({ part, kind })).sort((a, b) => a.part.localeCompare(b.part)), [
    { part: "leftHand", kind: "grip" },
    { part: "rightHand", kind: "grip" },
  ]);
  const refusals = [
    {
      kind: "reach",
      axis: "line",
      context: motionActionContext(body, params, { props: [tilted] }),
    },
    {
      kind: "reach",
      axis: "line",
      context: motionActionContext(body, params, {
        props: [{ ...rope, fixed: false }],
      }),
    },
    {
      kind: "reach",
      axis: "line",
      context: motionActionContext(body, params, {
        props: [{ ...rope, point: () => () => undefined }],
      }),
    },
    {
      kind: "reach",
      axis: "along",
      context: { ...context, params: { ...params, along: 0 } },
    },
    {
      kind: "base",
      axis: "base",
      context: {
        ...context,
        entry: { ...context.entry, base: { kind: "hanging" as const } },
      },
    },
    { kind: "base", axis: "base", context: { ...context, params: remaining } },
  ];
  for (const expected of refusals) {
    const refusal = attemptRefusal(expected.context);
    assert.equal(refusal?.kind, expected.kind);
    assert.equal(refusal?.axis, expected.axis);
  }
  const take = new AutoMovieMotionHumanPerformance({
    seed: "monkey-traverse",
    performers: [{
      subject,
      body,
      at: origin,
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    }],
    props: [rope],
    composition: AutoMovieMotionHumanChain.subject(subject).play({
      name: "before",
      params: {},
      template: entered,
    }).play({
      name: "traverse",
      params,
      template: AutoMovieMotionHumanApparatus.monkeyTraverse,
    }).play({
      name: "continue",
      params: remaining,
      template: AutoMovieMotionHumanApparatus.monkeyTraverse,
    }).play({
      name: "after",
      params: {},
      template: entered,
    }).node,
  });
  const [, traverse, resumed, after] = take.segments(subject);
  assert.ok(
    traverse !== undefined && resumed !== undefined && after !== undefined,
  );
  const { motion, offset } = traverse;
  const shown = take.bones(subject);
  const grip = {
    leftHand: AutoMovieMotionHumanObject.prepareGrip(body, { side: "left" }),
    rightHand: AutoMovieMotionHumanObject.prepareGrip(body, { side: "right" }),
  };
  const feet = {
    leftFoot: AutoMovieEngineBoneIndex.leftToes,
    rightFoot: AutoMovieEngineBoneIndex.rightToes,
  };
  const hands = ["leftHand", "rightHand"] as const;
  const hooks = ["leftFoot", "rightFoot"] as const;
  const tolerance = AutoMovieEngineFilmTolerance.SITE;
  const failures: string[] = [];
  const ends: number[] = [];
  const displayed = new Map<number, IAutoMovieResolvedBones>();
  const ropeWindows = motion.contacts.filter(({ support }) =>
    support.kind === "prop" && support.subject === rope.subject,
  );
  for (const part of [...hands, ...hooks]) {
    const windows = ropeWindows.filter((contact) => contact.part === part);
    check(windows.length > 1, `${part} does not change stations`);
    check(windows.at(-1)?.end === 1, `${part} loses its terminal hold`);
    for (const [i, window] of windows.entries()) {
      const start = window.start * motion.end;
      const finish = window.end * motion.end;
      const middle = (start + finish) / 2;
      const point = read(part, middle);
      const firstFrame = Math.ceil((offset + start) * 30);
      const frames = Math.floor((offset + finish) * 30) - firstFrame + 1;
      const samples = [
        start,
        (start + middle) / 2,
        middle,
        (finish + middle) / 2,
        finish,
        ...Array.from({ length: Math.max(0, frames) }, (_, i) =>
          (firstFrame + i) / 30 - offset,
        ),
      ];
      const faults = samples.flatMap((time) => {
        const measured = read(part, time);
        const miss = distanceToLine(measured);
        const slip = AutoMovieEngineVector3.distance(measured, point);
        return miss > tolerance || slip > tolerance
          ? [{ time, measured, miss, slip }]
          : [];
      });
      if (faults.length > 0) {
        const worst = faults.reduce((a, b) =>
          Math.max(a.miss, a.slip) >= Math.max(b.miss, b.slip) ? a : b,
        );
        const { time, measured, miss, slip } = worst;
        failures.push(
          `${part} has ${faults.length} misses during [${start}, ${finish}] s. At ${time} s, it misses the line by ${miss} m and slips by ${slip} m: ${JSON.stringify(measured)}`,
        );
      }
      const prior = windows[i - 1];
      if (prior === undefined || part === "leftFoot" || part === "rightFoot") continue;
      const gap = (prior.end + window.start) / 2;
      check(prior.end < window.start, `${part} never releases for its advance`);
      const other = part === "leftHand" ? "rightHand" : "leftHand";
      for (const retained of [other, ...hooks])
        check(ropeWindows.some((contact) =>
          contact.part === retained && contact.start <= prior.end && window.start <= contact.end),
        `${retained} does not hold through ${part}'s release at ${gap * motion.end} s`);
      check(
        distanceToLine(read(part, gap * motion.end)) > tolerance,
        `${part} does not clear the rope during release at ${gap * motion.end} s`,
      );
    }
    const terminal = read(part, motion.end);
    if (part === "leftHand" || part === "rightHand") ends.push(terminal.x);
    check(
      AutoMovieEngineVector3.distance(terminal, read(part, motion.end - 0.01)) <= tolerance,
      `${part} jumps at the terminal key`,
    );
    const nextFrame = resumed.offset + 1 / 30 - offset;
    if (resumed.motion.contacts.some((contact) =>
      contact.part === part && contact.start === 0 && contact.end * resumed.motion.end >= 1 / 30))
      check(
        AutoMovieEngineVector3.distance(terminal, read(part, nextFrame)) <= tolerance,
        `${part} slips from its retained station in the successor's first frame`,
      );
  }
  const final = shown(resumed.offset);
  const left = final[feet.leftFoot]!.worldPosition;
  const right = final[feet.rightFoot]!.worldPosition;
  const hips = final[AutoMovieEngineBoneIndex.hips]!.worldPosition;
  const head = final[AutoMovieEngineBoneIndex.head]!.worldPosition;
  check(
    Math.abs(left.x - right.x) > tolerance,
    "the feet share a terminal station",
  );
  check(
    hips.y < line.y - tolerance && head.x > hips.x,
    "the terminal body is not suspended beneath the line with its head toward the travel",
  );
  check(
    Math.abs(Math.max(...ends) - params.along) <= tolerance,
    `the leading hand finishes at ${Math.max(...ends)} m instead of ${params.along} m`,
  );
  check(
    resumed.context.entry.base.kind === "hanging",
    `next base is ${resumed.context.entry.base.kind} instead of hanging`,
  );
  inspectResumed(resumed, after);
  assert.deepEqual(failures, []);

  function attemptRefusal(
    source: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanApparatus.IMonkeyTraverse>,
  ) {
    const attempted = AutoMovieMotionHumanPerformance.prepare({
      seed: "monkey-traverse-admission",
      performers: [{ subject, body, at: origin, yaw: 0, proficiency: { type: "level", level: "trained" } }],
      props: [rope],
      composition: AutoMovieMotionHumanChain.subject(subject).play({
        name: "monkeyTraverse",
        params: source.params,
        template: (context) => AutoMovieMotionHumanApparatus.monkeyTraverse({
          ...source,
          notice: context.notice,
        }),
      }).node,
    });
    assert.ok(!attempted.success);
    assert.equal(attempted.value.segments(subject).length, 0);
    return attempted.errors[0];
  }

  function inspectResumed(
    resumed: IAutoMovieMotionHumanSegment,
    after: IAutoMovieMotionHumanSegment,
  ): void {
    const opened: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanApparatus.IMonkeyTraverse> = {
      ...resumed.context,
      params: remaining,
    };
    const entry = opened.entry;
    const from = entry.from!;
    const cut = opened.offset - 0.02;
    const controls = [
      {
        kind: "reach",
        axis: "line",
        context: { ...opened, params: { ...remaining, line: "other" } },
      },
      {
        kind: "reach",
        axis: "along",
        context: {
          ...opened,
          params: { ...remaining, along: -remaining.along },
        },
      },
      {
        kind: "reach",
        axis: "along",
        context: { ...opened, params: { ...remaining, along: 1.9 } },
      },
      {
        kind: "base",
        axis: "base",
        context: {
          ...opened,
          entry: {
            ...entry,
            supports: entry.supports.filter(({ part }) => part !== "leftFoot"),
          },
        },
      },
      {
        kind: "base",
        axis: "base",
        context: {
          ...opened,
          entry: { ...entry, base: { kind: "airborne" as const } },
        },
      },
      {
        kind: "cut",
        axis: "cut",
        context: {
          ...opened,
          offset: cut,
          entry: {
            ...entry,
            time: cut,
            from: { ...from, share: (cut - from.offset) / from.motion.end },
          },
        },
      },
    ];
    for (const control of controls) {
      const refusal = attemptRefusal(control.context);
      assert.equal(refusal?.kind, control.kind);
      assert.equal(refusal?.axis, control.axis);
    }
    check(
      resumed.offset === offset + motion.end,
      "the two courses do not meet at the natural end",
    );
    check(
      after.context.entry.base.kind === "hanging",
      "the continuation does not finish hanging",
    );
    check(
      resumed.motion.events.some(({ name }) => name === "move0"),
      "the continuation has no opening hand transfer",
    );
    check(resumed.motion.events.every(({ name }) =>
      !["grip", "leftOff", "hang", "turn", "hookLeft", "hookRight"].includes(name)),
    "the continuation replays a mount cue");
    check(resumed.motion.contacts.every(({ support }) =>
      support.kind === "prop" && support.subject === rope.subject),
    "the continuation places a contact away from the rope");

    const seam = shown(resumed.offset);
    const incoming = body.poseResolution.resolveMap(entry.pose);
    const subframe = 1 / (32 * 30);
    const around = [
      shown(resumed.offset - subframe),
      shown(resumed.offset + subframe),
    ];
    for (const bone of [
      "hips",
      "head",
      "leftFoot",
      "rightFoot",
      "leftToes",
      "rightToes",
    ] as const) {
      const index = AutoMovieEngineBoneIndex[bone];
      check(
        AutoMovieEngineVector3.distance(seam[index]!.worldPosition, incoming[index]!.worldPosition) <= tolerance,
        `${bone} shifts at the join`,
      );
      check(AutoMovieEngineQuaternion.angle(seam[index]!.worldRotation, incoming[index]!.worldRotation) <=
        AutoMovieEngineFilmTolerance.SITE_ATTITUDE * AutoMovieEngineQuaternion.DEG2RAD,
        `${bone} turns at the join`);
      for (const nearby of around)
        check(AutoMovieEngineVector3.distance(seam[index]!.worldPosition, nearby[index]!.worldPosition) <= AutoMovieEngineFilmTolerance.JUMP,
          `${bone} jumps within ${subframe} s of the join`);
    }
    const seamVerdict = AutoMovieMotionHumanVerdicts.read(take, 30, {
      start: resumed.offset - 2 / 30,
      end: resumed.offset + 2 / 30,
    });
    for (const finding of seamVerdict.findings.filter(({ check }) => check === "jump" || check === "turn"))
      failures.push(`${finding.where} fails ${finding.check} at ${finding.time} s: ${finding.value} exceeds ${finding.limit}`);
    for (const { path, reason } of seamVerdict.errors ?? [])
      failures.push(`${path}: ${reason}`);

    const continuing = resumed.motion.contacts;
    const duration = resumed.motion.end;
    const rear = read("leftHand", motion.end).x < read("rightHand", motion.end).x
      ? "leftHand"
      : "rightHand";
    assert.deepEqual(
      continuing.filter(({ start, end }) => start === 0 && end === 0).map(
        ({ part }) => part,
      ),
      [rear],
    );
    const ahead: number[] = [];
    for (const part of [...hands, ...hooks]) {
      const stations = continuing.filter((window) => window.part === part);
      const previous = ropeWindows.find(
        (window) => window.part === part && window.end === 1,
      );
      assert.deepEqual(
        stations[0]?.support,
        previous?.support,
        `${part} changes material at the join`,
      );
      check(
        stations[0]?.start === 0,
        `${part} is absent from the opening stance`,
      );
      check(stations.at(-1)?.end === 1, `${part} leaves its terminal station`);
      for (const [index, station] of stations.entries()) {
        const start = resumed.offset + station.start * duration;
        const end = resumed.offset + station.end * duration;
        const point = read(part, (start + end) / 2 - offset);
        assert.ok(
          station.support.kind === "prop" && station.support.point !== undefined,
        );
        const material: ReturnType<typeof take.site> = take.site(
          station.support.subject,
          station.support.point,
        );
        const firstFrame = Math.ceil(30 * start);
        const frameCount = Math.max(0, Math.floor(30 * end) - firstFrame + 1);
        for (const time of [
          start,
          end,
          ...Array.from({ length: frameCount }, (_, i) => (firstFrame + i) / 30),
        ]) {
          const current = read(part, time - offset);
          check(
            distanceToLine(current) <= tolerance && AutoMovieEngineVector3.distance(current, point) <= tolerance,
            `${part} loses its station at ${time} s`,
          );
          const pointAt: ReturnType<typeof material> = material(time);
          if (!pointAt.success)
            for (const finding of pointAt.errors)
              failures.push(`${part} at ${time} s, ${finding.path}: ${finding.reason}`);
          if (pointAt.value !== null)
            check(
              AutoMovieEngineVector3.distance(current, pointAt.value.position) <= tolerance,
              `${part} misses its published material point at ${time} s`,
            );
        }
        const prior = stations[index - 1];
        if (prior === undefined) continue;
        for (const other of [...hands, ...hooks].filter((effector) => effector !== part))
          check(continuing.some((window) => window.part === other && window.start <= prior.end && station.start <= window.end),
            `${other} lets go during ${part}'s advance`);
      }
      const last = read(part, resumed.offset + duration - offset);
      if (part === "leftHand" || part === "rightHand") ahead.push(last.x);
      check(
        AutoMovieEngineVector3.distance(last, read(part, after.offset + 1 / 30 - offset)) <= tolerance,
        `${part} slips as the holding successor begins`,
      );
    }
    check(
      Math.abs(Math.max(...ahead) - (params.along + remaining.along)) <= tolerance,
      `the leading hand lands at ${Math.max(...ahead)} m`,
    );
  }

  function entered(context: IAutoMovieMotionHumanActionContext): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
    const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"hold">> =
      AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "hold", length: 0.35, fixed: true, event: false }],
      });
    if (!clock.success) return clock;
    const phases: typeof clock.value = clock.value;
    const plan: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =
      AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [],
      });
    return clock.warnings === undefined
      ? plan
      : { ...plan, warnings: [...clock.warnings, ...(plan.warnings ?? [])] };
  }

  function read(part: typeof hands[number] | typeof hooks[number], t: number): IAutoMovieVector3 {
    const pose: IAutoMovieResolvedBones = cached(t);
    return part === "leftHand" || part === "rightHand"
      ? grip[part](pose).position
      : pose[feet[part]]!.worldPosition;
  }

  function distanceToLine(point: IAutoMovieVector3): number {
    return Math.hypot(point.y - line.y, point.z - line.z);
  }

  function cached(t: number): IAutoMovieResolvedBones {
    const known = displayed.get(t);
    if (known !== undefined) return known;
    const pose = shown(offset + t);
    displayed.set(t, pose);
    return pose;
  }

  function check(result: boolean, description: string): void {
    if (!result) failures.push(description);
  }
}
