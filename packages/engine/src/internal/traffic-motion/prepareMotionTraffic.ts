import type { IAutoMovieResult } from "@automovie/interface";

import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionPath as Path } from "../../motion/AutoMovieEngineMotionPath";
import type { AutoMovieEngineMotionTraffic as Traffic } from "../../motion/AutoMovieEngineMotionTraffic";
import { FILM_REFINEMENT } from "../film-tolerance/FILM_REFINEMENT";
import { refuseKernel } from "../motion-validation/refuseKernel";
import type { ITrafficChange as IPrepareMotionTrafficDriveTrafficChange } from "./prepare-motion-traffic-drive/ITrafficChange";
import type { ITrafficKey as IPrepareMotionTrafficDriveTrafficKey } from "./prepare-motion-traffic-drive/ITrafficKey";
import type { ITrafficInputs as IPrepareMotionTrafficInputsTrafficInputs } from "./prepare-motion-traffic-inputs/ITrafficInputs";
import type { ITrafficLane as IPrepareMotionTrafficInputsTrafficLane } from "./prepare-motion-traffic-inputs/ITrafficLane";
import type { ITrafficVehicle as IPrepareMotionTrafficInputsTrafficVehicle } from "./prepare-motion-traffic-inputs/ITrafficVehicle";
import type { TrafficRefusal as PrepareMotionTrafficInputsTrafficRefusal } from "./prepare-motion-traffic-inputs/TrafficRefusal";
import { prepareMotionTrafficDrive } from "./prepareMotionTrafficDrive";
import { prepareMotionTrafficInputs } from "./prepareMotionTrafficInputs";

/** Integrate lane occupation and bake the street's drives once. */
export function prepareMotionTraffic(
  props: Traffic.IProps,
  defaults: Traffic.IDriver,
): IAutoMovieResult.ISuccess<Traffic.IDrive[], never> | PrepareMotionTrafficInputsTrafficRefusal {
  const inputs: IPrepareMotionTrafficInputsTrafficInputs | PrepareMotionTrafficInputsTrafficRefusal = prepareMotionTrafficInputs(
    props,
    defaults,
  );
  if ("success" in inputs) return inputs;
  const { lanes, vehicles, signals, crossings, keys } = inputs;
  if (vehicles.length === 0) return { success: true, value: [] };
  const cars: ICar[] = vehicles.map(
    (data: IPrepareMotionTrafficInputsTrafficVehicle, id: number): ICar => ({
      id,
      data,
      lane: data.lane,
      distance: data.source.distance,
      speed: data.source.speed,
      keys: [],
      events: [],
      routeIndex: 0,
      tails: [],
      change: undefined,
      braking: false,
      left: false,
    }),
  );
  let fixed: number = 1;
  let time: number = keys[0]!;
  for (;;) {
    const active: ICar[] = cars.filter(
      (car: ICar): boolean => !car.left && car.data.source.start <= time,
    );
    for (const car of active) {
      const change: IPrepareMotionTrafficDriveTrafficChange | undefined = car.change;
      if (change !== undefined && change.end <= time) {
        car.lane = change.lane;
        car.distance += change.shift;
        car.change = undefined;
      }
      car.tails = car.tails.filter((tail: ITail): boolean =>
        car.distance + tail.shift - car.data.source.length < lanes[tail.lane]!.source.path.length,
      );
    }
    const lights: ReturnType<Traffic.ISignal["light"]>[] = signals.map(
      ({ source }): ReturnType<Traffic.ISignal["light"]> => source.light(time),
    );
    let placed: IPosition[][] = positions(lanes, active);
    const hit: PrepareMotionTrafficInputsTrafficRefusal | undefined = overlap(
      placed,
      cars,
      lanes,
    );
    if (hit !== undefined) return hit;
    for (const car of active) {
      const lane: IPrepareMotionTrafficInputsTrafficLane = lanes[car.lane]!;
      if (
        car.change !== undefined ||
        car.distance < lane.source.path.length ||
        signals.some(
          (signal, index): boolean =>
            signal.lane === car.lane &&
            signal.source.distance === car.distance &&
            (lights[index] === "red" || (lights[index] === "yellow" && car.speed === 0)),
        )
      ) continue;
      if (lane.next.length === 0) {
        car.left = true;
        car.events.push({ type: "leave", time });
        placed = positions(lanes, active);
        continue;
      }
      const route: number | undefined = lane.next.length > 1
        ? car.data.route[car.routeIndex]
        : undefined;
      const next: number = (route ?? lane.next[0])!;
      if (!lane.next.includes(next) || car.data.source.width > lanes[next]!.source.width)
        return refuseKernel("vehicles", `vehicles[${car.id}].route`, car.routeIndex,
          "Choose a connected branch wide enough for the vehicle.");
      if (blocked(placed[next]!, car, 0)) continue;
      car.tails = car.tails.map((tail: ITail): ITail => ({ lane: tail.lane, shift: tail.shift + car.distance }));
      car.tails.push({ lane: car.lane, shift: car.distance });
      car.lane = next;
      car.distance = 0;
      if (route !== undefined) ++car.routeIndex;
      placed = positions(lanes, active);
    }

    if (time >= props.end) {
      for (const car of active)
        car.keys.push(readKey(car, time, placed[car.lane]!, 0, []));
      break;
    }
    while (keys[fixed]! <= time) ++fixed;
    let end: number = keys[fixed]!;
    const driving: ICar[] = [];
    for (const car of active) {
      if (car.left) {
        car.keys.push(readKey(car, time, [], 0, []));
        continue;
      }
      if (car.change === undefined && car.tails.length === 0 && car.speed > 0) {
        const target: IChoice | undefined = chooseChange(
          car,
          time,
          props.end,
          lanes,
          cars,
          placed,
        );
        if (target !== undefined) {
          car.change = target.change;
          car.events.push({ type: target.event, time });
          place(
            placed,
            lanes,
            target.change.lane,
            car,
            car.distance + target.change.shift,
          );
        }
      }
      if (car.change !== undefined) end = Math.min(end, car.change.end);
      driving.push(car);
    }

    const dt: number = end - time;
    const move: number[] = new Array<number>(cars.length).fill(0);
    for (const car of driving) {
      const primary: Traffic.ILane = lanes[car.lane]!.source;
      const lead: IPosition | undefined = neighbors(
        placed[car.lane]!,
        car.id,
        car.distance,
      ).leader;
      let rate: number = acceleration(car, primary, car.distance, lead);
      let limit: number = primary.path.length - car.distance;
      if (car.change !== undefined) {
        const target: Traffic.ILane = lanes[car.change.lane]!.source;
        const front: number = car.distance + car.change.shift;
        rate = Math.min(rate, acceleration(car, target, front, neighbors(placed[car.change.lane]!, car.id, front).leader));
        limit = Math.min(limit, target.path.length - front);
      }
      const desired: number = Math.max(
        car.speed,
        primary.limit * car.data.haste,
      );
      move[car.id] = Math.max(0, Math.min(desired * dt, (car.speed + rate * dt) * dt, limit));
    }

    for (const [index, signal] of signals.entries()) {
      const light: ReturnType<Traffic.ISignal["light"]> = lights[index]!;
      if (light === "green") continue;
      for (const front of placed[signal.lane]!) {
        const gap: number = signal.source.distance - front.front;
        const braking: number = cars[front.id]!.data.driver.braking;
        if (gap >= 0 && (light === "red" || front.speed ** 2 <= 2 * braking * gap))
          move[front.id] = Math.min(move[front.id]!, stoppingAdvance(gap, dt, braking));
      }
    }
    for (const [index, crossing] of crossings.entries()) {
      let permit: number | undefined;
      for (const span of crossing.spans) {
        const inside: IPosition | undefined = placed[span.lane]!.find((row: IPosition): boolean =>
          row.front > span.from && row.rear < span.to,
        );
        if (inside === undefined) continue;
        if (permit !== undefined)
          return refuseKernel("overlap", `vehicles[${inside.id}].distance`, cars[inside.id]!.distance,
            `Enter outside the occupied crossing ${index}.`);
        permit = span.lane;
      }
      if (permit === undefined) {
        let nearest: number = Infinity;
        for (const span of crossing.spans) {
          const gap: number = placed[span.lane]!.reduce(
            (least: number, row: IPosition): number => {
              const distance: number = span.from - row.front;
              return distance >= 0 && move[row.id]! > distance
                ? Math.min(least, distance)
                : least;
            },
            Infinity,
          );
          if (gap < nearest) {
            permit = span.lane;
            nearest = gap;
            if (crossing.priority) break;
          }
        }
      }
      if (permit !== undefined)
        for (const span of crossing.spans) {
          if (span.lane === permit) continue;
          for (const row of placed[span.lane]!) {
            const gap: number = span.from - row.front;
            if (gap >= 0)
              move[row.id] = Math.min(move[row.id]!, stoppingAdvance(gap, dt, cars[row.id]!.data.driver.braking));
          }
        }
    }

    // A shared lane preserves bumper order at both endpoints of a linear advance.
    // Tails and lane changes link such constraints across lanes at the same key.
    const bounds: IBound[] = [];
    for (const lane of placed)
      for (const row of lane) {
        const lead: IPosition | undefined = neighbors(
          lane,
          row.id,
          row.front,
        ).leader;
        if (lead !== undefined)
          bounds.push({ follower: row.id, leader: lead.id, gap: Math.max(0, lead.rear - row.front) });
      }
    for (let i: number = 0; i < driving.length; ++i) {
      let changed: boolean = false;
      for (const { follower, leader, gap } of bounds) {
        const safe: number = move[leader]! + gap;
        if (move[follower]! > safe) {
          move[follower] = safe;
          changed = true;
        }
      }
      if (!changed) break;
    }
    const speeds: number[] = move.map(
      (advance: number): number => advance / dt,
    );
    for (const car of driving) {
      const speed: number = speeds[car.id]!;
      const brake: boolean = speed - car.speed < -car.data.driver.braking * dt;
      if (brake && !car.braking) car.events.push({ type: "brake", time });
      if (car.speed > 0 && speed === 0) car.events.push({ type: "stop", time });
      if (car.speed === 0 && speed > 0) car.events.push({ type: "go", time });
      car.keys.push(readKey(car, time, placed[car.lane]!, speed, speeds));
      car.braking = brake;
      car.speed = speed;
      car.distance = Math.min(lanes[car.lane]!.source.path.length, car.distance + move[car.id]!);
    }
    time = end;
  }
  const sources: Traffic.ILane[] = lanes.map(
    ({ source }): Traffic.ILane => source,
  );
  return {
    success: true,
    value: cars.map((car: ICar): Traffic.IDrive =>
      prepareMotionTrafficDrive(
        car.data.source.id,
        sources,
        car.keys,
        car.events,
      ),
    ),
  };
}

interface IPosition {
  readonly id: number;
  readonly front: number;
  readonly rear: number;
  readonly speed: number;
}

interface INeighbors {
  leader?: IPosition;
  follower?: IPosition;
}

interface ITail {
  readonly lane: number;
  readonly shift: number;
}

interface ICar {
  readonly id: number;
  readonly data: IPrepareMotionTrafficInputsTrafficVehicle;
  readonly keys: IPrepareMotionTrafficDriveTrafficKey[];
  readonly events: Traffic.IEvent[];
  lane: number;
  distance: number;
  speed: number;
  routeIndex: number;
  tails: ITail[];
  change: IPrepareMotionTrafficDriveTrafficChange | undefined;
  braking: boolean;
  left: boolean;
}

interface IBound {
  readonly follower: number;
  readonly leader: number;
  readonly gap: number;
}

interface IChoice {
  readonly change: IPrepareMotionTrafficDriveTrafficChange;
  readonly event: "changeLeft" | "changeRight";
  readonly gain: number;
}

/** IDM with the dynamic desired bumper gap, Treiber et al., Eqs. 6–7. */
function acceleration(car: ICar, lane: Traffic.ILane, front: number, leader?: IPosition): number {
  const { speed, data } = car;
  const driver: Traffic.IDriver = data.driver;
  const free: number = (speed / (lane.limit * data.haste)) ** 4;
  const closing: number = leader === undefined ? 0 : (
    (driver.gap + Math.max(0, speed * driver.headway + speed * (speed - leader.speed) / data.closing)) /
    Math.max(FILM_REFINEMENT, leader.rear - front)
  ) ** 2;
  return driver.acceleration * (1 - free - closing);
}

/** MOBIL's symmetric gain and target-follower safety, Kesting et al., Eqs. 2–3. */
function chooseChange(
  car: ICar,
  time: number,
  end: number,
  lanes: readonly IPrepareMotionTrafficInputsTrafficLane[],
  cars: readonly ICar[],
  placed: readonly IPosition[][],
): IChoice | undefined {
  const lane: IPrepareMotionTrafficInputsTrafficLane = lanes[car.lane]!;
  const { driver, source, haste } = car.data;
  const finish: number = time + driver.change;
  if (finish <= time || finish > end || (lane.left === undefined && lane.right === undefined)) return undefined;
  const original: Path.ISample = lane.source.path.at(car.distance);
  const current: INeighbors = neighbors(
    placed[car.lane]!,
    car.id,
    car.distance,
  );
  const old: number = acceleration(
    car,
    lane.source,
    car.distance,
    current.leader,
  );
  const self: IPosition = row(car, car.distance);
  let best: IChoice | undefined;
  for (const side of ["left", "right"] as const) {
    const slot: number | undefined = lane[side];
    if (slot === undefined) continue;
    const other: IPrepareMotionTrafficInputsTrafficLane = lanes[slot]!;
    if (source.width > other.source.width) continue;
    const nearest: Path.INearest = other.source.path.nearest(original.point);
    const travel: number = Math.max(car.speed, lane.source.limit * haste, other.source.limit * haste) * driver.change;
    if (nearest.distance < 0 || nearest.distance + travel >= other.source.path.length ||
        car.distance + travel >= lane.source.path.length || AutoMovieEngineVector3.dot(original.tangent, nearest.tangent) <= 0) continue;
    if (lane.controls.some((line: number): boolean => line >= self.rear && line <= self.front + travel) ||
        other.controls.some((line: number): boolean => line >= nearest.distance - source.length && line <= nearest.distance + travel) ||
        blocked(placed[slot]!, car, nearest.distance)) continue;
    const prospective: INeighbors = neighbors(
      placed[slot]!,
      car.id,
      nearest.distance,
    );
    const next: number = acceleration(
      car,
      other.source,
      nearest.distance,
      prospective.leader,
    );
    if (next < -driver.safe) continue;
    let effect: number = 0;
    if (prospective.follower !== undefined) {
      const follower: IPosition = prospective.follower;
      const following: ICar = cars[follower.id]!;
      const after: number = acceleration(
        following,
        other.source,
        follower.front,
        row(car, nearest.distance),
      );
      if (after < -driver.safe) continue;
      effect += after - acceleration(following, other.source, follower.front, prospective.leader);
    }
    if (current.follower !== undefined) {
      const follower: IPosition = current.follower;
      const following: ICar = cars[follower.id]!;
      effect += acceleration(following, lane.source, follower.front, current.leader) -
        acceleration(following, lane.source, follower.front, self);
    }
    const gain: number = next - old + driver.politeness * effect;
    if (gain > (best?.gain ?? driver.threshold))
      best = { gain, event: side === "left" ? "changeLeft" : "changeRight",
        change: { lane: slot, shift: nearest.distance - car.distance, start: time, end: finish, duration: driver.change } };
  }
  return best;
}

function stoppingAdvance(gap: number, dt: number, braking: number): number {
  return gap <= FILM_REFINEMENT
    ? 0
    : Math.min(gap, Math.sqrt(2 * braking * gap) * dt);
}

function row(car: ICar, front: number): IPosition {
  return {
    id: car.id,
    front,
    rear: front - car.data.source.length,
    speed: car.speed,
  };
}

function place(placed: IPosition[][], lanes: readonly IPrepareMotionTrafficInputsTrafficLane[], lane: number, car: ICar, front: number): void {
  const path: Path.IPrepared = lanes[lane]!.source.path;
  placed[lane]!.push(row(car, front));
  if (path.closed) placed[lane]!.push(row(car, front - path.length), row(car, front + path.length));
}

function positions(lanes: readonly IPrepareMotionTrafficInputsTrafficLane[], cars: readonly ICar[]): IPosition[][] {
  const placed: IPosition[][] = lanes.map((): IPosition[] => []);
  for (const car of cars) {
    if (car.left) continue;
    place(placed, lanes, car.lane, car, car.distance);
    if (car.change !== undefined)
      place(placed, lanes, car.change.lane, car, car.distance + car.change.shift);
    for (const { lane, shift } of car.tails) place(placed, lanes, lane, car, car.distance + shift);
  }
  return placed;
}

function blocked(rows: readonly IPosition[], car: ICar, front: number): boolean {
  return rows.some((other: IPosition): boolean => other.id !== car.id &&
    other.rear < front && front - car.data.source.length < other.front,
  );
}

function overlap(placed: readonly IPosition[][], cars: readonly ICar[], lanes: readonly IPrepareMotionTrafficInputsTrafficLane[]): PrepareMotionTrafficInputsTrafficRefusal | undefined {
  for (const [lane, positions] of placed.entries())
    for (const position of positions) {
      const car: ICar = cars[position.id]!;
      if (!blocked(positions, car, position.front)) continue;
      const next: INeighbors = neighbors(positions, car.id, position.front);
      const offset: number = position.front - car.distance;
      const minimum: number = Math.max(
        0,
        (next.follower?.front ?? -Infinity) + car.data.source.length - offset,
      );
      const maximum: number = Math.min(
        lanes[lane]!.source.path.length,
        (next.leader?.rear ?? Infinity) - offset,
      );
      return refuseKernel(
        "overlap",
        `vehicles[${car.id}].distance`,
        car.distance,
        "Leave space between vehicle bodies at entry.",
        minimum <= maximum ? { minimum, maximum, unit: "m" } : null,
      );
    }
  return undefined;
}

function neighbors(positions: readonly IPosition[], id: number, front: number): INeighbors {
  let leader: IPosition | undefined;
  let follower: IPosition | undefined;
  for (const position of positions) {
    if (position.id === id) continue;
    if (position.front >= front) {
      if (leader === undefined || position.rear < leader.rear) leader = position;
    } else if (follower === undefined || position.front > follower.front) follower = position;
  }
  return { leader, follower };
}

function readKey(car: ICar, time: number, rows: readonly IPosition[], speed: number, speeds: readonly number[]): IPrepareMotionTrafficDriveTrafficKey {
  const leader: IPosition | undefined = neighbors(
    rows,
    car.id,
    car.distance,
  ).leader;
  return {
    time,
    lane: car.lane,
    distance: car.distance,
    speed,
    gap: leader === undefined
      ? Infinity
      : Math.max(0, leader.rear - car.distance),
    gapRate: leader === undefined ? 0 : (speeds[leader.id] ?? 0) - speed,
    change: car.change,
  };
}
