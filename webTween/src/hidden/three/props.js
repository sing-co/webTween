/* ------------------------------------------------------------------ */
/*  Properties on 3D things that redraw when changed, and can tween    */
/* ------------------------------------------------------------------ */

import { oops } from "../helpers.js";
import { Vector3, toVector3 } from "../../public/animation/Vector3.js";
import { colorToNumbers } from "./colors.js";

/*
  defineProps(Element3D, { Position: "vector", Color: "color", Transparency: "number" })
  gives every Element3D those properties. Setting one stores it as plain numbers
  (in this._v) and calls this._changed(), so the picture redraws. Tweens use
  _tweenProp to read and write the numbers directly.
*/
function defineProps(Thing, spec) {
  Object.keys(spec).forEach(function (name) {
    var kind = spec[name];
    Object.defineProperty(Thing.prototype, name, {
      configurable: true,
      enumerable: true,
      get: function () {
        var v = this._v[name];
        if (kind === "vector") return new Vector3(v[0], v[1], v[2]);
        if (kind === "color") return "rgb(" + v.map(function (n) { return Math.round(n * 255); }).join(", ") + ")";
        return v[0];
      },
      set: function (value) {
        this._v[name] = toNumbers(kind, value, name);
        this._changed(name);
      },
    });
  });

  Thing.prototype._tweenProp = function (name) {
    var key = null;
    Object.keys(spec).forEach(function (k) {
      if (k.toLowerCase() === String(name).toLowerCase()) key = k;
    });
    if (!key) return null;
    var self = this, kind = spec[key];
    return {
      key: key,
      parse: function (value) {
        return toNumbers(kind, value, key);
      },
      read: function () {
        return self._v[key].slice();
      },
      write: function (numbers) {
        self._v[key] = numbers;
        self._changed(key);
      },
    };
  };
  Thing.prototype._tweenNames = Object.keys(spec);
}

function toNumbers(kind, value, name) {
  if (kind === "vector") {
    var v = toVector3(value, name);
    return [v.X, v.Y, v.Z];
  }
  if (kind === "color") return colorToNumbers(value, name);
  var n = Number(value);
  if (!isFinite(n)) throw oops(name + " should be a number. You gave: " + value);
  return [n];
}

export { defineProps };
