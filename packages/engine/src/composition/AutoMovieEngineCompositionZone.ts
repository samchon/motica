import type {
  IAutoMovieConstraintError,
  IAutoMovieResolveZone,
  IAutoMovieResult,
  IAutoMovieVector3,
  IAutoMovieZone,
} from "@automovie/interface";

/** Public operations for Auto Movie Engine Composition Zone. */
export namespace AutoMovieEngineCompositionZone {
  /**
   * The point of a zone a move goes to: a named landmark, or the zone's centre
   * moved toward a bearing by a share of its radius, so a scene names where to go
   * and the set decides the coordinates.
   *
   * @param zones The set's zones.
   * @param id The zone id.
   * @param where A landmark name, or a bearing (radians from +Z toward +X) and a
   *   share in [0, 1] of the radius; the centre when absent.
   * @returns The world point or a finding about its zone, landmark or share.
   */
  export function resolve(
    zones: readonly IAutoMovieZone[],
    id: string,
    where?: IAutoMovieResolveZone.IWhere,
  ): IAutoMovieResult<IAutoMovieVector3, IAutoMovieConstraintError, null> {
    const zone: IAutoMovieZone | undefined = zones.find(
      (z: IAutoMovieZone): boolean => z.id === id,
    );
    if (zone === undefined)
      return refuse("type", "$input.id", id, `Unknown AutoMovie zone ${id}`, "Choose a zone declared by the set.");
    if (where === undefined) return { success: true, value: { ...zone.center } };
    if (typeof where === "string") {
      const landmarks: IAutoMovieZone["landmarks"] = zone.landmarks;
      const landmark: IAutoMovieVector3 | undefined = landmarks !== undefined && Object.hasOwn(landmarks, where)
        ? landmarks[where]
        : undefined;
      if (landmark === undefined)
        return refuse("type", "$input.where", where, `Unknown landmark ${id}.${where}`, "Choose a landmark declared by the zone.");
      return { success: true, value: { ...landmark } };
    }
    if (!(where.share >= 0 && where.share <= 1))
      return refuse("range", "$input.where.share", where.share, `Zone share outside [0, 1]: ${where.share}`, "Choose a share from zero to one.");
    return { success: true, value: {
      x: zone.center.x + zone.radius * where.share * Math.sin(where.bearing),
      y: zone.center.y,
      z: zone.center.z + zone.radius * where.share * Math.cos(where.bearing),
    } };
  }
}

function refuse(
  kind: IAutoMovieConstraintError["kind"], path: string, value: unknown, reason: string, fix: string,
): IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
  return { success: false, value: null, errors: [{
    domain: "constraint", kind, severity: "error", path, value, expected: fix, reason, fix,
  }] };
}
