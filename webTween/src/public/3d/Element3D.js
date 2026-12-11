/* ------------------------------------------------------------------ */
/*  Element3D — a shape or a 3D model inside a Render3D               */
/* ------------------------------------------------------------------ */

import { oops, pickName } from "../../hidden/helpers.js";
import { Signal } from "../../hidden/signal.js";
import { defineProps } from "../../hidden/three/props.js";
import { SHAPES, SHAPE_NAMES, shapeGeometry } from "../../hidden/three/shapes.js";
import { loadModel } from "../../hidden/three/models.js";
import { multiply, translation, rotation, scaling } from "../../hidden/three/math.js";

/*
  new Element3D({ Shape: "Torus", Color: Color3.fromRGB(255, 120, 0), Parent: scene })
  new Element3D({ Model: "models/chair.glb", Parent: scene })

  Shapes: Cube, Sphere, Cylinder, Cone, Torus, Plane.
  Models: .glb, .gltf or .obj files. They're centred and shrunk (or grown) to
  fit inside Size, keeping their shape. Loaded fires when one is ready.

  Position, Rotation (degrees), Size, Color and Transparency can all be
  tweened:  TweenService.Create(cube, info, { Rotation: Vector3.new(0, 360, 0) })

  Put an Element3D inside another (Parent: otherElement) and it moves and
  turns with it.
*/
function Element3D(settings) {
  if (!(this instanceof Element3D)) return new Element3D(settings);
  settings = settings || {};
  this._isElement3D = true;
  this._children = [];
  this._parent = null;
  this._visible = settings.Visible !== false;
  this.Loaded = new Signal();
  this.IsLoaded = false;

  var shape = settings.Model ? null : readShape(settings.Shape === undefined ? "Cube" : settings.Shape);
  this._shape = shape;
  this._v = {
    Position: [0, 0, 0],
    Rotation: [0, 0, 0],
    Size: shape ? SHAPES[shape].size.slice() : [1, 1, 1],
    Color: [0.8, 0.8, 0.82],
    Transparency: [0],
  };
  this._ownColor = settings.Color !== undefined; // models keep their own colours unless you give one
  var self = this;
  ["Position", "Rotation", "Size", "Color", "Transparency"].forEach(function (name) {
    if (settings[name] !== undefined) self[name] = settings[name];
  });
  this.Material = settings.Material === undefined ? (settings.Model ? "Auto" : "Plastic") : settings.Material;
  this.Name = settings.Name || shape || String(settings.Model).split("/").pop();

  if (settings.Model) {
    this.Model = settings.Model;
    loadModel(settings.Model).then(
      function (model) {
        self._model = model;
        self._loaded();
      },
      function (err) {
        console.error(err && err.message ? err.message : err);
      },
    );
  } else {
    Promise.resolve().then(function () {
      self._loaded();
    });
  }

  if (settings.Parent) this.Parent = settings.Parent;
}

defineProps(Element3D, { Position: "vector", Rotation: "vector", Size: "vector", Color: "color", Transparency: "number" });

var MATERIALS = { Plastic: true, Matte: true, Metal: true, Neon: true, Auto: true };
var LOOKS = {
  Plastic: { spec: 0.3, shine: 40 },
  Matte: { spec: 0, shine: 1 },
  Metal: { spec: 0.9, shine: 90 },
  Neon: { spec: 0, shine: 1, unlit: true },
};

function readShape(name) {
  var shape = SHAPE_NAMES[String(name).toLowerCase()];
  if (!shape) throw oops('"' + name + "\" isn't a shape. Try one of: " + Object.keys(SHAPES).join(", ") + ".");
  return shape;
}

Element3D.prototype._loaded = function () {
  this.IsLoaded = true;
  this._changed();
  this.Loaded._fire();
};

// Which Render3D this is in, if any.
Element3D.prototype._sceneOf = function () {
  var at = this._parent;
  while (at && !at._isScene) at = at._parent;
  return at;
};

Element3D.prototype._changed = function (name) {
  if (name === "Color") this._ownColor = true;
  var scene = this._sceneOf();
  if (scene) scene._changed();
};

Object.defineProperty(Element3D.prototype, "Shape", {
  get: function () {
    return this._shape;
  },
  set: function (value) {
    if (!this._shape) throw oops("This Element3D is a Model, so it can't change Shape. Make a new Element3D instead.");
    this._shape = readShape(value);
    this._changed();
  },
});

Object.defineProperty(Element3D.prototype, "Material", {
  get: function () {
    return this._material;
  },
  set: function (value) {
    this._material = pickName(value, MATERIALS, "Material");
    this._changed();
  },
});

Object.defineProperty(Element3D.prototype, "Visible", {
  get: function () {
    return this._visible;
  },
  set: function (value) {
    this._visible = !!value;
    this._changed();
  },
});

Object.defineProperty(Element3D.prototype, "Parent", {
  get: function () {
    return this._parent;
  },
  set: function (value) {
    if (value === undefined) value = null;
    if (value !== null && !value._isScene && !value._isElement3D) {
      throw oops("An Element3D's Parent should be a Render3D (the 3D frame) or another Element3D.");
    }
    for (var at = value; at; at = at._parent) {
      if (at === this) throw oops("An Element3D can't go inside itself.");
    }
    var before = this._sceneOf();
    if (this._parent) {
      var list = this._parent._children;
      list.splice(list.indexOf(this), 1);
    }
    this._parent = value;
    if (value) value._children.push(this);
    if (before) before._changed();
    this._changed();
  },
});

// Adds this (and everything inside it) to the list of things to draw.
Element3D.prototype._collect = function (parentMatrix, list) {
  if (!this._visible) return;
  var v = this._v;
  var place = multiply(translation(v.Position[0], v.Position[1], v.Position[2]), rotation(v.Rotation[0], v.Rotation[1], v.Rotation[2]));
  var world = parentMatrix ? multiply(parentMatrix, place) : place;
  var self = this;
  this._children.forEach(function (child) {
    child._collect(world, list); // Size doesn't stretch what's inside
  });

  var see = 1 - Math.max(0, Math.min(1, v.Transparency[0]));
  if (see <= 0) return;
  var look = LOOKS[this._material] || (this._shape ? LOOKS.Plastic : null); // Auto: models use their own

  if (this._shape) {
    var natural = SHAPES[this._shape].natural;
    var stretch = scaling(
      natural[0] ? v.Size[0] / natural[0] : 1,
      natural[1] ? v.Size[1] / natural[1] : 1,
      natural[2] ? v.Size[2] / natural[2] : 1,
    );
    list.push({
      geometry: shapeGeometry(this._shape),
      matrix: multiply(world, stretch),
      color: [v.Color[0], v.Color[1], v.Color[2], see],
      seeThrough: see < 1,
      cutoff: -1,
      spec: look.spec,
      shine: look.shine,
      unlit: !!look.unlit,
    });
    return;
  }

  var model = this._model;
  if (!model) return; // still loading
  // Centre the model, and make it as big as fits inside Size.
  var fit = Infinity;
  for (var k = 0; k < 3; k++) {
    var extent = model.max[k] - model.min[k];
    if (extent > 1e-6) fit = Math.min(fit, v.Size[k] / extent);
  }
  if (!isFinite(fit)) fit = 1;
  var matrix = multiply(
    world,
    multiply(
      scaling(fit, fit, fit),
      translation(-(model.min[0] + model.max[0]) / 2, -(model.min[1] + model.max[1]) / 2, -(model.min[2] + model.max[2]) / 2),
    ),
  );
  model.parts.forEach(function (part) {
    var color = self._ownColor ? [v.Color[0], v.Color[1], v.Color[2], 1] : part.color.slice();
    color[3] *= see;
    var smooth = 1 - part.roughness;
    var partLook = look || { spec: smooth * smooth * 0.8, shine: 8 + smooth * 90, unlit: part.unlit };
    list.push({
      geometry: part,
      matrix: matrix,
      color: color,
      seeThrough: color[3] < 1 || part.alphaMode === "BLEND",
      cutoff: part.alphaMode === "MASK" ? part.alphaCutoff : -1,
      spec: partLook.spec,
      shine: partLook.shine,
      unlit: !!partLook.unlit,
    });
  });
};

/** Everything directly inside this. */
Element3D.prototype.GetChildren = function () {
  return this._children.slice();
};

/** Remove it (and everything inside it) from the 3D frame. */
Element3D.prototype.Destroy = function () {
  this._children.slice().forEach(function (child) {
    child.Destroy();
  });
  this.Parent = null;
};

Element3D.prototype.getChildren = Element3D.prototype.GetChildren;
Element3D.prototype.destroy = Element3D.prototype.Destroy;
Element3D["new"] = function (settings) {
  return new Element3D(settings);
};

export { Element3D };
