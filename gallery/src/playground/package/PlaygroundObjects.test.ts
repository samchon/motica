import assert from "node:assert/strict";
import type { AutoMovieArchetypeArmour } from "@automovie/archetypes";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieBodyMeasure,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";
import { describe, test } from "vitest";

import { MotionInventory } from "../../motions/package/MotionInventory";
import { SceneBuild } from "../../scenes/data/SceneBuild";
import { SCENES_ASSISTANCE } from "../../scenes/data/SCENES_ASSISTANCE";
import { SCENES_BLADES } from "../../scenes/data/SCENES_BLADES";
import { formatSceneChain } from "../../scenes/formatSceneChain";
import { SceneArchetype } from "../../scenes/package/SceneArchetype";
import { TakeCompute } from "../../takes/package/TakeCompute";
import type { IPlaygroundComposition } from "../structures/IPlaygroundComposition";
import { PlaygroundBodies } from "./PlaygroundBodies";
import { PlaygroundObjects } from "./PlaygroundObjects";

describe("PlaygroundObjects", (): void => {
  test("a refused model leaves the other admitted prop available", (): void => {
    const { object } = SceneBuild;
    const result = PlaygroundObjects.props([
      object("unknown-seat", "createSeat", "unpublished-seat-form", 0, 0),
      object("chair", "createSeat", "dining", 2, 0),
    ], []);
    assert(!result.success && result.value !== null);
    assert.deepEqual(result.value.props?.map(({ subject }) => subject), ["chair"]);
    assert(result.value.models.has("chair"));
    assert(!result.value.models.has("unknown-seat"));
    const [finding] = result.errors;
    assert(finding?.domain === "archetype");
    assert.equal(finding.location?.subject, "unknown-seat");
    assert.equal(finding.value, "unpublished-seat-form");
  });

  test("a missing wearer preserves the prop at its authored placement", (): void => {
    const prop = SceneBuild.object("loose-prop", "createSeat", "dining", 2, 1);
    const result = PlaygroundObjects.props([{
      ...prop,
      worn: {
        subject: "missing-wearer",
        bone: "hips",
        offset: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      },
    }], []);
    assert(!result.success);
    const [placed] = result.value.props ?? [];
    assert.equal(placed?.subject, prop.subject);
    assert.equal(placed?.worn, undefined);
    assert(result.value.models.has(prop.subject));
    assert.deepEqual(
      result.errors.map(({ path, location, value }) => ({ path, location, value })),
      [{ path: "worn.subject", location: { subject: prop.subject }, value: "missing-wearer" }],
    );
  });
  /**
   * A costume piece fitted to its wearer is built to that wearer's body and
   * worn on the part it covers.
   *
   * Scenarios:
   *
   * 1. A helmet and a cuirass fitted to a 1.86 m man, and a cuirass fitted to
   *    a 1.70 m woman, each ride the bone of the slot they cover on their own
   *    wearer.
   * 2. Each piece's record names the wearer's own measure as its fit.
   * 3. The two cuirasses hang differently, since their wearers differ.
   * 4. Two fitted pieces on one slot of one wearer are refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the slots, the bodies, the fit records and the refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Builds the props through `PlaygroundObjects.props` as the take does and reads each worn binding and model record.
   * @evidence contracts/development/testing.md#independent-expectations The bones are the authored slots, the fit is each body's own published measure, and two bodies of different statures must hang a cuirass differently.
   */
  test("fits each costume piece to its own wearer", (): void => {
    const performers: IPlaygroundComposition.IPerformer[] = [
      SceneBuild.person("ser", "m2", 0, 0, 0, []),
      SceneBuild.person("ada", "f1", 0, 2, 180, []),
    ];
    const objects: IPlaygroundComposition.IObject[] = [
      SceneBuild.fitted("ser-helmet", "closedHelmet", "ser", "head"),
      SceneBuild.fitted("ser-cuirass", "cuirass", "ser", "chest"),
      SceneBuild.fitted("ada-cuirass", "cuirass", "ada", "chest"),
    ];
    const staged = PlaygroundObjects.props(
      objects,
      performers,
    );
    assert(staged.success && staged.value.props !== undefined);
    const props: IAutoMovieMotionHumanProp[] = staged.value.props;
    const expected = [
      { wearer: "ser", bone: "head", body: "m2" },
      { wearer: "ser", bone: "chest", body: "m2" },
      { wearer: "ada", bone: "chest", body: "f1" },
    ];
    expected.forEach(
      ({ wearer, bone, body }, i: number): void => {
        assert.equal(props[i]!.worn?.subject, wearer, `${objects[i]!.subject} wearer`);
        assert.equal(props[i]!.worn?.bone, bone, `${objects[i]!.subject} bone`);
        const measure: IAutoMovieBodyMeasure =
          PlaygroundBodies.get(body).body.measure;
        const record: AutoMovieArchetypeArmour.IRecord = SceneArchetype.model(
          objects[i]!,
          measure,
        ).record as AutoMovieArchetypeArmour.IRecord;
        assert.notEqual(record.fitted, null, `${objects[i]!.subject} fitted`);
        for (const [field, value] of Object.entries(record.fitted!))
          assert.equal(
            value,
            measure[field as keyof IAutoMovieBodyMeasure],
            `${objects[i]!.subject} ${field}`,
          );
      },
    );
    assert.notDeepEqual(
      props[1]!.worn?.offset,
      props[2]!.worn?.offset,
      "each cuirass hangs on its own body",
    );

    const duplicate = PlaygroundObjects.props(
      [...objects, SceneBuild.fitted("ser-mail", "mail", "ser", "chest")],
      performers,
    );
    assert(!duplicate.success);
    assert.deepEqual(duplicate.value.props?.map(({ subject }) => subject), ["ada-cuirass"]);
    assert.deepEqual([...duplicate.value.models.keys()], ["ada-cuirass"]);
    const [finding] = duplicate.errors;
    assert(finding);
    assert.equal(finding.path, "worn.slot");
    assert.equal(finding.location?.subject, "ser-mail");
    assert.match(finding.reason, /two fitted pieces on chest/);
  });

  /**
   * A page builds a fitted piece from the measure its take records, and never
   * without one.
   *
   * Scenarios:
   *
   * 1. `SceneArchetype.drawn` builds a fitted helmet to the measure recorded
   *    on its wearer's figure.
   * 2. With no measure recorded for the wearer, building it is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the recorded measure and the refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Builds through `SceneArchetype.drawn` as the scene player and the posters do.
   * @evidence contracts/development/testing.md#independent-expectations The fit is the figure's recorded measure, given in the test.
   */
  test("draws a fitted piece to its take's recorded measure", (): void => {
    const helmet: IPlaygroundComposition.IObject = SceneBuild.fitted(
      "ser-helmet",
      "closedHelmet",
      "ser",
      "head",
    );
    const measure: IAutoMovieBodyMeasure =
      PlaygroundBodies.get("m1").body.measure;
    const record: AutoMovieArchetypeArmour.IRecord = SceneArchetype.drawn(
      helmet,
      [{ subject: "ser", measure }],
    ).record as AutoMovieArchetypeArmour.IRecord;
    for (const [field, value] of Object.entries(record.fitted!))
      assert.equal(value, measure[field as keyof IAutoMovieBodyMeasure], field);
    assert.throws(
      (): unknown => SceneArchetype.drawn(helmet, [{ subject: "ser" }]),
      /whose body measure was not given/,
    );
  });

  test("keeps fitted costume refusals and independently admitted pieces", (): void => {
    const cuirass: IPlaygroundComposition.IObject = SceneBuild.fitted(
      "cuirass",
      "cuirass",
      "ser",
      "chest",
    );
    const composition: IPlaygroundComposition = {
      version: 2,
      seed: "armour-admission",
      performers: [
        SceneBuild.person("ser", "m1", 0, 0, 0, [SceneBuild.act("stand", { hold: 0.5 })]),
      ],
      mutuals: [],
      objects: [cuirass],
    };
    const response = structuredClone(TakeCompute.answer({
      kind: "take",
      id: 1,
      fps: 24,
      composition: {
        ...composition,
        objects: [{ ...cuirass, params: { mass: 2, thickness: 0.1, pad: 0.02 } }],
      },
    }).response);
    assert.ok(response.kind === "refusal", "a refused fitted piece cannot enter the take");
    assert.deepEqual(response.refusal.errors?.map((error) => [error.domain, error.path]), [
      ["archetype", "$input.mass"],
      ["archetype", "$input.pad"],
      ["archetype", "$input.thickness"],
    ]);

    const unknown = structuredClone(TakeCompute.answer({
      kind: "take",
      id: 2,
      fps: 24,
      composition: { ...composition, objects: [{ ...cuirass, kind: "retiredCuirass" }] },
    }).response);
    assert.ok(unknown.kind === "refusal");
    assert.equal(unknown.refusal.axis, "kind");
    assert.equal(unknown.refusal.value, "retiredCuirass");
    assert.ok(unknown.refusal.alternatives.includes("cuirass"));

    const helmet = SceneBuild.fitted("helmet", "closedHelmet", "ser", "head");
    const partial = PlaygroundObjects.props(
      [{ ...cuirass, kind: "retiredCuirass" }, helmet],
      composition.performers,
    );
    assert(!partial.success);
    assert.deepEqual([...partial.value.models.keys()], ["helmet"]);
    assert.deepEqual(partial.value.props?.map(({ subject }) => subject), ["helmet"]);
    assert.equal(partial.errors[0]?.location?.subject, "cuirass");
  });

  test("generated seats and chains share collision-free source bindings", (): void => {
    const { act, object, person, seat } = SceneBuild;
    const composition: IPlaygroundComposition = {
      version: 3,
      seed: "source-binding-collision",
      performers: [person("readResult", "m1", 1, 0, 0, [
        act("everydaySit", { seat: seat("warnings"), hold: 0.5 }),
      ])],
      mutuals: [],
      objects: [
        object("warnings", "createSeat", "dining", 0, 0),
        object("warnings_", "createSeat", "dining", 2, 0),
      ],
    };
    const code = formatSceneChain(composition, {
      rows: { everydaySit: MotionInventory.templates.get("everydaySit")!.source },
      mutuals: [], frames: [], formats: [],
    });
    assert.match(code, /const warnings: IAutoMovieError\[\] =/);
    assert.match(code, /const warnings_ = .*AutoMovieArchetypeSeat\.create\(/);
    assert.match(code, /const warnings__ = .*AutoMovieArchetypeSeat\.create\(/);
    assert.match(code, /const readResult_ = AutoMovieMotionHumanChain\.subject\("readResult"\)/);
    assert.match(code, /const warnings_Seat0Reader = readResult\(AutoMovieMotionHumanObject\.prepareSeat\(warnings_,/);
    assert.match(code, /const warnings_Seat0 = warnings_Seat0Reader\(warnings_At\)/);
    assert.match(code, /seat: warnings_Seat0/);
  });

  test("generated vehicle keys stop at the first unplaced joint cue", (): void => {
    const { object } = SceneBuild;
    const code: string = formatSceneChain({
      version: 3,
      seed: "source-joint-clock",
      performers: [],
      mutuals: [],
      objects: [{
        ...object("car", "createCar", "sedan", 0, 0),
        trajectory: { cruise: 1, legs: [{ kind: "straight", length: 4 }] },
        joints: { driverDoor: [
          { seconds: 0, value: 0 },
          { seconds: [{ of: "door-open", event: "start" }], value: 25 },
          { seconds: 4, value: 40 },
        ] },
      }],
    }, { rows: {}, mutuals: [], frames: [], formats: [] });
    assert.match(code, /declare const carJoint0Key1Time: number \| undefined;/);
    assert.match(code, /\{ seconds: carJoint0Key1Time, value: 25 \}/);
    assert.match(code, /if \(seconds === undefined\) break;\n\s+keys.push\(\{ seconds, value \}\);/);
    assert.match(code, /cues\["car:trajectory"\] = carInstants;/);
  });

  test("places a floor aid through its last realized station", (): void => {
    const composition = SCENES_ASSISTANCE.find(({ id }) => id === "walking-with-cane")?.composition;
    const aid = composition?.objects?.[0];
    const walker = composition?.performers[0];
    assert(aid && walker);
    const action = SceneBuild.act("aidWalk", {
      kind: "cane", prop: aid.subject,
      stations: [{ x: 0, z: 0.18, duration: 1 }, { x: 0, z: 0.36, duration: 0 }],
    });
    const placed = PlaygroundObjects.props([aid], [{ ...walker, actions: [action] }]);
    assert(!placed.success && placed.value !== null);
    const [finding] = placed.errors;
    assert(finding?.domain === "motion" && finding.kind === "parameter");
    assert.equal(finding.path, "stations[1].duration");
    assert.equal(finding.location?.subject, aid.subject);
    const track = placed.value.props?.[0]?.motion;
    assert(track);
    assert(nclose(track(3).position.z - track(0).position.z, 0.18, 1e-9));
    assert.deepEqual(track(4), track(3));

    const unbound = PlaygroundObjects.props([aid], [{ ...walker, actions: [] }]);
    assert(!unbound.success && unbound.value !== null);
    assert.equal(unbound.errors[0]?.path, "aidWalk.subject");
    assert.equal(unbound.value.props?.[0]?.motion, undefined);
  });

  test("keeps a free prop when the authored carrier site is absent", (): void => {
    const composition = SCENES_BLADES.find(({ id }) => id === "sword-drill")?.composition;
    const objects = composition?.objects;
    const stored = objects?.find(({ subject }) => subject === "swordA");
    assert(composition && objects && stored?.sheath);
    const blade: IPlaygroundComposition.IObject = { ...stored, sheath: { ...stored.sheath, mouth: "absent" } };
    const result = PlaygroundObjects.props(
      objects.map((object) => object === stored ? blade : object),
      composition.performers,
    );
    assert(!result.success && result.value !== null);
    const [finding] = result.errors;
    assert(finding?.domain === "motion" && finding.kind === "affordance");
    assert.equal(finding.path, "mouth");
    assert.equal(finding.value, "absent");
    const staged = result.value.props?.find(({ subject }) => subject === blade.subject);
    assert(staged);
    assert.equal(staged.mounted, undefined);
  });
});
