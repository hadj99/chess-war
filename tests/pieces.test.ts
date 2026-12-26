import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { createPiece } from "../src/three/pieces";
import { PIECE_SETS } from "../src/game/themes";
import type { PieceType } from "../src/game/info";

const TYPES: PieceType[] = ["p", "n", "b", "r", "q", "k"];

const bounds = (style: (typeof PIECE_SETS)[keyof typeof PIECE_SETS]["style"], type: PieceType) => {
  const piece = createPiece(type, "w", style);
  piece.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(piece.root);
  return {
    minY: box.min.y,
    maxY: box.max.y,
    radius: Math.max(Math.abs(box.min.x), Math.abs(box.max.x), Math.abs(box.min.z), Math.abs(box.max.z)),
  };
};

test("every piece design stands on the board and stays inside its square", () => {
  for (const set of Object.values(PIECE_SETS)) {
    for (const type of TYPES) {
      const b = bounds(set.style, type);
      const label = `${set.name}/${type}`;
      // nothing may sink through the board
      assert.ok(b.minY > -0.03, `${label} sinks below the board (${b.minY.toFixed(2)})`);
      // a piece must not spill into the neighbouring square
      assert.ok(b.radius < 0.68, `${label} is too wide (${b.radius.toFixed(2)})`);
      // and no decoration may float far above the model
      assert.ok(b.maxY < 2.0, `${label} has a part floating above it (${b.maxY.toFixed(2)})`);
    }
  }
});

test("the new designs keep the height of the classic piece they belong to", () => {
  for (const type of TYPES) {
    const classic = bounds("heroic", type);
    for (const style of ["spiked", "colossus", "mech", "chibi", "shard", "wisp"] as const) {
      const b = bounds(style, type);
      // wisp hovers, so it is allowed to be a little taller; the others must match
      const slack = style === "wisp" ? 0.24 : 0.1;
      assert.ok(b.maxY <= classic.maxY + slack, `${style}/${type} grew to ${b.maxY.toFixed(2)} (classic ${classic.maxY.toFixed(2)})`);
      assert.ok(b.maxY >= classic.maxY - 0.3, `${style}/${type} shrank to ${b.maxY.toFixed(2)}`);
    }
  }
});

test("decorations stay attached to the body instead of hanging in space", () => {
  // Every mesh of a styled piece must be within one body-radius of the axis,
  // which is how a floating pauldron or a misplaced gear shows up.
  for (const style of ["spiked", "colossus", "mech", "chibi", "shard"] as const) {
    for (const type of TYPES) {
      const piece = createPiece(type, "w", style);
      piece.root.updateMatrixWorld(true);
      const meshes: THREE.Object3D[] = [];
      piece.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o); });
      for (const m of meshes) {
        const p = new THREE.Vector3();
        m.getWorldPosition(p);
        assert.ok(Math.abs(p.x) < 0.7 && Math.abs(p.z) < 0.7, `${style}/${type}: a part sits at ${p.x.toFixed(2)},${p.z.toFixed(2)}`);
        assert.ok(p.y > -0.1 && p.y < 1.9, `${style}/${type}: a part sits at height ${p.y.toFixed(2)}`);
      }
    }
  }
});
