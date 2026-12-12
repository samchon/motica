import type {
  IAutoMovieConstraintError,
  IAutoMovieHumanBonePlacement,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

/**
 * The placements of one computed take, and how a pose at any second is read
 * from them.
 *
 * The values run frame after frame; in a frame, group after group in `orders`
 * order; in a group, entry after entry in its order; and for each entry its
 * world position in metres (x, y, z) then its rotation as a unit quaternion (x,
 * y, z, w). That is `frames × Σ entries × STRIDE` values.
 *
 * Positions are stored in millimetres and quaternion components are scaled by
 * 32767. A track whose positions fit within ±32.7 m uses signed 16-bit values.
 * Tracks that span more space keep the same precision in 32 bits.
 *
 * Frames follow the sampling rate up to the final frame, whose timestamp is the
 * exact end and may shorten the last interval. Reading between two frames
 * interpolates each position linearly and each rotation along the shorter arc,
 * so a take posed at a low rate still plays smoothly.
 */
export namespace SceneTrack {
  /**
   * Prefix of a prop part's model-local placement, relative to the group's
   * first entry.
   */
  export const PROP_PART: string = "part:";
  /** Values an entry takes in a frame: position, then rotation. */
  export const STRIDE: number = 7;

  /** Stored units in a metre. */
  export const POSITION_SCALE: number = 1000;

  /** Stored units in a quaternion component of 1. */
  export const ROTATION_SCALE: number = 32767;

  /** Compact values, or wide values when a track spans a larger world. */
  export type Values = Int16Array | Int32Array;

  /** The decoded transform of one packed entry. */
  export type ITransform = IAutoMovieRigidTransform;

  /** One entry's placement, the shape `buildHumanPolygon`'s `setPose` takes. */
  export type IPlacement = IAutoMovieHumanBonePlacement;

  /** A track ready to be read. */
  export interface ITrack {
    /** Frames a second. */
    fps: number;

    /** Frames in the track. */
    frames: number;

    /** Final frame's timestamp in seconds, absent for a fixed-rate track. */
    duration?: number;

    /** Each entry group's order: a figure's bones, or a prop's one frame. */
    orders: string[][];

    /** The values. */
    values: Values;
  }

  /** Packed values and the number of complete frames they hold. */
  export interface IEncoded {
    /** The complete packed frame rows in film order. */
    values: Values;

    /** The number of complete frame rows. */
    frames: number;
  }

  /** The film address of a sampled placement. */
  export interface IFilmAddress {
    /** One subject per group in track order. */
    subjects: readonly string[];

    /** The original presentation second of a frame. */
    time: (frame: number) => number;
  }

  /**
   * Write placements into a track's values.
   *
   * @param frames For each frame, for each group, its placements in that
   *   group's order.
   * @param orders Each group's order.
   * @param address The subjects and film clock of the packed values.
   * @returns The encoded track or its complete frame prefix and the refused coordinate.
   * @throws {Error} When a frame's groups or entries differ from its declared layout.
   */
  export function encode(
    frames: readonly (readonly (readonly IPlacement[])[])[],
    orders: readonly (readonly string[])[],
    address?: IFilmAddress,
  ): IAutoMovieResult<IEncoded, IAutoMovieConstraintError, IEncoded | null> {
    const width: number = orders.reduce(
      (sum: number, order: readonly string[]): number => sum + order.length,
      0,
    );
    const stride: number = width * STRIDE;
    let values: Values = new Int16Array(frames.length * stride);
    let k: number = 0;
    for (const [frame, groups] of frames.entries()) {
      if (groups.length !== orders.length)
        throw new Error(`Frame ${frame} gives other groups than its order`);
      for (const [group, placements] of groups.entries()) {
        const order = orders[group]!;
        if (placements.length !== order.length ||
            placements.some((p, index) => p.bone !== order[index]))
          throw new Error(`Frame ${frame} gives group ${group} other entries than its order`);
        for (const placement of placements) {
          const { position } = placement;
          const x = Math.round(position.x * POSITION_SCALE);
          const y = Math.round(position.y * POSITION_SCALE);
          const z = Math.round(position.z * POSITION_SCALE);
          const axis = !fitsWide(x) ? "x" : !fitsWide(y) ? "y" : !fitsWide(z) ? "z" : undefined;
          if (axis !== undefined)
            return {
              success: false,
              value: frame === 0 ? null : { frames: frame, values: values.slice(0, frame * stride) },
              errors: [{
                domain: "constraint", kind: "range", severity: "error",
                path: `track.frames[${frame}].groups[${group}].${placement.bone}.position.${axis}`,
                value: position[axis], axis,
                expected: "a finite position representable in signed 32-bit millimetres",
                reason: `A position of ${position[axis]} m cannot be stored in the track`,
                fix: "Place the subject or its local part within the track's position range.",
                location: {
                  subject: address?.subjects[group],
                  filmTime: address?.time(frame),
                  ...(placement.bone === "frame" &&
                      Number.isFinite(position.x) && Number.isFinite(position.y) && Number.isFinite(position.z)
                    ? { point: position } : {}),
                },
              }],
            };
          if (values instanceof Int16Array &&
              (x < -32767 || x > 32767 || y < -32767 || y > 32767 || z < -32767 || z > 32767))
            values = new Int32Array(values);
          values[k] = x;
          values[k + 1] = y;
          values[k + 2] = z;

          // Keep equivalent quaternion signs consistent between neighbouring frames.
          const { x: qx, y: qy, z: qz, w: qw } = placement.rotation;
          const sign: number = qw < 0 ? -1 : 1;
          values[k + 3] = Math.round(sign * qx * ROTATION_SCALE);
          values[k + 4] = Math.round(sign * qy * ROTATION_SCALE);
          values[k + 5] = Math.round(sign * qz * ROTATION_SCALE);
          values[k + 6] = Math.round(sign * qw * ROTATION_SCALE);
          k += STRIDE;
        }
      }
    }
    return { success: true, value: { values, frames: frames.length } };
  }

  function fitsWide(stored: number): boolean {
    return stored >= -2147483648 && stored <= 2147483647;
  }

  /**
   * A track's packed layout and a cursor on its frames, bound once.
   *
   * After `seek`, every `read` decodes at that second into caller-owned
   * frames, so a seek allocates nothing and reads no field of the track.
   */
  export interface IReader {
    /** The number of packed values in one frame. */
    width: number;

    /** The first packed value of each group within a frame. */
    offsets: readonly number[];

    /** Choose the frame interval every later `read` decodes; frame 0 first. */
    seek(seconds: number): void;

    /** Decode the entry at a packed offset within a frame, at the last seek. */
    read(offset: number, into: ITransform): void;
  }

  /**
   * Bind the group offsets and the track's fields without unpacking it.
   *
   * After ozz-animation `src/animation/runtime/sampling_job.cc`:
   * `SamplingJob::Context::Resize` binds the workspace once, and
   * `SamplingJob::Run` writes each sample into caller-owned output.
   */
  export function prepare(track: ITrack): IReader {
    const fps: number = track.fps;
    const frames: number = track.frames;
    const duration: number | undefined = track.duration;
    const values: Values = track.values;
    const offsets: number[] = [];
    let width: number = 0;
    for (const order of track.orders) {
      offsets.push(width);
      width += order.length * STRIDE;
    }

    let a: number = 0;
    let b: number = 0;
    let t: number = 0;
    function seek(seconds: number): void {
      const frame: number = frameAt(fps, frames, duration, seconds);
      const lower: number = Math.floor(frame);
      const upper: number = Math.min(frames - 1, lower + 1);
      t = frame - lower;
      a = lower * width;
      b = upper * width;
    }
    function read(offset: number, into: ITransform): void {
      into.position.x = translation(offset);
      into.position.y = translation(offset + 1);
      into.position.z = translation(offset + 2);
      slerp(values, a + offset + 3, b + offset + 3, t, into.rotation);
    }
    function translation(offset: number): number {
      const first = values[a + offset]!;
      const last = values[b + offset]!;
      return (first + (last - first) * t) / POSITION_SCALE;
    }
    return { width, offsets, seek, read };
  }

  /**
   * The placements of every group at a second.
   *
   * @param track The track.
   * @param seconds The film second; held at the ends outside the film.
   * @returns For each group, its placements in its order.
   */
  export function sample(track: ITrack, seconds: number): IPlacement[][] {
    const { offsets, seek, read }: IReader = prepare(track);
    seek(seconds);
    return track.orders.map((order: string[], group: number): IPlacement[] =>
      order.map((bone: string, entry: number): IPlacement => {
        const placement: IPlacement = {
          bone,
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        };
        read(offsets[group]! + entry * STRIDE, placement);
        return placement;
      }),
    );
  }

  /**
   * Fractional frame number at a film second, accounting for the final
   * interval.
   */
  function frameAt(
    fps: number,
    frames: number,
    duration: number | undefined,
    seconds: number,
  ): number {
    const last: number = frames - 1;
    if (duration === undefined)
      return Math.min(last, Math.max(0, seconds * fps));
    if (seconds >= duration) return last;
    if (seconds <= 0 || last === 0) return 0;

    const tail: number = (last - 1) / fps;
    if (seconds < tail) return Math.min(last - 1, seconds * fps);
    return last - 1 + (seconds - tail) / (duration - tail);
  }

  /**
   * The rotation a share `t` of the way along the shorter arc between two
   * stored quaternions.
   */
  function slerp(
    v: Values,
    a: number,
    b: number,
    t: number,
    into: ITransform["rotation"],
  ): void {
    const s: number = ROTATION_SCALE;
    const ax: number = v[a]! / s;
    const ay: number = v[a + 1]! / s;
    const az: number = v[a + 2]! / s;
    const aw: number = v[a + 3]! / s;
    let bx: number = v[b]! / s;
    let by: number = v[b + 1]! / s;
    let bz: number = v[b + 2]! / s;
    let bw: number = v[b + 3]! / s;

    let cos: number = ax * bx + ay * by + az * bz + aw * bw;
    if (cos < 0) {
      cos = -cos;
      bx = -bx;
      by = -by;
      bz = -bz;
      bw = -bw;
    }

    // Nearly equal rotations blend linearly, where the arc's sine vanishes.
    let p: number = 1 - t;
    let q: number = t;
    if (t !== 0 && cos < 0.9995) {
      const angle: number = Math.acos(cos);
      const sin: number = Math.sin(angle);
      p = Math.sin((1 - t) * angle) / sin;
      q = Math.sin(t * angle) / sin;
    }
    const x: number = p * ax + q * bx;
    const y: number = p * ay + q * by;
    const z: number = p * az + q * bz;
    const w: number = p * aw + q * bw;
    const length: number = Math.hypot(x, y, z, w) || 1;
    into.x = x / length;
    into.y = y / length;
    into.z = z / length;
    into.w = w / length;
  }
}
