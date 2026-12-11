/* ------------------------------------------------------------------ */
/*  4x4 matrices for 3D (stored the way WebGL wants: column by column) */
/* ------------------------------------------------------------------ */

function identity() {
  var m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

// a then b, read right to left: multiply(a, b) applies b first.
function multiply(a, b) {
  var out = new Float32Array(16);
  for (var col = 0; col < 4; col++) {
    for (var row = 0; row < 4; row++) {
      var sum = 0;
      for (var k = 0; k < 4; k++) sum += a[k * 4 + row] * b[col * 4 + k];
      out[col * 4 + row] = sum;
    }
  }
  return out;
}

function translation(x, y, z) {
  var m = identity();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}

function scaling(x, y, z) {
  var m = identity();
  m[0] = x;
  m[5] = y;
  m[10] = z;
  return m;
}

// Roblox-style turning in degrees: around Z first, then X, then Y.
function rotation(xDeg, yDeg, zDeg) {
  var r = Math.PI / 180;
  var cx = Math.cos(xDeg * r), sx = Math.sin(xDeg * r);
  var cy = Math.cos(yDeg * r), sy = Math.sin(yDeg * r);
  var cz = Math.cos(zDeg * r), sz = Math.sin(zDeg * r);
  var turnX = identity(), turnY = identity(), turnZ = identity();
  turnX[5] = cx; turnX[6] = sx; turnX[9] = -sx; turnX[10] = cx;
  turnY[0] = cy; turnY[2] = -sy; turnY[8] = sy; turnY[10] = cy;
  turnZ[0] = cz; turnZ[1] = sz; turnZ[4] = -sz; turnZ[5] = cz;
  return multiply(turnY, multiply(turnX, turnZ));
}

// glTF stores turns as quaternions (x, y, z, w).
function fromQuaternion(q) {
  var x = q[0], y = q[1], z = q[2], w = q[3];
  var m = identity();
  m[0] = 1 - 2 * (y * y + z * z);
  m[1] = 2 * (x * y + z * w);
  m[2] = 2 * (x * z - y * w);
  m[4] = 2 * (x * y - z * w);
  m[5] = 1 - 2 * (x * x + z * z);
  m[6] = 2 * (y * z + x * w);
  m[8] = 2 * (x * z + y * w);
  m[9] = 2 * (y * z - x * w);
  m[10] = 1 - 2 * (x * x + y * y);
  return m;
}

function perspective(fovDeg, aspect, near, far) {
  var f = 1 / Math.tan((fovDeg * Math.PI) / 360);
  var nf = 1 / (near - far);
  var m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) * nf;
  m[11] = -1;
  m[14] = 2 * far * near * nf;
  return m;
}

function normalize(v) {
  var len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

// The camera's view: standing at `eye`, looking at `target`.
function lookAt(eye, target) {
  var z = normalize([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
  var up = Math.abs(z[1]) > 0.999 ? [0, 0, -1] : [0, 1, 0]; // looking straight down/up
  var x = normalize(cross(up, z));
  var y = cross(z, x);
  var m = identity();
  m[0] = x[0]; m[4] = x[1]; m[8] = x[2];
  m[1] = y[0]; m[5] = y[1]; m[9] = y[2];
  m[2] = z[0]; m[6] = z[1]; m[10] = z[2];
  m[12] = -dot(x, eye);
  m[13] = -dot(y, eye);
  m[14] = -dot(z, eye);
  return m;
}

// For lighting: which way surfaces face after a (maybe stretched) matrix.
function normalMatrix(m) {
  var a00 = m[0], a01 = m[4], a02 = m[8];
  var a10 = m[1], a11 = m[5], a12 = m[9];
  var a20 = m[2], a21 = m[6], a22 = m[10];
  var c00 = a11 * a22 - a12 * a21, c01 = a12 * a20 - a10 * a22, c02 = a10 * a21 - a11 * a20;
  var c10 = a02 * a21 - a01 * a22, c11 = a00 * a22 - a02 * a20, c12 = a01 * a20 - a00 * a21;
  var c20 = a01 * a12 - a02 * a11, c21 = a02 * a10 - a00 * a12, c22 = a00 * a11 - a01 * a10;
  var det = a00 * c00 + a01 * c01 + a02 * c02 || 1;
  var out = new Float32Array(9);
  out[0] = c00 / det; out[3] = c01 / det; out[6] = c02 / det;
  out[1] = c10 / det; out[4] = c11 / det; out[7] = c12 / det;
  out[2] = c20 / det; out[5] = c21 / det; out[8] = c22 / det;
  return out;
}

function transformPoint(m, x, y, z) {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

export {
  identity, multiply, translation, scaling, rotation, fromQuaternion,
  perspective, lookAt, normalMatrix, transformPoint, normalize, cross,
};
