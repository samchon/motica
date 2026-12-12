import * as THREE from "three";

/** Extrude the ink strip backwards, keeping the front vertices unchanged. */
export function closeCartoonMouth(
  front: number[],
  cap: number[],
  thickness: number,
): THREE.BufferGeometry {
  const count: number = front.length / 3;
  const positions: Float32Array = new Float32Array(front.length * 2);
  positions.set(front);
  positions.set(front, front.length);
  for (let vertex: number = front.length; vertex < positions.length; vertex += 3)
    positions[vertex] = positions[vertex]! - thickness;

  const indices: number[] = [...cap];
  for (let triangle: number = 0; triangle < cap.length; triangle += 3)
    indices.push(
      count + cap[triangle]!,
      count + cap[triangle + 2]!,
      count + cap[triangle + 1]!,
    );

  // The upper strip edge runs forward, the lower edge backwards. Each end
  // column represents one contour point, shared by the incident sides.
  const boundary: number[] = [1];
  for (let vertex: number = 3; vertex < count - 1; vertex += 2)
    boundary.push(vertex);
  boundary.push(count - 2);
  for (let vertex: number = count - 4; vertex > 0; vertex -= 2)
    boundary.push(vertex);
  for (const [index, a] of boundary.entries()) {
    const b: number = boundary[(index + 1) % boundary.length]!;
    indices.push(b, a, count + a, b, count + a, count + b);
  }

  const geometry: THREE.BufferGeometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry;
}
