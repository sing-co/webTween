/* ------------------------------------------------------------------ */
/*  Render3D — a 3D frame on the page that Element3Ds live in          */
/* ------------------------------------------------------------------ */

import { oops } from "../../hidden/helpers.js";
import { addStyles, findElement } from "../../hidden/pageStyles.js";
import { defineProps } from "../../hidden/three/props.js";
import { makeProgram, upload } from "../../hidden/three/gl.js";
import { multiply, perspective, lookAt, normalMatrix } from "../../hidden/three/math.js";

/*
  var scene = new Render3D({ Parent: "#hero", Height: 500 })
  new Element3D({ Shape: "Torus", Parent: scene })

  scene.Camera  — where you look from: Position, LookAt, FieldOfView
  scene.Light   — Direction, Color, Brightness, Ambient (the soft light everywhere)
  You can tween all of those, like any Element3D.

  It only redraws when something changed, and not while it's off screen.
*/
function Render3D(settings) {
  if (!(this instanceof Render3D)) return new Render3D(settings);
  settings = settings || {};
  if (!settings.Parent) {
    throw oops('Render3D needs a Parent: where the 3D frame goes on the page, like Parent: "#hero".');
  }
  addStyles("Render3D", RENDER_3D_CSS);

  this._isScene = true;
  this._children = [];
  this._frame = null;
  this._onScreen = true;
  this._gpu = new Map(); // shapes already sent to the graphics card

  this.Instance = document.createElement("div");
  this.Instance.className = "webtween-3d";
  var height = settings.Height === undefined ? 400 : settings.Height;
  this.Instance.style.height = typeof height === "number" ? height + "px" : height;
  if (settings.Background) this.Instance.style.background = settings.Background;
  this.Canvas = document.createElement("canvas");
  this.Instance.appendChild(this.Canvas);
  findElement(settings.Parent, "3D frame").appendChild(this.Instance);

  this.Camera = new Camera3D(this, settings.Camera || {});
  this.Light = new Light3D(this, settings.Light || {});

  var gl = this.Canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) {
    console.warn("WebTween: this browser can't draw 3D (no WebGL 2), so the 3D frame stays empty.");
    this._gl = null;
    return;
  }
  this._gl = gl;
  this._shader = makeProgram(gl);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  var self = this;
  if (window.ResizeObserver) {
    this._sizeWatcher = new ResizeObserver(function () {
      self._changed();
    });
    this._sizeWatcher.observe(this.Instance);
  }
  if (window.IntersectionObserver) {
    this._screenWatcher = new IntersectionObserver(function (entries) {
      self._onScreen = entries[entries.length - 1].isIntersecting;
      if (self._onScreen && self._missedFrame) self._changed();
    });
    this._screenWatcher.observe(this.Instance);
  }
  if (settings.DragToRotate) this._letDrag();
  this._changed();
}

// Something moved: draw again on the next frame (once, however many things changed).
Render3D.prototype._changed = function () {
  if (this._frame !== null || !this._gl) return;
  var self = this;
  this._frame = requestAnimationFrame(function () {
    self._frame = null;
    self._draw();
  });
};

/** Draw right now, instead of on the next frame. */
Render3D.prototype.Render = function () {
  if (this._gl) this._draw();
};

Render3D.prototype._draw = function () {
  if (!this._onScreen) {
    this._missedFrame = true;
    return;
  }
  this._missedFrame = false;
  var gl = this._gl, canvas = this.Canvas;
  var ratio = Math.min(window.devicePixelRatio || 1, 2);
  var w = Math.max(1, Math.round(canvas.clientWidth * ratio));
  var h = Math.max(1, Math.round(canvas.clientHeight * ratio));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  var cam = this.Camera._v, light = this.Light._v;
  var eye = cam.Position;
  var viewProj = multiply(perspective(cam.FieldOfView[0], w / h, 0.05, 1000), lookAt(eye, cam.LookAt));

  // Everything to draw, with where it is in the world.
  var list = [];
  this._children.forEach(function (child) {
    child._collect(null, list);
  });

  var s = this._shader, u = s.u;
  gl.useProgram(s.program);
  gl.uniformMatrix4fv(u.uViewProj, false, viewProj);
  gl.uniform3fv(u.uCamPos, eye);
  gl.uniform3fv(u.uLightDir, light.Direction);
  gl.uniform3fv(u.uLightColor, light.Color);
  gl.uniform1f(u.uBrightness, light.Brightness[0]);
  gl.uniform1f(u.uAmbient, light.Ambient[0]);
  gl.uniform1i(u.uTex, 0);

  // Solid things first, then see-through things from back to front.
  var solid = list.filter(function (d) { return !d.seeThrough; });
  var seeThrough = list.filter(function (d) { return d.seeThrough; });
  seeThrough.forEach(function (d) {
    var dx = d.matrix[12] - eye[0], dy = d.matrix[13] - eye[1], dz = d.matrix[14] - eye[2];
    d.distance = dx * dx + dy * dy + dz * dz;
  });
  seeThrough.sort(function (a, b) {
    return b.distance - a.distance;
  });

  var self = this;
  gl.depthMask(true);
  solid.forEach(function (d) {
    self._drawOne(d);
  });
  gl.depthMask(false);
  seeThrough.forEach(function (d) {
    self._drawOne(d);
  });
  gl.depthMask(true);
};

Render3D.prototype._drawOne = function (d) {
  var gl = this._gl, u = this._shader.u;
  var gpu = this._gpu.get(d.geometry);
  if (!gpu) {
    gpu = upload(gl, d.geometry);
    this._gpu.set(d.geometry, gpu);
  }
  gl.uniformMatrix4fv(u.uModel, false, d.matrix);
  gl.uniformMatrix3fv(u.uNormalMat, false, normalMatrix(d.matrix));
  gl.uniform4fv(u.uColor, d.color);
  gl.uniform1f(u.uCutoff, d.cutoff);
  gl.uniform1f(u.uShine, d.shine);
  gl.uniform1f(u.uSpec, d.spec);
  gl.uniform1i(u.uUnlit, d.unlit ? 1 : 0);
  gl.uniform1i(u.uHasTex, gpu.texture ? 1 : 0);
  if (gpu.texture) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gpu.texture);
  }
  gl.bindVertexArray(gpu.vao);
  if (!gpu.hasColors) gl.vertexAttrib4f(3, 1, 1, 1, 1);
  gl.drawElements(gl.TRIANGLES, gpu.count, gl.UNSIGNED_INT, 0);
  gl.bindVertexArray(null);
};

// Drag (or swipe sideways on a phone) to look around what the camera is looking at.
Render3D.prototype._letDrag = function () {
  var self = this, canvas = this.Canvas, last = null;
  canvas.classList.add("webtween-3d-drag");
  function move(e) {
    if (!last) return;
    var dx = e.clientX - last.x, dy = e.clientY - last.y;
    last = { x: e.clientX, y: e.clientY };
    var cam = self.Camera._v;
    var o = [cam.Position[0] - cam.LookAt[0], cam.Position[1] - cam.LookAt[1], cam.Position[2] - cam.LookAt[2]];
    var r = Math.sqrt(o[0] * o[0] + o[1] * o[1] + o[2] * o[2]) || 1;
    var turn = Math.atan2(o[0], o[2]) - dx * 0.008;
    var tilt = Math.max(-1.45, Math.min(1.45, Math.asin(o[1] / r) + dy * 0.008));
    self.Camera._v.Position = [
      cam.LookAt[0] + r * Math.cos(tilt) * Math.sin(turn),
      cam.LookAt[1] + r * Math.sin(tilt),
      cam.LookAt[2] + r * Math.cos(tilt) * Math.cos(turn),
    ];
    self._changed();
  }
  function stop() {
    last = null;
    canvas.classList.remove("webtween-3d-dragging");
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
  }
  this._onPointerDown = function (e) {
    if (e.button !== 0) return;
    last = { x: e.clientX, y: e.clientY };
    canvas.classList.add("webtween-3d-dragging");
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };
  this._stopDrag = stop;
  canvas.addEventListener("pointerdown", this._onPointerDown);
};

/** Put an Element3D in this frame (the same as setting its Parent). */
Render3D.prototype.Add = function (element) {
  if (!element || !element._isElement3D) throw oops("Add needs an Element3D, like scene.Add(new Element3D({ Shape: \"Cube\" })).");
  element.Parent = this;
  return element;
};

/** Everything directly inside the frame. */
Render3D.prototype.GetChildren = function () {
  return this._children.slice();
};

/** Take the frame off the page and free the graphics card. */
Render3D.prototype.Destroy = function () {
  this._children.slice().forEach(function (child) {
    child.Destroy();
  });
  if (this._frame !== null) cancelAnimationFrame(this._frame);
  if (this._sizeWatcher) this._sizeWatcher.disconnect();
  if (this._screenWatcher) this._screenWatcher.disconnect();
  if (this._stopDrag) this._stopDrag();
  if (this._gl) {
    var lose = this._gl.getExtension("WEBGL_lose_context");
    if (lose) lose.loseContext();
    this._gl = null;
  }
  this.Instance.remove();
};

Render3D.prototype.add = Render3D.prototype.Add;
Render3D.prototype.render = Render3D.prototype.Render;
Render3D.prototype.getChildren = Render3D.prototype.GetChildren;
Render3D.prototype.destroy = Render3D.prototype.Destroy;
Render3D["new"] = function (settings) {
  return new Render3D(settings);
};

// ===== the camera and the light =====

function Camera3D(scene, settings) {
  this._scene = scene;
  this._v = { Position: [0, 1.5, 5], LookAt: [0, 0, 0], FieldOfView: [45] };
  setAll(this, settings, ["Position", "LookAt", "FieldOfView"]);
}
defineProps(Camera3D, { Position: "vector", LookAt: "vector", FieldOfView: "number" });
Camera3D.prototype._changed = function () {
  this._scene._changed();
};
Camera3D.prototype.Name = "Camera";

function Light3D(scene, settings) {
  this._scene = scene;
  this._v = { Direction: [-0.6, -1, -0.5], Color: [1, 1, 1], Brightness: [0.9], Ambient: [0.45] };
  setAll(this, settings, ["Direction", "Color", "Brightness", "Ambient"]);
}
defineProps(Light3D, { Direction: "vector", Color: "color", Brightness: "number", Ambient: "number" });
Light3D.prototype._changed = function () {
  this._scene._changed();
};
Light3D.prototype.Name = "Light";

function setAll(thing, settings, names) {
  names.forEach(function (name) {
    if (settings[name] !== undefined) thing[name] = settings[name];
  });
}

var RENDER_3D_CSS = [
  ".webtween-3d { position: relative; width: 100%; }",
  ".webtween-3d > canvas { display: block; width: 100%; height: 100%; }",
  ".webtween-3d > canvas.webtween-3d-drag { cursor: grab; touch-action: pan-y; }",
  ".webtween-3d > canvas.webtween-3d-dragging { cursor: grabbing; }",
].join("\n");

export { Render3D };
