import {
  IAutoMovieCamera,
  IAutoMovieClip,
  IAutoMovieConstraintViolation,
  IAutoMovieLight,
  IAutoMovieNode,
  IAutoMoviePropSpec,
  IAutoMovieSceneNode,
  IAutoMovieTrack,
  type IAutoMovieChannel,
  type IAutoMovieObjectMotionGate,
  type IAutoMovieProfileApplication,
  type IAutoMovieResolveViolation,
  type IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineProp } from "../../film/AutoMovieEngineProp";
import { AutoMovieEngineMotionValidation } from "../../validation/AutoMovieEngineMotionValidation";
import { validateHonorableChannel } from "../motion-validation/validateHonorableChannel";
import { authoredRotationCriticalTimes } from "../performance-gates/authoredRotationCriticalTimes";
import { channelKey } from "../scene-graph/resolve/channelKey";
import { placementNodePrefix } from "../scene-graph/resolve/placementNodePrefix";
import { prepareResolveFrame } from "../scene-graph/resolve/prepareResolveFrame";
import { sceneToNodes } from "../scene-graph/resolve/sceneToNodes";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { pushViolation } from "../validation-shared/pushViolation";

export function gateAuthoredObjectMotions(
  gate: IAutoMovieObjectMotionGate,
): IAutoMovieConstraintViolation[] {
  const out: IAutoMovieViolationCollector = new AutoMovieEngineViolationCollector();
  if (gate.clips.length === 0) return out.items;

  const registry: Record<string, IAutoMoviePropSpec> = Object.create(null);
  for (const spec of gate.props ?? [])
    if (registry[spec.node] === undefined && AutoMovieEngineProp.forgeProp(spec).success)
      registry[spec.node] = spec;

  const placements: string[] = gate.scene.nodes.map((node): string => node.id).filter(
    (id, index, nodes) => nodes.indexOf(id) === index,
  );
  const staged: string[] = [
    ...placements,
    ...gate.scene.cameras.map((camera: IAutoMovieCamera): string => camera.id),
    ...gate.scene.lights.map((light: IAutoMovieLight): string => light.id),
  ];
  const lowered: IAutoMovieNode[] = sceneToNodes({
    scene: gate.scene,
    props: registry,
    allowPartialModels: true,
  });

  const seen: string[] = [];
  const collided: string[] = [];
  for (const node of lowered) {
    if (seen.includes(node.id)) collided.push(node.id);
    seen.push(node.id);
  }
  if (collided.length !== 0)
    out.push(
      "type",
      gate.path,
      `the lowered scene carries ${collided[0]!} twice, so no object clip over this shot can be resolved; rename the colliding scene node or prop joint`,
      collided,
    );

  const drivable: string[] = lowered
      .map((node: IAutoMovieNode): string => node.id)
      .filter((id: string): boolean => !staged.includes(id));
  for (const id of placements) if (!gate.performed.has(id)) drivable.push(id);
  // Keyed by channel rather than by node, the grain the sampler resolves at: a
  // baked flight owning a projectile's translation leaves its rotation free.
  const bakedChannels: string[] = gate.baked.flatMap(
    (clip: IAutoMovieClip): string[] =>
      clip.tracks.map((track: IAutoMovieTrack): string =>
        channelKey(track.channel),
      ),
  );
  const bakedIds: string[] = gate.baked.map(
    (clip: IAutoMovieClip): string => clip.id,
  );

  const channelGate = (
    channel: IAutoMovieChannel,
    channelPath: string,
    violations: IAutoMovieConstraintViolation[],
  ): void => {
    validateHonorableChannel(channel, channelPath, violations);
    if (channel.kind !== "node") return;
    const node: string = channel.node;
    if (!drivable.includes(node)) {
      pushViolation(
        violations,
        "type",
        `${channelPath}.node`,
        gate.performed.has(node)
          ? `object motion node "${node}" is driven by this shot's performance; a performer moves off its rig, not off a transform clip`
          : `object motion node "${node}" is neither a staged scene node nor a lowered prop articulation joint of this shot`,
        node,
      );
      return;
    }
    const key: string = channelKey(channel);
    if (bakedChannels.includes(key))
      pushViolation(
        violations,
        "type",
        channelPath,
        `object motion channel "${key}" is already driven by a clip this shot baked; one channel carries one authority`,
        key,
      );
  };

  const ids: { id: string; index: number }[] = [];
  const times: number[] = [0];
  gate.clips.forEach((clip: IAutoMovieClip, index: number): void => {
    const path: string = `${gate.path}[${index}]`;
    AutoMovieEngineMotionValidation.validateClipArtifact(clip, path, out.items, channelGate);
    const first: number | undefined = ids.find((seen) => seen.id === clip.id)?.index;
    if (first !== undefined)
      out.push(
        "type",
        `${path}.id`,
        `object motion clip id "${clip.id}" duplicates ${gate.path}[${first}].id`,
        clip.id,
      );
    else if (bakedIds.includes(clip.id))
      out.push(
        "type",
        `${path}.id`,
        `object motion clip id "${clip.id}" collides with a clip this shot baked`,
        clip.id,
      );
    else ids.push({ id: clip.id, index });

    clip.tracks.forEach((track: IAutoMovieTrack, trackIndex: number): void => {
      const trackPath: string = `${path}.tracks[${trackIndex}]`;
      if (track.interpolation === "cubicspline")
        out.push(
          "type",
          `${trackPath}.interpolation`,
          "an object motion track interpolates step or linear; a spline's tangents can leave a declared travel between two keys, and nothing clamps an object clip downstream",
          track.interpolation,
        );
      track.times.forEach((time: number, timeIndex: number): void => {
        if (time >= 0 && time <= gate.duration) {
          if (!times.includes(time)) times.push(time);
          return;
        }
        out.push(
          "range",
          `${trackPath}.times[${timeIndex}]`,
          `object motion key must land inside the shot's own clock of 0..${gate.duration}s`,
          time,
        );
      });
    });
  });
  if (out.items.length > 0) return out.items;

  const profiles: IAutoMovieProfileApplication[] = gate.scene.nodes.flatMap(
    (placement: IAutoMovieSceneNode): IAutoMovieProfileApplication[] => {
      const spec: IAutoMoviePropSpec | undefined = registry[placement.model];
      if (spec === undefined || spec.articulation === null) return [];
      return [
        {
          profile: spec.articulation.profile,
          binding: spec.articulation.binding,
          nodePrefix: placementNodePrefix(placement.id),
        },
      ];
    },
  );
  if (profiles.length === 0) return out.items;
  for (const time of authoredRotationCriticalTimes(gate.clips, gate.duration))
    if (!times.includes(time)) times.push(time);
  // Only the channels these clips drive: `resolveFrame` clamps every bound
  // profile, so a prop whose rest joint already sits outside its own travel
  // would breach here too, and that is its own gate's fault to report.
  const driven: string[] = gate.clips.flatMap(
    (clip: IAutoMovieClip): string[] =>
      clip.tracks.map((track: IAutoMovieTrack): string =>
        channelKey(track.channel),
      ),
  );
  const reported: string[] = [];
  const resolve = prepareResolveFrame({
    nodes: lowered,
    clip: gate.clips,
    limits: [],
    profiles,
  });
  for (const t of times.sort(
    (left: number, right: number): number => left - right,
  )) {
    const violations: IAutoMovieResolveViolation[] = resolve(t).violations;
    for (const violation of violations) {
      // One channel, one refusal: a hinge held past its travel breaches at
      // every sampled key, and the author corrects one number.
      if (!driven.includes(violation.channel) || reported.includes(violation.channel))
        continue;
      reported.push(violation.channel);
      out.push(
        "range",
        gate.path,
        `object motion drives "${violation.channel}" past the travel profile "${violation.profile}" declares for it`,
        violation.channel,
      );
    }
  }
  return out.items;
}
