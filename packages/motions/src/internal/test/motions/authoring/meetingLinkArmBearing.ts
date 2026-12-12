import assert from "node:assert/strict";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineComposition,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidRegion,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanJoints,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanMeeting,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPose,
  AutoMovieMotionHumanPosture,
} from "../../../../index";

import { nclose } from "@automovie/config";
import { vclose } from "@automovie/config";
import { motionActionContext } from "../motionActionContext";
import { requireMotionValue } from "../requireMotionValue";

type StopChange = "none" | "shiftedStop" | "shiftedOrigin" | "turnsAtStop";

type MovingBearingChange =
  | StopChange
  | "bow"
  | "short"
  | "cut"
  | "interiorCut"
  | "releaseCut"
  | "retimed"
  | "missing"
  | "replaced"
  | "placedWriter"
  | "separated"
  | "offVelocity"
  | "offAcceleration"
  | "roundedRate"
  | "wrongSite"
  | "blocked";

/** Shared staging and assertions for displayed Meeting bearing. */
export namespace meetingLinkArmBearing {
  /** Checks transported bearing and refusals for mismatched motion. */
  export function verifyMovingBearing(
    body: IAutoMovieMotionHumanBody,
    effector: "forearm" | "elbow" | "chest",
    profile: "affine" | "quadratic" | "minimumJerk" | "multipleStops" = "affine",
  ): void {
    const region: AutoMovieHumanoidRegion = effector === "chest"
      ? "sternum"
      : `${effector}Right`;
    const target: AutoMovieHumanoidRegion = effector === "chest"
      ? "upperBack"
      : region;
    const part: "chest" | "rightLowerArm" = effector === "chest"
      ? "chest"
      : "rightLowerArm";
    const surface: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.regions[region];
    const reception: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.regions[target];
    const actor = motionActionContext(body, {});
    const partnerYaw: number = effector === "chest" ? 0 : 180;
    const partner = motionActionContext(body, {}, { yaw: partnerYaw });
    const chest: IChestStaging | undefined = effector === "chest"
      ? stageChest(body, actor.entry.posture, partner.entry.posture)
      : undefined;
    const actorBones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      chest?.actorPose ?? actor.entry.pose,
    );
    const partnerBones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      chest?.partnerPose ?? partner.entry.pose,
    );
    const a = place(actorBones, surface);
    const b = place(partnerBones, reception);
    const delta: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      a.point,
      b.point,
    );
    const alignment: IAutoMovieVector3 = chest === undefined
      ? AutoMovieEngineVector3.horizontal(delta)
      : delta;
    const velocity: number = 9 / 16;
    const actorOffset: number = 0.5;
    const start: number = 0.75;
    const end: number = 1.25;
    const quadratic: number = profile === "quadratic" ? 0.5 : 0;
    const travel: number = 0.25;
    const multipleStops: boolean = profile === "multipleStops";
    const jerk: boolean = profile === "minimumJerk" || multipleStops;
    const stop: number = 1;

    function jerkDisplacement(t: number): number {
      const cellStart: number = multipleStops && t >= stop ? stop : actorOffset;
      const u: number = (t - cellStart) * (multipleStops ? 2 : 1);
      const distance: number = multipleStops ? travel / 2 : travel;
      return (cellStart === stop ? distance : 0) + distance * (10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5);
    }

    function transport(
      context: IAutoMovieMotionHumanActionContext,
      phases: IAutoMovieMotionHumanPhases<string>,
      bow: number,
      speed: number = velocity,
      pose: IAutoMoviePose = context.entry.pose,
      height: number = 0,
      extraQuadratic: number = 0,
      stopChange: StopChange = "none",
    ): IAutoMovieMotionHumanPreparedPart {
      const standing: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(
        { ...context, entry: { ...context.entry, pose } },
        { phases },
      );
      const { x, z }: IAutoMovieVector3 = context.entry.posture.root;
      const { offset } = context;
      if (multipleStops) {
        function at(displacement: number, turn: number = 0): IAutoMovieMotionHumanPosture {
          return {
            ...context.entry.posture,
            root: { x, y: 1.25 + height + displacement, z },
            yaw: context.entry.posture.yaw + turn,
            joints: {},
            limbs: {},
          };
        }
        const change: number = bow === 0 ? 0 : travel / 4;
        const keyed: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.keys(
          context,
          {
            phases,
            channels: ["root"],
            keys: [
              {
                time: offset === 0 ? "transport" : "start",
                posture: at(-change),
              },
              {
                time: stopChange === "shiftedStop" ? "shiftedStop" : "midpoint",
                posture: at(
                  travel / 2 + change,
                  stopChange === "turnsAtStop" ? 10 : 0,
                ),
                stop: true,
              },
              {
                time: offset === 0 ? "motionEnd" : "end",
                posture: at(travel - change),
              },
            ],
          },
        ));
        return {
          ...standing,
          contacts: [],
          tracks: [
            ...keyed.tracks.map((track): IAutoMovieMotionHumanPreparedTrack => {
              // Preserve the second cell's moving terms and move only its origin.
              if (track.type !== "root" || stopChange !== "shiftedOrigin") return track;
              const secondY: number = 4 * (track.position.degree + 1);
              return { ...track, position: {
                ...track.position,
                coefficients: track.position.coefficients.map((value, i): number =>
                  i === secondY ? value + travel / 4 : value,
                ),
              } };
            }),
            ...standing.tracks.filter(({ type }) => type !== "root"),
          ],
        };
      }
      if (profile === "minimumJerk") {
        const rotation = pose.root!.rotation;
        const y: number = 1.25 + height;
        const first: string = bow !== 0
          ? "bearing"
          : offset === 0
            ? "transport"
            : "start";
        const last: string = bow !== 0
          ? "depart"
          : offset === 0
            ? "motionEnd"
            : "end";
        const world: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.root(
          context,
          {
            phases,
            frame: "world",
            keys: [
              {
                time: first,
                root: {
                  position: {
                    x,
                    y: y + (bow === 0 ? 0 : jerkDisplacement(start)),
                    z,
                  },
                  rotation,
                },
              },
              {
                time: last,
                root: {
                  position: {
                    x,
                    y: y + (bow === 0 ? travel : jerkDisplacement(end)),
                    z,
                  },
                  rotation,
                },
              },
            ],
          },
        ));
        return {
          ...standing,
          contacts: [],
          tracks: [
            ...world.tracks.map((track): IAutoMovieMotionHumanPreparedTrack => ({ ...track, end: phases.end })),
            ...standing.tracks.filter(({ type }) => type !== "root"),
          ],
        };
      }
      const toOpening: number = offset - start;
      const toRelease: number = offset - end;
      const y: number = 1.25 + height + velocity * offset + quadratic * offset ** 2 +
        (speed - velocity) * toOpening + extraQuadratic * toOpening ** 2;
      if (bow === 0 && quadratic === 0 && chest === undefined) {
        const rotation = context.entry.pose.root!.rotation;
        const rate: IAutoMovieVector3 = { x: 0, y: speed, z: 0 };
        const world: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.root(
          context,
          {
            phases,
            frame: "world",
            keys: [
              {
                time: "start",
                root: { position: { x, y, z }, rotation },
                velocity: rate,
              },
              {
                time: "end",
                root: {
                  position: { x, y: y + speed * phases.end, z },
                  rotation,
                },
                velocity: rate,
              },
            ],
          },
        ));
        return {
          ...standing,
          contacts: [],
          tracks: [
            ...world.tracks,
            ...standing.tracks.filter(({ type }) => type !== "root"),
          ],
        };
      }
      return {
        ...standing,
        contacts: [],
        tracks: standing.tracks.map((track): IAutoMovieMotionHumanPreparedTrack => track.type !== "root" ? track : {
          ...track,
          position: {
            width: 3,
            times: [0, phases.end],
            degree: 3,
            coefficients: [
              x, 0, 0, 0,
              y + bow * toOpening * toRelease,
              speed + 2 * quadratic * offset + 2 * extraQuadratic * toOpening + bow * (toOpening + toRelease),
              quadratic + extraQuadratic + bow,
              0,
              z, 0, 0, 0,
            ],
          },
        }),
      };
    }

    function obstructedAlignment(): IAutoMovieVector3 {
      if (chest === undefined)
        return AutoMovieEngineVector3.horizontal(AutoMovieEngineVector3.subtract(
          a.point, place(partnerBones, body.surfaces.regions.elbowLeft).point,
        ));
      const unstagedA = place(
        body.poseResolution.resolveMap(actor.entry.pose),
        surface,
      );
      const unstagedB = place(
        body.poseResolution.resolveMap(partner.entry.pose),
        reception,
      );
      return AutoMovieEngineVector3.subtract(unstagedA.point, unstagedB.point);
    }

    function film(change: MovingBearingChange, bearing: boolean = true): AutoMovieMotionHumanPerformance {
      const site: AutoMovieHumanoidRegion = change === "blocked" && chest === undefined
        ? "elbowLeft"
        : change === "wrongSite"
          ? chest === undefined
            ? "forearmRight"
            : "sternum"
          : target;
      const at: IAutoMovieVector3 = change === "separated"
        ? AutoMovieEngineVector3.addScaled(
            alignment,
            AutoMovieEngineVector3.normalize(
              AutoMovieEngineVector3.horizontal(a.normal),
            ),
            2 * AutoMovieEngineFilmTolerance.SITE,
          )
        : change === "blocked"
          ? obstructedAlignment()
          : alignment;
      const performers: IAutoMovieMotionHumanPerformer[] = [
        {
          subject: "partner",
          body,
          at,
          yaw: partnerYaw,
          proficiency: { type: "level", level: "trained" },
        },
        {
          subject: "actor",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ];
      const earlier = AutoMovieMotionHumanChain.subject("partner").play({
        name: "partnerTransport", anchor: "partner-transport", params: {},
        template(context): IAutoMovieMotionHumanPrepared {
          const phases: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, { phases: jerk ? [
            { name: "ready", length: 0.5, fixed: true },
            { name: "transport", length: 0.25, fixed: true },
            ...(multipleStops ? [
              { name: "bearing", length: 0.25, fixed: true },
              { name: "midpoint", length: 0.125, fixed: true },
              { name: "shiftedStop", length: 0.125, fixed: true },
            ] : [{ name: "bearing", length: 0.5, fixed: true }]),
            { name: "depart", length: 0.25, fixed: true },
            { name: "motionEnd", length: 0.5, fixed: true },
          ] : [{ name: "travel", length: change === "short" ? 1 : 2, fixed: true }] }));
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base: transport(
              context, phases, change === "bow" ? 0.5 : 0,
              change === "offVelocity" ? velocity + 1 / 8 : change === "roundedRate"
                ? AutoMovieEngineMath.adjacentFloat64(velocity, true) : velocity,
              change === "blocked" ? undefined : chest?.partnerPose,
              at.y,
              change === "offAcceleration" ? 1 / 8 : 0,
              change === "shiftedStop" || change === "shiftedOrigin" || change === "turnsAtStop" ? change : "none",
            ),
            parts: [],
          }));
        },
      });
      const later = AutoMovieMotionHumanChain.subject("actor").play({
        name: "bearingTransport",
        params: {},
        template(context): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
          const clock = (departure: number) =>
            requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
              phases: [
                { name: "approach", length: start - actorOffset, fixed: true },
                { name: "bearing", length: (end - start) / 2, fixed: true },
                { name: "midpoint", length: (end - start) / 2, fixed: true },
                { name: "depart", length: departure, fixed: true },
              ],
            }));
          const phases = clock(0.25);
          const pose: IAutoMoviePose | undefined = change === "blocked"
            ? undefined
            : chest?.actorPose;
          const base: IAutoMovieMotionHumanPreparedPart = transport(
            context,
            phases,
            0,
            velocity,
            pose,
          );
          const linked: ReturnType<typeof AutoMovieMotionHumanMeeting.link> | undefined = bearing
            ? AutoMovieMotionHumanMeeting.link(
                change === "missing"
                  ? context
                  : AutoMovieMotionHumanAuthoring.over(context, [base]),
                {
                  phases,
                  start: "bearing",
                  end: "depart",
                  role: "lead",
                  partner: "partner",
                  anchor: "partner-transport",
                  holds: [
                    {
                      kind: "bear",
                      effector: effector === "chest"
                        ? { type: "chest" }
                        : { type: effector, side: "right" },
                      on: { type: "site", site },
                    },
                  ],
                },
              )
            : undefined;
          const link: IAutoMovieMotionHumanPreparedPart | undefined = linked?.value ?? undefined;
          const parts: readonly IAutoMovieMotionHumanPreparedPart[] = link === undefined
            ? []
            : change === "placedWriter"
              ? [
                  {
                    ...link,
                    tracks: link.tracks.map(
                      (track): IAutoMovieMotionHumanPreparedTrack =>
                        track.type !== "posture"
                          ? track
                          : {
                              ...track,
                              placed(t: number, shown: IAutoMoviePose): IAutoMoviePose | undefined {
                                const { root } = shown;
                                if (t <= start - actorOffset || root === null) return undefined;
                                return {
                                  ...shown,
                                  root: {
                                    ...root,
                                    translation: {
                                      ...root.translation,
                                      y: root.translation.y + travel / 4,
                                    },
                                  },
                                };
                              },
                            },
                    ),
                  },
                ]
              : [link];
          const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases: change === "retimed" ? clock(1.25) : phases,
            base: change === "replaced"
              ? transport(context, phases, 0.5, velocity, pose)
              : base,
            parts,
          });
          if (linked === undefined) return prepared;
          const warnings: IAutoMovieMotionError[] = [...(linked.warnings ?? []), ...(prepared.warnings ?? [])];
          const notices: Pick<typeof prepared, "warnings"> = warnings.length === 0 ? {} : { warnings };
          return linked.success ? { ...prepared, ...notices } : {
            success: false,
            value: prepared.value,
            errors: prepared.success ? linked.errors : [...linked.errors, ...prepared.errors],
            ...notices,
          };
        },
      });
      const cut = change === "cut"
        ? "bearing"
        : change === "interiorCut"
          ? "midpoint"
          : change === "releaseCut"
            ? "depart"
            : undefined;
      return new AutoMovieMotionHumanPerformance({
        seed: `moving-${effector}`,
        performers,
        composition: AutoMovieEngineComposition.parallel(
          earlier.node,
          AutoMovieEngineComposition.at(
            "partner-transport",
            cut === undefined
              ? later
              : later.until({ type: "event", event: cut }),
            actorOffset,
          ),
        ),
      });
    }

    const take: AutoMovieMotionHumanPerformance = film(
      quadratic === 0 ? "none" : "releaseCut",
    );
    if (quadratic !== 0)
      assert.deepEqual(take.segments("actor")[0]?.end, end, "the actor's placed action is cut exactly at release");
    const display = take.frame({
      people: [{ subject: "actor", contacts: true }],
    });
    if (!display.success) throw new Error(`Could not bind the displayed ${effector} contact`);
    assert.ok(display.value);
    assert.deepEqual(display.value.contacts.map(({ start, end, contact }) => ({
        start,
        end,
        kind: contact.kind,
        part: contact.part,
        region: contact.region,
        load: contact.load,
        support: contact.support,
      })), [
        {
          start,
          end,
          kind: "bear",
          part,
          region,
          load: 0,
          support: {
            kind: "person",
            type: "region",
            subject: "partner",
            region: target,
          },
        },
      ], "the exact placed interval carries zero load");
    assert.deepEqual(display.value(start - 0.01).people[0]?.contacts?.active.length, 0, "the bearing is absent during approach");
    assert.deepEqual(display.value(start).people[0]?.contacts?.active.length, 1, "the bearing closes at the first film instant");
    assert.deepEqual(display.value(AutoMovieEngineMath.adjacentFloat64(end, false)).people[0]?.contacts?.active.length, 1, "the bearing persists to the last instant before release");
    assert.deepEqual(display.value(end).people[0]?.contacts?.active.length, 0, "the bearing opens at the last film instant");
    const readActor = take.bones("actor");
    const readPartner = take.bones("partner");
    const opening: IAutoMovieHumanoidSurfaces.IPlaceResult = place(
      readActor(start),
      surface,
    );
    const collider: IAutoMovieMotionHumanColliders.ISegment = body.colliders.segments.find(
      ({ bone }) => bone === part,
    )!;
    const distances = collider.shapes.flatMap((shape) =>
      collider.shapes.map((other) =>
        AutoMovieEnginePhysics.preparePhysicalShapePairDistance(shape, other),
      ),
    );
    const reads: readonly number[] = multipleStops
      ? [
          1.20,
          start,
          AutoMovieEngineMath.adjacentFloat64(stop, true),
          AutoMovieEngineMath.adjacentFloat64(end, false),
          0.87,
          stop,
          AutoMovieEngineMath.adjacentFloat64(stop, false),
        ]
      : [1.20, start, 0.87, 1.20];
    for (const t of reads) {
      const own: IAutoMovieResolvedBones = readActor(t);
      const theirs: IAutoMovieResolvedBones = readPartner(t);
      const left = place(own, surface);
      const right = place(theirs, reception);
      const active = display.value(t).people[0]?.contacts?.active[0];
      const ownSite = active?.effector.geometry;
      const partnerSite = active?.support.geometry;
      const displacement: number = jerk
        ? jerkDisplacement(t) - jerkDisplacement(start)
        : velocity * (t - start) + quadratic * (t ** 2 - start ** 2);
      assert.ok(ownSite?.type === "normal" && partnerSite?.type === "normal" &&
        vclose(ownSite.point, left.point, AutoMovieEngineFilmTolerance.SITE) &&
        vclose(partnerSite.point, right.point, AutoMovieEngineFilmTolerance.SITE) &&
        vclose(left.point, { ...opening.point, y: opening.point.y + displacement }, AutoMovieEngineFilmTolerance.SITE) &&
        vclose(left.point, right.point, AutoMovieEngineFilmTolerance.SITE) &&
        AutoMovieEngineVector3.dot(ownSite.normal, partnerSite.normal) < 0, `the ${effector} surfaces stay opposed on the authored world path`);
      const first: IAutoMovieRigidTransform = placeCollider(
        own,
        part,
        collider,
      );
      const second: IAutoMovieRigidTransform = placeCollider(
        theirs,
        part,
        collider,
      );
      const gap: number = Math.min(
        ...distances.map((read): number => read(first, second)),
      );
      assert.ok(gap >= -AutoMovieEngineFilmTolerance.SELF && gap <= AutoMovieEngineFilmTolerance.SITE, "the displayed material maintains its gap");
    }
    if (multipleStops) {
      const release: IAutoMovieHumanoidSurfaces.IPlaceResult = place(
        readActor(end),
        surface,
      );
      const expectedTravel: number = jerkDisplacement(end) - jerkDisplacement(start);
      assert.ok(vclose(release.point, place(readPartner(end), reception).point, AutoMovieEngineFilmTolerance.SITE) &&
        nclose(release.point.y - opening.point.y, expectedTravel, AutoMovieEngineFilmTolerance.SITE), "both sites reach the release point as the contact opens");
    }
    if (profile !== "affine") {
      const mismatched: AutoMovieMotionHumanPerformance = film("bow", false);
      const own = mismatched.bones("actor");
      const theirs = mismatched.bones("partner");
      function siteGap(t: number): number {
        return AutoMovieEngineVector3.distance(
          place(own(t), surface).point,
          place(theirs(t), reception).point,
        );
      }
      const controlTime: number = profile === "minimumJerk"
        ? 0.875
        : (start + end) / 2;
      const controlGap: number = multipleStops ? travel / 4 : profile === "minimumJerk"
        ? jerkDisplacement(controlTime) - (jerkDisplacement(start) + (jerkDisplacement(end) - jerkDisplacement(start)) * (53 / 512))
        : (end - start) ** 2 / 8;
      assert.ok(siteGap(start) <= AutoMovieEngineFilmTolerance.SITE && siteGap(end) <= AutoMovieEngineFilmTolerance.SITE &&
        siteGap(controlTime) > AutoMovieEngineFilmTolerance.SITE &&
        nclose(siteGap(controlTime), controlGap, AutoMovieEngineFilmTolerance.SITE), "the unmatched translation meets at both ends and separates inside the hold");
    }
    const refusals = multipleStops ? [
      ["bow", "base", "anchor"], ["shiftedStop", "base", "anchor"],
      ["shiftedOrigin", "base", "anchor"], ["turnsAtStop", "base", "anchor"],
      ["replaced", "base", "holds[0].effector"], ["placedWriter", "base", "holds[0].effector"],
      ["interiorCut", "base", "holds[0].effector"],
    ] as const : profile === "minimumJerk" ? [
      ["bow", "base", "anchor"], ["replaced", "base", "holds[0].effector"],
      ["interiorCut", "base", "holds[0].effector"],
    ] as const : quadratic !== 0 ? [
      ["bow", "base", "anchor"], ["offAcceleration", "base", "anchor"], ["roundedRate", "base", "anchor"],
      ["replaced", "base", "holds[0].effector"], ["interiorCut", "base", "holds[0].effector"],
    ] as const : effector === "elbow" ? [
      ["offVelocity", "base", "anchor"],
      ["wrongSite", "reach", "holds[0]"],
    ] as const : effector === "chest" ? [
      ["offVelocity", "base", "anchor"], ["bow", "base", "anchor"],
      ["wrongSite", "parameter", "holds[0].on.site"],
      ["cut", "base", "holds[0].effector"], ["retimed", "base", "holds[0].effector"],
    ] as const : [
      ["bow", "base", "anchor"], ["short", "base", "anchor"],
      ["cut", "base", "holds[0].effector"], ["retimed", "base", "holds[0].effector"],
      ["missing", "base", "holds[0].effector"], ["replaced", "base", "holds[0].effector"],
    ] as const;
    for (const [change, kind, axis] of [
      ...refusals,
      ["separated", "reach", "holds[0]"] as const,
    ]) {
      const [result] = film(change).errors;
      assert.ok(result?.kind === kind && result.axis === axis, `${change} is refused by its contact bound`);
    }
    if (effector !== "forearm") {
      const [blocked] = film("blocked").errors;
      const value: unknown = blocked?.value;
      assert.ok(blocked?.kind === "affordance" && blocked.axis === "holds[0]" &&
        typeof value === "object" && value !== null && "distance" in value &&
        typeof value.distance === "number" && value.distance < -AutoMovieEngineFilmTolerance.SELF, `coincident ${effector} sites cannot waive inter-body clearance`);
    }
  }

  /** Checks standing bearing and refusals for invalid placements and holds. */
  export function verifyBearing(body: IAutoMovieMotionHumanBody, effector: "elbow" | "forearm" | "chest"): void {
    const region: AutoMovieHumanoidRegion = effector === "chest"
      ? "sternum"
      : `${effector}Right`;
    const target: AutoMovieHumanoidRegion = effector === "chest"
      ? "upperBack"
      : region;
    const part: "chest" | "rightLowerArm" = effector === "chest"
      ? "chest"
      : "rightLowerArm";
    const partnerYaw: number = effector === "chest" ? 0 : 180;
    const surface: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.regions[region];
    const partnerSurface: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.regions[target];
    const front = motionActionContext(body, {});
    const back = motionActionContext(body, {}, { yaw: partnerYaw });
    const chest: IChestStaging | undefined = effector === "chest"
      ? stageChest(body, front.entry.posture, back.entry.posture)
      : undefined;
    const initial: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      chest?.actorPose ?? front.entry.pose,
    );
    const a: IAutoMovieHumanoidSurfaces.IPlaceResult = place(initial, surface);
    const b: IAutoMovieHumanoidSurfaces.IPlaceResult = place(
      body.poseResolution.resolveMap(chest?.partnerPose ?? back.entry.pose),
      partnerSurface,
    );
    const alignment: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      a.point,
      b.point,
    );
    // The quiet pose can tilt the chest, so its front and back need different
    // floor heights to meet. Keep each pair of feet on its own fixed plane.
    const actorAt: IAutoMovieVector3 = {
      x: 0,
      y: effector === "chest" ? Math.max(0, -alignment.y) : 0,
      z: 0,
    };
    const partnerAt: IAutoMovieVector3 = effector === "chest"
      ? AutoMovieEngineVector3.add(actorAt, alignment)
      : AutoMovieEngineVector3.horizontal(alignment);
    const touch: IAutoMovieMotionHumanMeeting.ILinkHold = {
      kind: "bear",
      effector: effector === "chest"
        ? { type: "chest" }
        : { type: effector, side: "right" },
      on: { type: "site", site: target },
    };
    const offset: number = 0.75;
    const opens: number = 0.25;
    const closes: number = 0.75;
    function stance(
      context: IAutoMovieMotionHumanActionContext,
      phases: IAutoMovieMotionHumanPhases<string>,
      height: number,
    ): IAutoMovieMotionHumanPreparedPart {
      const base: IAutoMovieMotionHumanPreparedPart =
        AutoMovieMotionHumanBase.entered(context, { phases });
      if (height === 0) return base;
      return {
        ...base,
        contacts: base.contacts.map((contact) =>
          contact.kind === "plant" && contact.support.kind === "ground"
            ? { ...contact, support: { kind: "ground" as const, height } }
            : contact,
        ),
      };
    }
    function stage(
      context: IAutoMovieMotionHumanActionContext,
      phases: IAutoMovieMotionHumanPhases<string>,
      height: number,
      joints: IAutoMovieMotionHumanJoints.Angles | undefined,
    ): IAutoMovieMotionHumanPrepared {
      const base: IAutoMovieMotionHumanPreparedPart = stance(
        context,
        phases,
        height,
      );
      if (joints === undefined)
        return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [] }));
      const opened: IAutoMovieMotionHumanPosture = context.entry.posture;
      const held: IAutoMovieMotionHumanPosture = {
        ...opened,
        joints: { ...opened.joints, ...joints },
      };
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: [
          requireMotionValue(AutoMovieMotionHumanPose.keys(context, {
            phases,
            channels: ["trunk", "head"],
            keys: [
              { time: "start", posture: opened },
              { time: "end", posture: held },
            ],
          })),
        ],
      }));
    }
    function film(
      at: IAutoMovieVector3,
      hold: IAutoMovieMotionHumanMeeting.ILinkHold,
      anchorEnd: number = 2,
      placeBase: boolean = true,
    ): AutoMovieMotionHumanPerformance {
      const performers: IAutoMovieMotionHumanPerformer[] = [
        {
          subject: "partner",
          body,
          at,
          yaw: partnerYaw,
          proficiency: { type: "level", level: "trained" },
        },
        {
          subject: "actor",
          body,
          at: actorAt,
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ];
      const partner = AutoMovieMotionHumanChain.subject("partner");
      const posed = chest === undefined
        ? partner
        : partner.play({
            name: "stageTorso",
            params: {},
            template(context): IAutoMovieMotionHumanPrepared {
              const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "pose"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
                phases: [{ name: "pose", length: offset, fixed: true }],
              }));
              return stage(context, phases, at.y, chest.partner);
            },
          });
      return new AutoMovieMotionHumanPerformance({
        seed: `${effector}-contact`,
        performers,
        composition: AutoMovieEngineComposition.parallel(
          posed.play({
            name: "standingPartner", anchor: "partner-standing", params: {},
            template(context): IAutoMovieMotionHumanPrepared {
              const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "stand"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, { phases: [
                { name: "stand", length: anchorEnd - (chest === undefined ? 0 : offset), fixed: true },
              ] }));
              return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
                phases, base: stance(context, phases, at.y), parts: [],
              }));
            },
          }).node,
          AutoMovieMotionHumanChain.subject("actor").play({
            name: "waitForPartner", params: {},
            template(context): IAutoMovieMotionHumanPrepared {
              const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, { phases: [
                { name: "wait", length: offset, fixed: true },
              ] }));
              return stage(context, phases, actorAt.y, chest?.actor);
            },
          }).play({
            name: "bearing", params: {},
            template(context: IAutoMovieMotionHumanActionContext): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
              const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "bearing" | "depart"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, { phases: [
                { name: "approach", length: opens, fixed: true },
                { name: "bearing", length: closes - opens, fixed: true },
                { name: "depart", length: 0.25, fixed: true },
              ] }));
              const base: IAutoMovieMotionHumanPreparedPart = stance(context, phases, actorAt.y);
              const link: ReturnType<typeof AutoMovieMotionHumanMeeting.link> = AutoMovieMotionHumanMeeting.link(
                placeBase ? AutoMovieMotionHumanAuthoring.over(context, [base]) : context,
                { role: "lead", partner: "partner", anchor: "partner-standing", holds: [hold], phases, start: "bearing", end: "depart" },
              );
              if (!link.success) return { ...link, value: null };
              const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =
                AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [link.value] });
              return link.warnings === undefined ? prepared : {
                ...prepared,
                warnings: [...link.warnings, ...(prepared.warnings ?? [])],
              };
            },
          }).node,
        ),
      });
    }

    const take = film(partnerAt, touch);
    assert.deepEqual(take.errors, []);
    const readActor = take.bones("actor");
    const readPartner = take.bones("partner");
    const segment = take.segments("actor")[1]!;
    assert.deepEqual(segment.motion.contacts.filter(({ support }) => support.kind === "person"), [
        {
          part,
          kind: "bear",
          region,
          load: 0,
          start: opens,
          end: closes,
          support: {
            kind: "person",
            type: "region",
            subject: "partner",
            region: target,
          },
        },
      ], `the ${effector} bears without load over the authored interval`);
    const feetA: IAutoMovieResolvedBones = readActor(offset);
    const feetB: IAutoMovieResolvedBones = readPartner(offset);
    const stagedAngle: number | undefined = effector === "chest"
      ? undefined
      : elbowAngle(initial);
    const collider: IAutoMovieMotionHumanColliders.ISegment =
      body.colliders.segments.find(({ bone }): boolean => bone === part)!;
    const distance = collider.shapes.flatMap((shape) =>
      collider.shapes.map((other) =>
        AutoMovieEnginePhysics.preparePhysicalShapePairDistance(shape, other),
      ),
    );
    for (const t of [
      offset + 0.61,
      offset + opens,
      offset + 0.411,
      offset + 0.61,
    ]) {
      const left: IAutoMovieResolvedBones = readActor(t);
      const right: IAutoMovieResolvedBones = readPartner(t);
      const self = place(left, surface);
      const other = place(right, partnerSurface);
      assert.ok(vclose(self.point, other.point, AutoMovieEngineFilmTolerance.SITE) &&
        AutoMovieEngineVector3.dot(self.normal, other.normal) < 0, "the displayed regions touch with opposed normals");
      if (stagedAngle !== undefined)
        assert.ok(nclose(elbowAngle(left), stagedAngle, AutoMovieEngineFilmTolerance.SITE_ATTITUDE) &&
          nclose(elbowAngle(right), stagedAngle, AutoMovieEngineFilmTolerance.SITE_ATTITUDE), "the hold preserves both staged elbow angles");
      const shapeA: IAutoMovieRigidTransform = placeCollider(
        left,
        part,
        collider,
      );
      const shapeB: IAutoMovieRigidTransform = placeCollider(
        right,
        part,
        collider,
      );
      const gap: number = Math.min(
        ...distance.map((read): number => read(shapeA, shapeB)),
      );
      assert.ok(gap >= -AutoMovieEngineFilmTolerance.SELF && gap <= AutoMovieEngineFilmTolerance.SITE, "the displayed exteriors meet within the film contact bound");
      for (const socket of ["soleLeft", "soleRight"] as const) {
        const sole: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.sockets[socket];
        const foot: number = AutoMovieEngineBoneIndex[sole.bone];
        assert.ok(vclose(left[foot]!.worldPosition, feetA[foot]!.worldPosition, AutoMovieEngineFilmTolerance.SLIP) &&
          vclose(right[foot]!.worldPosition, feetB[foot]!.worldPosition, AutoMovieEngineFilmTolerance.SLIP), "the hold preserves both bodies' feet");
        if (effector === "chest")
          assert.ok(nclose(place(left, sole).point.y, actorAt.y, AutoMovieEngineFilmTolerance.SLIP) &&
            nclose(place(right, sole).point.y, partnerAt.y, AutoMovieEngineFilmTolerance.SLIP), "both displayed soles lie on their authored ground planes");
      }
    }
    const direction: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.horizontal(a.normal),
    );
    const separated = AutoMovieEngineVector3.addScaled(
      partnerAt,
      direction,
      2 * AutoMovieEngineFilmTolerance.SITE,
    );
    const [missed] = film(separated, touch).errors;
    assert.ok(missed?.kind === "reach" && missed.axis === "holds[0]", "a separated surface refuses the staged hold");
    const [grip] = film(partnerAt, { ...touch, kind: "grip" }).errors;
    assert.ok(grip?.kind === "parameter" && grip.axis === "holds[0].effector", "a bearing effector cannot close a gripping hold");
    const [expired] = film(partnerAt, touch, offset + (opens + closes) / 2).errors;
    assert.ok(expired?.kind === "base" && expired.axis === "anchor", "the matching partner pose must cover the whole hold");
    if (effector === "chest") {
      const [wrongRegion] = film(partnerAt, {
        ...touch,
        on: { type: "site", site: "sternum" },
      }).errors;
      assert.ok(wrongRegion?.kind === "parameter" && wrongRegion.axis === "holds[0].on.site", "a sternum hold requires the upper-back surface");
      const [missingBase] = film(partnerAt, touch, 2, false).errors;
      assert.ok(missingBase?.kind === "base" && missingBase.axis === "holds[0].effector", "a sternum hold needs the pose written by its base");
    }
  }
}

interface IChestStaging {
  actor: IAutoMovieMotionHumanJoints.Angles;
  partner: IAutoMovieMotionHumanJoints.Angles;
  actorPose: IAutoMoviePose;
  partnerPose: IAutoMoviePose;
}

/** Holds the measured torso poses that give the two grounded figures hip clearance. */
function stageChest(
  body: IAutoMovieMotionHumanBody,
  actor: IAutoMovieMotionHumanPosture,
  partner: IAutoMovieMotionHumanPosture,
): IChestStaging {
  // These staged angles separate the hips and heads while the torso surfaces meet.
  const actorJoints: IAutoMovieMotionHumanJoints.Angles = {
    spine: [22.007024, 0, 0],
    chest: [0.417491, 0, 0],
    neck: [-50, -12, 0],
  };
  const partnerJoints: IAutoMovieMotionHumanJoints.Angles = {
    spine: [-13.992976, 0, 0],
    chest: [7.596558, 0, 0],
    neck: [16.410467, 12, 0],
  };
  const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
    AutoMovieMotionHumanPosture.prepareDisplay(body);
  return {
    actor: actorJoints,
    partner: partnerJoints,
    actorPose: display({
      ...actor,
      joints: { ...actor.joints, ...actorJoints },
    }),
    partnerPose: display({
      ...partner,
      joints: { ...partner.joints, ...partnerJoints },
    }),
  };
}

function elbowAngle(bones: IAutoMovieResolvedBones): number {
  const upper = bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
  const elbow = bones[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition;
  const wrist = bones[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
  const upperAxis = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(elbow, upper),
  );
  const lowerAxis = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(wrist, elbow),
  );
  const cosine: number = AutoMovieEngineVector3.dot(upperAxis, lowerAxis);
  return Math.acos(Math.max(-1, Math.min(1, cosine))) * 180 / Math.PI;
}

function placeCollider(
  bones: IAutoMovieResolvedBones,
  part: "chest" | "rightLowerArm",
  collider: IAutoMovieMotionHumanColliders.ISegment,
): IAutoMovieRigidTransform {
  const segment = bones[AutoMovieEngineBoneIndex[part]]!;
  return {
    position: AutoMovieEngineVector3.add(
      segment.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(
        segment.worldRotation,
        collider.offset,
      ),
    ),
    rotation: AutoMovieEngineQuaternion.multiply(
      segment.worldRotation,
      collider.rotation,
    ),
  };
}

function place(bones: IAutoMovieResolvedBones, surface: IAutoMovieHumanoidSurfaces.IFrame): IAutoMovieHumanoidSurfaces.IPlaceResult {
  const bone = bones[AutoMovieEngineBoneIndex[surface.bone]]!;
  return {
    point: AutoMovieEngineVector3.add(
      bone.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, surface.point),
    ),
    normal: AutoMovieEngineQuaternion.rotateVector(
      bone.worldRotation,
      surface.normal,
    ),
  };
}
