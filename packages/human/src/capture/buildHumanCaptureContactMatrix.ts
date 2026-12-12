import {
  AutoMovieEngineArkitChannels,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
} from "@automovie/engine";
import type {
  AutoMovieArkitChannel,
  AutoMovieViseme,
  IAutoMovieCaptureInstant,
  IAutoMovieHumanSkinInstanceUpdateResult,
  IAutoMovieHumanSkinPreparationStage,
  IAutoMovieHumanVisemeWeights,
  IAutoMovieMeshMorphTarget,
  IAutoMovieJointPose,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanSkinInstance,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieMark,
  IAutoMovieMotionSample,
} from "@automovie/interface";
import {
  AutoMovieRenderSceneMotion,
  AutoMovieRenderSkinReadback,
  type IAutoMovieRenderSkinReadback,
  type IAutoMovieRenderDrawScene,
  type IAutoMovieRenderModelInstance,
} from "@automovie/render";
import * as THREE from "three";

import type { HumanContactPieceVisitor } from "../internal/self-contact/HumanContactPieceVisitor";
import type { IHumanSelfContact } from "../internal/self-contact/IHumanSelfContact";
import type { IHumanSelfContactDepth } from "../internal/self-contact/IHumanSelfContactDepth";
import type { IHumanSelfContactMeasurement } from "../internal/self-contact/IHumanSelfContactMeasurement";
import type { IHumanSelfContactPocket } from "../internal/self-contact/IHumanSelfContactPocket";
import type { IHumanSelfContactVerdict } from "../internal/self-contact/IHumanSelfContactVerdict";
import { judgeHumanSelfContact } from "../internal/self-contact/judgeHumanSelfContact";
import { prepareHumanContactParity } from "../internal/self-contact/prepareHumanContactParity";
import { prepareHumanSelfContact } from "../internal/self-contact/prepareHumanSelfContact";
import { HUMAN_CAPTURE_BODY_VIEWS } from "./HUMAN_CAPTURE_BODY_VIEWS";
import { humanCaptureSphereDistance } from "./humanCaptureSphereDistance";
import type { IHumanCaptureBodyView } from "./IHumanCaptureBodyView";
import type { IHumanCaptureContactPose } from "./IHumanCaptureContactPose";
import { listHumanCaptureContactPoses } from "./listHumanCaptureContactPoses";
import { requireHumanCaptureJoint } from "./requireHumanCaptureJoint";
import { HUMAN_CAPTURE_VISEMES } from "./viseme/HUMAN_CAPTURE_VISEMES";

/**
 * Build `<person>@contact-matrix` (#5093): seek across the poses
 * `listHumanCaptureContactPoses` lists, each from its views, one frame per
 * second. Neutral uses the subject's full-figure bounds. Close views follow
 * their posed joint. Adjacent views of a pose share one measured surface.
 *
 * The skin is measured on a separate pose instance of the same prepared skin,
 * posed and expressed as the drawn model is. Each region pair's crossing
 * triangles are marked as `contact/defect` or `contact/declared`, anchored to
 * the person's group, and `inspectPlaced` reports every region pair of the
 * shown pose with its verdict and measurements under `human.self-contact`.
 * For distinct regions the first and second depths follow the finding key's
 * order. A positive depth includes its vertex in the combined skin buffer.
 * The subject records the placement cost of each frame under
 * `human.self-contact.cost` and the skin’s GPU error under
 * `human.self-contact.gpu` during capture, both before and after contact
 * correction.
 *
 * @returns The subject's seek, marks and inspection over the given scene.
 */
export function buildHumanCaptureContactMatrix(input: {
  person: string;
  prepared: IAutoMovieHumanPreparedSkin;
  instance: IAutoMovieRenderModelInstance;
  root: THREE.Group;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  centre: THREE.Vector3;
  neutralDistance: number;
  raster: number;
  dispose: () => void;
}): IAutoMovieRenderDrawScene {
  const { person, prepared, instance, root, scene, camera } = input;
  const targets: Set<string> = new Set(
    (prepared.bodyMesh.targets ?? [])
      .filter(
        (target: IAutoMovieMeshMorphTarget): boolean =>
          target.name.startsWith("viseme_") && (target.driver ?? null) === null,
      )
      .map((target: IAutoMovieMeshMorphTarget): string => target.name),
  );
  const visemes: string[] = HUMAN_CAPTURE_VISEMES.map(
    (viseme: AutoMovieViseme): string => `viseme_${viseme}`,
  ).filter((name: string): boolean => name === "viseme_sil" || targets.has(name));
  const poses: IHumanCaptureContactPose[] = listHumanCaptureContactPoses(
    prepared,
    visemes,
  );
  interface IFrame {
    pose: number;
    view: IHumanCaptureBodyView;
  }
  const frames: IFrame[] = poses.flatMap(
    (pose: IHumanCaptureContactPose, index: number): IFrame[] =>
      pose.views.map((name: string): IFrame => {
        const view: IHumanCaptureBodyView | undefined =
          HUMAN_CAPTURE_BODY_VIEWS.find(
            (candidate: IHumanCaptureBodyView): boolean =>
              candidate.name === name,
          );
        if (view === undefined)
          throw new Error(`Contact pose ${pose.name} names no view "${name}"`);
        return { pose: index, view };
      }),
  );
  const names: string[] = [
    ...new Set(
      poses.flatMap((pose: IHumanCaptureContactPose): string[] =>
        Object.keys(pose.expression),
      ),
    ),
  ];
  function isChannel(name: string): boolean {
    return AutoMovieEngineArkitChannels.has(name as AutoMovieArkitChannel);
  }
  const express: ReturnType<
    typeof AutoMovieEngineKinematics.prepareResolveExpressionJoints
  > = AutoMovieEngineKinematics.prepareResolveExpressionJoints(
    prepared.skeleton,
    prepared.model.expressionJoints ?? [],
    prepared.model.visemeJoints ?? [],
  );

  const preparing: number = performance.now();
  const contact: IHumanSelfContact = prepareHumanSelfContact(prepared);
  const preparation: number = performance.now() - preparing;
  const probe: IAutoMovieHumanSkinInstance = prepared.instantiate();
  let readback: IAutoMovieRenderSkinReadback | undefined;
  let compare: ReturnType<typeof prepareHumanContactParity> | undefined;
  const bake: number =
    prepared.stages.find(
      (stage: IAutoMovieHumanSkinPreparationStage): boolean =>
        stage.stage === "contact",
    )?.milliseconds ?? 0;
  let measured: IMeasured | undefined;
  let drawing: number = 0;
  let projection: number = 0;
  let regions: number = 0;
  let moved: number = 0;
  let shown: number = 0;

  function measure(index: number): IMeasured {
    if (measured !== undefined) return measured;
    const start: number = performance.now();
    const pose: IHumanCaptureContactPose = poses[index]!;
    const posed: IAutoMovieHumanSkinInstanceUpdateResult = probe.applyPose({
      skeleton: prepared.skeleton.id,
      root: null,
      joints: pose.joints.map(
        (joint: IAutoMovieJointPose): IAutoMovieJointPose => ({ ...joint }),
      ),
    });
    if (!posed.success)
      throw new Error(`Contact pose ${pose.name}: ${posed.reason}`);
    const expressed: IAutoMovieHumanSkinInstanceUpdateResult = probe.patch({
      expressionWeights: Object.fromEntries(
        names.map((name: string): [string, number] => [
          name,
          pose.expression[name] ?? 0,
        ]),
      ),
    });
    if (!expressed.success)
      throw new Error(`Contact pose ${pose.name}: ${expressed.reason}`);
    const positions: Float64Array = contact.place(probe);
    const placement: number = performance.now() - start;
    const measurement: IHumanSelfContactMeasurement =
      contact.measure(positions);
    measured = {
      placement,
      positions,
      measurement,
      verdicts: judgeHumanSelfContact(measurement.pairs, pose.declarations),
    };
    return measured;
  }

  function compareSkin(renderer: THREE.WebGLRenderer): void {
    const current: IMeasured = measure(shown);
    if (current.parity !== undefined) return;
    const reader: IAutoMovieRenderSkinReadback =
      readback ??= AutoMovieRenderSkinReadback.prepare(instance.model);
    compare ??= prepareHumanContactParity(prepared);
    current.parity = compare(
      poses[shown]!.name,
      (part: string): ArrayLike<number> =>
        part === "body" ? current.positions : probe.partPositions(part),
      (visit: HumanContactPieceVisitor): void => {
        reader.read(
          renderer,
          (
            part: string,
            mesh: THREE.SkinnedMesh,
            positions: Float32Array,
          ): void => {
            visit(part, mesh.geometry.userData.automovieSourceVertices, positions);
          },
        );
      },
    );
  }

  function pocketMeasurements(
    pockets: IHumanSelfContactDepth["pockets"],
  ): IAutoMovieInspectionDiagnostics.IMeasurement[] {
    const readings: IAutoMovieInspectionDiagnostics.IMeasurement[] = [];
    if (pockets === null) return readings;
    for (const side of [0, 1] as const) {
      const pocket: IHumanSelfContactPocket | null = pockets[side];
      const prefix: string = side === 0 ? "first" : "second";
      readings.push({
        name: prefix + " region depth",
        value: pocket?.depth ?? 0,
        unit: "m",
      });
      if (pocket !== null)
        readings.push({
          name: prefix + " region vertex",
          value: pocket.vertex,
          unit: "index",
        });
    }
    return readings;
  }

  const focus: THREE.Vector3 = new THREE.Vector3();
  return {
    scene,
    camera,
    durationSeconds: frames.length,
    instants: frames.map(
      (frame: IFrame, seconds: number): IAutoMovieCaptureInstant => ({
        seconds,
        label: `${poses[frame.pose]!.name} | ${frame.view.name}`,
      }),
    ),
    fps: 1,
    width: input.raster,
    height: input.raster,
    markKinds: [DEFECT, DECLARED],
    marks: (): readonly IAutoMovieMark[] => {
      const { positions, verdicts } = measure(shown);
      return verdicts.flatMap(
        (verdict: IHumanSelfContactVerdict): IAutoMovieMark[] => {
          if (verdict.pair === null || verdict.pair.crossings === 0) return [];
          const defect: boolean = verdict.verdict === "defect";
          const points: number[] = [];
          for (const t of verdict.pair.triangles)
            for (let corner: number = 0; corner < 3; ++corner) {
              const from: number = 3 * contact.indices[3 * t + corner]!;
              const to: number =
                3 * contact.indices[3 * t + ((corner + 1) % 3)]!;
              points.push(
                positions[from]!,
                positions[from + 1]!,
                positions[from + 2]!,
                positions[to]!,
                positions[to + 1]!,
                positions[to + 2]!,
              );
            }
          return [
            {
              path: `${person}/contact/${verdict.regions[0]}/${verdict.regions[1]}`,
              kind: defect ? DEFECT : DECLARED,
              label: defect ? "self-contact defect" : "declared self-contact",
              color: defect ? 0xe5484d : 0xf5a524,
              shape: { type: "segments", points },
              flagged: defect,
              anchor: person,
            },
          ];
        },
      );
    },
    inspectPlaced: (
      sample: IAutoMovieRenderDrawScene.IPlacedSample,
    ): IAutoMovieInspectionDiagnostics => {
      const pose: IHumanCaptureContactPose = poses[shown]!;
      if (sample.auditRaster !== undefined)
        compareSkin(sample.auditRaster.renderer);
      const { measurement, verdicts, placement, parity } = measure(shown);
      const stats: IAutoMovieHumanSkinInstance["stats"] = probe.stats;
      const findings: IAutoMovieInspectionDiagnostics.IFinding[] = verdicts.map(
        (
          verdict: IHumanSelfContactVerdict,
        ): IAutoMovieInspectionDiagnostics.IFinding => ({
          check: CHECK,
          key: `${pose.name}:${verdict.regions[0]}|${verdict.regions[1]}`,
          code: verdict.verdict,
          paths: [],
          category: verdict.verdict === "defect" ? "error" : "warning",
          confidence: "confirmed",
          message: `${pose.name}: ${verdict.regions[0]} and ${verdict.regions[1]} ${verdict.verdict}${verdict.declared === null ? "" : ` (declared ${verdict.declared})`}`,
          witness: {
            ...(verdict.pair === null ? {} : { rank: verdict.pair.depth }),
            measurements:
              verdict.pair === null
                ? []
                : [
                    {
                      name: "crossings",
                      value: verdict.pair.crossings,
                      unit: "pairs",
                    },
                    {
                      name: "crossing area",
                      value: verdict.pair.crossingArea,
                      unit: "m2",
                    },
                    {
                      name: "depth",
                      value: verdict.pair.depth,
                      ...(verdict.declared === "press"
                        ? { limit: AutoMovieEngineFilmTolerance.SELF }
                        : {}),
                      unit: "m",
                    },
                    {
                      name: "contact area",
                      value: verdict.pair.contactArea,
                      unit: "m2",
                    },
                    ...pocketMeasurements(verdict.pair.pockets),
                  ],
          },
        }),
      );
      findings.push({
        check: COST,
        // Preserve every placement cost when the audit reduces adjacent views.
        key: `${pose.name}@${sample.time.filmTime}`,
        code: "cost",
        paths: [],
        category: "warning",
        confidence: "confirmed",
        message: `${pose.name}: self-contact preparation and measurement time`,
        witness: {
          measurements: [
            {
              name: "bindPreparations",
              value: stats.bindPreparations,
              unit: "calls",
            },
            {
              name: "anatomyGenerations",
              value: stats.anatomyGenerations,
              unit: "calls",
            },
            { name: "poseUpdates", value: stats.poseUpdates, unit: "calls" },
            { name: "contact preparation", value: bake, unit: "ms" },
            { name: "instance placement", value: placement, unit: "ms" },
            { name: "draw placement", value: drawing, unit: "ms" },
            { name: "contact projection", value: projection, unit: "ms" },
            { name: "active regions", value: regions, unit: "regions" },
            { name: "shifted vertices", value: moved, unit: "vertices" },
            { name: "preparation", value: preparation, unit: "ms" },
            {
              name: "measurement",
              value: measurement.milliseconds,
              unit: "ms",
            },
          ],
        },
      });
      if (parity !== undefined) findings.push(parity);
      return {
        scope: `${person}@contact-matrix`,
        time: sample.time,
        findings,
        coverage: [
          { check: CHECK, key: pose.name, required: false, success: true },
        ],
      };
    },
    seek: async (seconds: number): Promise<void> => {
      const frame: IFrame =
        frames[Math.max(0, Math.min(frames.length - 1, Math.floor(seconds)))]!;
      if (shown !== frame.pose) measured = undefined;
      shown = frame.pose;
      const start: number = performance.now();
      const pose: IHumanCaptureContactPose = poses[frame.pose]!;
      const channels: [string, number][] = Object.entries(
        pose.expression,
      ).filter(([name]): boolean => isChannel(name));
      const speech: IAutoMovieHumanVisemeWeights = {};
      for (const [name, weight] of Object.entries(pose.expression))
        if (name.startsWith("viseme_"))
          speech[name.slice("viseme_".length) as AutoMovieViseme] = weight;
      // The drawn model is placed as the render player resolves a sample: the
      // joints the channels move, then the targets of their names.
      const placed: IAutoMovieMotionSample = express(
        {
          pose: {
            skeleton: prepared.skeleton.id,
            root: null,
            joints: pose.joints.map(
              (joint: IAutoMovieJointPose): IAutoMovieJointPose => ({
                ...joint,
              }),
            ),
          },
          expression:
            channels.length === 0
              ? null
              : {
                  preset: "neutral",
                  intensity: 1,
                  blendshapes: channels.map(([channel, weight]) => ({
                    channel: channel as AutoMovieArkitChannel,
                    weight,
                  })),
                },
        },
        speech,
      );
      projection = 0;
      regions = 0;
      moved = 0;
      instance.applyPose(
        placed.pose,
        (elapsed: number, selected: number, vertices: number): void => {
          projection += elapsed;
          regions += selected;
          moved += vertices;
        },
      );
      AutoMovieRenderSceneMotion.applyExpression(
        instance.model,
        placed.expression,
        speech,
      );
      root.updateMatrixWorld(true);
      drawing = performance.now() - start;
      let distance: number = input.neutralDistance;
      if (pose.closeup === null) focus.copy(input.centre);
      else {
        const [primary, minimum, ...landmarks] = pose.closeup;
        requireHumanCaptureJoint(instance.model.bones, primary).getWorldPosition(focus);
        distance = minimum;
        if (landmarks.length !== 0) {
          // The whole-figure fit of humanCaptureBodyDistance, applied to
          // the joints spanning this contact. Before and after share the
          // pose, so skin correction cannot move the camera.
          const box: THREE.Box3 = new THREE.Box3().expandByPoint(focus);
          for (const bone of landmarks) {
            requireHumanCaptureJoint(instance.model.bones, bone).getWorldPosition(focus);
            box.expandByPoint(focus);
          }
          distance = Math.max(
            minimum,
            humanCaptureSphereDistance(box.getSize(focus).length() / 2),
          );
          box.getCenter(focus);
        }
      }
      const [dx, dy, dz] = frame.view.direction;
      camera.up.set(...frame.view.up);
      camera.position.set(
        focus.x + dx * distance,
        focus.y + dy * distance,
        focus.z + dz * distance,
      );
      camera.lookAt(focus);
      camera.updateMatrixWorld(true);
    },
    dispose: (): void => {
      readback?.dispose();
      probe.dispose();
      input.dispose();
    },
  };
}

/** One pose's measured self-contact and how it stands. */
interface IMeasured {
  /** Time to pose and gather the measurement skin, milliseconds. */
  placement: number;
  /** Comparison on the first offscreen inspection of the pose. */
  parity?: IAutoMovieInspectionDiagnostics.IFinding;
  /** The posed body skin and parts. */
  positions: Float64Array;

  /** The measurement. */
  measurement: IHumanSelfContactMeasurement;

  /** Each region pair's verdict. */
  verdicts: IHumanSelfContactVerdict[];
}

const CHECK: string = "human.self-contact";
const COST: string = "human.self-contact.cost";
const DEFECT: string = "contact/defect";
const DECLARED: string = "contact/declared";
