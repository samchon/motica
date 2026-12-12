import { AutoMovieArchetypeBox } from "@automovie/archetypes";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import { AutoMovieHumanCanonicalBody } from "@automovie/human";
import type {
  IAutoMovieProductionCheck,
  IAutoMovieProductionCheckMeasurement,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanBody,
  AutoMovieMotionHumanObject,
  type AutoMovieMotionHumanPerformance,
} from "@automovie/motions";
import { build } from "esbuild";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { MOTION_HUMAN_PEOPLE } from "../../internal/people/MOTION_HUMAN_PEOPLE";
import { registerTestModule } from "../../internal/registerTestModule.mts";
import { workspaceSourcePlugins } from "../../internal/workspaceSourcePlugins.mts";

/**
 * The scaffold ships the ordinary prop exchange as an instruction a production
 * follows: a Motions performance hands over a carton that Archetypes builds.
 * Neither Motions nor Archetypes depends on the other, so only this
 * composition, made through the public facades as the instruction's adapter
 * makes it, shows the exchange.
 *
 * Scenarios, with the stock average man as giver and receiver:
 *
 * 1. Bounded (`widen: false`) and widened exchanges agree on the placed,
 *    released, closed, lifted and join times. The film chains a lead-in from
 *    0 to 0.8 s, the set-down, the take and a 0.6 s result from the join; the
 *    carton rests 0.2 s on the counter mark between release and the take.
 * 2. Each standing hold keeps both feet planted throughout and grips the
 *    carton's own handle with the left hand (giver left, receiver right), and
 *    the carton's frame at the widened result's entry equals the bounded frame
 *    at the join. Its holds are the giver's to the placement and the
 *    receiver's from the grip's closing, and the receiver lifts it 0.1 m.
 * 3. The receiver-lift measurement equals the witness's lift and meets its
 *    minimum.
 * 4. Withdrawing and an unavailable receiver refuse the witness and its
 *    measurement with the same reason, and an independent setup refuses a
 *    hold parameter while retaining the performer's opening pose.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the exchange's timing chain, planted holds, custody transfer, lift measurement and refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Bundles and runs the shipped instruction against the workspace packages, prepares and samples its passage and executes its lift measurement for a completed exchange and two refused handoffs.
 * @evidence contracts/development/testing.md#independent-expectations Compares sampled times and holds with the instruction's authored 0.8 s lead-in, 0.2 s rest and 0.6 s result, and the carton with the authored counter mark and 0.1 m lift cue.
 */
export async function test_integration_prop_exchange_ordinary_prop_exchange(): Promise<void> {
  const {
    counterMark,
    exchangeChecks,
    prepareExchange,
    prepareIndependentSetup,
    transferWitness,
  } = await loadOrdinaryPropExchange();

  // The instruction's adapter.
  const person = MOTION_HUMAN_PEOPLE["m-average"];
  const canonical = AutoMovieHumanCanonicalBody.prepare(person.params, {
    id: "prop-exchange-body",
    mass: person.mass,
  });
  const body = AutoMovieMotionHumanBody.create(
    canonical.skeleton,
    canonical.profile,
    canonical.anthropometry,
  );
  const box = AutoMovieArchetypeBox.create({
    id: "carton",
    width: 0.43,
    height: 0.33,
    depth: 0.36,
    sideHandles: true,
  });
  assert(box.success && box.value !== null);
  const carton = AutoMovieMotionHumanObject.prop(
    "carton",
    box.value,
    { at: { x: 0, y: 0.8, z: 0.45 }, yaw: 0 },
  );
  const bounded = prepareExchange({ body, carton, widen: false });
  const wide = prepareExchange({ body, carton });
  const observed = transferWitness(bounded);

  // 1. The bounded and widened films share the exchange's times and chain its segments.
  {
    const widened = transferWitness(wide);
    assert.deepEqual(
      wide.performers.map(({ subject }) => subject),
      ["giver", "receiver"],
    );
    for (const time of [
      "placed",
      "released",
      "closed",
      "lifted",
      "join",
    ] as const)
      assert.ok(nclose(observed[time], widened[time], SECOND_ERROR), time);
    assert.ok(
      observed.placed < observed.released &&
        observed.released < observed.closed &&
        observed.closed < observed.lifted &&
        observed.lifted <= observed.join &&
        observed.join < 8,
    );
  }
  const lead = wide.segments("giver").find(({ id }) => id === "lead-in")!;
  const setDown = wide.segments("giver").find(({ id }) => id === "set-down")!;
  const take = wide.segments("receiver").find(({ id }) => id === "take")!;
  const result = wide.segments("receiver").find(({ id }) => id === "result")!;
  assert.ok(nclose(lead.entryTime, 0, SECOND_ERROR));
  assert.ok(nclose(lead.end, 0.8, SECOND_ERROR));
  assert.ok(nclose(setDown.entryTime, lead.end, SECOND_ERROR));
  assert.ok(nclose(take.entryTime, setDown.end, SECOND_ERROR));
  assert.ok(nclose(observed.released - observed.placed, 0.2, SECOND_ERROR));
  assert.ok(nclose(result.entryTime, observed.join, SECOND_ERROR));
  assert.ok(nclose(result.end - result.entryTime, 0.6, SECOND_ERROR));

  // 2. Planted holds on the carton's own handle, custody and the lift.
  {
    const hand = body.poseResolution.prepareBones(["leftHand"]);
    const grip =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
        body.surfaces.sockets.gripLeft,
      );
    for (const [actor, stand, own, other] of [
      ["giver", lead, "left", "right"],
      ["receiver", result, "right", "left"],
    ] as const) {
      assert.deepEqual(stand.context.entry.holds, { left: "carton" });
      assert.deepEqual(
        stand.motion.contacts
          .filter(
            ({ kind, start, end, support }) =>
              kind === "plant" &&
              start === 0 &&
              end === 1 &&
              support.kind === "ground",
          )
          .map(({ part }) => part)
          .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
        ["leftFoot", "rightFoot"],
      );
      const middle: number = (stand.entryTime + stand.end) / 2;
      const socket: IAutoMovieVector3 = grip(
        hand.map(wide.pose(actor)(middle))[AutoMovieEngineBoneIndex.leftHand]!,
      );
      const near: ReturnType<ReturnType<typeof wide.site>> =
        wide.site("carton", own)(middle);
      const far: ReturnType<ReturnType<typeof wide.site>> =
        wide.site("carton", other)(middle);
      assert.ok(near.success, near.success ? undefined : JSON.stringify(near.errors));
      assert.ok(far.success, far.success ? undefined : JSON.stringify(far.errors));
      assert.ok(
        AutoMovieEngineVector3.distance(socket, near.value.position) <
          AutoMovieEngineVector3.distance(socket, far.value.position),
        `${actor} grips the ${own} handle`,
      );
    }
    const boundedFrame = bounded.prop("carton")(observed.join);
    const wideFrame = wide.prop("carton")(result.entryTime);
    assert.ok(
      vclose(wideFrame.position, boundedFrame.position, POSITION_ERROR),
    );
    assert.ok(
      qclose(wideFrame.rotation, boundedFrame.rotation, POSITION_ERROR),
    );
    const holds = wide
      .play("carton")
      .events.filter((event) => event.kind === "hold");
    assert.deepEqual(
      holds.map(({ subject, hands }) => [subject, hands]),
      [
        ["giver", ["left"]],
        ["receiver", ["left"]],
      ],
    );
    const [giverHold, receiverHold] = holds;
    assert.ok(giverHold!.start <= lead.entryTime);
    assert.ok(nclose(giverHold!.end, observed.placed, SECOND_ERROR));
    assert.ok(nclose(receiverHold!.start, observed.closed, SECOND_ERROR));
    assert.ok(receiverHold!.end >= result.end);
    assert.ok(
      vclose(
        bounded.prop("carton")((observed.released + observed.closed) / 2)
          .position,
        counterMark,
        0.01,
      ),
    );
    assert.ok(nclose(observed.liftMetres, 0.1, 0.01));
  }

  // 3. The receiver-lift measurement reads the witness's lift and meets its minimum.
  {
    const lift = exchangeChecks(() => wide, ["pnpm-lock.yaml"]).checks.find(
      ({ id }) => id === "receiver-lift",
    ) as IAutoMovieProductionCheckMeasurement;
    const measured: number = (await lift.measure(".")) as number;
    assert.equal(measured, transferWitness(wide).liftMetres);
    assert.ok(
      measured >= lift.minimum!,
      `lift ${measured} m below ${lift.minimum} m`,
    );
  }

  // 4. Refused handoffs supply no witness or measurement; an independent setup refuses its hold.
  for (const [passage, reason] of [
    ["withdraw", /set-down or take occurrence/u],
    ["receiver-unavailable", /receiver participant/u],
  ] as const) {
    const prepare = () => prepareExchange({ body, carton, passage });
    assert.throws(() => transferWitness(prepare()), reason);
    const lift = exchangeChecks(prepare, []).checks.find(
      ({ id }) => id === "receiver-lift",
    ) as IAutoMovieProductionCheckMeasurement;
    assert.throws(() => lift.measure("."), reason);
  }
  const independent = prepareIndependentSetup(body);
  assert.ok(!independent.success, "the invalid hold must refuse the independent setup");
  const refusal = independent.errors[0];
  assert.ok(refusal, "the refusal identifies the invalid hold");
  assert.deepEqual([refusal.kind, refusal.axis, refusal.severity], [
    "parameter", "hold", "error",
  ]);
  assert.deepEqual([refusal.performer, refusal.act, refusal.instance, refusal.value], [
    "extra", "stand", 1, -1,
  ]);
  assert.ok(refusal.fix.trim().length > 0, "the hold refusal tells the author how to correct it");
  assert.deepEqual(independent.value.segments("extra"), [], "the refused stand never plays");
  const hips = independent.value.bones("extra")(0)[AutoMovieEngineBoneIndex.hips];
  assert.ok(hips, "the fallback still resolves the standing performer");
  assert.ok(
    hips.worldPosition.y > 0 && Object.values(hips.worldPosition).every(Number.isFinite),
    "the fallback keeps the performer upright at its opening pose",
  );
}

/**
 * The exports of the scaffold's `ordinary-prop-exchange.ts` instruction this
 * scenario reads. The instruction imports the packages a production installs,
 * which `@automovie/template` does not depend on, so its own declarations do
 * not resolve in this program.
 */
interface IOrdinaryPropExchangeModule {
  counterMark: IAutoMovieVector3;
  exchangeChecks(
    prepare: () => AutoMovieMotionHumanPerformance,
    inputs: readonly string[],
  ): IAutoMovieProductionCheck;
  prepareExchange(input: {
    body: ReturnType<typeof AutoMovieMotionHumanBody.create>;
    carton: ReturnType<typeof AutoMovieMotionHumanObject.prop>;
    passage?: "transfer" | "withdraw" | "receiver-unavailable";
    widen?: boolean;
  }): AutoMovieMotionHumanPerformance;
  prepareIndependentSetup(
    body: ReturnType<typeof AutoMovieMotionHumanBody.create>,
  ): ReturnType<typeof AutoMovieMotionHumanPerformance.prepare>;
  transferWitness(prepared: AutoMovieMotionHumanPerformance): {
    placed: number;
    released: number;
    closed: number;
    lifted: number;
    join: number;
    liftMetres: number;
  };
}

/** Seconds of agreement between film clocks that read the same authored times. */
const SECOND_ERROR: number = 1e-9;

/** Metres and quaternion components of agreement between equal carton frames. */
const POSITION_ERROR: number = 1e-6;

/**
 * Bundle the shipped instruction with the workspace sources, as a production's
 * own build resolves its installed packages, and load it in this process.
 */
async function loadOrdinaryPropExchange(): Promise<IOrdinaryPropExchangeModule> {
  const samplePath: string = path.resolve(
    __dirname,
    "../../../../packages/template/scaffold/instructions/.agents/skills/motion/compose/ordinary-prop-exchange.ts",
  );
  const { outputFiles } = await build({
    stdin: {
      contents: fs.readFileSync(samplePath, "utf8"),
      resolveDir: __dirname,
      loader: "ts",
    },
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    target: "node22",
    plugins: workspaceSourcePlugins,
  });
  const mod = registerTestModule(
    path.join(__dirname, ".ordinary-prop-exchange.mjs"),
    outputFiles[0]!.text,
  );
  try {
    return (await import(mod.url)) as IOrdinaryPropExchangeModule;
  } finally {
    mod.deregister();
  }
}
