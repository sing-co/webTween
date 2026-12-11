/* ------------------------------------------------------------------ */
/*  Vector3 — a point or size in 3D: Vector3.new(x, y, z)             */
/* ------------------------------------------------------------------ */

import { oops } from "../../hidden/helpers.js";

/*
  Like Roblox, a Vector3 never changes once it's made. To move something,
  give it a new one:   cube.Position = cube.Position.Add(Vector3.new(0, 1, 0))
*/
function Vector3(x, y, z) {
  if (!(this instanceof Vector3)) return new Vector3(x, y, z);
  this.X = x === undefined ? 0 : Number(x);
  this.Y = y === undefined ? 0 : Number(y);
  this.Z = z === undefined ? 0 : Number(z);
  Object.freeze(this);
}

Vector3["new"] = function (x, y, z) {
  return new Vector3(x, y, z);
};

Vector3.prototype.Add = function (other) {
  other = toVector3(other);
  return new Vector3(this.X + other.X, this.Y + other.Y, this.Z + other.Z);
};
Vector3.prototype.Sub = function (other) {
  other = toVector3(other);
  return new Vector3(this.X - other.X, this.Y - other.Y, this.Z - other.Z);
};
/** Multiply by a number (or by another Vector3, one part at a time). */
Vector3.prototype.Mul = function (n) {
  if (typeof n === "number") return new Vector3(this.X * n, this.Y * n, this.Z * n);
  n = toVector3(n);
  return new Vector3(this.X * n.X, this.Y * n.Y, this.Z * n.Z);
};
/** The point `alpha` of the way to `other` (0 = here, 1 = there). */
Vector3.prototype.Lerp = function (other, alpha) {
  other = toVector3(other);
  return new Vector3(
    this.X + (other.X - this.X) * alpha,
    this.Y + (other.Y - this.Y) * alpha,
    this.Z + (other.Z - this.Z) * alpha,
  );
};
Object.defineProperty(Vector3.prototype, "Magnitude", {
  get: function () {
    return Math.sqrt(this.X * this.X + this.Y * this.Y + this.Z * this.Z);
  },
});
Vector3.prototype.toString = function () {
  return this.X + ", " + this.Y + ", " + this.Z;
};
Vector3.prototype.add = Vector3.prototype.Add;
Vector3.prototype.sub = Vector3.prototype.Sub;
Vector3.prototype.mul = Vector3.prototype.Mul;
Vector3.prototype.lerp = Vector3.prototype.Lerp;

Vector3.zero = new Vector3(0, 0, 0);
Vector3.one = new Vector3(1, 1, 1);

// Also accept [1, 2, 3], { X: 1, Y: 2, Z: 3 } or one number for all three.
function toVector3(value, what) {
  if (value instanceof Vector3) return value;
  if (typeof value === "number") return new Vector3(value, value, value);
  if (Array.isArray(value) && value.length === 3) return new Vector3(value[0], value[1], value[2]);
  if (value && typeof value === "object") {
    var x = value.X !== undefined ? value.X : value.x;
    var y = value.Y !== undefined ? value.Y : value.y;
    var z = value.Z !== undefined ? value.Z : value.z;
    if (x !== undefined || y !== undefined || z !== undefined) return new Vector3(x || 0, y || 0, z || 0);
  }
  throw oops(
    (what ? what + " should be" : "Expected") +
      " a Vector3, like Vector3.new(0, 1, 0). You gave: " + value,
  );
}

export { Vector3, toVector3 };
