/* ------------------------------------------------------------------ */
/*  The built-in shapes: Cube, Sphere, Cylinder, Cone, Torus, Plane   */
/* ------------------------------------------------------------------ */

/*
  Every shape is made once, at its "natural" size, and then stretched to the
  Size you ask for. Round shapes are made by spinning a side-on outline
  around the up (Y) axis, like a pot on a potter's wheel.
*/

var SEGMENTS = 64;

// parts: lists of rows { r, y, nr, ny, v }. Rows in the same list are joined up.
// Each list must trace the outline going down the outside (top -> out -> down -> in).
function spin(parts) {
  var positions = [], normals = [], uvs = [], indices = [];
  parts.forEach(function (rows) {
    var first = positions.length / 3;
    rows.forEach(function (row) {
      for (var j = 0; j <= SEGMENTS; j++) {
        var turn = (j / SEGMENTS) * Math.PI * 2;
        var c = Math.cos(turn), s = -Math.sin(turn);
        positions.push(row.r * c, row.y, row.r * s);
        normals.push(row.nr * c, row.ny, row.nr * s);
        uvs.push(j / SEGMENTS, row.v);
      }
    });
    var across = SEGMENTS + 1;
    for (var i = 0; i < rows.length - 1; i++) {
      for (var k = 0; k < SEGMENTS; k++) {
        var a = first + i * across + k, b = a + across, c2 = b + 1, d = a + 1;
        indices.push(a, b, c2, a, c2, d);
      }
    }
  });
  return pack(positions, normals, uvs, indices);
}

function pack(positions, normals, uvs, indices) {
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    colors: null,
    indices: new Uint32Array(indices),
  };
}

function flatRow(r, y, up, v) {
  return { r: r, y: y, nr: 0, ny: up ? 1 : -1, v: v };
}

function makeCube() {
  var faces = [
    { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
    { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
    { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
    { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
    { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
    { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
  ];
  var corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  var positions = [], normals = [], uvs = [], indices = [];
  faces.forEach(function (f, i) {
    corners.forEach(function (c) {
      for (var k = 0; k < 3; k++) positions.push((f.n[k] + f.u[k] * c[0] + f.v[k] * c[1]) * 0.5);
      normals.push(f.n[0], f.n[1], f.n[2]);
      uvs.push((c[0] + 1) / 2, (1 - c[1]) / 2);
    });
    var at = i * 4;
    indices.push(at, at + 1, at + 2, at, at + 2, at + 3);
  });
  return pack(positions, normals, uvs, indices);
}

function makeSphere() {
  var rows = [], ROWS = 40;
  for (var i = 0; i <= ROWS; i++) {
    var down = (i / ROWS) * Math.PI;
    rows.push({ r: Math.sin(down) * 0.5, y: Math.cos(down) * 0.5, nr: Math.sin(down), ny: Math.cos(down), v: i / ROWS });
  }
  return spin([rows]);
}

function makeCylinder() {
  return spin([
    [flatRow(0, 0.5, true, 0), flatRow(0.5, 0.5, true, 0)],
    [{ r: 0.5, y: 0.5, nr: 1, ny: 0, v: 0 }, { r: 0.5, y: -0.5, nr: 1, ny: 0, v: 1 }],
    [flatRow(0.5, -0.5, false, 1), flatRow(0, -0.5, false, 1)],
  ]);
}

function makeCone() {
  var len = Math.sqrt(1.25); // the side leans out 0.5 for every 1 it goes down
  return spin([
    [{ r: 0, y: 0.5, nr: 1 / len, ny: 0.5 / len, v: 0 }, { r: 0.5, y: -0.5, nr: 1 / len, ny: 0.5 / len, v: 1 }],
    [flatRow(0.5, -0.5, false, 1), flatRow(0, -0.5, false, 1)],
  ]);
}

function makeTorus() {
  var RING = 0.35, TUBE = 0.15, rows = [], AROUND = 32;
  for (var i = 0; i <= AROUND; i++) {
    var a = (i / AROUND) * Math.PI * 2;
    rows.push({ r: RING + TUBE * Math.cos(a), y: -TUBE * Math.sin(a), nr: Math.cos(a), ny: -Math.sin(a), v: i / AROUND });
  }
  return spin([rows]);
}

function makePlane() {
  return pack(
    [-0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5],
    [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    [0, 1, 1, 1, 1, 0, 0, 0],
    [0, 1, 2, 0, 2, 3],
  );
}

// natural: how big the shape is when it's made. size: what Size starts as.
var SHAPES = {
  Cube: { make: makeCube, natural: [1, 1, 1], size: [1, 1, 1] },
  Sphere: { make: makeSphere, natural: [1, 1, 1], size: [1, 1, 1] },
  Cylinder: { make: makeCylinder, natural: [1, 1, 1], size: [1, 1, 1] },
  Cone: { make: makeCone, natural: [1, 1, 1], size: [1, 1, 1] },
  Torus: { make: makeTorus, natural: [1, 0.3, 1], size: [1, 0.3, 1] },
  Plane: { make: makePlane, natural: [1, 0, 1], size: [4, 0, 4] },
};
// Other names people might reach for.
var SHAPE_NAMES = {
  cube: "Cube", box: "Cube", block: "Cube",
  sphere: "Sphere", ball: "Sphere",
  cylinder: "Cylinder",
  cone: "Cone",
  torus: "Torus", taurus: "Torus", donut: "Torus", doughnut: "Torus", ring: "Torus",
  plane: "Plane", floor: "Plane",
};

var made = {};
// The shape's triangles, made the first time anyone asks.
function shapeGeometry(name) {
  if (!made[name]) made[name] = SHAPES[name].make();
  return made[name];
}

export { SHAPES, SHAPE_NAMES, shapeGeometry };
