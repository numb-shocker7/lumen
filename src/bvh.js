// Bounding volume hierarchy over scene primitives.
//
// Build: split the primitive list at the median of the longest axis, stop at
// `leafSize`. Traverse: ordered, front-to-back descent that skips a child as
// soon as its entry distance is behind the closest hit so far.

import { intersectAabb, intersectPrimitive, boundsOf, unionBounds } from './geom.js';

const MAX_LEAF = 4;

export function buildBvh(primitives) {
  const items = primitives.map((p, i) => ({ primitive: p, bounds: boundsOf(p), index: i }));
  const nodes = [];

  function build(list) {
    if (list.length === 0) return -1;
    let bounds = null;
    for (const it of list) bounds = unionBounds(bounds, it.bounds);
    const nodeIndex = nodes.length;
    nodes.push({ bounds, left: -1, right: -1, items: null });

    if (list.length <= MAX_LEAF) {
      nodes[nodeIndex].items = list.map((it) => it.primitive);
      return nodeIndex;
    }

    const extent = {
      x: bounds.max.x - bounds.min.x,
      y: bounds.max.y - bounds.min.y,
      z: bounds.max.z - bounds.min.z,
    };
    const axis = extent.x > extent.y ? (extent.x > extent.z ? 'x' : 'z') : (extent.y > extent.z ? 'y' : 'z');
    const centerOf = (it) => (it.bounds.min[axis] + it.bounds.max[axis]) * 0.5;
    list.sort((a, b) => centerOf(a) - centerOf(b));
    const mid = list.length >> 1;

    nodes[nodeIndex].left = build(list.slice(0, mid));
    nodes[nodeIndex].right = build(list.slice(mid));
    return nodeIndex;
  }

  const root = build(items);
  return { nodes, root, count: primitives.length };
}

export function intersectBvh(bvh, ray, tMin = 1e-4, tMax = Infinity) {
  if (bvh.root < 0) return null;
  let bestT = tMax;
  let bestHit = null;
  let bestPrimitive = null;

  const stack = [bvh.root];
  while (stack.length) {
    const node = bvh.nodes[stack.pop()];
    if (!node) continue;
    if (intersectAabb(ray, node.bounds, tMin, bestT) === null) continue;

    if (node.items) {
      for (const primitive of node.items) {
        const hit = intersectPrimitive(ray, primitive, tMin, bestT);
        if (hit && hit.t < bestT) {
          bestT = hit.t;
          bestHit = hit;
          bestPrimitive = primitive;
        }
      }
      continue;
    }
    stack.push(node.left, node.right);
  }

  if (!bestHit) return null;
  return { t: bestHit.t, normal: bestHit.normal, primitive: bestPrimitive };
}

// Reference implementation used by the tests: linear scan over every primitive.
export function intersectBruteForce(primitives, ray, tMin = 1e-4, tMax = Infinity) {
  let best = null;
  for (const primitive of primitives) {
    const hit = intersectPrimitive(ray, primitive, tMin, best ? best.t : tMax);
    if (hit && (!best || hit.t < best.t)) best = { ...hit, primitive };
  }
  return best;
}
