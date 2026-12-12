import type { IShareHands } from "./IShareHands";
import type { IShareHolder } from "./IShareHolder";

/** Keep the grip window boundaries and only the course keys inside it. */
export function handTimes(setup: Pick<IShareHands, "course" | "approach">, holder: IShareHolder): readonly number[] {
  const { start, end }: IShareHolder = holder;
  const courseTimes: readonly number[] = setup.course.position.times;
  const times: number[] = [
    start,
    ...courseTimes.filter((time: number): boolean => start < time && time < end),
  ];
  // The wearer holds the lifted course still through the end.
  if (setup.approach === undefined || end <= courseTimes.at(-1)!) times.push(end);
  return times;
}
