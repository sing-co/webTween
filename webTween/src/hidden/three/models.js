/* ------------------------------------------------------------------ */
/*  Loading 3D model files: .glb, .gltf and .obj                      */
/* ------------------------------------------------------------------ */

import { oops } from "../helpers.js";
import { identity, multiply, translation, scaling, fromQuaternion, normalMatrix, transformPoint, normalize } from "./math.js";

/*
  A loaded model is a list of parts, each with its own triangles and look:
    { positions, normals, uvs, colors, indices, color: [r, g, b, a], image,
      alphaMode, alphaCutoff, roughness, metallic }
  plus min/max corners, so it can be centred and sized to fit.

  Supported: meshes, node positions/turns/sizes, base colours, colour textures,
  vertex colours. Not supported: animations, skinning, Draco compression.
*/

var cache = {};

function loadModel(url) {
  if (!cache[url]) {
    cache[url] = fetch(url)
      .then(function (response) {
        if (!response.ok) throw oops("Couldn't load the model \"" + url + "\" (the server said " + response.status + ").");
        return response.arrayBuffer();
      })
      .then(function (bytes) {
        var kind = kindOf(url, bytes);
        if (kind === "glb") return readGlb(bytes, url);
        if (kind === "gltf") return readGltf(JSON.parse(new TextDecoder().decode(bytes)), null, url);
        if (kind === "obj") return readObj(new TextDecoder().decode(bytes));
        throw oops("\"" + url + "\" isn't a model WebTween can read. Use a .glb, .gltf or .obj file.");
      })
      .then(finishModel);
    cache[url].catch(function () {
      delete cache[url]; // let a later try load it again
    });
  }
  return cache[url];
}

function kindOf(url, bytes) {
  var head = new Uint8Array(bytes, 0, Math.min(4, bytes.byteLength));
  if (String.fromCharCode.apply(null, head) === "glTF") return "glb";
  var ext = url.split(/[?#]/)[0].split(".").pop().toLowerCase();
  if (ext === "gltf" || ext === "obj") return ext;
  var start = new TextDecoder().decode(new Uint8Array(bytes, 0, Math.min(200, bytes.byteLength))).trim();
  if (start.charAt(0) === "{") return "gltf";
  if (/^(#|v |o |g |mtllib)/m.test(start)) return "obj";
  return null;
}

// ===== glTF =====

function readGlb(bytes, url) {
  var view = new DataView(bytes);
  var json = null, bin = null, at = 12;
  while (at < bytes.byteLength) {
    var length = view.getUint32(at, true);
    var type = view.getUint32(at + 4, true);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, at + 8, length)));
    else if (type === 0x004e4942) bin = bytes.slice(at + 8, at + 8 + length);
    at += 8 + length;
  }
  if (!json) throw oops("\"" + url + "\" looks like a .glb file but has nothing in it.");
  return readGltf(json, bin, url);
}

function readGltf(gltf, glbBuffer, url) {
  var needs = (gltf.extensionsRequired || []).filter(function (name) {
    return ["KHR_materials_unlit", "KHR_texture_transform", "KHR_materials_emissive_strength", "KHR_mesh_quantization"].indexOf(name) < 0;
  });
  if (needs.length) {
    throw oops(
      "\"" + url + "\" needs " + needs.join(", ") + ", which WebTween can't read." +
        (needs.join().indexOf("draco") >= 0 || needs.join().indexOf("meshopt") >= 0
          ? " It's compressed: export it again without compression (in Blender, untick \"Compression\")."
          : ""),
    );
  }

  var buffers = Promise.all(
    (gltf.buffers || []).map(function (buffer, i) {
      if (buffer.uri === undefined) return glbBuffer;
      return fetch(new URL(buffer.uri, new URL(url, location.href)).href).then(function (r) {
        if (!r.ok) throw oops("Couldn't load \"" + buffer.uri + "\", which the model \"" + url + "\" needs.");
        return r.arrayBuffer();
      });
    }),
  );

  return buffers.then(function (buffers) {
    var images = (gltf.images || []).map(function (image, i) {
      return function () {
        // Pictures load only if a material uses them, and only once.
        if (image._loading) return image._loading;
        var blob;
        if (image.bufferView !== undefined) {
          var bv = gltf.bufferViews[image.bufferView];
          blob = Promise.resolve(new Blob([new Uint8Array(buffers[bv.buffer], bv.byteOffset || 0, bv.byteLength)], { type: image.mimeType }));
        } else {
          blob = fetch(new URL(image.uri, new URL(url, location.href)).href).then(function (r) {
            return r.blob();
          });
        }
        image._loading = blob
          .then(function (b) {
            return createImageBitmap(b);
          })
          .catch(function () {
            console.warn("WebTween: a picture in the model \"" + url + "\" didn't load, so it'll be plain.");
            return null;
          });
        return image._loading;
      };
    });

    var parts = [], waiting = [];
    var scene = gltf.scenes ? gltf.scenes[gltf.scene || 0] : null;
    var roots = scene ? scene.nodes : (gltf.nodes || []).map(function (n, i) { return i; });

    function visit(nodeIndex, parentMatrix) {
      var node = gltf.nodes[nodeIndex];
      var local;
      if (node.matrix) local = new Float32Array(node.matrix);
      else {
        var t = node.translation || [0, 0, 0], r = node.rotation || [0, 0, 0, 1], s = node.scale || [1, 1, 1];
        local = multiply(translation(t[0], t[1], t[2]), multiply(fromQuaternion(r), scaling(s[0], s[1], s[2])));
      }
      var world = multiply(parentMatrix, local);
      if (node.mesh !== undefined) {
        gltf.meshes[node.mesh].primitives.forEach(function (prim) {
          var part = readPrimitive(gltf, buffers, prim, world);
          if (!part) return;
          parts.push(part);
          var material = prim.material !== undefined ? gltf.materials[prim.material] : null;
          var texture = readMaterial(gltf, material, part);
          if (texture !== null && images[texture]) {
            waiting.push(images[texture]().then(function (bitmap) {
              part.image = bitmap;
            }));
          }
        });
      }
      (node.children || []).forEach(function (child) {
        visit(child, world);
      });
    }
    roots.forEach(function (i) {
      visit(i, identity());
    });

    return Promise.all(waiting).then(function () {
      return parts;
    });
  });
}

// Fills in the part's look. Returns which picture it uses (or null).
function readMaterial(gltf, material, part) {
  part.color = [1, 1, 1, 1];
  part.alphaMode = "OPAQUE";
  part.alphaCutoff = 0.5;
  part.roughness = 1;
  part.metallic = 1;
  part.unlit = false;
  if (!material) {
    part.roughness = 0.6;
    part.metallic = 0;
    return null;
  }
  var pbr = material.pbrMetallicRoughness || {};
  if (pbr.baseColorFactor) part.color = pbr.baseColorFactor.slice();
  if (pbr.roughnessFactor !== undefined) part.roughness = pbr.roughnessFactor;
  if (pbr.metallicFactor !== undefined) part.metallic = pbr.metallicFactor;
  part.alphaMode = material.alphaMode || "OPAQUE";
  if (material.alphaCutoff !== undefined) part.alphaCutoff = material.alphaCutoff;
  part.unlit = !!(material.extensions && material.extensions.KHR_materials_unlit);
  if (!pbr.baseColorTexture) return null;
  var tex = gltf.textures[pbr.baseColorTexture.index];
  return tex && tex.source !== undefined ? tex.source : null;
}

var COUNT = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
var TYPES = {
  5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767],
  5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1],
};

// Reads one list of numbers out of the model's binary data, as plain floats.
function readAccessor(gltf, buffers, index) {
  var acc = gltf.accessors[index];
  var size = COUNT[acc.type];
  var out = new Float32Array(acc.count * size);
  if (acc.bufferView === undefined) return out; // all zeros
  var bv = gltf.bufferViews[acc.bufferView];
  var Kind = TYPES[acc.componentType][0];
  var scale = acc.normalized ? TYPES[acc.componentType][1] : 1;
  var stride = bv.byteStride || size * Kind.BYTES_PER_ELEMENT;
  var data = new DataView(buffers[bv.buffer], (bv.byteOffset || 0) + (acc.byteOffset || 0));
  var getters = {
    5120: "getInt8", 5121: "getUint8", 5122: "getInt16", 5123: "getUint16", 5125: "getUint32", 5126: "getFloat32",
  };
  var get = getters[acc.componentType];
  for (var i = 0; i < acc.count; i++) {
    for (var k = 0; k < size; k++) {
      var value = data[get](i * stride + k * Kind.BYTES_PER_ELEMENT, true);
      out[i * size + k] = acc.normalized ? Math.max(value / scale, -1) : value;
    }
  }
  return out;
}

function readPrimitive(gltf, buffers, prim, world) {
  if (prim.mode !== undefined && prim.mode !== 4) return null; // only triangles
  var attrs = prim.attributes;
  if (attrs.POSITION === undefined) return null;
  var raw = readAccessor(gltf, buffers, attrs.POSITION);
  var count = raw.length / 3;
  var indices;
  if (prim.indices !== undefined) indices = Uint32Array.from(readAccessor(gltf, buffers, prim.indices));
  else {
    indices = new Uint32Array(count);
    for (var i = 0; i < count; i++) indices[i] = i;
  }

  // Bake the node's place into the points, so the whole model is one thing.
  var positions = new Float32Array(raw.length);
  for (var p = 0; p < count; p++) {
    var moved = transformPoint(world, raw[p * 3], raw[p * 3 + 1], raw[p * 3 + 2]);
    positions[p * 3] = moved[0];
    positions[p * 3 + 1] = moved[1];
    positions[p * 3 + 2] = moved[2];
  }
  var normals;
  if (attrs.NORMAL !== undefined) {
    var rawN = readAccessor(gltf, buffers, attrs.NORMAL);
    var nm = normalMatrix(world);
    normals = new Float32Array(rawN.length);
    for (var n = 0; n < count; n++) {
      var x = rawN[n * 3], y = rawN[n * 3 + 1], z = rawN[n * 3 + 2];
      var turned = normalize([
        nm[0] * x + nm[3] * y + nm[6] * z,
        nm[1] * x + nm[4] * y + nm[7] * z,
        nm[2] * x + nm[5] * y + nm[8] * z,
      ]);
      normals[n * 3] = turned[0];
      normals[n * 3 + 1] = turned[1];
      normals[n * 3 + 2] = turned[2];
    }
  } else {
    normals = makeNormals(positions, indices);
  }
  // A mirrored node turns its triangles inside out: flip them back.
  if (determinant(world) < 0) {
    for (var t = 0; t < indices.length; t += 3) {
      var keep = indices[t + 1];
      indices[t + 1] = indices[t + 2];
      indices[t + 2] = keep;
    }
  }
  var colors = null;
  if (attrs.COLOR_0 !== undefined) {
    var rawC = readAccessor(gltf, buffers, attrs.COLOR_0);
    var parts = rawC.length / count;
    colors = new Float32Array(count * 4);
    for (var c = 0; c < count; c++) {
      colors[c * 4] = rawC[c * parts];
      colors[c * 4 + 1] = rawC[c * parts + 1];
      colors[c * 4 + 2] = rawC[c * parts + 2];
      colors[c * 4 + 3] = parts === 4 ? rawC[c * parts + 3] : 1;
    }
  }
  return {
    positions: positions,
    normals: normals,
    uvs: attrs.TEXCOORD_0 !== undefined ? readAccessor(gltf, buffers, attrs.TEXCOORD_0) : null,
    colors: colors,
    indices: indices,
    image: null,
  };
}

function determinant(m) {
  return (
    m[0] * (m[5] * m[10] - m[9] * m[6]) -
    m[4] * (m[1] * m[10] - m[9] * m[2]) +
    m[8] * (m[1] * m[6] - m[5] * m[2])
  );
}

// Smooth normals worked out from the triangles, for files that don't have them.
function makeNormals(positions, indices) {
  var normals = new Float32Array(positions.length);
  for (var i = 0; i < indices.length; i += 3) {
    var a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    var e1 = [positions[b] - positions[a], positions[b + 1] - positions[a + 1], positions[b + 2] - positions[a + 2]];
    var e2 = [positions[c] - positions[a], positions[c + 1] - positions[a + 1], positions[c + 2] - positions[a + 2]];
    var n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    [a, b, c].forEach(function (v) {
      normals[v] += n[0];
      normals[v + 1] += n[1];
      normals[v + 2] += n[2];
    });
  }
  for (var j = 0; j < normals.length; j += 3) {
    var len = Math.sqrt(normals[j] * normals[j] + normals[j + 1] * normals[j + 1] + normals[j + 2] * normals[j + 2]) || 1;
    normals[j] /= len;
    normals[j + 1] /= len;
    normals[j + 2] /= len;
  }
  return normals;
}

// ===== OBJ =====

function readObj(text) {
  var vs = [], vts = [], vns = [];
  var positions = [], uvs = [], normals = [], hasUv = false, hasNormals = true;
  var lines = text.split("\n");
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();
    var bits = line.split(/\s+/);
    var tag = bits[0];
    if (tag === "v") vs.push([+bits[1], +bits[2], +bits[3]]);
    else if (tag === "vt") vts.push([+bits[1], 1 - (+bits[2] || 0)]);
    else if (tag === "vn") vns.push([+bits[1], +bits[2], +bits[3]]);
    else if (tag === "f") {
      var corners = bits.slice(1).map(function (corner) {
        var ids = corner.split("/");
        var pick = function (id, list) {
          if (!id) return null;
          var n = parseInt(id, 10);
          return list[n < 0 ? list.length + n : n - 1] || null;
        };
        return { v: pick(ids[0], vs), vt: pick(ids[1], vts), vn: pick(ids[2], vns) };
      });
      // Faces with more than 3 corners become a fan of triangles.
      for (var k = 1; k < corners.length - 1; k++) {
        [corners[0], corners[k], corners[k + 1]].forEach(function (c) {
          if (!c.v) return;
          positions.push(c.v[0], c.v[1], c.v[2]);
          if (c.vt) hasUv = true;
          uvs.push(c.vt ? c.vt[0] : 0, c.vt ? c.vt[1] : 0);
          if (!c.vn) hasNormals = false;
          normals.push(c.vn ? c.vn[0] : 0, c.vn ? c.vn[1] : 0, c.vn ? c.vn[2] : 0);
        });
      }
    }
  }
  if (!positions.length) throw oops("That .obj file has no faces in it.");
  var count = positions.length / 3;
  var indices = new Uint32Array(count);
  for (var j = 0; j < count; j++) indices[j] = j;
  var pos = new Float32Array(positions);
  var norms = new Float32Array(normals);
  if (!hasNormals) {
    var welded = weld(pos, indices);
    var smooth = makeNormals(pos, welded);
    for (var w = 0; w < count; w++) {
      norms[w * 3] = smooth[welded[w] * 3];
      norms[w * 3 + 1] = smooth[welded[w] * 3 + 1];
      norms[w * 3 + 2] = smooth[welded[w] * 3 + 2];
    }
  }
  return [
    {
      positions: pos,
      normals: norms,
      uvs: hasUv ? new Float32Array(uvs) : null,
      colors: null,
      indices: indices,
      image: null,
      color: [1, 1, 1, 1],
      alphaMode: "OPAQUE",
      alphaCutoff: 0.5,
      roughness: 0.6,
      metallic: 0,
      unlit: false,
    },
  ];
}

// For working out smooth normals: corners in the same spot count as one point.
function weld(positions, indices) {
  var seen = {}, out = new Uint32Array(indices.length);
  for (var i = 0; i < indices.length; i++) {
    var v = indices[i] * 3;
    var key = positions[v].toFixed(5) + "," + positions[v + 1].toFixed(5) + "," + positions[v + 2].toFixed(5);
    if (seen[key] === undefined) seen[key] = indices[i];
    out[i] = seen[key];
  }
  return out;
}

// Finds the box around the whole model.
function finishModel(parts) {
  if (!parts.length) throw oops("That model has no shapes in it that WebTween can draw.");
  var min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  parts.forEach(function (part) {
    var p = part.positions;
    for (var i = 0; i < p.length; i += 3) {
      for (var k = 0; k < 3; k++) {
        if (p[i + k] < min[k]) min[k] = p[i + k];
        if (p[i + k] > max[k]) max[k] = p[i + k];
      }
    }
  });
  return { parts: parts, min: min, max: max };
}

export { loadModel };
