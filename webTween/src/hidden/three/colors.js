/* ------------------------------------------------------------------ */
/*  Turning any CSS colour into [red, green, blue] from 0 to 1         */
/* ------------------------------------------------------------------ */

import { oops } from "../helpers.js";

var painter = null;
var known = {};

// Works with everything Color3 makes, and anything CSS understands: "tomato", "#f80", "hsl(...)".
function colorToNumbers(value, what) {
  if (Array.isArray(value) && value.length >= 3) return [value[0], value[1], value[2]];
  var text = String(value);
  if (known[text]) return known[text].slice();
  if (!painter) {
    var canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    painter = canvas.getContext("2d", { willReadFrequently: true });
  }
  // Paint one dot in the colour and read it back. Two different starting colours
  // tell us whether the browser understood the colour at all.
  var results = ["#010203", "#fefdfc"].map(function (start) {
    painter.clearRect(0, 0, 1, 1);
    painter.fillStyle = start;
    painter.fillStyle = text;
    painter.fillRect(0, 0, 1, 1);
    return Array.prototype.slice.call(painter.getImageData(0, 0, 1, 1).data, 0, 3);
  });
  if (results[0].join() !== results[1].join()) {
    throw oops((what || "Color") + " should be a colour, like Color3.fromRGB(255, 120, 0) or \"tomato\". You gave: " + value);
  }
  known[text] = results[0].map(function (n) {
    return n / 255;
  });
  return known[text].slice();
}

export { colorToNumbers };
