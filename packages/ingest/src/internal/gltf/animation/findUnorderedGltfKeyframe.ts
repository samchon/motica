/** Find the first negative or non-increasing key time, or -1 for an ordered clock. */
export function findUnorderedGltfKeyframe(times: readonly number[]): number {
  for (let index: number = 0; index < times.length; ++index)
    if (times[index]! < 0 || (index > 0 && times[index]! <= times[index - 1]!))
      return index;
  return -1;
}
