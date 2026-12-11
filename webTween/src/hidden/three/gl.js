/* ------------------------------------------------------------------ */
/*  Talking to the graphics card (WebGL 2)                            */
/* ------------------------------------------------------------------ */

var VERTEX = [
  "#version 300 es",
  "in vec3 aPos; in vec3 aNormal; in vec2 aUV; in vec4 aColor;",
  "uniform mat4 uModel, uViewProj; uniform mat3 uNormalMat;",
  "out vec3 vNormal; out vec3 vWorld; out vec2 vUV; out vec4 vColor;",
  "void main() {",
  "  vec4 world = uModel * vec4(aPos, 1.0);",
  "  vWorld = world.xyz; vNormal = uNormalMat * aNormal; vUV = aUV; vColor = aColor;",
  "  gl_Position = uViewProj * world;",
  "}",
].join("\n");

// Light from one direction, plus soft light from the sky above and the ground below.
var FRAGMENT = [
  "#version 300 es",
  "precision highp float;",
  "in vec3 vNormal; in vec3 vWorld; in vec2 vUV; in vec4 vColor;",
  "uniform vec4 uColor; uniform sampler2D uTex; uniform bool uHasTex; uniform float uCutoff;",
  "uniform vec3 uLightDir; uniform vec3 uLightColor; uniform float uBrightness; uniform float uAmbient;",
  "uniform vec3 uCamPos; uniform float uShine; uniform float uSpec; uniform bool uUnlit;",
  "out vec4 outColor;",
  "void main() {",
  "  vec4 base = uColor * vColor;",
  "  if (uHasTex) base *= texture(uTex, vUV);",
  "  if (base.a < uCutoff) discard;",
  "  vec3 col = base.rgb;",
  "  if (!uUnlit) {",
  "    vec3 n = normalize(vNormal); if (!gl_FrontFacing) n = -n;",
  "    vec3 l = normalize(-uLightDir);",
  "    float diff = max(dot(n, l), 0.0);",
  "    float sky = 0.5 + 0.5 * n.y;",
  "    vec3 fill = uAmbient * mix(vec3(0.45, 0.45, 0.5), vec3(1.0, 1.0, 1.05), sky);",
  "    vec3 v = normalize(uCamPos - vWorld);",
  "    vec3 h = normalize(l + v);",
  "    float spec = diff > 0.0 ? pow(max(dot(n, h), 0.0), uShine) * uSpec : 0.0;",
  "    vec3 light = uLightColor * uBrightness;",
  "    col = base.rgb * (fill + light * diff) + light * spec;",
  "  }",
  "  outColor = vec4(col * base.a, base.a);", // the page expects colours pre-multiplied by see-through-ness
  "}",
].join("\n");

function compile(gl, type, source) {
  var shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error("WebTween 3D shader: " + gl.getShaderInfoLog(shader));
  return shader;
}

function makeProgram(gl) {
  var program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  gl.bindAttribLocation(program, 0, "aPos");
  gl.bindAttribLocation(program, 1, "aNormal");
  gl.bindAttribLocation(program, 2, "aUV");
  gl.bindAttribLocation(program, 3, "aColor");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("WebTween 3D: " + gl.getProgramInfoLog(program));
  var u = {};
  ["uModel", "uViewProj", "uNormalMat", "uColor", "uTex", "uHasTex", "uCutoff", "uLightDir", "uLightColor",
    "uBrightness", "uAmbient", "uCamPos", "uShine", "uSpec", "uUnlit"].forEach(function (name) {
    u[name] = gl.getUniformLocation(program, name);
  });
  return { program: program, u: u };
}

// Sends one shape's triangles to the graphics card. Returns what's needed to draw it.
function upload(gl, geometry) {
  var vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  function attribute(slot, data, size) {
    if (!data) {
      gl.disableVertexAttribArray(slot);
      return;
    }
    var buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 0, 0);
  }
  attribute(0, geometry.positions, 3);
  attribute(1, geometry.normals, 3);
  attribute(2, geometry.uvs, 2);
  attribute(3, geometry.colors, 4);
  var ib = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geometry.indices, gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  var texture = null;
  if (geometry.image && geometry.uvs) {
    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, geometry.image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  return {
    vao: vao,
    count: geometry.indices.length,
    texture: texture,
    hasColors: !!geometry.colors,
    buffers: [ib],
  };
}

export { makeProgram, upload };
