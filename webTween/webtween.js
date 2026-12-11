/*
  WebTween — smooth animations for websites, in the style of Roblox's TweenService.

  Add it to your page:
      <script src="webtween.js"></script>

  DON'T EDIT THIS FILE. It's made from the files in src/.
  Change those instead, then run:  npm run build
*/
(() => {
  // src/hidden/helpers.js
  function oops(message) {
    return new Error("WebTween: " + message);
  }
  function pickName(value, list, what) {
    if (typeof value === "string") {
      for (var key in list) {
        if (key.toLowerCase() === value.toLowerCase()) return key;
      }
    }
    throw oops(
      '"' + value + `" isn't a known ` + what + ". Try one of: " + Object.keys(list).join(", ") + "."
    );
  }

  // src/hidden/easing.js
  function bounceOut(t) {
    var n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  }
  var easeIn = {
    Linear: function(t) {
      return t;
    },
    Sine: function(t) {
      return 1 - Math.cos(t * Math.PI / 2);
    },
    Quad: function(t) {
      return t * t;
    },
    Cubic: function(t) {
      return t * t * t;
    },
    Quart: function(t) {
      return t * t * t * t;
    },
    Quint: function(t) {
      return t * t * t * t * t;
    },
    Exponential: function(t) {
      return t === 0 ? 0 : Math.pow(2, 10 * t - 10);
    },
    Circular: function(t) {
      return 1 - Math.sqrt(1 - t * t);
    },
    Back: function(t) {
      return 2.70158 * t * t * t - 1.70158 * t * t;
    },
    Elastic: function(t) {
      if (t === 0 || t === 1) return t;
      return -Math.pow(2, 10 * t - 10) * Math.sin((t * 10 - 10.75) * (2 * Math.PI / 3));
    },
    Bounce: function(t) {
      return 1 - bounceOut(1 - t);
    }
  };
  function ease(alpha, style, direction) {
    var f = easeIn[style];
    var t = Math.min(1, Math.max(0, alpha));
    if (direction === "In") return f(t);
    if (direction === "Out") return 1 - f(1 - t);
    return t < 0.5 ? f(2 * t) / 2 : 1 - f(2 - 2 * t) / 2;
  }

  // src/public/animation/Enum.js
  var EasingStyle = {
    Linear: "Linear",
    Sine: "Sine",
    Quad: "Quad",
    Cubic: "Cubic",
    Quart: "Quart",
    Quint: "Quint",
    Exponential: "Exponential",
    Circular: "Circular",
    Back: "Back",
    Elastic: "Elastic",
    Bounce: "Bounce"
  };
  var EasingDirection = { In: "In", Out: "Out", InOut: "InOut" };
  var PlaybackState = {
    Begin: "Begin",
    Delayed: "Delayed",
    Playing: "Playing",
    Paused: "Paused",
    Completed: "Completed",
    Cancelled: "Cancelled"
  };
  var Enum = Object.freeze({
    EasingStyle: Object.freeze(EasingStyle),
    EasingDirection: Object.freeze(EasingDirection),
    PlaybackState: Object.freeze(PlaybackState)
  });

  // src/public/animation/TweenInfo.js
  function TweenInfo(time, easingStyle, easingDirection, repeatCount, reverses, delayTime) {
    if (!(this instanceof TweenInfo)) {
      return new TweenInfo(
        time,
        easingStyle,
        easingDirection,
        repeatCount,
        reverses,
        delayTime
      );
    }
    if (time !== null && typeof time === "object") {
      var o = time;
      var get = function(name) {
        return o[name] !== void 0 ? o[name] : o[name.charAt(0).toLowerCase() + name.slice(1)];
      };
      time = get("Time");
      easingStyle = get("EasingStyle");
      easingDirection = get("EasingDirection");
      repeatCount = get("RepeatCount");
      reverses = get("Reverses");
      delayTime = get("DelayTime");
    }
    time = time === void 0 ? 1 : time;
    delayTime = delayTime === void 0 ? 0 : delayTime;
    repeatCount = repeatCount === void 0 ? 0 : repeatCount;
    if (typeof time !== "number" || !(time >= 0))
      throw oops(
        "Time must be a number of seconds, 0 or more. You gave: " + time
      );
    if (typeof delayTime !== "number" || !(delayTime >= 0))
      throw oops(
        "DelayTime must be a number of seconds, 0 or more. You gave: " + delayTime
      );
    if (typeof repeatCount !== "number" || isNaN(repeatCount))
      throw oops(
        "RepeatCount must be a number (use -1 to repeat forever). You gave: " + repeatCount
      );
    this.Time = time;
    this.EasingStyle = pickName(
      easingStyle === void 0 ? "Quad" : easingStyle,
      EasingStyle,
      "easing style"
    );
    this.EasingDirection = pickName(
      easingDirection === void 0 ? "Out" : easingDirection,
      EasingDirection,
      "easing direction"
    );
    this.RepeatCount = repeatCount < 0 ? -1 : Math.floor(repeatCount);
    this.Reverses = !!reverses;
    this.DelayTime = delayTime;
    Object.freeze(this);
  }
  TweenInfo["new"] = function(a, b, c, d, e, f) {
    return new TweenInfo(a, b, c, d, e, f);
  };

  // src/hidden/signal.js
  function Signal() {
    this._listeners = [];
  }
  Signal.prototype.Connect = function(fn) {
    if (typeof fn !== "function")
      throw oops("Connect needs a function to run when the event happens.");
    var listeners = this._listeners;
    var entry = { fn };
    listeners.push(entry);
    var connection = {
      Connected: true,
      Disconnect: function() {
        if (!connection.Connected) return;
        connection.Connected = false;
        var i = listeners.indexOf(entry);
        if (i >= 0) listeners.splice(i, 1);
      }
    };
    connection.disconnect = connection.Disconnect;
    return connection;
  };
  Signal.prototype.Once = function(fn) {
    var connection = this.Connect(function() {
      connection.Disconnect();
      fn.apply(null, arguments);
    });
    return connection;
  };
  Signal.prototype.Wait = function() {
    var self = this;
    return new Promise(function(resolve) {
      self.Once(resolve);
    });
  };
  Signal.prototype._fire = function() {
    var args = arguments;
    this._listeners.slice().forEach(function(entry) {
      try {
        entry.fn.apply(null, args);
      } catch (err) {
        console.error(
          "WebTween: a function connected to an event had an error:",
          err
        );
      }
    });
  };
  Signal.prototype.connect = Signal.prototype.Connect;
  Signal.prototype.once = Signal.prototype.Once;
  Signal.prototype.wait = Signal.prototype.Wait;

  // src/hidden/styles.js
  var ALIASES = {
    backgroundcolor: "background-color",
    backgroundcolor3: "background-color",
    textcolor: "color",
    textcolor3: "color"
  };
  var TRANSFORM_NAMES = {
    x: "X",
    y: "Y",
    rotation: "Rotation",
    rotate: "Rotation",
    scale: "Scale"
  };
  var NO_UNIT = [
    "opacity",
    "z-index",
    "font-weight",
    "line-height",
    "flex-grow",
    "flex-shrink",
    "order",
    "zoom"
  ];
  var NUMBER = /(-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)([a-z%]*)/gi;
  function toCssName(name) {
    if (name.indexOf("--") === 0) return name;
    if (ALIASES[name.toLowerCase()]) return ALIASES[name.toLowerCase()];
    return name.replace(/^[A-Z]/, function(c) {
      return c.toLowerCase();
    }).replace(/[A-Z]/g, function(c) {
      return "-" + c.toLowerCase();
    });
  }
  function round(n) {
    return String(Math.round(n * 1e3) / 1e3);
  }
  function sameColorShape(text) {
    return text.replace(/rgba?\(([^)]*)\)/g, function(whole, inside) {
      var nums = inside.match(/-?(?:\d+\.?\d*|\.\d+)/g) || [];
      if (nums.length === 3) nums.push("1");
      return nums.length === 4 ? "rgba(" + nums.join(", ") + ")" : whole;
    });
  }
  function splitNumbers(text) {
    var parts = [], numbers = [], last = 0, match;
    NUMBER.lastIndex = 0;
    while (match = NUMBER.exec(text)) {
      parts.push(text.slice(last, match.index));
      numbers.push({ n: parseFloat(match[1]), unit: match[2] });
      last = match.index + match[0].length;
    }
    parts.push(text.slice(last));
    return { parts, numbers };
  }
  function currentStyle(el, cssName) {
    return getComputedStyle(el).getPropertyValue(cssName).trim();
  }
  function measure(el, cssName, value) {
    var s = el.style;
    var oldValue = s.getPropertyValue(cssName), oldPriority = s.getPropertyPriority(cssName);
    s.setProperty(cssName, value);
    var result = currentStyle(el, cssName);
    if (oldValue) s.setProperty(cssName, oldValue, oldPriority);
    else s.removeProperty(cssName);
    return result;
  }
  function parseLength(value, name) {
    if (typeof value === "number") return { n: value, unit: "px" };
    if (typeof value === "string") {
      var m = value.trim().match(/^(-?(?:\d+\.?\d*|\.\d+))([a-z%]*)$/i);
      if (m) return { n: parseFloat(m[1]), unit: m[2] || "px" };
    }
    throw oops(
      name + ' should be a number (like 100) or a size (like "50%"). You gave: ' + value
    );
  }
  function parseAngle(value) {
    if (typeof value === "number") return value;
    var m = typeof value === "string" && value.trim().match(/^(-?(?:\d+\.?\d*|\.\d+))(deg|turn|rad)?$/i);
    if (!m)
      throw oops(
        "Rotation should be a number of degrees (like 90). You gave: " + value
      );
    var n = parseFloat(m[1]), unit = (m[2] || "deg").toLowerCase();
    return unit === "turn" ? n * 360 : unit === "rad" ? n * 180 / Math.PI : n;
  }

  // src/hidden/memory.js
  var elementMemory = /* @__PURE__ */ new WeakMap();
  function memoryOf(el) {
    var m = elementMemory.get(el);
    if (!m) {
      m = {
        move: {
          X: { n: 0, unit: "px" },
          Y: { n: 0, unit: "px" },
          Rotation: 0,
          Scale: 1
        },
        tweens: /* @__PURE__ */ new Set(),
        holds: 0,
        savedTransition: ""
      };
      elementMemory.set(el, m);
    }
    return m;
  }
  function writeMove(el, move) {
    el.style.transform = "translate(" + round(move.X.n) + move.X.unit + ", " + round(move.Y.n) + move.Y.unit + ") rotate(" + round(move.Rotation) + "deg) scale(" + round(move.Scale) + ")";
  }

  // src/hidden/clock.js
  var playing = /* @__PURE__ */ new Set();
  var frameRequest = null;
  function onFrame() {
    frameRequest = null;
    var now = performance.now();
    playing.forEach(function(tween) {
      tween._step(now);
    });
    if (playing.size) frameRequest = requestAnimationFrame(onFrame);
  }
  function startClock() {
    if (frameRequest === null) frameRequest = requestAnimationFrame(onFrame);
  }

  // src/public/animation/Tween.js
  function Tween(instance, tweenInfo, goals) {
    this.Instance = instance;
    this.TweenInfo = tweenInfo;
    this.PlaybackState = PlaybackState.Begin;
    this.Completed = new Signal();
    this._goals = readGoals(goals, instance);
    this._elapsed = 0;
    this._startTime = 0;
    this._pausedFrom = null;
  }
  function readGoals(goals, instance) {
    if (!goals || typeof goals !== "object") {
      throw oops(
        "The third thing you give Create should be a list of goals, like { X: 100, Transparency: 0.5 }."
      );
    }
    return Object.keys(goals).map(function(name) {
      var value = goals[name];
      if (instance && instance._tweenProp) return read3DGoal(instance, name, value);
      var moveName = TRANSFORM_NAMES[name.toLowerCase()];
      if (moveName) {
        var target = moveName === "Rotation" ? parseAngle(value) : moveName === "Scale" ? Number(value) : parseLength(value, moveName);
        if (moveName === "Scale" && isNaN(target))
          throw oops(
            "Scale should be a number (1 is normal size). You gave: " + value
          );
        return {
          id: "move:" + moveName,
          kind: "move",
          key: moveName,
          target
        };
      }
      var cssName, text;
      if (name.toLowerCase() === "transparency") {
        cssName = "opacity";
        text = String(1 - Number(value));
      } else {
        cssName = toCssName(name);
        if (typeof value === "number") {
          text = NO_UNIT.indexOf(cssName) >= 0 || cssName.indexOf("--") === 0 ? String(value) : value + "px";
        } else if (typeof value === "string") {
          text = value;
        } else {
          throw oops(
            'The goal for "' + name + '" should be a number or text, like 100 or "red".'
          );
        }
      }
      if (cssName.indexOf("--") !== 0 && typeof CSS !== "undefined" && CSS.supports && !CSS.supports(cssName, text)) {
        throw oops(
          `Can't animate "` + name + '" to "' + text + '". Check the spelling of the name and the value.'
        );
      }
      return {
        id: "css:" + cssName,
        kind: "css",
        cssName,
        target: text
      };
    });
  }
  function read3DGoal(instance, name, value) {
    var prop = instance._tweenProp(name);
    if (!prop) {
      throw oops(
        `Can't animate "` + name + '" on ' + (instance.Name || "this") + ". Try one of: " + instance._tweenNames.join(", ") + "."
      );
    }
    return { id: "prop:" + prop.key, kind: "prop", key: prop.key, prop, target: prop.parse(value) };
  }
  function blend(from, to, alpha) {
    return from.map(function(n, i) {
      return n + (to[i] - n) * alpha;
    });
  }
  Tween.prototype._isRunning = function() {
    var s = this.PlaybackState;
    return s === "Playing" || s === "Delayed" || s === "Paused";
  };
  Tween.prototype._touchesSameThing = function(other) {
    return this._goals.some(function(a) {
      return other._goals.some(function(b) {
        return a.id === b.id;
      });
    });
  };
  Tween.prototype._hold = function() {
    var m = memoryOf(this.Instance);
    if (m.holds++ === 0 && this.Instance.style) {
      m.savedTransition = this.Instance.style.transition;
      this.Instance.style.transition = "none";
    }
  };
  Tween.prototype._release = function() {
    var el = this.Instance, m = memoryOf(el);
    m.tweens.delete(this);
    if (--m.holds === 0 && el.style) {
      void getComputedStyle(el).opacity;
      el.style.transition = m.savedTransition;
    }
  };
  Tween.prototype._capture = function() {
    var el = this.Instance, move = memoryOf(el).move;
    this._goals.forEach(function(goal) {
      if (goal.kind === "prop") {
        goal.start = goal.prop.read();
        return;
      }
      if (goal.kind === "move") {
        if (goal.key === "X" || goal.key === "Y") {
          var start = move[goal.key];
          goal.start = start.unit === goal.target.unit ? { n: start.n, unit: start.unit } : { n: 0, unit: goal.target.unit };
        } else {
          goal.start = move[goal.key];
        }
        return;
      }
      goal.startText = sameColorShape(currentStyle(el, goal.cssName));
      var endText = sameColorShape(measure(el, goal.cssName, goal.target));
      goal.from = splitNumbers(goal.startText);
      goal.to = splitNumbers(endText);
      goal.canBlend = goal.from.numbers.length === goal.to.numbers.length && goal.to.numbers.length > 0;
      if (!goal.canBlend && goal.startText !== endText) {
        console.warn(
          'WebTween: "' + goal.cssName + `" can't change smoothly from "` + goal.startText + '" to "' + endText + '", so it will switch halfway through.'
        );
      }
    });
  };
  Tween.prototype._apply = function(alpha) {
    var el = this.Instance, m = memoryOf(el), moved = false;
    this._goals.forEach(function(goal) {
      if (goal.kind === "prop") {
        goal.prop.write(blend(goal.start, goal.target, alpha));
        return;
      }
      if (goal.kind === "move") {
        moved = true;
        if (goal.key === "X" || goal.key === "Y") {
          m.move[goal.key] = {
            n: goal.start.n + (goal.target.n - goal.start.n) * alpha,
            unit: goal.target.unit
          };
        } else {
          m.move[goal.key] = goal.start + (goal.target - goal.start) * alpha;
        }
        return;
      }
      var text;
      if (!goal.canBlend) {
        text = alpha < 0.5 ? goal.startText : goal.target;
      } else {
        text = goal.to.parts[0];
        for (var i = 0; i < goal.to.numbers.length; i++) {
          var a = goal.from.numbers[i], b = goal.to.numbers[i];
          if (a.unit === b.unit) {
            text += round(a.n + (b.n - a.n) * alpha) + b.unit;
          } else {
            text += "calc(" + round(a.n * (1 - alpha)) + (a.unit || "px") + " + " + round(b.n * alpha) + (b.unit || "px") + ")";
          }
          text += goal.to.parts[i + 1];
        }
      }
      el.style.setProperty(goal.cssName, text);
    });
    if (moved) writeMove(el, m.move);
  };
  Tween.prototype._applyEnd = function(backAtStart) {
    var el = this.Instance, m = memoryOf(el), moved = false;
    this._goals.forEach(function(goal) {
      if (goal.kind === "prop") {
        goal.prop.write((backAtStart ? goal.start : goal.target).slice());
        return;
      }
      if (goal.kind === "move") {
        moved = true;
        m.move[goal.key] = backAtStart ? goal.start : goal.target;
      } else {
        el.style.setProperty(
          goal.cssName,
          backAtStart ? goal.startText : goal.target
        );
      }
    });
    if (moved) writeMove(el, m.move);
  };
  Tween.prototype._totalTime = function() {
    var info = this.TweenInfo;
    if (info.RepeatCount < 0) return Infinity;
    return (info.DelayTime + info.Time * (info.Reverses ? 2 : 1)) * (info.RepeatCount + 1);
  };
  Tween.prototype._progressAt = function(elapsed) {
    var info = this.TweenInfo;
    var oneCycle = info.DelayTime + info.Time * (info.Reverses ? 2 : 1);
    var cycles = info.RepeatCount < 0 ? Infinity : info.RepeatCount + 1;
    var cycle = oneCycle > 0 ? Math.floor(elapsed / oneCycle) : Infinity;
    if (cycle >= cycles) return null;
    var inCycle = elapsed - cycle * oneCycle;
    if (inCycle < info.DelayTime) return { state: PlaybackState.Delayed, alpha: 0, repeating: cycle > 0 };
    var progress = info.Time > 0 ? (inCycle - info.DelayTime) / info.Time : 1;
    if (info.Reverses && progress > 1) progress = 2 - progress;
    return { state: PlaybackState.Playing, alpha: ease(progress, info.EasingStyle, info.EasingDirection) };
  };
  Tween.prototype._step = function(now) {
    var elapsed = this._elapsed = Math.max(0, now - this._startTime) / 1e3;
    var at = this._progressAt(elapsed);
    if (!at) return this._finish();
    this.PlaybackState = at.state;
    if (at.state === PlaybackState.Delayed) {
      if (at.repeating) this._apply(0);
      return;
    }
    this._apply(at.alpha);
  };
  Tween.prototype._renderAt = function(t) {
    if (!this._captured) {
      if (t < 0) return;
      this._capture();
      this._captured = true;
    }
    if (!this._held) {
      this._hold();
      this._held = true;
    }
    var at = t < 0 ? { state: PlaybackState.Begin, alpha: 0 } : this._progressAt(t);
    if (!at) {
      this._applyEnd(this.TweenInfo.Reverses);
      this.PlaybackState = PlaybackState.Completed;
      return;
    }
    this.PlaybackState = at.state;
    this._apply(at.alpha);
  };
  Tween.prototype._letGo = function() {
    if (!this._held) return;
    this._held = false;
    this._release();
  };
  Tween.prototype._finish = function() {
    playing.delete(this);
    this._applyEnd(this.TweenInfo.Reverses);
    this.PlaybackState = PlaybackState.Completed;
    this._release();
    this.Completed._fire(PlaybackState.Completed);
  };
  Tween.prototype.Play = function() {
    var state = this.PlaybackState;
    if (state === "Playing" || state === "Delayed") return;
    var now = performance.now();
    if (state === "Paused") {
      this._startTime = now - this._elapsed * 1e3;
      this.PlaybackState = this._pausedFrom;
      playing.add(this);
      startClock();
      return;
    }
    var self = this, m = memoryOf(this.Instance);
    this._hold();
    m.tweens.forEach(function(other) {
      if (other !== self && other._isRunning() && other._touchesSameThing(self))
        other.Cancel();
    });
    m.tweens.add(this);
    this._capture();
    this._startTime = now;
    this._elapsed = 0;
    playing.add(this);
    this._step(now);
    startClock();
  };
  Tween.prototype.Pause = function() {
    var state = this.PlaybackState;
    if (state !== "Playing" && state !== "Delayed") return;
    this._elapsed = (performance.now() - this._startTime) / 1e3;
    this._pausedFrom = state;
    this.PlaybackState = PlaybackState.Paused;
    playing.delete(this);
  };
  Tween.prototype.Cancel = function() {
    if (!this._isRunning()) return;
    playing.delete(this);
    this.PlaybackState = PlaybackState.Cancelled;
    this._release();
    this.Completed._fire(PlaybackState.Cancelled);
  };
  Tween.prototype.play = Tween.prototype.Play;
  Tween.prototype.pause = Tween.prototype.Pause;
  Tween.prototype.cancel = Tween.prototype.Cancel;

  // src/public/animation/TweenService.js
  var TweenService = {
    /**
     * Make a tween.
     *   thing:     an element, a CSS selector like "#box" or ".card", or a 3D thing
     *              (an Element3D, scene.Camera or scene.Light)
     *   tweenInfo: a TweenInfo (or leave it out for the default: 1 second, Quad, Out)
     *   goals:     what it should look like at the end, e.g. { X: 100, Transparency: 0.5 }
     */
    Create: function(thing, tweenInfo, goals) {
      var el = thing;
      if (typeof thing === "string") {
        el = document.querySelector(thing);
        if (!el)
          throw oops(
            `Couldn't find anything on the page matching "` + thing + '".'
          );
      }
      if (!el || el.nodeType !== 1 && !el._tweenProp) {
        throw oops(
          'The first thing you give Create should be an element on the page, or a selector like "#box".'
        );
      }
      if (!(tweenInfo instanceof TweenInfo))
        tweenInfo = new TweenInfo(tweenInfo || void 0);
      return new Tween(el, tweenInfo, goals);
    },
    /** Get an eased value between 0 and 1, without animating anything. */
    GetValue: function(alpha, easingStyle, easingDirection) {
      return ease(
        alpha,
        pickName(easingStyle, EasingStyle, "easing style"),
        pickName(easingDirection, EasingDirection, "easing direction")
      );
    }
  };
  TweenService.create = TweenService.Create;

  // src/hidden/pageStyles.js
  var addedStyles = {};
  function addStyles(name, css) {
    if (addedStyles[name]) return;
    addedStyles[name] = true;
    var style = document.createElement("style");
    style.setAttribute("data-webtween", name);
    style.textContent = css;
    var head = document.head || document.documentElement;
    head.insertBefore(style, head.firstChild);
  }
  function findElement(thing, what) {
    if (typeof thing !== "string") return thing;
    var found = document.querySelector(thing);
    if (!found) throw oops(`Couldn't find anything on the page matching "` + thing + '" to put the ' + what + " in.");
    return found;
  }

  // src/hidden/timelinePanel.js
  function seconds(n) {
    return n.toFixed(2) + "s";
  }
  function logTimeline(timeline) {
    console.log('WebTween: timeline "' + timeline.Name + '" lasts ' + seconds(timeline.Duration));
    console.table(
      timeline.GetSchedule().map(function(row) {
        return { Name: row.Name, Kind: row.Kind, Starts: seconds(row.Starts), Ends: seconds(row.Ends), Length: seconds(row.Length) };
      })
    );
  }
  var openPanel = null;
  function showTimelinePanel(timeline) {
    if (openPanel) openPanel.close();
    addStyles("TimelinePanel", PANEL_CSS);
    var rows = timeline.GetSchedule();
    var duration = Math.max(timeline.Duration, 1e-3);
    var panel = make("section", "webtween-timeline");
    panel.setAttribute("aria-label", "Timeline: " + timeline.Name);
    var top = make("div", "wtl-top", panel);
    make("strong", "wtl-name", top).textContent = timeline.Name;
    var playButton = button("Play", top);
    var restartButton = button("Restart", top);
    var speedLabel = make("label", "wtl-speed", top);
    speedLabel.textContent = "Speed ";
    var speed = make("select", "", speedLabel);
    [0.1, 0.25, 0.5, 1, 2].forEach(function(s) {
      var option = make("option", "", speed);
      option.value = s;
      option.textContent = s + "\xD7";
      if (s === timeline.Speed) option.selected = true;
    });
    var clock = make("span", "wtl-clock", top);
    var closeButton = button("Close", top);
    closeButton.classList.add("wtl-close");
    var body = make("div", "wtl-body", panel);
    var names = make("div", "wtl-names", body);
    make("div", "wtl-ruler-space", names);
    var lanes = make("div", "wtl-lanes", body);
    var track = make("div", "wtl-track", lanes);
    var ruler = make("div", "wtl-ruler", track);
    var step = duration <= 2 ? 0.25 : duration <= 5 ? 0.5 : duration <= 12 ? 1 : duration <= 30 ? 2 : 5;
    for (var t = 0; t <= duration + 1e-4; t += step) {
      var tick = make("span", "wtl-tick", ruler);
      tick.style.left = t / duration * 100 + "%";
      tick.textContent = +t.toFixed(2) + "s";
    }
    rows.forEach(function(row) {
      var name = make("div", "wtl-row-name", names);
      name.textContent = row.Name;
      name.title = row.Name;
      var lane = make("div", "wtl-lane", track);
      var mark = make("div", row.Kind === "function" ? "wtl-mark" : "wtl-span wtl-" + row.Kind, lane);
      mark.style.left = row.Starts / duration * 100 + "%";
      if (row.Kind !== "function") mark.style.width = row.Length / duration * 100 + "%";
      mark.title = row.Name + "\n" + (row.Kind === "function" ? "Runs at " + seconds(row.Starts) : "Starts " + seconds(row.Starts) + " \xB7 ends " + seconds(row.Ends) + " \xB7 lasts " + seconds(row.Length));
    });
    var playhead = make("div", "wtl-playhead", track);
    playButton.addEventListener("click", function() {
      if (timeline.PlaybackState === "Playing") timeline.Pause();
      else timeline.Play();
    });
    restartButton.addEventListener("click", function() {
      timeline.Restart();
    });
    speed.addEventListener("change", function() {
      timeline.Speed = Number(speed.value);
    });
    function scrubTo(e) {
      var box = track.getBoundingClientRect();
      var fraction = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
      timeline.Seek(fraction * timeline.Duration + timeline._cycle * timeline.Duration * (timeline.Reverses ? 2 : 1));
    }
    var dragging = false;
    lanes.addEventListener("pointerdown", function(e) {
      dragging = true;
      timeline.Pause();
      try {
        lanes.setPointerCapture(e.pointerId);
      } catch (err) {
      }
      lanes.classList.add("wtl-scrubbing");
      scrubTo(e);
    });
    lanes.addEventListener("pointermove", function(e) {
      if (dragging) scrubTo(e);
    });
    function stopDragging() {
      dragging = false;
      lanes.classList.remove("wtl-scrubbing");
    }
    lanes.addEventListener("pointerup", stopDragging);
    lanes.addEventListener("pointercancel", stopDragging);
    var frameRequest2;
    function update() {
      var local = Math.max(0, timeline._local);
      playhead.style.left = local / duration * 100 + "%";
      clock.textContent = seconds(local) + " / " + seconds(timeline.Duration);
      playButton.textContent = timeline.PlaybackState === "Playing" ? "Pause" : "Play";
      frameRequest2 = requestAnimationFrame(update);
    }
    update();
    document.body.appendChild(panel);
    var savedPadding = document.body.style.paddingBottom;
    document.body.style.paddingBottom = panel.offsetHeight + "px";
    var handle = {
      close: function() {
        cancelAnimationFrame(frameRequest2);
        panel.remove();
        document.body.style.paddingBottom = savedPadding;
        if (openPanel === handle) openPanel = null;
        timeline._panel = null;
      }
    };
    closeButton.addEventListener("click", handle.close);
    openPanel = timeline._panel = handle;
    return handle;
  }
  function make(tag, className, parent) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (parent) parent.appendChild(el);
    return el;
  }
  function button(text, parent) {
    var b = make("button", "wtl-button", parent);
    b.type = "button";
    b.textContent = text;
    return b;
  }
  var PANEL_CSS = [
    ".webtween-timeline {",
    "  position: fixed; left: 0; right: 0; bottom: 0; z-index: 2147483000;",
    "  max-height: 45vh; display: flex; flex-direction: column;",
    "  background: #141416; color: #e9e9e4; font: 13px/1.4 system-ui, sans-serif; text-align: left;",
    "  box-shadow: 0 -8px 24px rgba(0, 0, 0, 0.35); /* it floats over the page */",
    "}",
    ".webtween-timeline * { box-sizing: border-box; }",
    ".wtl-top { display: flex; align-items: center; gap: 8px; padding: 8px 12px; background: #1e1e22; }",
    ".wtl-name { margin-right: 8px; font-weight: 600; }",
    ".wtl-button, .wtl-speed select {",
    "  height: 30px; padding: 0 12px; border: 0; border-radius: 6px;",
    "  background: #2c2c33; color: inherit; font: inherit; cursor: pointer;",
    "}",
    ".wtl-button:hover, .wtl-speed select:hover { background: #393941; }",
    ".wtl-button:focus-visible, .wtl-speed select:focus-visible { outline: 2px solid #8ab4ff; outline-offset: 2px; }",
    ".wtl-speed { color: #a9a9a2; }",
    ".wtl-speed select { padding: 0 8px; }",
    ".wtl-clock { font-variant-numeric: tabular-nums; color: #a9a9a2; }",
    ".wtl-close { margin-left: auto; }",
    ".wtl-body { display: flex; overflow: auto; }",
    ".wtl-names { flex: 0 0 200px; }",
    ".wtl-ruler-space, .wtl-ruler { height: 26px; }",
    ".wtl-row-name, .wtl-lane { height: 30px; }",
    ".wtl-row-name { padding: 0 12px; line-height: 30px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }",
    ".wtl-names > :nth-child(even), .wtl-track > .wtl-lane:nth-child(even) { background: #1a1a1d; }",
    ".wtl-lanes { flex: 1; min-width: 320px; padding: 0 20px; cursor: ew-resize; touch-action: none; user-select: none; }",
    ".wtl-track { position: relative; }",
    ".wtl-ruler { position: relative; color: #8d8d87; font-size: 11px; }",
    ".wtl-tick { position: absolute; top: 6px; transform: translateX(-50%); }",
    ".wtl-lane { position: relative; }",
    ".wtl-span { position: absolute; top: 7px; height: 16px; min-width: 3px; border-radius: 4px; background: #5b8def; }",
    ".wtl-timeline { background: #3fa796; }",
    ".wtl-mark {",
    "  position: absolute; top: 9px; width: 12px; height: 12px; margin-left: -6px;",
    "  border-radius: 2px; background: #f0a35b; transform: rotate(45deg);",
    "}",
    ".wtl-span:hover, .wtl-mark:hover { filter: brightness(1.25); }",
    ".wtl-playhead { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: #ff5c5c; pointer-events: none; }",
    ".wtl-scrubbing .wtl-playhead { width: 3px; }"
  ].join("\n");

  // src/public/animation/Timeline.js
  function Timeline(settings) {
    if (!(this instanceof Timeline)) return new Timeline(settings);
    settings = settings || {};
    this.Name = settings.Name || "Timeline";
    this.RepeatCount = settings.RepeatCount === void 0 ? 0 : settings.RepeatCount;
    this.Reverses = !!settings.Reverses;
    this.Speed = settings.Speed === void 0 ? 1 : settings.Speed;
    this.PlaybackState = PlaybackState.Begin;
    this.Completed = new Signal();
    this.Time = 0;
    this._items = [];
    this._local = 0;
    this._cycle = 0;
    this._prevStart = 0;
    this._prevEnd = 0;
    this._tick = this._tick.bind(this);
  }
  Object.defineProperty(Timeline.prototype, "Duration", {
    get: function() {
      return this._items.reduce(function(most, item) {
        return Math.max(most, item.start + lengthOf(item));
      }, 0);
    }
  });
  function lengthOf(item) {
    return item.kind === "function" ? 0 : item.thing._totalTime();
  }
  Timeline.prototype._totalTime = function() {
    if (this.RepeatCount < 0) return Infinity;
    return this.Duration * (this.Reverses ? 2 : 1) * (this.RepeatCount + 1);
  };
  Timeline.prototype.Schedule = function(thing, at, name) {
    var kind = thing instanceof Tween ? "tween" : thing instanceof Timeline ? "timeline" : typeof thing === "function" ? "function" : null;
    if (!kind) {
      throw oops("Schedule needs a tween (from TweenService.Create), a function, or another Timeline.");
    }
    if (thing === this) throw oops("A timeline can't be scheduled inside itself.");
    if (kind !== "function" && thing._totalTime() === Infinity) {
      throw oops(
        "Something that repeats forever (RepeatCount -1) can't go in a timeline, because it never ends. Give it a RepeatCount, or set RepeatCount on the Timeline instead."
      );
    }
    var item = { kind, thing, start: this._whereToStart(at), name: name || nameOf(kind, thing) };
    this._items.push(item);
    this._prevStart = item.start;
    this._prevEnd = item.start + lengthOf(item);
    return this;
  };
  Timeline.prototype._whereToStart = function(at) {
    if (at === void 0 || at === null) return this._prevEnd;
    if (typeof at === "number" && at >= 0) return at;
    if (at === "with") return this._prevStart;
    if (typeof at === "string" && /^[+-]\s*\d*\.?\d+$/.test(at)) {
      return Math.max(0, this._prevEnd + parseFloat(at.replace(/\s/g, "")));
    }
    throw oops('"' + at + `" isn't a start time. Use a number of seconds like 1.5, or "+0.2", "-0.2" or "with".`);
  };
  function nameOf(kind, thing) {
    if (kind === "timeline") return thing.Name;
    if (kind === "function") return thing.name ? thing.name + "()" : "function";
    var el = thing.Instance;
    var who = !el.tagName ? el.Name || "3D" : el.id ? "#" + el.id : el.classList.length ? "." + el.classList[0] : el.tagName.toLowerCase();
    var what = thing._goals.map(function(goal) {
      return goal.key || goal.cssName;
    });
    return who + ": " + what.join(", ");
  }
  Timeline.prototype.GetSchedule = function() {
    return this._items.map(function(item) {
      var length = lengthOf(item);
      return { Name: item.name, Kind: item.kind, Starts: item.start, Ends: item.start + length, Length: length };
    });
  };
  Timeline.prototype._render = function(t, quiet) {
    var forward = t >= this._local;
    this._local = t;
    var items = this._items.slice().sort(function(a, b) {
      return a.start - b.start;
    });
    if (!forward) items.reverse();
    items.forEach(function(item) {
      var length = lengthOf(item);
      var inside = t - item.start;
      if (item.kind === "function") {
        if (!item.ran && inside >= 0) {
          item.ran = true;
          if (!quiet) safeCall(item.thing, "Forward");
        } else if (item.ran && inside < 0) {
          item.ran = false;
          if (!quiet) safeCall(item.thing, "Backward");
        }
        return;
      }
      var clamped = inside < 0 ? -1 : Math.min(inside, length);
      if (clamped === item.shownAt) return;
      item.shownAt = clamped;
      if (item.kind === "tween") item.thing._renderAt(clamped);
      else item.thing._renderTotal(clamped, quiet);
      var finished = inside >= length;
      if (finished && !item.done) {
        item.done = true;
        if (!quiet && item.kind === "tween") item.thing.Completed._fire(PlaybackState.Completed);
      } else if (!finished) {
        item.done = false;
      }
    });
  };
  Timeline.prototype._renderTotal = function(T, quiet) {
    var one = this.Duration;
    if (T < 0 || one === 0) return this._render(T < 0 ? -1 : 0, quiet);
    var perCycle = one * (this.Reverses ? 2 : 1);
    var cycles = this.RepeatCount < 0 ? Infinity : this.RepeatCount + 1;
    var cycle = Math.min(Math.floor(T / perCycle), cycles - 1);
    var inCycle = Math.min(T - cycle * perCycle, perCycle);
    var local = inCycle > one ? perCycle - inCycle : inCycle;
    if (!this.Reverses && cycle !== this._cycle) {
      this._render(cycle > this._cycle ? one : 0, quiet);
      this._render(cycle > this._cycle ? 0 : one, true);
    }
    this._cycle = cycle;
    this._render(local, quiet);
  };
  Timeline.prototype.Play = function() {
    if (this.PlaybackState === PlaybackState.Playing) return;
    if (this.PlaybackState === PlaybackState.Completed || this.Time >= this._totalTime()) this.Seek(0);
    this.PlaybackState = PlaybackState.Playing;
    this._lastNow = performance.now();
    this._frameRequest = requestAnimationFrame(this._tick);
  };
  Timeline.prototype._tick = function(now) {
    if (this.PlaybackState !== PlaybackState.Playing) return;
    var seconds2 = Math.max(0, (now - this._lastNow) / 1e3) * this.Speed;
    this._lastNow = now;
    var total = this._totalTime();
    this.Time = Math.min(total, this.Time + seconds2);
    this._renderTotal(this.Time);
    if (this.Time >= total) return this._finish();
    this._frameRequest = requestAnimationFrame(this._tick);
  };
  Timeline.prototype._finish = function() {
    this.PlaybackState = PlaybackState.Completed;
    this._letGo();
    this.Completed._fire(PlaybackState.Completed);
  };
  Timeline.prototype._letGo = function() {
    this._items.forEach(function(item) {
      if (item.kind !== "function") item.thing._letGo();
    });
  };
  Timeline.prototype.Pause = function() {
    if (this.PlaybackState !== PlaybackState.Playing) return;
    this.PlaybackState = PlaybackState.Paused;
    cancelAnimationFrame(this._frameRequest);
  };
  Timeline.prototype.Seek = function(seconds2) {
    var total = this._totalTime();
    this.Time = Math.max(0, Math.min(Number(seconds2) || 0, total === Infinity ? Number(seconds2) || 0 : total));
    this._renderTotal(this.Time);
    if (this.PlaybackState === PlaybackState.Completed && this.Time < total) this.PlaybackState = PlaybackState.Paused;
  };
  Timeline.prototype.Restart = function() {
    this.Pause();
    this.Seek(0);
    this.PlaybackState = PlaybackState.Paused;
    this.Play();
  };
  Timeline.prototype.DisplayTimeline = function(ui) {
    if (ui) showTimelinePanel(this);
    else logTimeline(this);
  };
  Timeline.prototype.Destroy = function() {
    this.Pause();
    this._letGo();
    if (this._panel) this._panel.close();
  };
  function safeCall(fn, direction) {
    try {
      fn(direction);
    } catch (err) {
      console.error("WebTween: a function in a timeline had an error:", err);
    }
  }
  Timeline.prototype.schedule = Timeline.prototype.Schedule;
  Timeline.prototype.play = Timeline.prototype.Play;
  Timeline.prototype.pause = Timeline.prototype.Pause;
  Timeline.prototype.seek = Timeline.prototype.Seek;
  Timeline.prototype.restart = Timeline.prototype.Restart;
  Timeline.prototype.displayTimeline = Timeline.prototype.DisplayTimeline;
  Timeline.prototype.destroy = Timeline.prototype.Destroy;
  Timeline["new"] = function(settings) {
    return new Timeline(settings);
  };

  // src/public/animation/Color3.js
  var Color3 = {
    fromRGB: function(r, g, b) {
      return "rgb(" + r + ", " + g + ", " + b + ")";
    },
    new: function(r, g, b) {
      return "rgb(" + r * 255 + ", " + g * 255 + ", " + b * 255 + ")";
    },
    fromHex: function(hex) {
      return hex.charAt(0) === "#" ? hex : "#" + hex;
    }
  };

  // src/public/animation/Vector3.js
  function Vector3(x, y, z) {
    if (!(this instanceof Vector3)) return new Vector3(x, y, z);
    this.X = x === void 0 ? 0 : Number(x);
    this.Y = y === void 0 ? 0 : Number(y);
    this.Z = z === void 0 ? 0 : Number(z);
    Object.freeze(this);
  }
  Vector3["new"] = function(x, y, z) {
    return new Vector3(x, y, z);
  };
  Vector3.prototype.Add = function(other) {
    other = toVector3(other);
    return new Vector3(this.X + other.X, this.Y + other.Y, this.Z + other.Z);
  };
  Vector3.prototype.Sub = function(other) {
    other = toVector3(other);
    return new Vector3(this.X - other.X, this.Y - other.Y, this.Z - other.Z);
  };
  Vector3.prototype.Mul = function(n) {
    if (typeof n === "number") return new Vector3(this.X * n, this.Y * n, this.Z * n);
    n = toVector3(n);
    return new Vector3(this.X * n.X, this.Y * n.Y, this.Z * n.Z);
  };
  Vector3.prototype.Lerp = function(other, alpha) {
    other = toVector3(other);
    return new Vector3(
      this.X + (other.X - this.X) * alpha,
      this.Y + (other.Y - this.Y) * alpha,
      this.Z + (other.Z - this.Z) * alpha
    );
  };
  Object.defineProperty(Vector3.prototype, "Magnitude", {
    get: function() {
      return Math.sqrt(this.X * this.X + this.Y * this.Y + this.Z * this.Z);
    }
  });
  Vector3.prototype.toString = function() {
    return this.X + ", " + this.Y + ", " + this.Z;
  };
  Vector3.prototype.add = Vector3.prototype.Add;
  Vector3.prototype.sub = Vector3.prototype.Sub;
  Vector3.prototype.mul = Vector3.prototype.Mul;
  Vector3.prototype.lerp = Vector3.prototype.Lerp;
  Vector3.zero = new Vector3(0, 0, 0);
  Vector3.one = new Vector3(1, 1, 1);
  function toVector3(value, what) {
    if (value instanceof Vector3) return value;
    if (typeof value === "number") return new Vector3(value, value, value);
    if (Array.isArray(value) && value.length === 3) return new Vector3(value[0], value[1], value[2]);
    if (value && typeof value === "object") {
      var x = value.X !== void 0 ? value.X : value.x;
      var y = value.Y !== void 0 ? value.Y : value.y;
      var z = value.Z !== void 0 ? value.Z : value.z;
      if (x !== void 0 || y !== void 0 || z !== void 0) return new Vector3(x || 0, y || 0, z || 0);
    }
    throw oops(
      (what ? what + " should be" : "Expected") + " a Vector3, like Vector3.new(0, 1, 0). You gave: " + value
    );
  }

  // src/public/animation/ScrollableFrame.js
  function ScrollableFrame(src, keyframeEvents, keyframeTriggers, options) {
    if (!(this instanceof ScrollableFrame)) {
      return new ScrollableFrame(src, keyframeEvents, keyframeTriggers, options);
    }
    if (typeof src !== "string" || !src) {
      throw oops('ScrollableFrame needs the path to a video, like "videos/intro.mp4".');
    }
    keyframeEvents = keyframeEvents || [];
    keyframeTriggers = keyframeTriggers || [];
    if (!Array.isArray(keyframeEvents) || !Array.isArray(keyframeTriggers)) {
      throw oops("keyframeEvents and keyframeTriggers should both be lists, like [flyIn, fadeOut] and [5, 40].");
    }
    if (keyframeEvents.length !== keyframeTriggers.length) {
      throw oops(
        "You gave " + keyframeEvents.length + " keyframe events but " + keyframeTriggers.length + " keyframe triggers. Each event needs one frame number to go with it."
      );
    }
    this._triggers = keyframeTriggers.map(function(frame, i) {
      if (typeof keyframeEvents[i] !== "function") {
        throw oops("Keyframe event number " + (i + 1) + " should be a function.");
      }
      if (typeof frame !== "number" || !(frame >= 0)) {
        throw oops("Keyframe trigger number " + (i + 1) + " should be a frame number, 0 or more. You gave: " + frame);
      }
      return { frame: Math.floor(frame), fn: keyframeEvents[i] };
    });
    this._triggers.sort(function(a, b) {
      return a.frame - b.frame;
    });
    options = options || {};
    var parent = options.Parent || document.body;
    if (typeof parent === "string") {
      var found = document.querySelector(parent);
      if (!found) throw oops(`Couldn't find anything on the page matching "` + parent + '" to put the ScrollableFrame in.');
      parent = found;
    }
    this.FrameRate = options.FrameRate || 30;
    this.ScrollLength = options.ScrollLength || 3;
    this.Smoothness = options.Smoothness === void 0 ? 0.15 : Math.min(1, Math.max(0.01, options.Smoothness));
    this.StickToLastFrame = !!(options.StickToLastFrame || options.stickToLastFrame);
    this.StuckFrame = !!(options.StuckFrame || options.stuckFrame);
    this.Frame = 0;
    this.Progress = 0;
    this.FrameChanged = new Signal();
    var box = document.createElement("div");
    box.className = "webtween-scrollable-frame";
    box.style.position = "relative";
    box.style.height = this.ScrollLength * 100 + "vh";
    var stage = document.createElement("div");
    stage.style.cssText = "position: sticky; top: 0; height: 100vh; overflow: hidden;";
    if (this.StuckFrame) {
      box.style.height = "0";
      stage.style.cssText = "position: fixed; inset: 0; z-index: -1; overflow: hidden;";
    }
    var video = document.createElement("video");
    video.src = src;
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.style.cssText = "width: 100%; height: 100%; object-fit: cover; display: block;";
    stage.appendChild(video);
    box.appendChild(stage);
    parent.appendChild(box);
    this.Instance = box;
    this.Stage = stage;
    this.Video = video;
    this._skipped = false;
    if (options.SkipButton !== false) {
      addStyles("ScrollableFrame", SKIP_CSS);
      var skip = document.createElement("button");
      skip.type = "button";
      skip.className = "webtween-skip";
      skip.textContent = options.SkipText || "Skip the animation";
      skip.addEventListener("click", this.Skip.bind(this));
      stage.appendChild(skip);
      this.SkipButton = skip;
    }
    this._stuck = false;
    if (this.StickToLastFrame && !this.StuckFrame) {
      this._backdrop = document.createElement("div");
      this._backdrop.className = "webtween-scrollable-frame-backdrop";
      this._backdrop.style.cssText = "position: fixed; inset: 0; z-index: -1; pointer-events: none;";
      document.body.appendChild(this._backdrop);
    }
    var self = this;
    this._ready = false;
    this._shownTime = 0;
    this._lastFrame = -1;
    video.addEventListener("loadedmetadata", function() {
      self._ready = true;
      var lastFrame = Math.floor(video.duration * self.FrameRate);
      self._triggers.forEach(function(t) {
        if (t.frame > lastFrame) {
          console.warn("WebTween: keyframe trigger " + t.frame + " is past the end of the video (about " + lastFrame + " frames).");
        }
      });
      var attempt = video.play();
      if (attempt && attempt.then) {
        attempt.then(function() {
          video.pause();
        }).catch(function() {
        });
      }
    });
    video.addEventListener("error", function() {
      console.error(`WebTween: couldn't load the video "` + src + '". Check that the path is right.');
    });
    this._tick = this._tick.bind(this);
    this._frameRequest = requestAnimationFrame(this._tick);
  }
  ScrollableFrame.prototype._tick = function() {
    this._frameRequest = requestAnimationFrame(this._tick);
    var video = this.Video;
    if (!this._ready || !video.duration) return;
    var distance = this.Instance.offsetHeight - window.innerHeight;
    var scrolled = -this.Instance.getBoundingClientRect().top;
    if (this.StuckFrame) {
      distance = document.documentElement.scrollHeight - window.innerHeight;
      scrolled = window.scrollY;
    }
    this.Progress = distance > 0 ? Math.min(1, Math.max(0, scrolled / distance)) : 0;
    if (this._backdrop) this._setStuck(distance > 0 && scrolled >= distance);
    if (this._skipped && this.Progress === 0) this._skipped = false;
    if (this._skipped) this.Progress = 1;
    if (this.SkipButton) this.SkipButton.classList.toggle("webtween-skip-done", this.Progress >= 0.999);
    var targetTime = this.Progress * video.duration;
    this._shownTime += (targetTime - this._shownTime) * this.Smoothness;
    if (Math.abs(targetTime - this._shownTime) < 1e-3) this._shownTime = targetTime;
    if (!video.seeking && Math.abs(video.currentTime - this._shownTime) > 0.5 / this.FrameRate) {
      video.currentTime = this._shownTime;
    }
    var frame = Math.floor(this._shownTime * this.FrameRate + 1e-6);
    if (frame !== this._lastFrame) {
      this._runTriggers(this._lastFrame, frame);
      this._lastFrame = frame;
      this.Frame = frame;
      this.FrameChanged._fire(frame);
    }
  };
  ScrollableFrame.prototype._runTriggers = function(from, to) {
    var passed;
    if (to > from) {
      passed = this._triggers.filter(function(t) {
        return t.frame > from && t.frame <= to;
      });
      passed.forEach(function(t) {
        safeCall2(t.fn, "Forward");
      });
    } else {
      passed = this._triggers.filter(function(t) {
        return t.frame <= from && t.frame > to;
      });
      passed.reverse().forEach(function(t) {
        safeCall2(t.fn, "Backward");
      });
    }
  };
  ScrollableFrame.prototype._setStuck = function(stuck) {
    if (stuck === this._stuck) return;
    this._stuck = stuck;
    if (stuck) this._backdrop.appendChild(this.Video);
    else this.Stage.insertBefore(this.Video, this.Stage.firstChild);
  };
  function safeCall2(fn, direction) {
    try {
      fn(direction);
    } catch (err) {
      console.error("WebTween: a keyframe event had an error:", err);
    }
  }
  ScrollableFrame.prototype.Skip = function() {
    if (this.StuckFrame) {
      this._skipped = true;
    } else {
      var after = window.scrollY + this.Instance.getBoundingClientRect().bottom;
      window.scrollTo({ top: after, behavior: "instant" });
    }
    if (this.Video.duration) this._shownTime = this.Video.duration;
  };
  ScrollableFrame.prototype.Destroy = function() {
    cancelAnimationFrame(this._frameRequest);
    this._tick = function() {
    };
    this.Instance.remove();
    if (this._backdrop) this._backdrop.remove();
  };
  ScrollableFrame.prototype.destroy = ScrollableFrame.prototype.Destroy;
  ScrollableFrame.prototype.skip = ScrollableFrame.prototype.Skip;
  var SKIP_CSS = [
    ".webtween-skip {",
    "  position: absolute; left: 50%; bottom: 24px; z-index: 2; /* above anything else you put on the video */",
    "  transform: translateX(-50%);",
    "  min-height: 44px; padding: 0 18px; border: 0; border-radius: 0;",
    "  background: rgba(0, 0, 0, 0.55); color: #fff;",
    "  font: 500 14px/1 system-ui, sans-serif; cursor: pointer;",
    "  transition: opacity 0.4s, visibility 0.4s, background-color 0.2s;",
    "}",
    ".webtween-skip:hover { background: rgba(0, 0, 0, 0.8); }",
    ".webtween-skip:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }",
    ".webtween-skip.webtween-skip-done { opacity: 0; visibility: hidden; pointer-events: none; }"
  ].join("\n");
  ScrollableFrame["new"] = function(a, b, c, d) {
    return new ScrollableFrame(a, b, c, d);
  };

  // src/hidden/targets.js
  function findAll(things, what) {
    var list;
    if (typeof things === "string") list = Array.prototype.slice.call(document.querySelectorAll(things));
    else if (things && typeof things.length === "number") list = Array.prototype.slice.call(things);
    else if (things) list = [things];
    else list = [];
    list = list.map(function(thing) {
      return thing && thing.Instance instanceof Element ? thing.Instance : thing;
    });
    list.forEach(function(el) {
      if (!(el instanceof Element)) throw oops(what + ' needs page elements, a selector like ".card", or Cards.');
    });
    return list;
  }
  function wantsLessMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  function findOne(thing, what) {
    var list = findAll(thing, what);
    if (!list.length) throw oops(`Couldn't find anything on the page matching "` + thing + '" for the ' + what + ".");
    return list[0];
  }
  function whenVisible(el, fn, threshold) {
    if (!window.IntersectionObserver) {
      fn();
      return function() {
      };
    }
    var watcher = new IntersectionObserver(function(entries) {
      if (!entries.some(function(e) {
        return e.isIntersecting;
      })) return;
      watcher.disconnect();
      fn();
    }, { threshold: threshold === void 0 ? 0.2 : threshold });
    watcher.observe(el);
    return function() {
      watcher.disconnect();
    };
  }
  function sameWord(value, fallback) {
    return String(value === void 0 ? fallback : value).toLowerCase();
  }

  // src/public/animation/Reveal.js
  function Reveal(things, settings) {
    if (!(this instanceof Reveal)) return new Reveal(things, settings);
    settings = settings || {};
    this.Distance = pick(settings.Distance, 28);
    this.Time = pick(settings.Time, 0.9);
    this.EasingStyle = pickName(pick(settings.EasingStyle, "Quint"), EasingStyle, "easing style");
    this.Stagger = pick(settings.Stagger, 0.08);
    this.Threshold = pick(settings.Threshold, 0.15);
    this.Elements = findAll(things, "Reveal");
    if (wantsLessMotion() || !window.IntersectionObserver) return;
    var self = this;
    this.Elements.forEach(function(el) {
      TweenService.Create(el, new TweenInfo(0), { Y: self.Distance, Transparency: 1 }).Play();
    });
    this._watcher = new IntersectionObserver(function(entries) {
      var arriving = entries.filter(function(entry) {
        return entry.isIntersecting;
      });
      arriving.forEach(function(entry, i) {
        self._watcher.unobserve(entry.target);
        self._show(entry.target, i * self.Stagger);
      });
    }, { threshold: this.Threshold });
    this.Elements.forEach(function(el) {
      self._watcher.observe(el);
    });
  }
  function pick(value, fallback) {
    return value === void 0 ? fallback : value;
  }
  Reveal.prototype._show = function(el, delay) {
    var info = new TweenInfo(this.Time, this.EasingStyle, "Out", 0, false, delay);
    TweenService.Create(el, info, { Y: 0, Transparency: 0 }).Play();
  };
  Reveal.prototype.ShowAll = function() {
    var self = this;
    if (this._watcher) this._watcher.disconnect();
    this.Elements.forEach(function(el, i) {
      self._show(el, i * self.Stagger);
    });
  };
  Reveal.prototype.Destroy = function() {
    if (this._watcher) this._watcher.disconnect();
  };
  Reveal.prototype.showAll = Reveal.prototype.ShowAll;
  Reveal.prototype.destroy = Reveal.prototype.Destroy;
  Reveal["new"] = function(things, settings) {
    return new Reveal(things, settings);
  };

  // src/public/animation/Parallax.js
  function Parallax(things, settings) {
    if (!(this instanceof Parallax)) return new Parallax(things, settings);
    settings = settings || {};
    this.Speed = settings.Speed === void 0 ? 0.1 : settings.Speed;
    this.Elements = findAll(things, "Parallax");
    this._offsets = this.Elements.map(function() {
      return 0;
    });
    if (wantsLessMotion()) return;
    this._update = this._update.bind(this);
    this._onScroll = function() {
      if (!this._waiting) {
        this._waiting = true;
        requestAnimationFrame(this._update);
      }
    }.bind(this);
    window.addEventListener("scroll", this._onScroll, { passive: true });
    window.addEventListener("resize", this._onScroll);
    this._update();
  }
  Parallax.prototype._speedOf = function(i) {
    return Array.isArray(this.Speed) ? this.Speed[i] || 0 : this.Speed;
  };
  Parallax.prototype._update = function() {
    this._waiting = false;
    var middle = window.innerHeight / 2;
    var self = this;
    this.Elements.forEach(function(el, i) {
      var box = el.getBoundingClientRect();
      var centre = box.top - self._offsets[i] + box.height / 2;
      var offset = (middle - centre) * self._speedOf(i);
      self._offsets[i] = offset;
      el.style.transform = "translateY(" + round(offset) + "px)";
    });
  };
  Parallax.prototype.Destroy = function() {
    if (this._onScroll) {
      window.removeEventListener("scroll", this._onScroll);
      window.removeEventListener("resize", this._onScroll);
    }
    this._update = function() {
    };
    this.Elements.forEach(function(el) {
      el.style.transform = "";
    });
  };
  Parallax.prototype.destroy = Parallax.prototype.Destroy;
  Parallax["new"] = function(things, settings) {
    return new Parallax(things, settings);
  };

  // src/public/animation/TextReveal.js
  function TextReveal(things, settings) {
    if (!(this instanceof TextReveal)) return new TextReveal(things, settings);
    settings = settings || {};
    addStyles("TextReveal", TEXT_REVEAL_CSS);
    this.By = sameWord(settings.By, "Words") === "letters" ? "Letters" : "Words";
    this.Time = settings.Time === void 0 ? 0.8 : settings.Time;
    this.Stagger = settings.Stagger === void 0 ? this.By === "Letters" ? 0.025 : 0.06 : settings.Stagger;
    this.EasingStyle = pickName(settings.EasingStyle || "Quint", EasingStyle, "easing style");
    var when = sameWord(settings.When, "Visible");
    this.Elements = findAll(things, "TextReveal");
    this.Pieces = [];
    var self = this;
    this.Elements.forEach(function(el) {
      var pieces = split(el, self.By);
      el._webtweenPieces = pieces;
      self.Pieces = self.Pieces.concat(pieces);
    });
    if (wantsLessMotion()) return;
    this.Pieces.forEach(function(piece) {
      TweenService.Create(piece, new TweenInfo(0), { Y: "110%" }).Play();
    });
    this._stops = [];
    if (when === "now") this.Show();
    else if (when !== "never") {
      this.Elements.forEach(function(el) {
        self._stops.push(whenVisible(el, function() {
          self._showPieces(el._webtweenPieces);
        }));
      });
    }
  }
  function split(el, by) {
    if (el._webtweenPieces) return el._webtweenPieces;
    if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    var pieces = [];
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function(child) {
        if (child.nodeType === 1) {
          child.setAttribute("aria-hidden", "true");
          walk(child);
          return;
        }
        if (child.nodeType !== 3 || !child.textContent.trim()) return;
        var bits = child.textContent.split(/(\s+)/);
        var frag = document.createDocumentFragment();
        bits.forEach(function(bit) {
          if (!bit) return;
          if (/^\s+$/.test(bit)) return frag.appendChild(document.createTextNode(bit));
          var word = document.createElement("span");
          word.className = "webtween-word";
          word.setAttribute("aria-hidden", "true");
          (by === "Letters" ? Array.from(bit) : [bit]).forEach(function(text) {
            var mask = document.createElement("span");
            mask.className = "webtween-mask";
            var piece = document.createElement("span");
            piece.className = "webtween-piece";
            piece.textContent = text;
            mask.appendChild(piece);
            word.appendChild(mask);
            pieces.push(piece);
          });
          frag.appendChild(word);
        });
        node.replaceChild(frag, child);
      });
    })(el);
    return pieces;
  }
  TextReveal.prototype._showPieces = function(pieces) {
    var self = this;
    pieces.forEach(function(piece, i) {
      var info = new TweenInfo(self.Time, self.EasingStyle, "Out", 0, false, i * self.Stagger);
      TweenService.Create(piece, info, { Y: "0%" }).Play();
    });
  };
  TextReveal.prototype.Show = function() {
    if (this._stops) this._stops.forEach(function(stop) {
      stop();
    });
    this._showPieces(this.Pieces);
  };
  TextReveal.prototype.Destroy = function() {
    if (this._stops) this._stops.forEach(function(stop) {
      stop();
    });
  };
  TextReveal.prototype.show = TextReveal.prototype.Show;
  TextReveal.prototype.destroy = TextReveal.prototype.Destroy;
  TextReveal["new"] = function(things, settings) {
    return new TextReveal(things, settings);
  };
  var TEXT_REVEAL_CSS = [
    ".webtween-word { display: inline-block; white-space: nowrap; }",
    "/* a little room below, so letters like g and y aren't clipped */",
    ".webtween-mask { display: inline-block; overflow: hidden; padding-bottom: 0.12em; margin-bottom: -0.12em; vertical-align: top; }",
    ".webtween-piece { display: inline-block; }"
  ].join("\n");

  // src/public/animation/TextRotator.js
  function TextRotator(thing, words, settings) {
    if (!(this instanceof TextRotator)) return new TextRotator(thing, words, settings);
    if (!Array.isArray(words) || words.length < 2) {
      throw oops('TextRotator needs a list of at least two words, like ["designers", "developers"].');
    }
    settings = settings || {};
    addStyles("TextRotator", TEXT_ROTATOR_CSS);
    this.Words = words.map(String);
    this.Style = sameWord(settings.Style, "Slide") === "type" ? "Type" : "Slide";
    this.Every = settings.Every === void 0 ? 2.5 : settings.Every;
    this.EasingStyle = pickName(settings.EasingStyle || "Quint", EasingStyle, "easing style");
    this.Current = 0;
    var host = this.Instance = findOne(thing, "TextRotator");
    host.classList.add("webtween-rotator", "webtween-rotator-" + this.Style.toLowerCase());
    host.textContent = "";
    this._shown = document.createElement("span");
    this._shown.className = "webtween-rotator-word";
    this._shown.setAttribute("aria-hidden", "true");
    this._shown.textContent = this.Words[0];
    var spoken = document.createElement("span");
    spoken.className = "webtween-visually-hidden";
    spoken.textContent = this.Words.join(", ");
    host.append(this._shown, spoken);
    if (wantsLessMotion()) return;
    this._timer = setInterval(this._onTimer.bind(this), this.Every * 1e3);
  }
  TextRotator.prototype._onTimer = function() {
    if (!document.hidden && !this._busy) this.Next();
  };
  TextRotator.prototype.Next = function() {
    this.Current = (this.Current + 1) % this.Words.length;
    var word = this.Words[this.Current];
    if (this.Style === "Type") this._type(word);
    else this._slide(word);
  };
  TextRotator.prototype._slide = function(word) {
    var shown = this._shown, self = this;
    this._busy = true;
    var out = TweenService.Create(shown, new TweenInfo(0.35, this.EasingStyle, "In"), { Y: "-100%", Transparency: 1 });
    out.Completed.Connect(function() {
      shown.textContent = word;
      TweenService.Create(shown, new TweenInfo(0), { Y: "100%", Transparency: 1 }).Play();
      var back = TweenService.Create(shown, new TweenInfo(0.5, self.EasingStyle, "Out"), { Y: "0%", Transparency: 0 });
      back.Completed.Connect(function() {
        self._busy = false;
      });
      back.Play();
    });
    out.Play();
  };
  TextRotator.prototype._type = function(word) {
    var shown = this._shown, self = this;
    this._busy = true;
    var deleting = setInterval(function() {
      if (shown.textContent.length) return shown.textContent = shown.textContent.slice(0, -1);
      clearInterval(deleting);
      var i = 0;
      var typing = setInterval(function() {
        shown.textContent = word.slice(0, ++i);
        if (i >= word.length) {
          clearInterval(typing);
          self._busy = false;
        }
      }, 70);
      self._typing = typing;
    }, 40);
    this._deleting = deleting;
  };
  TextRotator.prototype.Destroy = function() {
    clearInterval(this._timer);
    clearInterval(this._deleting);
    clearInterval(this._typing);
  };
  TextRotator.prototype.next = TextRotator.prototype.Next;
  TextRotator.prototype.destroy = TextRotator.prototype.Destroy;
  TextRotator["new"] = function(thing, words, settings) {
    return new TextRotator(thing, words, settings);
  };
  var TEXT_ROTATOR_CSS = [
    ".webtween-rotator { display: inline-block; vertical-align: bottom; }",
    ".webtween-rotator-slide { overflow: hidden; padding-bottom: 0.12em; margin-bottom: -0.12em; }",
    ".webtween-rotator-word { display: inline-block; }",
    '/* the blinking cursor for Style: "Type" */',
    ".webtween-rotator-type .webtween-rotator-word::after {",
    '  content: ""; display: inline-block; width: 0.06em; height: 0.9em; margin-left: 0.06em;',
    "  vertical-align: -0.08em; background: currentColor; animation: webtween-blink 1s steps(1) infinite;",
    "}",
    "@keyframes webtween-blink { 50% { opacity: 0; } }",
    "@media (prefers-reduced-motion: reduce) { .webtween-rotator-type .webtween-rotator-word::after { animation: none; } }",
    ".webtween-visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }"
  ].join("\n");

  // src/public/animation/CountUp.js
  function CountUp(things, settings) {
    if (!(this instanceof CountUp)) return new CountUp(things, settings);
    settings = settings || {};
    this.Time = settings.Time === void 0 ? 2 : settings.Time;
    this.EasingStyle = pickName(settings.EasingStyle || "Quart", EasingStyle, "easing style");
    this.From = settings.From === void 0 ? 0 : settings.From;
    this.Elements = findAll(things, "CountUp");
    if (wantsLessMotion()) return;
    var self = this;
    this._stops = this.Elements.map(function(el) {
      var number = readNumber(el.textContent);
      if (!number) return function() {
      };
      el.setAttribute("aria-label", el.textContent.trim());
      el.style.fontVariantNumeric = "tabular-nums";
      el.textContent = number.write(self.From);
      return whenVisible(el, function() {
        self._count(el, number);
      }, 0.5);
    });
  }
  function readNumber(text) {
    var match = /-?\d[\d,]*(\.\d+)?/.exec(text);
    if (!match) return null;
    var raw = match[0];
    var decimals = match[1] ? match[1].length - 1 : 0;
    var commas = raw.indexOf(",") >= 0;
    var before = text.slice(0, match.index), after = text.slice(match.index + raw.length);
    return {
      value: parseFloat(raw.replace(/,/g, "")),
      write: function(n) {
        var fixed = n.toFixed(decimals);
        if (commas) {
          var parts = fixed.split(".");
          parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
          fixed = parts.join(".");
        }
        return before + fixed + after;
      }
    };
  }
  CountUp.prototype._count = function(el, number) {
    var self = this, start = performance.now();
    (function frame(now) {
      var t = Math.min(1, (now - start) / 1e3 / self.Time);
      var eased = TweenService.GetValue(t, self.EasingStyle, "Out");
      el.textContent = number.write(self.From + (number.value - self.From) * eased);
      if (t < 1) requestAnimationFrame(frame);
    })(start);
  };
  CountUp.prototype.Destroy = function() {
    if (this._stops) this._stops.forEach(function(stop) {
      stop();
    });
  };
  CountUp.prototype.destroy = CountUp.prototype.Destroy;
  CountUp["new"] = function(things, settings) {
    return new CountUp(things, settings);
  };

  // src/public/elements/Card.js
  function Card(settings) {
    if (!(this instanceof Card)) return new Card(settings);
    settings = settings || {};
    addStyles("Card", CARD_CSS);
    this.Instance = document.createElement("div");
    this.Instance.className = "webtween-card";
    if (settings.Color) this.Instance.style.backgroundColor = settings.Color;
    if (settings.TextColor) this.Instance.style.color = settings.TextColor;
    if (settings.Image) {
      this.Image = document.createElement("img");
      this.Image.src = settings.Image;
      this.Image.alt = settings.Title || "";
      this.Instance.appendChild(this.Image);
    }
    if (settings.Title) {
      this.Title = document.createElement("h2");
      this.Title.textContent = settings.Title;
      this.Instance.appendChild(this.Title);
    }
    if (settings.Description) {
      this.Description = document.createElement("p");
      this.Description.textContent = settings.Description;
      this.Instance.appendChild(this.Description);
    }
    if (settings.Parent) findElement(settings.Parent, "Card").appendChild(this.Instance);
  }
  Card.prototype.Destroy = function() {
    this.Instance.remove();
  };
  Card.prototype.destroy = Card.prototype.Destroy;
  Card["new"] = function(settings) {
    return new Card(settings);
  };
  var CARD_CSS = [
    ".webtween-card {",
    "  width: 160px; height: 220px; box-sizing: border-box; padding: 12px;",
    "  border-radius: 16px; background: #444; color: white;",
    "  font: 14px system-ui, sans-serif; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);",
    "}",
    ".webtween-card img {",
    "  display: block; width: 100%; height: 100px; object-fit: cover;",
    "  border-radius: 10px; background: rgba(255, 255, 255, 0.2);",
    "}",
    ".webtween-card h2 { margin: 10px 0 4px; font-size: 20px; }",
    ".webtween-card p { margin: 0; opacity: 0.85; }"
  ].join("\n");

  // src/public/elements/ImageCard.js
  function ImageCard(settings) {
    if (!(this instanceof ImageCard)) return new ImageCard(settings);
    settings = settings || {};
    addStyles("ImageCard", IMAGE_CARD_CSS);
    this.Instance = document.createElement("div");
    this.Instance.className = "webtween-imagecard";
    this.AspectRatio = readAspectRatio(settings.AspectRatio === void 0 ? 1 : settings.AspectRatio);
    this.Instance.style.aspectRatio = String(this.AspectRatio);
    if (settings.Width !== void 0) {
      this.Instance.style.width = typeof settings.Width === "number" ? settings.Width + "px" : settings.Width;
    }
    this.Image = document.createElement("img");
    if (settings.Image) this.Image.src = settings.Image;
    this.Image.alt = settings.Title || "";
    this.Instance.appendChild(this.Image);
    if (settings.Title) {
      this.Title = document.createElement("span");
      this.Title.textContent = settings.Title;
      this.Instance.appendChild(this.Title);
    }
    if (settings.Parent) findElement(settings.Parent, "ImageCard").appendChild(this.Instance);
  }
  function readAspectRatio(value) {
    var ratio2 = value;
    if (typeof value === "string") {
      var parts = value.split(/[:\/]/);
      ratio2 = parts.length === 2 ? parseFloat(parts[0]) / parseFloat(parts[1]) : parseFloat(value);
    }
    if (typeof ratio2 !== "number" || !isFinite(ratio2) || ratio2 <= 0) {
      throw oops('"' + value + `" isn't an aspect ratio. Try something like 1, 1.5, "16:9" or "3/4".`);
    }
    return ratio2;
  }
  ImageCard.prototype.Destroy = function() {
    this.Instance.remove();
  };
  ImageCard.prototype.destroy = ImageCard.prototype.Destroy;
  ImageCard["new"] = function(settings) {
    return new ImageCard(settings);
  };
  var IMAGE_CARD_CSS = [
    ".webtween-imagecard {",
    "  position: relative; width: 240px; overflow: hidden;",
    "  border-radius: 16px; background: #444;",
    "  font: 14px system-ui, sans-serif; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);",
    "}",
    ".webtween-imagecard img {",
    "  display: block; width: 100%; height: 100%; object-fit: cover; /* crop, don't stretch */",
    "}",
    ".webtween-imagecard span {",
    "  position: absolute; left: 0; right: 0; bottom: 0; padding: 24px 12px 10px;",
    "  color: white; background: linear-gradient(transparent, rgba(0, 0, 0, 0.6));",
    "}"
  ].join("\n");

  // src/public/elements/Countdown.js
  function Countdown(when, settings) {
    if (!(this instanceof Countdown)) return new Countdown(when, settings);
    settings = settings || {};
    this.Target = when instanceof Date ? when : new Date(when);
    if (isNaN(this.Target)) {
      throw oops('Countdown needs a date it understands, like "2026-12-31T18:00:00+01:00". You gave: ' + when);
    }
    addStyles("Countdown", COUNTDOWN_CSS);
    this.Units = settings.Units || ["Days", "Hours", "Minutes", "Seconds"];
    this.Labels = settings.Labels || {};
    this.FinishedText = settings.FinishedText || "";
    this.Finished = new Signal();
    this.Instance = document.createElement("div");
    this.Instance.className = "webtween-countdown";
    this.Instance.setAttribute("role", "timer");
    var self = this;
    this._numbers = {};
    this.Units.forEach(function(unit) {
      if (!SECONDS_IN[unit]) throw oops('Countdown units can be "Days", "Hours", "Minutes" or "Seconds". You gave: ' + unit);
      var part = document.createElement("div");
      part.className = "webtween-countdown-part";
      var number = document.createElement("span");
      number.className = "webtween-countdown-number";
      var label = document.createElement("span");
      label.className = "webtween-countdown-label";
      label.textContent = self.Labels[unit] || unit;
      part.append(number, label);
      self.Instance.appendChild(part);
      self._numbers[unit] = number;
    });
    if (settings.Parent) findElement(settings.Parent, "Countdown").appendChild(this.Instance);
    this._calm = wantsLessMotion();
    this._update();
    this._timer = setInterval(this._update.bind(this), 250);
  }
  var SECONDS_IN = { Days: 86400, Hours: 3600, Minutes: 60, Seconds: 1 };
  Countdown.prototype._update = function() {
    var left = Math.max(0, Math.floor((this.Target - Date.now()) / 1e3));
    this.Remaining = left;
    var self = this;
    this.Units.forEach(function(unit) {
      var value = Math.floor(left / SECONDS_IN[unit]);
      left -= value * SECONDS_IN[unit];
      var text = value < 10 ? "0" + value : String(value);
      var number = self._numbers[unit];
      if (number.textContent === text) return;
      var first = number.textContent === "";
      number.textContent = text;
      if (!first && !self._calm) {
        TweenService.Create(number, new TweenInfo(0), { Y: "-40%", Transparency: 1 }).Play();
        TweenService.Create(number, new TweenInfo(0.45, "Quint", "Out"), { Y: "0%", Transparency: 0 }).Play();
      }
    });
    var minute = Math.floor(this.Remaining / 60);
    if (minute !== this._spokenMinute) {
      this._spokenMinute = minute;
      this.Instance.setAttribute("aria-label", describe(this.Remaining));
    }
    if (this.Remaining === 0) {
      clearInterval(this._timer);
      if (this.FinishedText) {
        this.Instance.textContent = this.FinishedText;
        this.Instance.classList.add("webtween-countdown-done");
      }
      this.Finished._fire();
    }
  };
  function describe(seconds2) {
    var days = Math.floor(seconds2 / 86400), hours = Math.floor(seconds2 % 86400 / 3600), minutes = Math.floor(seconds2 % 3600 / 60);
    return days + " days, " + hours + " hours and " + minutes + " minutes to go";
  }
  Countdown.prototype.Destroy = function() {
    clearInterval(this._timer);
    this.Instance.remove();
  };
  Countdown.prototype.destroy = Countdown.prototype.Destroy;
  Countdown["new"] = function(when, settings) {
    return new Countdown(when, settings);
  };
  var COUNTDOWN_CSS = [
    ".webtween-countdown { display: flex; gap: 1.5em; }",
    ".webtween-countdown-part { display: flex; flex-direction: column; align-items: flex-start; overflow: hidden; }",
    ".webtween-countdown-number { display: inline-block; font-size: 2.5em; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }",
    ".webtween-countdown-label { font-size: 0.85em; opacity: 0.75; }"
  ].join("\n");

  // src/hidden/zones.js
  function clockIn(date, timeZone) {
    var format;
    try {
      format = new Intl.DateTimeFormat("en-US", {
        timeZone,
        hourCycle: "h23",
        weekday: "short",
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
        second: "numeric"
      });
    } catch (err) {
      throw oops('"' + timeZone + `" isn't a time zone. Use one like "Europe/London" or "America/New_York".`);
    }
    var out = {};
    format.formatToParts(date).forEach(function(part) {
      out[part.type] = part.value;
    });
    return {
      weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(out.weekday),
      year: +out.year,
      month: +out.month,
      day: +out.day,
      hour: +out.hour % 24,
      minute: +out.minute,
      second: +out.second
    };
  }
  function momentFrom(text, timeZone) {
    if (text instanceof Date) return text;
    var hasZone = /(Z|[+-]\d\d:?\d\d)$/.test(String(text));
    var match = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d))?)?$/.exec(String(text));
    if (hasZone || !timeZone || !match) {
      var plain = new Date(text);
      if (isNaN(plain)) throw oops(`Couldn't read the date "` + text + '". Write it like "2026-06-12T09:00".');
      return plain;
    }
    var guess = Date.UTC(+match[1], +match[2] - 1, +match[3], +(match[4] || 0), +(match[5] || 0), +(match[6] || 0));
    for (var i = 0; i < 2; i++) {
      var c = clockIn(new Date(guess), timeZone);
      var shown = Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute, c.second);
      var wanted = Date.UTC(+match[1], +match[2] - 1, +match[3], +(match[4] || 0), +(match[5] || 0), +(match[6] || 0));
      guess += wanted - shown;
    }
    return new Date(guess);
  }

  // src/public/elements/OpeningHours.js
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  function OpeningHours(thing, settings) {
    if (!(this instanceof OpeningHours)) return new OpeningHours(thing, settings);
    settings = settings || {};
    if (!settings.Hours) throw oops('OpeningHours needs Hours, like { Monday: "12:00-22:00", Tuesday: "closed" }.');
    addStyles("OpeningHours", HOURS_CSS);
    this.TimeZone = settings.TimeZone;
    this.Clock = settings.Clock === 12 ? 12 : 24;
    this.ShowTable = !!settings.ShowTable;
    this.StartWeek = settings.StartWeek === "Sunday" ? 0 : 1;
    this.Hours = readHours(settings.Hours);
    this.Changed = new Signal();
    var box = this.Instance = findOne(thing, "OpeningHours");
    box.classList.add("webtween-hours");
    box.textContent = "";
    this._now = document.createElement("p");
    this._now.className = "webtween-hours-now";
    box.appendChild(this._now);
    if (this.ShowTable) {
      this._table = document.createElement("dl");
      this._table.className = "webtween-hours-table";
      box.appendChild(this._table);
    }
    this._update();
    this._timer = setInterval(this._update.bind(this), 3e4);
  }
  function readHours(hours) {
    var week = [[], [], [], [], [], [], []];
    var written = ["", "", "", "", "", "", ""];
    Object.keys(hours).forEach(function(name) {
      var day = DAYS.findIndex(function(d) {
        return d.slice(0, 3).toLowerCase() === name.slice(0, 3).toLowerCase();
      });
      if (day < 0) throw oops('"' + name + `" isn't a day. Use Monday, Tuesday... (or Mon, Tue...).`);
      var text = String(hours[name] || "").trim();
      written[day] = text;
      if (!text || /^closed$/i.test(text)) return;
      text.split(",").forEach(function(range) {
        var m = /^\s*(\d{1,2})(?::(\d\d))?\s*[-–]\s*(\d{1,2})(?::(\d\d))?\s*$/.exec(range);
        if (!m) throw oops(`Couldn't read the hours "` + range.trim() + '" for ' + DAYS[day] + '. Write them like "12:00-22:00".');
        var from = +m[1] * 60 + +(m[2] || 0);
        var to = +m[3] * 60 + +(m[4] || 0);
        if (to <= from) to += 1440;
        week[day].push({ from, to });
      });
    });
    return { week, written };
  }
  OpeningHours.prototype._status = function(day, minute) {
    var week = this.Hours.week;
    var yesterday = (day + 6) % 7;
    var open = null;
    week[day].forEach(function(r) {
      if (minute >= r.from && minute < r.to) open = { closesDay: r.to >= 1440 ? (day + 1) % 7 : day, closesAt: r.to % 1440 };
    });
    week[yesterday].forEach(function(r) {
      if (r.to > 1440 && minute < r.to - 1440) open = { closesDay: day, closesAt: r.to - 1440 };
    });
    if (open) return open;
    for (var ahead = 0; ahead < 8; ahead++) {
      var d = (day + ahead) % 7;
      var next = week[d].filter(function(r) {
        return ahead > 0 || r.from > minute;
      })[0];
      if (next) return { opensDay: d, opensAt: next.from, ahead };
    }
    return { never: true };
  };
  OpeningHours.prototype._time = function(minutes) {
    var h = Math.floor(minutes / 60) % 24, m = minutes % 60;
    if (this.Clock === 24) return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
    var suffix = h < 12 ? " am" : " pm";
    h = h % 12 || 12;
    return h + (m ? ":" + (m < 10 ? "0" : "") + m : "") + suffix;
  };
  OpeningHours.prototype._update = function() {
    var clock = clockIn(/* @__PURE__ */ new Date(), this.TimeZone);
    var minute = clock.hour * 60 + clock.minute;
    var s = this._status(clock.weekday, minute);
    var isOpen = s.closesAt !== void 0;
    var text;
    if (isOpen) {
      var minutesLeft = (s.closesAt - minute + 1440) % 1440;
      text = (minutesLeft <= 60 ? "Closing soon" : "Open now") + " \xB7 closes at " + this._time(s.closesAt);
    } else if (s.never) {
      text = "Closed";
    } else {
      var when = s.ahead === 0 ? "" : s.ahead === 1 ? "tomorrow " : DAYS[s.opensDay] + " ";
      text = "Closed \xB7 opens " + when + "at " + this._time(s.opensAt);
    }
    this._now.textContent = text;
    this._now.setAttribute("data-open", isOpen);
    this.IsOpen = isOpen;
    if (this._wasOpen !== void 0 && this._wasOpen !== isOpen) this.Changed._fire(isOpen);
    this._wasOpen = isOpen;
    if (this._table && this._today !== clock.weekday) this._drawTable(clock.weekday);
  };
  OpeningHours.prototype._drawTable = function(today) {
    this._today = today;
    var table = this._table, self = this;
    table.textContent = "";
    for (var i = 0; i < 7; i++) {
      var day = (i + this.StartWeek) % 7;
      var row = document.createElement("div");
      if (day === today) {
        row.className = "webtween-hours-today";
        row.setAttribute("aria-current", "date");
      }
      var name = document.createElement("dt");
      name.textContent = DAYS[day];
      var hours = document.createElement("dd");
      var ranges = this.Hours.week[day];
      if (!ranges.length) hours.textContent = "Closed";
      ranges.forEach(function(r, n) {
        var range = document.createElement("span");
        range.textContent = self._time(r.from) + "\u2013" + self._time(r.to % 1440) + (n < ranges.length - 1 ? "," : "");
        hours.appendChild(range);
      });
      row.append(name, hours);
      table.appendChild(row);
    }
  };
  OpeningHours.prototype.Destroy = function() {
    clearInterval(this._timer);
  };
  OpeningHours.prototype.destroy = OpeningHours.prototype.Destroy;
  OpeningHours["new"] = function(thing, settings) {
    return new OpeningHours(thing, settings);
  };
  var HOURS_CSS = [
    ".webtween-hours-now { display: flex; align-items: center; gap: 0.5em; margin: 0; font-weight: 600; }",
    '.webtween-hours-now::before { content: ""; width: 0.6em; height: 0.6em; border-radius: 50%; background: #c0392b; flex: none; }',
    '.webtween-hours-now[data-open="true"]::before { background: #2e9e5b; }',
    ".webtween-hours-table { margin: 1em 0 0; }",
    ".webtween-hours-table > div { display: flex; justify-content: space-between; gap: 2em; padding: 0.25em 0; }",
    ".webtween-hours-table dd { margin: 0; display: flex; flex-wrap: wrap; justify-content: flex-end; column-gap: 0.4em; text-align: right; }",
    ".webtween-hours-table dd span { white-space: nowrap; }",
    ".webtween-hours-today { font-weight: 700; }"
  ].join("\n");

  // src/public/elements/AddToCalendar.js
  function AddToCalendar(thing, settings) {
    if (!(this instanceof AddToCalendar)) return new AddToCalendar(thing, settings);
    settings = settings || {};
    if (!settings.Title || !settings.Start) throw oops("AddToCalendar needs at least a Title and a Start.");
    addStyles("AddToCalendar", CALENDAR_CSS);
    this.Title = settings.Title;
    this.Start = momentFrom(settings.Start, settings.TimeZone);
    this.End = settings.End ? momentFrom(settings.End, settings.TimeZone) : new Date(this.Start.getTime() + 36e5);
    this.Location = settings.Location || "";
    this.Description = settings.Description || "";
    if (this.End <= this.Start) throw oops("AddToCalendar's End needs to be after its Start.");
    var box = this.Instance = findOne(thing, "AddToCalendar");
    box.classList.add("webtween-calendar");
    box.textContent = "";
    var button2 = this.Button = document.createElement("button");
    button2.type = "button";
    button2.className = "webtween-calendar-button";
    button2.textContent = settings.Text || "Add to calendar";
    button2.setAttribute("aria-haspopup", "true");
    button2.setAttribute("aria-expanded", "false");
    var menu = this._menu = document.createElement("div");
    menu.className = "webtween-calendar-menu";
    menu.setAttribute("role", "menu");
    menu.hidden = true;
    var self = this;
    [
      ["Google Calendar", this.GoogleLink()],
      ["Outlook", this.OutlookLink()],
      ["Apple / other (.ics)", null]
    ].forEach(function(choice) {
      var link = document.createElement("a");
      link.setAttribute("role", "menuitem");
      link.textContent = choice[0];
      if (choice[1]) {
        link.href = choice[1];
        link.target = "_blank";
        link.rel = "noopener";
      } else {
        link.href = "#";
        link.addEventListener("click", function(e) {
          e.preventDefault();
          self.Download();
        });
      }
      link.addEventListener("click", function() {
        self.Close();
      });
      menu.appendChild(link);
    });
    box.append(button2, menu);
    button2.addEventListener("click", function() {
      if (menu.hidden) self.Open();
      else self.Close();
    });
    this._onOutside = function(e) {
      if (!box.contains(e.target)) self.Close();
    };
    this._onKey = function(e) {
      if (e.key === "Escape") {
        self.Close();
        button2.focus();
      }
      var items = Array.prototype.slice.call(menu.children);
      var i = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length].focus();
      }
    };
  }
  function stamp(date) {
    return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  }
  AddToCalendar.prototype.GoogleLink = function() {
    return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(this.Title) + "&dates=" + stamp(this.Start) + "/" + stamp(this.End) + "&details=" + encodeURIComponent(this.Description) + "&location=" + encodeURIComponent(this.Location);
  };
  AddToCalendar.prototype.OutlookLink = function() {
    return "https://outlook.live.com/calendar/0/action/compose?rru=addevent&subject=" + encodeURIComponent(this.Title) + "&startdt=" + encodeURIComponent(this.Start.toISOString()) + "&enddt=" + encodeURIComponent(this.End.toISOString()) + "&body=" + encodeURIComponent(this.Description) + "&location=" + encodeURIComponent(this.Location);
  };
  AddToCalendar.prototype.Download = function() {
    function clean(text) {
      return String(text).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
    }
    var file = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//WebTween//AddToCalendar//EN",
      "BEGIN:VEVENT",
      "UID:" + stamp(this.Start) + "-" + Math.random().toString(36).slice(2) + "@webtween",
      "DTSTAMP:" + stamp(/* @__PURE__ */ new Date()),
      "DTSTART:" + stamp(this.Start),
      "DTEND:" + stamp(this.End),
      "SUMMARY:" + clean(this.Title),
      "DESCRIPTION:" + clean(this.Description),
      "LOCATION:" + clean(this.Location),
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");
    var link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
    link.download = this.Title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").toLowerCase() + ".ics";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function() {
      URL.revokeObjectURL(link.href);
    }, 1e3);
  };
  AddToCalendar.prototype.Open = function() {
    var menu = this._menu;
    menu.hidden = false;
    this.Button.setAttribute("aria-expanded", "true");
    if (!wantsLessMotion()) {
      TweenService.Create(menu, new TweenInfo(0), { Y: -6, Transparency: 1 }).Play();
      TweenService.Create(menu, new TweenInfo(0.25, "Quint", "Out"), { Y: 0, Transparency: 0 }).Play();
    }
    menu.firstChild.focus();
    document.addEventListener("pointerdown", this._onOutside);
    this.Instance.addEventListener("keydown", this._onKey);
  };
  AddToCalendar.prototype.Close = function() {
    this._menu.hidden = true;
    this.Button.setAttribute("aria-expanded", "false");
    document.removeEventListener("pointerdown", this._onOutside);
    this.Instance.removeEventListener("keydown", this._onKey);
  };
  AddToCalendar.prototype.Destroy = function() {
    this.Close();
    this.Instance.textContent = "";
  };
  AddToCalendar.prototype.open = AddToCalendar.prototype.Open;
  AddToCalendar.prototype.close = AddToCalendar.prototype.Close;
  AddToCalendar.prototype.download = AddToCalendar.prototype.Download;
  AddToCalendar.prototype.destroy = AddToCalendar.prototype.Destroy;
  AddToCalendar["new"] = function(thing, settings) {
    return new AddToCalendar(thing, settings);
  };
  var CALENDAR_CSS = [
    ".webtween-calendar { position: relative; display: inline-block; }",
    ".webtween-calendar-button { min-height: 44px; padding: 0 1.2em; border: 0; background: #161616; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }",
    ".webtween-calendar-menu {",
    "  position: absolute; left: 0; top: calc(100% + 6px); z-index: 10; min-width: 220px; padding: 6px;",
    "  display: flex; flex-direction: column; background: #fff; color: #161616;",
    "  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.18); /* it floats over the page */",
    "}",
    ".webtween-calendar-menu[hidden] { display: none; }",
    ".webtween-calendar-menu a { padding: 10px 12px; color: inherit; text-decoration: none; }",
    ".webtween-calendar-menu a:hover, .webtween-calendar-menu a:focus-visible { background: #f0efea; outline: none; }"
  ].join("\n");

  // src/public/buildReferences/Carousel.js
  function Carousel(cards, settings) {
    if (!(this instanceof Carousel)) return new Carousel(cards, settings);
    if (!Array.isArray(cards) || cards.length === 0) {
      throw oops('Carousel needs a list of cards, like [cat, dog] or [{ Title: "Cat" }].');
    }
    settings = settings || {};
    addStyles("Card", CARD_CSS);
    addStyles("Carousel", CAROUSEL_CSS);
    this.Radius = pick2(settings.Radius, 250);
    this.EasingStyle = pickName(pick2(settings.EasingStyle, "Back"), EasingStyle, "easing style");
    this.Duration = pick2(settings.Duration, 1);
    this.AutoSpinEvery = pick2(settings.AutoSpinEvery, 3);
    this.PauseAfterScroll = pick2(settings.PauseAfterScroll, 4);
    this.ScrollSensitivity = pick2(settings.ScrollSensitivity, 60);
    this.Instance = document.createElement("div");
    this.Instance.className = "webtween-carousel";
    this.Cards = cards.map(function(card) {
      return card instanceof Card || card instanceof ImageCard ? card : new Card(card);
    });
    var ring = this.Instance;
    this.Cards.forEach(function(card) {
      ring.appendChild(card.Instance);
    });
    findElement(settings.Parent || document.body, "Carousel").appendChild(ring);
    this._spin = 0;
    this._from = 0;
    this._to = 0;
    this._startTime = 0;
    this._lastSpinTime = performance.now();
    this._lastScrollTime = -Infinity;
    this._wheelBuildUp = 0;
    this._onWheel = this._onWheel.bind(this);
    ring.addEventListener("wheel", this._onWheel, { passive: false });
    this._everyFrame = this._everyFrame.bind(this);
    this._frameRequest = requestAnimationFrame(this._everyFrame);
  }
  function pick2(value, fallback) {
    return value === void 0 ? fallback : value;
  }
  Carousel.prototype._step = function() {
    return 360 / this.Cards.length;
  };
  Carousel.prototype._spinTo = function(target) {
    this._from = this._spin;
    this._to = target;
    this._startTime = this._lastSpinTime = performance.now();
  };
  Carousel.prototype.Next = function() {
    this._spinTo(this._to - this._step());
  };
  Carousel.prototype.Previous = function() {
    this._spinTo(this._to + this._step());
  };
  Carousel.prototype._everyFrame = function(now) {
    this._frameRequest = requestAnimationFrame(this._everyFrame);
    var quietFor = (now - this._lastScrollTime) / 1e3;
    var sinceSpin = (now - this._lastSpinTime) / 1e3;
    if (this.AutoSpinEvery > 0 && quietFor >= this.PauseAfterScroll && sinceSpin >= this.AutoSpinEvery) {
      this.Next();
    }
    var alpha = this.Duration > 0 ? Math.min(1, (now - this._startTime) / 1e3 / this.Duration) : 1;
    var eased = TweenService.GetValue(alpha, this.EasingStyle, "Out");
    this._spin = this._from + (this._to - this._from) * eased;
    var step = this._step(), spin2 = this._spin, radius = this.Radius;
    this.Cards.forEach(function(card, i) {
      card.Instance.style.transform = "translate(-50%, -50%) rotateY(" + round(spin2 + i * step) + "deg) translateZ(" + radius + "px)";
    });
  };
  Carousel.prototype._onWheel = function(e) {
    e.preventDefault();
    this._wheelBuildUp += e.deltaY;
    if (Math.abs(this._wheelBuildUp) < this.ScrollSensitivity) return;
    var down = this._wheelBuildUp > 0;
    this._wheelBuildUp = 0;
    this._lastScrollTime = performance.now();
    if (down) this.Next();
    else this.Previous();
  };
  Carousel.prototype.Destroy = function() {
    cancelAnimationFrame(this._frameRequest);
    this._everyFrame = function() {
    };
    this.Instance.removeEventListener("wheel", this._onWheel);
    this.Instance.remove();
  };
  Carousel.prototype.destroy = Carousel.prototype.Destroy;
  Carousel.prototype.next = Carousel.prototype.Next;
  Carousel.prototype.previous = Carousel.prototype.Previous;
  Carousel["new"] = function(cards, settings) {
    return new Carousel(cards, settings);
  };
  var CAROUSEL_CSS = [
    ".webtween-carousel {",
    "  position: relative; height: 100vh;",
    "  perspective: 1000px; /* how strong the 3D looks: smaller = more dramatic */",
    "  transform-style: preserve-3d; /* lets the browser work out which card is in front */",
    "}",
    "/* div.: beats each card's own .webtween-... styles, whichever got added first */",
    "div.webtween-carousel > * {",
    "  position: absolute; left: 50%; top: 50%; /* centred by the spin, whatever size the card is */",
    "}"
  ].join("\n");

  // src/public/buildReferences/Slideshow.js
  function Slideshow(slides, settings) {
    if (!(this instanceof Slideshow)) return new Slideshow(slides, settings);
    if (!slides || !slides.length) {
      throw oops('Slideshow needs a list of slides, like ["pool.jpg", "lobby.jpg"].');
    }
    settings = settings || {};
    addStyles("Slideshow", SLIDESHOW_CSS);
    this.Every = pick3(settings.Every, 6);
    this.FadeTime = pick3(settings.FadeTime, 1.6);
    this.EasingStyle = pickName(pick3(settings.EasingStyle, "Sine"), EasingStyle, "easing style");
    this.Instance = document.createElement("div");
    this.Instance.className = "webtween-slideshow";
    var ratio2 = settings.AspectRatio;
    this.Slides = Array.prototype.map.call(slides, function(slide) {
      if (typeof slide === "string") return new ImageCard({ Image: slide, AspectRatio: ratio2 }).Instance;
      return findAll(slide, "Slideshow")[0];
    });
    var box = this.Instance;
    this.Slides.forEach(function(el) {
      box.appendChild(el);
    });
    if (settings.Parent) findElement(settings.Parent, "Slideshow").appendChild(box);
    this.Current = 0;
    this._onTop = 1;
    this.Slides.forEach(function(el, i) {
      TweenService.Create(el, new TweenInfo(0), { Transparency: i === 0 ? 0 : 1 }).Play();
    });
    if (!wantsLessMotion() && this.Slides.length > 1) {
      this._timer = setInterval(this._onTimer.bind(this), this.Every * 1e3);
    }
  }
  function pick3(value, fallback) {
    return value === void 0 ? fallback : value;
  }
  Slideshow.prototype._onTimer = function() {
    if (!document.hidden) this.Next();
  };
  Slideshow.prototype.Next = function() {
    this.Show((this.Current + 1) % this.Slides.length);
  };
  Slideshow.prototype.Show = function(n) {
    if (n === this.Current || !this.Slides[n]) return;
    var leaving = this.Slides[this.Current];
    var arriving = this.Slides[n];
    this.Current = n;
    arriving.style.zIndex = ++this._onTop;
    var fade = TweenService.Create(arriving, new TweenInfo(this.FadeTime, this.EasingStyle, "InOut"), { Transparency: 0 });
    fade.Completed.Connect(function(state) {
      if (state === "Completed") TweenService.Create(leaving, new TweenInfo(0), { Transparency: 1 }).Play();
    });
    fade.Play();
  };
  Slideshow.prototype.Destroy = function() {
    clearInterval(this._timer);
    this.Instance.remove();
  };
  Slideshow.prototype.next = Slideshow.prototype.Next;
  Slideshow.prototype.show = Slideshow.prototype.Show;
  Slideshow.prototype.destroy = Slideshow.prototype.Destroy;
  Slideshow["new"] = function(slides, settings) {
    return new Slideshow(slides, settings);
  };
  var SLIDESHOW_CSS = [
    ".webtween-slideshow { position: relative; isolation: isolate; /* the slides' stacking stays inside it */ }",
    "/* div.: beats each slide's own .webtween-... styles */",
    "div.webtween-slideshow > :not(:first-child) { position: absolute; inset: 0; }"
  ].join("\n");

  // src/public/buildReferences/Marquee.js
  function Marquee(thing, settings) {
    if (!(this instanceof Marquee)) return new Marquee(thing, settings);
    settings = settings || {};
    addStyles("Marquee", MARQUEE_CSS);
    this.Speed = settings.Speed === void 0 ? 60 : settings.Speed;
    this.Direction = sameWord(settings.Direction, "Left") === "right" ? "Right" : "Left";
    this.Gap = settings.Gap === void 0 ? 48 : settings.Gap;
    this.PauseOnHover = settings.PauseOnHover !== false;
    var box = this.Instance = findOne(thing, "Marquee");
    box.classList.add("webtween-marquee");
    box.style.setProperty("--webtween-gap", this.Gap + "px");
    this._set = document.createElement("div");
    this._set.className = "webtween-marquee-set";
    while (box.firstChild) this._set.appendChild(box.firstChild);
    this._track = document.createElement("div");
    this._track.className = "webtween-marquee-track";
    this._track.appendChild(this._set);
    box.appendChild(this._track);
    this._offset = 0;
    this._paused = false;
    this._onScreen = true;
    if (wantsLessMotion()) {
      box.classList.add("webtween-marquee-still");
      return;
    }
    var self = this;
    this._fill();
    if (window.ResizeObserver) {
      this._resizeWatcher = new ResizeObserver(function() {
        self._fill();
      });
      this._resizeWatcher.observe(box);
    }
    if (window.IntersectionObserver) {
      this._screenWatcher = new IntersectionObserver(function(entries) {
        self._onScreen = entries[0].isIntersecting;
      });
      this._screenWatcher.observe(box);
    }
    if (this.PauseOnHover) {
      box.addEventListener("mouseenter", function() {
        self._paused = true;
      });
      box.addEventListener("mouseleave", function() {
        self._paused = false;
      });
    }
    this._tick = this._tick.bind(this);
    this._frameRequest = requestAnimationFrame(this._tick);
  }
  Marquee.prototype._fill = function() {
    var track = this._track;
    while (track.children.length > 1) track.removeChild(track.lastChild);
    var setWidth = this._set.offsetWidth + this.Gap;
    if (!setWidth) return;
    var copies = Math.max(1, Math.ceil(this.Instance.offsetWidth * 2 / setWidth));
    for (var i = 0; i < copies; i++) {
      var copy = this._set.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      Array.prototype.forEach.call(copy.querySelectorAll("a, button, input"), function(el) {
        el.tabIndex = -1;
      });
      track.appendChild(copy);
    }
    this._setWidth = setWidth;
  };
  Marquee.prototype._tick = function(now) {
    this._frameRequest = requestAnimationFrame(this._tick);
    var seconds2 = this._last ? Math.min(0.1, (now - this._last) / 1e3) : 0;
    this._last = now;
    if (this._paused || !this._onScreen || document.hidden || !this._setWidth) return;
    this._offset = (this._offset + this.Speed * seconds2) % this._setWidth;
    var x = this.Direction === "Left" ? -this._offset : this._offset - this._setWidth;
    this._track.style.transform = "translateX(" + round(x) + "px)";
  };
  Marquee.prototype.Pause = function() {
    this._paused = true;
  };
  Marquee.prototype.Play = function() {
    this._paused = false;
  };
  Marquee.prototype.Destroy = function() {
    cancelAnimationFrame(this._frameRequest);
    if (this._resizeWatcher) this._resizeWatcher.disconnect();
    if (this._screenWatcher) this._screenWatcher.disconnect();
    var box = this.Instance;
    box.textContent = "";
    while (this._set.firstChild) box.appendChild(this._set.firstChild);
    box.classList.remove("webtween-marquee", "webtween-marquee-still");
  };
  Marquee.prototype.pause = Marquee.prototype.Pause;
  Marquee.prototype.play = Marquee.prototype.Play;
  Marquee.prototype.destroy = Marquee.prototype.Destroy;
  Marquee["new"] = function(thing, settings) {
    return new Marquee(thing, settings);
  };
  var MARQUEE_CSS = [
    ".webtween-marquee { overflow: hidden; }",
    ".webtween-marquee-track { display: flex; width: max-content; gap: var(--webtween-gap); }",
    ".webtween-marquee-set { display: flex; flex: none; align-items: center; gap: var(--webtween-gap); }",
    ".webtween-marquee-set > * { flex: none; }",
    ".webtween-marquee-still .webtween-marquee-track, .webtween-marquee-still .webtween-marquee-set { width: auto; flex-wrap: wrap; }"
  ].join("\n");

  // src/public/buildReferences/Tabs.js
  var made = 0;
  function Tabs(thing, settings) {
    if (!(this instanceof Tabs)) return new Tabs(thing, settings);
    settings = settings || {};
    addStyles("Tabs", TABS_CSS);
    var box = this.Instance = findOne(thing, "Tabs");
    this.Panels = Array.prototype.filter.call(box.children, function(child) {
      return child.hasAttribute("data-tab");
    });
    if (!this.Panels.length) throw oops('Tabs needs children with a data-tab name, like <section data-tab="Starters">.');
    this.Changed = new Signal();
    this._calm = wantsLessMotion();
    box.classList.add("webtween-tabs");
    var list = this._list = document.createElement("div");
    list.className = "webtween-tablist";
    list.setAttribute("role", "tablist");
    if (settings.Label) list.setAttribute("aria-label", settings.Label);
    var id = "webtween-tabs-" + ++made;
    var self = this;
    this.Tabs = this.Panels.map(function(panel, i) {
      var tab = document.createElement("button");
      tab.type = "button";
      tab.className = "webtween-tab";
      tab.id = id + "-tab-" + i;
      tab.setAttribute("role", "tab");
      tab.textContent = panel.getAttribute("data-tab");
      panel.id = panel.id || id + "-panel-" + i;
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", tab.id);
      panel.tabIndex = 0;
      tab.setAttribute("aria-controls", panel.id);
      tab.addEventListener("click", function() {
        self.Show(i);
      });
      list.appendChild(tab);
      return tab;
    });
    this._line = document.createElement("span");
    this._line.className = "webtween-tab-line";
    list.appendChild(this._line);
    box.insertBefore(list, box.firstChild);
    list.addEventListener("keydown", function(e) {
      var count = self.Tabs.length, to = null;
      if (e.key === "ArrowRight") to = (self.Current + 1) % count;
      else if (e.key === "ArrowLeft") to = (self.Current + count - 1) % count;
      else if (e.key === "Home") to = 0;
      else if (e.key === "End") to = count - 1;
      if (to === null) return;
      e.preventDefault();
      self.Show(to);
      self.Tabs[to].focus();
    });
    if (window.ResizeObserver) {
      this._resizeWatcher = new ResizeObserver(function() {
        self._moveLine(false);
      });
      this._resizeWatcher.observe(list);
    }
    this.Current = -1;
    this.Show(settings.Start === void 0 ? 0 : settings.Start, true);
  }
  Tabs.prototype.Show = function(which, quietly) {
    var i = typeof which === "number" ? which : this.Panels.findIndex(function(p) {
      return p.getAttribute("data-tab") === which;
    });
    if (i < 0 || i >= this.Panels.length) throw oops(`There's no tab "` + which + '".');
    if (i === this.Current) return;
    var self = this;
    this.Tabs.forEach(function(tab, n) {
      tab.setAttribute("aria-selected", n === i ? "true" : "false");
      tab.tabIndex = n === i ? 0 : -1;
    });
    this.Panels.forEach(function(panel2, n) {
      panel2.hidden = n !== i;
    });
    if (!quietly && !this._calm) {
      var panel = this.Panels[i];
      TweenService.Create(panel, new TweenInfo(0), { Y: 12, Transparency: 1 }).Play();
      TweenService.Create(panel, new TweenInfo(0.45, "Quint", "Out"), { Y: 0, Transparency: 0 }).Play();
    }
    this.Current = i;
    this._moveLine(!quietly);
    if (!quietly) this.Changed._fire(i, this.Panels[i].getAttribute("data-tab"));
  };
  Tabs.prototype._moveLine = function(animate) {
    var tab = this.Tabs[this.Current];
    if (!tab) return;
    var goal = { X: tab.offsetLeft, Width: tab.offsetWidth };
    var time = animate && !this._calm ? 0.4 : 0;
    TweenService.Create(this._line, new TweenInfo(time, "Quint", "Out"), goal).Play();
  };
  Tabs.prototype.Destroy = function() {
    if (this._resizeWatcher) this._resizeWatcher.disconnect();
    this._list.remove();
    this.Panels.forEach(function(panel) {
      panel.hidden = false;
    });
  };
  Tabs.prototype.show = Tabs.prototype.Show;
  Tabs.prototype.destroy = Tabs.prototype.Destroy;
  Tabs["new"] = function(thing, settings) {
    return new Tabs(thing, settings);
  };
  var TABS_CSS = [
    ".webtween-tablist { position: relative; display: flex; gap: 4px; overflow-x: auto; margin-bottom: 1.5em; scrollbar-width: none; }",
    ".webtween-tab {",
    "  flex: none; min-height: 44px; padding: 0 1em; border: 0; background: none;",
    "  color: inherit; font: inherit; opacity: 0.6; cursor: pointer; transition: opacity 0.2s;",
    "}",
    '.webtween-tab:hover, .webtween-tab[aria-selected="true"] { opacity: 1; }',
    ".webtween-tab:focus-visible { outline: 2px solid currentColor; outline-offset: -2px; }",
    ".webtween-tab-line { position: absolute; left: 0; bottom: 0; height: 3px; width: 0; background: currentColor; pointer-events: none; }",
    '.webtween-tabs [role="tabpanel"]:focus-visible { outline: 2px solid currentColor; outline-offset: 4px; }'
  ].join("\n");

  // src/public/buildReferences/Accordion.js
  function Accordion(things, settings) {
    if (!(this instanceof Accordion)) return new Accordion(things, settings);
    settings = settings || {};
    addStyles("Accordion", ACCORDION_CSS);
    this.OnlyOne = !!settings.OnlyOne;
    this.Time = settings.Time === void 0 ? 0.4 : settings.Time;
    this.Toggled = new Signal();
    var items = [];
    findAll(things, "Accordion").forEach(function(el) {
      if (el.tagName === "DETAILS") items.push(el);
      else items = items.concat(Array.prototype.slice.call(el.querySelectorAll("details")));
    });
    this.Items = items;
    var self = this;
    this._calm = wantsLessMotion();
    items.forEach(function(details) {
      details.classList.add("webtween-accordion");
      var body = document.createElement("div");
      body.className = "webtween-accordion-body";
      Array.prototype.slice.call(details.childNodes).forEach(function(child) {
        if (child.nodeName !== "SUMMARY") body.appendChild(child);
      });
      details.appendChild(body);
      details._webtweenBody = body;
      var summary = details.querySelector("summary");
      if (!summary) return;
      summary.addEventListener("click", function(e) {
        e.preventDefault();
        if (details._webtweenClosing || !details.open) self.Open(details);
        else self.Close(details);
      });
    });
  }
  Accordion.prototype.Open = function(which) {
    var details = typeof which === "number" ? this.Items[which] : which;
    var body = details._webtweenBody, self = this;
    if (this.OnlyOne) {
      this.Items.forEach(function(other) {
        if (other !== details && other.open && !other._webtweenClosing) self.Close(other);
      });
    }
    details._webtweenClosing = false;
    var from = details.open ? body.offsetHeight : 0;
    details.open = true;
    this.Toggled._fire(details, true);
    if (this._calm) return;
    var to = body.scrollHeight;
    TweenService.Create(body, new TweenInfo(0), { Height: from }).Play();
    var grow = TweenService.Create(body, new TweenInfo(this.Time, "Quint", "Out"), { Height: to });
    grow.Completed.Connect(function(state) {
      if (state === "Completed") body.style.height = "";
    });
    grow.Play();
  };
  Accordion.prototype.Close = function(which) {
    var details = typeof which === "number" ? this.Items[which] : which;
    var body = details._webtweenBody;
    this.Toggled._fire(details, false);
    if (this._calm) {
      details.open = false;
      return;
    }
    details._webtweenClosing = true;
    TweenService.Create(body, new TweenInfo(0), { Height: body.offsetHeight }).Play();
    var shrink = TweenService.Create(body, new TweenInfo(this.Time * 0.8, "Quint", "Out"), { Height: 0 });
    shrink.Completed.Connect(function(state) {
      if (state !== "Completed") return;
      details._webtweenClosing = false;
      details.open = false;
      body.style.height = "";
    });
    shrink.Play();
  };
  Accordion.prototype.Toggle = function(which) {
    var details = typeof which === "number" ? this.Items[which] : which;
    if (details.open && !details._webtweenClosing) this.Close(details);
    else this.Open(details);
  };
  Accordion.prototype.open = Accordion.prototype.Open;
  Accordion.prototype.close = Accordion.prototype.Close;
  Accordion.prototype.toggle = Accordion.prototype.Toggle;
  Accordion["new"] = function(things, settings) {
    return new Accordion(things, settings);
  };
  var ACCORDION_CSS = [
    ".webtween-accordion-body { overflow: hidden; }",
    ".webtween-accordion > summary { cursor: pointer; }"
  ].join("\n");

  // src/public/buildReferences/Lightbox.js
  function Lightbox(things, settings) {
    if (!(this instanceof Lightbox)) return new Lightbox(things, settings);
    settings = settings || {};
    addStyles("Lightbox", LIGHTBOX_CSS);
    this.Images = findAll(things, "Lightbox").map(function(el) {
      return el.tagName === "IMG" ? el : el.querySelector("img");
    }).filter(Boolean);
    if (!this.Images.length) throw oops("Lightbox couldn't find any images in what you gave it.");
    this.Opened = new Signal();
    this.Closed = new Signal();
    this.Current = -1;
    this._calm = wantsLessMotion();
    var self = this;
    this.Images.forEach(function(img, i) {
      img.classList.add("webtween-lightbox-thumb");
      if (!img.closest("a, button")) {
        img.tabIndex = 0;
        img.setAttribute("role", "button");
        img.setAttribute("aria-label", "Open photo" + (img.alt ? ": " + img.alt : ""));
      }
      img.addEventListener("click", function(e) {
        e.preventDefault();
        self.Open(i);
      });
      img.addEventListener("keydown", function(e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          self.Open(i);
        }
      });
    });
    var dialog = this._dialog = document.createElement("dialog");
    dialog.className = "webtween-lightbox";
    dialog.setAttribute("aria-label", settings.Label || "Photo");
    dialog.innerHTML = '<figure class="webtween-lightbox-figure"><img alt=""><figcaption></figcaption></figure><button type="button" class="webtween-lightbox-close">Close</button><button type="button" class="webtween-lightbox-previous" aria-label="Previous photo">\u2039</button><button type="button" class="webtween-lightbox-next" aria-label="Next photo">\u203A</button><p class="webtween-lightbox-count" aria-live="polite"></p>';
    document.body.appendChild(dialog);
    this._big = dialog.querySelector("img");
    this._caption = dialog.querySelector("figcaption");
    this._count = dialog.querySelector(".webtween-lightbox-count");
    dialog.querySelector(".webtween-lightbox-close").addEventListener("click", function() {
      self.Close();
    });
    dialog.querySelector(".webtween-lightbox-previous").addEventListener("click", function() {
      self.Previous();
    });
    dialog.querySelector(".webtween-lightbox-next").addEventListener("click", function() {
      self.Next();
    });
    dialog.addEventListener("click", function(e) {
      if (e.target === dialog || e.target.classList.contains("webtween-lightbox-figure")) self.Close();
    });
    dialog.addEventListener("cancel", function(e) {
      e.preventDefault();
      self.Close();
    });
    dialog.addEventListener("keydown", function(e) {
      if (e.key === "ArrowRight") self.Next();
      if (e.key === "ArrowLeft") self.Previous();
    });
    if (this.Images.length < 2) dialog.classList.add("webtween-lightbox-single");
  }
  Lightbox.prototype._fill = function(i) {
    var img = this.Images[i];
    this._big.src = img.getAttribute("data-full") || img.currentSrc || img.src;
    this._big.alt = img.alt || "";
    this._caption.textContent = img.getAttribute("data-caption") || img.alt || "";
    this._count.textContent = this.Images.length > 1 ? i + 1 + " / " + this.Images.length : "";
    this.Current = i;
  };
  Lightbox.prototype._overThumb = function() {
    var small = this.Images[this.Current].getBoundingClientRect();
    var big = this._big.getBoundingClientRect();
    if (!big.width || !small.width) return null;
    return {
      X: small.left + small.width / 2 - (big.left + big.width / 2),
      Y: small.top + small.height / 2 - (big.top + big.height / 2),
      Scale: small.width / big.width
    };
  };
  Lightbox.prototype.Open = function(i) {
    var self = this, dialog = this._dialog;
    this._fill(i);
    this._savedOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    dialog.showModal();
    this.Opened._fire(i);
    if (this._calm) return;
    TweenService.Create(dialog, new TweenInfo(0), { Transparency: 1 }).Play();
    TweenService.Create(dialog, new TweenInfo(0.3, "Sine", "Out"), { Transparency: 0 }).Play();
    function grow() {
      var from = self._overThumb();
      if (!from) return;
      TweenService.Create(self._big, new TweenInfo(0), from).Play();
      TweenService.Create(self._big, new TweenInfo(0.5, "Quint", "Out"), { X: 0, Y: 0, Scale: 1 }).Play();
    }
    if (this._big.complete && this._big.naturalWidth) grow();
    else this._big.addEventListener("load", grow, { once: true });
  };
  Lightbox.prototype.Close = function() {
    var self = this, dialog = this._dialog;
    if (!dialog.open) return;
    function finish() {
      dialog.close();
      document.documentElement.style.overflow = self._savedOverflow;
      var thumb = self.Images[self.Current];
      if (thumb.tabIndex >= 0) thumb.focus();
      self.Closed._fire();
    }
    if (this._calm) return finish();
    var back = this._overThumb();
    if (back) TweenService.Create(this._big, new TweenInfo(0.35, "Quint", "In"), back).Play();
    var fade = TweenService.Create(dialog, new TweenInfo(0.35, "Sine", "In"), { Transparency: 1 });
    fade.Completed.Connect(function(state) {
      if (state === "Completed") finish();
    });
    fade.Play();
  };
  Lightbox.prototype.Next = function() {
    this._swap((this.Current + 1) % this.Images.length);
  };
  Lightbox.prototype.Previous = function() {
    this._swap((this.Current + this.Images.length - 1) % this.Images.length);
  };
  Lightbox.prototype._swap = function(i) {
    if (this.Images.length < 2) return;
    this._fill(i);
    if (this._calm) return;
    TweenService.Create(this._big, new TweenInfo(0), { X: 0, Y: 0, Scale: 0.96, Transparency: 1 }).Play();
    TweenService.Create(this._big, new TweenInfo(0.35, "Quint", "Out"), { Scale: 1, Transparency: 0 }).Play();
  };
  Lightbox.prototype.Destroy = function() {
    if (this._dialog.open) this._dialog.close();
    this._dialog.remove();
  };
  Lightbox.prototype.open = Lightbox.prototype.Open;
  Lightbox.prototype.close = Lightbox.prototype.Close;
  Lightbox.prototype.next = Lightbox.prototype.Next;
  Lightbox.prototype.previous = Lightbox.prototype.Previous;
  Lightbox.prototype.destroy = Lightbox.prototype.Destroy;
  Lightbox["new"] = function(things, settings) {
    return new Lightbox(things, settings);
  };
  var LIGHTBOX_CSS = [
    ".webtween-lightbox-thumb { cursor: zoom-in; }",
    ".webtween-lightbox {",
    "  width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0;",
    "  background: rgba(12, 12, 12, 0.94); color: #fff; overflow: hidden;",
    "}",
    ".webtween-lightbox::backdrop { background: transparent; }",
    ".webtween-lightbox-figure { height: 100%; margin: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 64px 72px; box-sizing: border-box; }",
    ".webtween-lightbox-figure img { max-width: 100%; max-height: calc(100% - 40px); object-fit: contain; }",
    ".webtween-lightbox-figure figcaption { font: 15px/1.4 system-ui, sans-serif; opacity: 0.85; text-align: center; }",
    ".webtween-lightbox button { position: absolute; border: 0; background: rgba(255, 255, 255, 0.12); color: #fff; font: 600 15px system-ui, sans-serif; cursor: pointer; }",
    ".webtween-lightbox button:hover { background: rgba(255, 255, 255, 0.24); }",
    ".webtween-lightbox button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }",
    ".webtween-lightbox-close { top: 16px; right: 16px; min-height: 44px; padding: 0 16px; }",
    ".webtween-lightbox-previous, .webtween-lightbox-next { top: 50%; width: 48px; height: 64px; margin-top: -32px; font-size: 32px !important; }",
    ".webtween-lightbox-previous { left: 12px; }",
    ".webtween-lightbox-next { right: 12px; }",
    ".webtween-lightbox-single .webtween-lightbox-previous, .webtween-lightbox-single .webtween-lightbox-next { display: none; }",
    ".webtween-lightbox-count { position: absolute; top: 16px; left: 20px; margin: 0; font: 15px system-ui, sans-serif; opacity: 0.8; }",
    "@media (max-width: 600px) { .webtween-lightbox-figure { padding: 64px 12px; } .webtween-lightbox-previous, .webtween-lightbox-next { top: auto; bottom: 16px; margin: 0; } }"
  ].join("\n");

  // src/public/buildReferences/CompareSlider.js
  function CompareSlider(thing, settings) {
    if (!(this instanceof CompareSlider)) return new CompareSlider(thing, settings);
    settings = settings || {};
    if (!settings.Before || !settings.After) throw oops("CompareSlider needs a Before and an After picture.");
    addStyles("CompareSlider", COMPARE_CSS);
    this.Changed = new Signal();
    var box = this.Instance = findOne(thing, "CompareSlider");
    box.classList.add("webtween-compare");
    box.style.aspectRatio = String(ratio(settings.AspectRatio || "16:9"));
    box.textContent = "";
    function image(src, alt, className) {
      var img = document.createElement("img");
      img.src = src;
      img.alt = alt;
      img.className = className;
      img.draggable = false;
      return img;
    }
    var beforeLabel = settings.BeforeLabel === void 0 ? "Before" : settings.BeforeLabel;
    var afterLabel = settings.AfterLabel === void 0 ? "After" : settings.AfterLabel;
    this._before = image(settings.Before, beforeLabel, "webtween-compare-before");
    var after = image(settings.After, afterLabel, "webtween-compare-after");
    this._handle = document.createElement("div");
    this._handle.className = "webtween-compare-handle";
    this._handle.innerHTML = '<span class="webtween-compare-knob" aria-hidden="true">\u2039 \u203A</span>';
    box.append(after, this._before, this._handle);
    [[beforeLabel, "left"], [afterLabel, "right"]].forEach(function(label) {
      if (!label[0]) return;
      var tag = document.createElement("span");
      tag.className = "webtween-compare-label webtween-compare-label-" + label[1];
      tag.textContent = label[0];
      tag.setAttribute("aria-hidden", "true");
      box.appendChild(tag);
    });
    var input = this._input = document.createElement("input");
    input.type = "range";
    input.min = 0;
    input.max = 100;
    input.step = 0.1;
    input.className = "webtween-compare-input";
    input.setAttribute("aria-label", settings.Label || "Compare " + beforeLabel + " and " + afterLabel);
    box.appendChild(input);
    var self = this;
    input.addEventListener("input", function() {
      self._stopHint = true;
      self.Set(Number(input.value));
    });
    this.Set(settings.Start === void 0 ? 50 : settings.Start);
    if (settings.Hint !== false && !wantsLessMotion()) {
      this._stopWaiting = whenVisible(box, function() {
        self._hint();
      }, 0.5);
    }
  }
  function ratio(value) {
    if (typeof value === "number") return value;
    var parts = String(value).split(/[:\/]/);
    return parts.length === 2 ? parseFloat(parts[0]) / parseFloat(parts[1]) : parseFloat(value) || 16 / 9;
  }
  CompareSlider.prototype.Set = function(position) {
    var p = Math.max(0, Math.min(100, position));
    this.Position = p;
    this._input.value = p;
    this._input.setAttribute("aria-valuetext", Math.round(p) + "% " + this._before.alt);
    this._before.style.clipPath = "inset(0 " + (100 - p) + "% 0 0)";
    this._handle.style.left = p + "%";
    this.Changed._fire(p);
  };
  CompareSlider.prototype._hint = function() {
    var self = this, start = performance.now(), from = this.Position;
    var steps = [from, from - 12, from + 10, from];
    (function frame(now) {
      if (self._stopHint) return;
      var t = Math.min(1, (now - start) / 1600) * (steps.length - 1);
      var leg = Math.min(steps.length - 2, Math.floor(t));
      var eased = TweenService.GetValue(t - leg, "Sine", "InOut");
      self.Set(steps[leg] + (steps[leg + 1] - steps[leg]) * eased);
      if (t < steps.length - 1) requestAnimationFrame(frame);
    })(start);
  };
  CompareSlider.prototype.Destroy = function() {
    this._stopHint = true;
    if (this._stopWaiting) this._stopWaiting();
    this.Instance.textContent = "";
  };
  CompareSlider.prototype.set = CompareSlider.prototype.Set;
  CompareSlider.prototype.destroy = CompareSlider.prototype.Destroy;
  CompareSlider["new"] = function(thing, settings) {
    return new CompareSlider(thing, settings);
  };
  var COMPARE_CSS = [
    ".webtween-compare { position: relative; overflow: hidden; user-select: none; background: #222; }",
    ".webtween-compare img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }",
    ".webtween-compare-handle { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: #fff; pointer-events: none; }",
    ".webtween-compare-knob {",
    "  position: absolute; top: 50%; left: 50%; width: 44px; height: 44px; margin: -22px 0 0 -22px;",
    "  display: grid; place-items: center; border-radius: 50%; background: #fff; color: #161616;",
    "  font: 700 16px/1 system-ui, sans-serif; letter-spacing: 2px;",
    "}",
    ".webtween-compare-label {",
    "  position: absolute; top: 12px; padding: 4px 10px; background: rgba(0, 0, 0, 0.55); color: #fff;",
    "  font: 600 13px/1.4 system-ui, sans-serif; pointer-events: none;",
    "}",
    ".webtween-compare-label-left { left: 12px; }",
    ".webtween-compare-label-right { right: 12px; }",
    ".webtween-compare-input {",
    "  position: absolute; inset: 0; width: 100%; height: 100%; margin: 0;",
    "  opacity: 0; cursor: ew-resize; touch-action: pan-y; /* phones can still scroll the page up and down */",
    "}",
    ".webtween-compare:has(.webtween-compare-input:focus-visible) .webtween-compare-knob { outline: 3px solid #fff; outline-offset: 3px; }"
  ].join("\n");

  // src/public/buildReferences/Hotspots.js
  var made2 = 0;
  function Hotspots(thing, spots, settings) {
    if (!(this instanceof Hotspots)) return new Hotspots(thing, spots, settings);
    if (!Array.isArray(spots) || !spots.length) {
      throw oops('Hotspots needs a list of spots, like [{ X: 30, Y: 40, Title: "Aluminium body" }].');
    }
    addStyles("Hotspots", HOTSPOTS_CSS);
    this.Opened = new Signal();
    this.Current = -1;
    this._calm = wantsLessMotion();
    var box = this.Instance = findOne(thing, "Hotspots");
    box.classList.add("webtween-hotspots");
    if (getComputedStyle(box).position === "static") box.style.position = "relative";
    var self = this, id = "webtween-hotspots-" + ++made2;
    this.Spots = spots.map(function(spot, i) {
      if (typeof spot.X !== "number" || typeof spot.Y !== "number") {
        throw oops("Hotspot number " + (i + 1) + " needs an X and a Y, in percent.");
      }
      var dot2 = document.createElement("button");
      dot2.type = "button";
      dot2.className = "webtween-spot";
      dot2.style.left = spot.X + "%";
      dot2.style.top = spot.Y + "%";
      dot2.setAttribute("aria-expanded", "false");
      dot2.setAttribute("aria-label", spot.Title || "Detail " + (i + 1));
      dot2.setAttribute("aria-controls", id + "-" + i);
      var card = document.createElement("div");
      card.className = "webtween-spot-card";
      card.id = id + "-" + i;
      card.hidden = true;
      if (spot.Title) {
        var title = document.createElement("strong");
        title.textContent = spot.Title;
        card.appendChild(title);
      }
      if (spot.Text) {
        var text = document.createElement("p");
        text.textContent = spot.Text;
        card.appendChild(text);
      }
      var left = spot.X > 55, up = spot.Y > 60;
      card.style[left ? "right" : "left"] = (left ? 100 - spot.X : spot.X) + "%";
      card.style[up ? "bottom" : "top"] = (up ? 100 - spot.Y : spot.Y) + "%";
      card.style.margin = up ? "0 0 26px" : "26px 0 0";
      card.style.transformOrigin = (up ? "bottom " : "top ") + (left ? "right" : "left");
      dot2.addEventListener("click", function() {
        if (self.Current === i) self.Close();
        else self.Open(i);
      });
      box.append(dot2, card);
      return { dot: dot2, card };
    });
    this._onOutside = function(e) {
      if (!box.contains(e.target)) self.Close();
    };
    this._onKey = function(e) {
      if (e.key === "Escape" && self.Current >= 0) {
        var dot2 = self.Spots[self.Current].dot;
        self.Close();
        dot2.focus();
      }
    };
    document.addEventListener("pointerdown", this._onOutside);
    document.addEventListener("keydown", this._onKey);
  }
  Hotspots.prototype.Open = function(i) {
    this.Close();
    var spot = this.Spots[i];
    spot.card.hidden = false;
    spot.dot.setAttribute("aria-expanded", "true");
    spot.dot.classList.add("webtween-spot-open");
    this.Current = i;
    this.Opened._fire(i);
    if (this._calm) return;
    TweenService.Create(spot.card, new TweenInfo(0), { Scale: 0.92, Transparency: 1 }).Play();
    TweenService.Create(spot.card, new TweenInfo(0.3, "Back", "Out"), { Scale: 1, Transparency: 0 }).Play();
  };
  Hotspots.prototype.Close = function() {
    if (this.Current < 0) return;
    var spot = this.Spots[this.Current];
    spot.card.hidden = true;
    spot.dot.setAttribute("aria-expanded", "false");
    spot.dot.classList.remove("webtween-spot-open");
    this.Current = -1;
    this.Opened._fire(-1);
  };
  Hotspots.prototype.Destroy = function() {
    document.removeEventListener("pointerdown", this._onOutside);
    document.removeEventListener("keydown", this._onKey);
    this.Spots.forEach(function(spot) {
      spot.dot.remove();
      spot.card.remove();
    });
  };
  Hotspots.prototype.open = Hotspots.prototype.Open;
  Hotspots.prototype.close = Hotspots.prototype.Close;
  Hotspots.prototype.destroy = Hotspots.prototype.Destroy;
  Hotspots["new"] = function(thing, spots, settings) {
    return new Hotspots(thing, spots, settings);
  };
  var HOTSPOTS_CSS = [
    ".webtween-spot {",
    "  position: absolute; z-index: 2; width: 28px; height: 28px; margin: -14px 0 0 -14px; padding: 0;",
    "  border: 3px solid #fff; border-radius: 50%; background: rgba(22, 22, 22, 0.55); cursor: pointer;",
    "}",
    ".webtween-spot::after {",
    '  content: ""; position: absolute; inset: -3px; border-radius: 50%; border: 2px solid #fff;',
    "  animation: webtween-pulse 2s ease-out infinite; pointer-events: none;",
    "}",
    ".webtween-spot-open { background: #fff; }",
    ".webtween-spot:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }",
    "@keyframes webtween-pulse { from { transform: scale(1); opacity: 0.9; } to { transform: scale(2.2); opacity: 0; } }",
    "@media (prefers-reduced-motion: reduce) { .webtween-spot::after { animation: none; } }",
    ".webtween-spot-card {",
    "  position: absolute; z-index: 3; width: max-content; max-width: min(260px, 70%); padding: 12px 14px;",
    "  background: #fff; color: #161616; font: 14px/1.45 system-ui, sans-serif;",
    "  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2); /* it floats over the picture */",
    "}",
    ".webtween-spot-card[hidden] { display: none; }",
    ".webtween-spot-card strong { display: block; margin-bottom: 2px; }",
    ".webtween-spot-card p { margin: 0; }"
  ].join("\n");

  // src/public/buildReferences/Spin360.js
  function Spin360(frames, settings) {
    if (!(this instanceof Spin360)) return new Spin360(frames, settings);
    if (!Array.isArray(frames) || frames.length < 2) {
      throw oops('Spin360 needs a list of pictures taken all the way round, like ["1.jpg", "2.jpg", ...].');
    }
    settings = settings || {};
    addStyles("Spin360", SPIN_CSS);
    this.Frames = frames;
    this.Sensitivity = settings.Sensitivity === void 0 ? 8 : settings.Sensitivity;
    this.AutoSpin = settings.AutoSpin !== false && !wantsLessMotion();
    this.Changed = new Signal();
    this.Current = 0;
    var box = this.Instance = document.createElement("div");
    box.className = "webtween-spin";
    box.style.aspectRatio = String(settings.AspectRatio ? ratioOf(settings.AspectRatio) : 1);
    box.tabIndex = 0;
    box.setAttribute("role", "slider");
    box.setAttribute("aria-label", settings.Label || "Turn the product");
    box.setAttribute("aria-valuemin", "0");
    box.setAttribute("aria-valuemax", String(frames.length - 1));
    this._img = document.createElement("img");
    this._img.alt = settings.Alt || "";
    this._img.draggable = false;
    this._hint = document.createElement("span");
    this._hint.className = "webtween-spin-hint";
    this._hint.setAttribute("aria-hidden", "true");
    this._hint.textContent = settings.HintText || "Drag to turn";
    box.append(this._img, this._hint);
    if (settings.Parent) findElement(settings.Parent, "Spin360").appendChild(box);
    this._loaded = frames.map(function(src) {
      var img = new Image();
      img.src = src;
      return img;
    });
    this.Show(0);
    var self = this;
    this._drag = null;
    box.addEventListener("pointerdown", function(e) {
      self._touched();
      try {
        box.setPointerCapture(e.pointerId);
      } catch (err) {
      }
      self._drag = { x: e.clientX, frame: self.Current, lastX: e.clientX, lastTime: e.timeStamp, speed: 0 };
      box.classList.add("webtween-spin-dragging");
    });
    box.addEventListener("pointermove", function(e) {
      var d = self._drag;
      if (!d) return;
      var seconds2 = Math.max(1e-3, (e.timeStamp - d.lastTime) / 1e3);
      d.speed = -(e.clientX - d.lastX) / self.Sensitivity / seconds2;
      d.lastX = e.clientX;
      d.lastTime = e.timeStamp;
      self.Show(d.frame - Math.round((e.clientX - d.x) / self.Sensitivity));
    });
    function letGo() {
      if (!self._drag) return;
      var speed = self._drag.speed;
      self._drag = null;
      box.classList.remove("webtween-spin-dragging");
      if (!wantsLessMotion() && Math.abs(speed) > 4) self._glide(speed);
    }
    box.addEventListener("pointerup", letGo);
    box.addEventListener("pointercancel", letGo);
    box.addEventListener("keydown", function(e) {
      var step = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: 1, ArrowDown: -1 }[e.key];
      if (e.key === "Home") step = -self.Current;
      if (step === void 0) return;
      e.preventDefault();
      self._touched();
      self.Show(self.Current + step);
    });
    if (this.AutoSpin) {
      this._autoTimer = setInterval(function() {
        if (!document.hidden) self.Show(self.Current + 1);
      }, 90);
    }
  }
  function ratioOf(value) {
    if (typeof value === "number") return value;
    var parts = String(value).split(/[:\/]/);
    return parts.length === 2 ? parseFloat(parts[0]) / parseFloat(parts[1]) : parseFloat(value) || 1;
  }
  Spin360.prototype._touched = function() {
    clearInterval(this._autoTimer);
    cancelAnimationFrame(this._glideRequest);
    this._hint.classList.add("webtween-spin-hint-gone");
  };
  Spin360.prototype._glide = function(speed) {
    var self = this, position = this.Current, last = performance.now();
    (function frame(now) {
      var seconds2 = (now - last) / 1e3;
      last = now;
      speed *= Math.pow(0.04, seconds2);
      position += speed * seconds2;
      self.Show(Math.round(position));
      if (Math.abs(speed) > 1) self._glideRequest = requestAnimationFrame(frame);
    })(last);
  };
  Spin360.prototype.Show = function(n) {
    var count = this.Frames.length;
    var i = (Math.round(n) % count + count) % count;
    if (i === this.Current && this._img.getAttribute("src")) return;
    this.Current = i;
    this._img.src = this.Frames[i];
    this.Instance.setAttribute("aria-valuenow", String(i));
    this.Instance.setAttribute("aria-valuetext", Math.round(i / count * 360) + " degrees");
    this.Changed._fire(i);
  };
  Spin360.prototype.Destroy = function() {
    this._touched();
    this.Instance.remove();
  };
  Spin360.prototype.show = Spin360.prototype.Show;
  Spin360.prototype.destroy = Spin360.prototype.Destroy;
  Spin360["new"] = function(frames, settings) {
    return new Spin360(frames, settings);
  };
  var SPIN_CSS = [
    ".webtween-spin { position: relative; cursor: grab; touch-action: pan-y; user-select: none; }",
    ".webtween-spin-dragging { cursor: grabbing; }",
    ".webtween-spin img { display: block; width: 100%; height: 100%; object-fit: contain; pointer-events: none; }",
    ".webtween-spin:focus-visible { outline: 3px solid currentColor; outline-offset: 4px; }",
    ".webtween-spin-hint {",
    "  position: absolute; left: 50%; bottom: 12px; transform: translateX(-50%);",
    "  padding: 6px 12px; background: rgba(0, 0, 0, 0.6); color: #fff;",
    "  font: 600 13px/1.4 system-ui, sans-serif; pointer-events: none; transition: opacity 0.4s;",
    "}",
    ".webtween-spin-hint-gone { opacity: 0; }"
  ].join("\n");

  // src/hidden/three/colors.js
  var painter = null;
  var known = {};
  function colorToNumbers(value, what) {
    if (Array.isArray(value) && value.length >= 3) return [value[0], value[1], value[2]];
    var text = String(value);
    if (known[text]) return known[text].slice();
    if (!painter) {
      var canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      painter = canvas.getContext("2d", { willReadFrequently: true });
    }
    var results = ["#010203", "#fefdfc"].map(function(start) {
      painter.clearRect(0, 0, 1, 1);
      painter.fillStyle = start;
      painter.fillStyle = text;
      painter.fillRect(0, 0, 1, 1);
      return Array.prototype.slice.call(painter.getImageData(0, 0, 1, 1).data, 0, 3);
    });
    if (results[0].join() !== results[1].join()) {
      throw oops((what || "Color") + ' should be a colour, like Color3.fromRGB(255, 120, 0) or "tomato". You gave: ' + value);
    }
    known[text] = results[0].map(function(n) {
      return n / 255;
    });
    return known[text].slice();
  }

  // src/hidden/three/props.js
  function defineProps(Thing, spec) {
    Object.keys(spec).forEach(function(name) {
      var kind = spec[name];
      Object.defineProperty(Thing.prototype, name, {
        configurable: true,
        enumerable: true,
        get: function() {
          var v = this._v[name];
          if (kind === "vector") return new Vector3(v[0], v[1], v[2]);
          if (kind === "color") return "rgb(" + v.map(function(n) {
            return Math.round(n * 255);
          }).join(", ") + ")";
          return v[0];
        },
        set: function(value) {
          this._v[name] = toNumbers(kind, value, name);
          this._changed(name);
        }
      });
    });
    Thing.prototype._tweenProp = function(name) {
      var key = null;
      Object.keys(spec).forEach(function(k) {
        if (k.toLowerCase() === String(name).toLowerCase()) key = k;
      });
      if (!key) return null;
      var self = this, kind = spec[key];
      return {
        key,
        parse: function(value) {
          return toNumbers(kind, value, key);
        },
        read: function() {
          return self._v[key].slice();
        },
        write: function(numbers) {
          self._v[key] = numbers;
          self._changed(key);
        }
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

  // src/hidden/three/gl.js
  var VERTEX = [
    "#version 300 es",
    "in vec3 aPos; in vec3 aNormal; in vec2 aUV; in vec4 aColor;",
    "uniform mat4 uModel, uViewProj; uniform mat3 uNormalMat;",
    "out vec3 vNormal; out vec3 vWorld; out vec2 vUV; out vec4 vColor;",
    "void main() {",
    "  vec4 world = uModel * vec4(aPos, 1.0);",
    "  vWorld = world.xyz; vNormal = uNormalMat * aNormal; vUV = aUV; vColor = aColor;",
    "  gl_Position = uViewProj * world;",
    "}"
  ].join("\n");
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
    "  outColor = vec4(col * base.a, base.a);",
    // the page expects colours pre-multiplied by see-through-ness
    "}"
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
    [
      "uModel",
      "uViewProj",
      "uNormalMat",
      "uColor",
      "uTex",
      "uHasTex",
      "uCutoff",
      "uLightDir",
      "uLightColor",
      "uBrightness",
      "uAmbient",
      "uCamPos",
      "uShine",
      "uSpec",
      "uUnlit"
    ].forEach(function(name) {
      u[name] = gl.getUniformLocation(program, name);
    });
    return { program, u };
  }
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
      vao,
      count: geometry.indices.length,
      texture,
      hasColors: !!geometry.colors,
      buffers: [ib]
    };
  }

  // src/hidden/three/math.js
  function identity() {
    var m = new Float32Array(16);
    m[0] = m[5] = m[10] = m[15] = 1;
    return m;
  }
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
  function rotation(xDeg, yDeg, zDeg) {
    var r = Math.PI / 180;
    var cx = Math.cos(xDeg * r), sx = Math.sin(xDeg * r);
    var cy = Math.cos(yDeg * r), sy = Math.sin(yDeg * r);
    var cz = Math.cos(zDeg * r), sz = Math.sin(zDeg * r);
    var turnX = identity(), turnY = identity(), turnZ = identity();
    turnX[5] = cx;
    turnX[6] = sx;
    turnX[9] = -sx;
    turnX[10] = cx;
    turnY[0] = cy;
    turnY[2] = -sy;
    turnY[8] = sy;
    turnY[10] = cy;
    turnZ[0] = cz;
    turnZ[1] = sz;
    turnZ[4] = -sz;
    turnZ[5] = cz;
    return multiply(turnY, multiply(turnX, turnZ));
  }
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
    var f = 1 / Math.tan(fovDeg * Math.PI / 360);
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
  function lookAt(eye, target) {
    var z = normalize([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
    var up = Math.abs(z[1]) > 0.999 ? [0, 0, -1] : [0, 1, 0];
    var x = normalize(cross(up, z));
    var y = cross(z, x);
    var m = identity();
    m[0] = x[0];
    m[4] = x[1];
    m[8] = x[2];
    m[1] = y[0];
    m[5] = y[1];
    m[9] = y[2];
    m[2] = z[0];
    m[6] = z[1];
    m[10] = z[2];
    m[12] = -dot(x, eye);
    m[13] = -dot(y, eye);
    m[14] = -dot(z, eye);
    return m;
  }
  function normalMatrix(m) {
    var a00 = m[0], a01 = m[4], a02 = m[8];
    var a10 = m[1], a11 = m[5], a12 = m[9];
    var a20 = m[2], a21 = m[6], a22 = m[10];
    var c00 = a11 * a22 - a12 * a21, c01 = a12 * a20 - a10 * a22, c02 = a10 * a21 - a11 * a20;
    var c10 = a02 * a21 - a01 * a22, c11 = a00 * a22 - a02 * a20, c12 = a01 * a20 - a00 * a21;
    var c20 = a01 * a12 - a02 * a11, c21 = a02 * a10 - a00 * a12, c22 = a00 * a11 - a01 * a10;
    var det = a00 * c00 + a01 * c01 + a02 * c02 || 1;
    var out = new Float32Array(9);
    out[0] = c00 / det;
    out[3] = c01 / det;
    out[6] = c02 / det;
    out[1] = c10 / det;
    out[4] = c11 / det;
    out[7] = c12 / det;
    out[2] = c20 / det;
    out[5] = c21 / det;
    out[8] = c22 / det;
    return out;
  }
  function transformPoint(m, x, y, z) {
    return [
      m[0] * x + m[4] * y + m[8] * z + m[12],
      m[1] * x + m[5] * y + m[9] * z + m[13],
      m[2] * x + m[6] * y + m[10] * z + m[14]
    ];
  }

  // src/public/3d/Render3D.js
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
    this._gpu = /* @__PURE__ */ new Map();
    this.Instance = document.createElement("div");
    this.Instance.className = "webtween-3d";
    var height = settings.Height === void 0 ? 400 : settings.Height;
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
      this._sizeWatcher = new ResizeObserver(function() {
        self._changed();
      });
      this._sizeWatcher.observe(this.Instance);
    }
    if (window.IntersectionObserver) {
      this._screenWatcher = new IntersectionObserver(function(entries) {
        self._onScreen = entries[entries.length - 1].isIntersecting;
        if (self._onScreen && self._missedFrame) self._changed();
      });
      this._screenWatcher.observe(this.Instance);
    }
    if (settings.DragToRotate) this._letDrag();
    this._changed();
  }
  Render3D.prototype._changed = function() {
    if (this._frame !== null || !this._gl) return;
    var self = this;
    this._frame = requestAnimationFrame(function() {
      self._frame = null;
      self._draw();
    });
  };
  Render3D.prototype.Render = function() {
    if (this._gl) this._draw();
  };
  Render3D.prototype._draw = function() {
    if (!this._onScreen) {
      this._missedFrame = true;
      return;
    }
    this._missedFrame = false;
    var gl = this._gl, canvas = this.Canvas;
    var ratio2 = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(canvas.clientWidth * ratio2));
    var h = Math.max(1, Math.round(canvas.clientHeight * ratio2));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var cam = this.Camera._v, light = this.Light._v;
    var eye = cam.Position;
    var viewProj = multiply(perspective(cam.FieldOfView[0], w / h, 0.05, 1e3), lookAt(eye, cam.LookAt));
    var list = [];
    this._children.forEach(function(child) {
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
    var solid = list.filter(function(d) {
      return !d.seeThrough;
    });
    var seeThrough = list.filter(function(d) {
      return d.seeThrough;
    });
    seeThrough.forEach(function(d) {
      var dx = d.matrix[12] - eye[0], dy = d.matrix[13] - eye[1], dz = d.matrix[14] - eye[2];
      d.distance = dx * dx + dy * dy + dz * dz;
    });
    seeThrough.sort(function(a, b) {
      return b.distance - a.distance;
    });
    var self = this;
    gl.depthMask(true);
    solid.forEach(function(d) {
      self._drawOne(d);
    });
    gl.depthMask(false);
    seeThrough.forEach(function(d) {
      self._drawOne(d);
    });
    gl.depthMask(true);
  };
  Render3D.prototype._drawOne = function(d) {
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
  Render3D.prototype._letDrag = function() {
    var self = this, canvas = this.Canvas, last = null;
    canvas.classList.add("webtween-3d-drag");
    function move(e) {
      if (!last) return;
      var dx = e.clientX - last.x, dy = e.clientY - last.y;
      last = { x: e.clientX, y: e.clientY };
      var cam = self.Camera._v;
      var o = [cam.Position[0] - cam.LookAt[0], cam.Position[1] - cam.LookAt[1], cam.Position[2] - cam.LookAt[2]];
      var r = Math.sqrt(o[0] * o[0] + o[1] * o[1] + o[2] * o[2]) || 1;
      var turn = Math.atan2(o[0], o[2]) - dx * 8e-3;
      var tilt = Math.max(-1.45, Math.min(1.45, Math.asin(o[1] / r) + dy * 8e-3));
      self.Camera._v.Position = [
        cam.LookAt[0] + r * Math.cos(tilt) * Math.sin(turn),
        cam.LookAt[1] + r * Math.sin(tilt),
        cam.LookAt[2] + r * Math.cos(tilt) * Math.cos(turn)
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
    this._onPointerDown = function(e) {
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
  Render3D.prototype.Add = function(element) {
    if (!element || !element._isElement3D) throw oops('Add needs an Element3D, like scene.Add(new Element3D({ Shape: "Cube" })).');
    element.Parent = this;
    return element;
  };
  Render3D.prototype.GetChildren = function() {
    return this._children.slice();
  };
  Render3D.prototype.Destroy = function() {
    this._children.slice().forEach(function(child) {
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
  Render3D["new"] = function(settings) {
    return new Render3D(settings);
  };
  function Camera3D(scene, settings) {
    this._scene = scene;
    this._v = { Position: [0, 1.5, 5], LookAt: [0, 0, 0], FieldOfView: [45] };
    setAll(this, settings, ["Position", "LookAt", "FieldOfView"]);
  }
  defineProps(Camera3D, { Position: "vector", LookAt: "vector", FieldOfView: "number" });
  Camera3D.prototype._changed = function() {
    this._scene._changed();
  };
  Camera3D.prototype.Name = "Camera";
  function Light3D(scene, settings) {
    this._scene = scene;
    this._v = { Direction: [-0.6, -1, -0.5], Color: [1, 1, 1], Brightness: [0.9], Ambient: [0.45] };
    setAll(this, settings, ["Direction", "Color", "Brightness", "Ambient"]);
  }
  defineProps(Light3D, { Direction: "vector", Color: "color", Brightness: "number", Ambient: "number" });
  Light3D.prototype._changed = function() {
    this._scene._changed();
  };
  Light3D.prototype.Name = "Light";
  function setAll(thing, settings, names) {
    names.forEach(function(name) {
      if (settings[name] !== void 0) thing[name] = settings[name];
    });
  }
  var RENDER_3D_CSS = [
    ".webtween-3d { position: relative; width: 100%; }",
    ".webtween-3d > canvas { display: block; width: 100%; height: 100%; }",
    ".webtween-3d > canvas.webtween-3d-drag { cursor: grab; touch-action: pan-y; }",
    ".webtween-3d > canvas.webtween-3d-dragging { cursor: grabbing; }"
  ].join("\n");

  // src/hidden/three/shapes.js
  var SEGMENTS = 64;
  function spin(parts) {
    var positions = [], normals = [], uvs = [], indices = [];
    parts.forEach(function(rows) {
      var first = positions.length / 3;
      rows.forEach(function(row) {
        for (var j = 0; j <= SEGMENTS; j++) {
          var turn = j / SEGMENTS * Math.PI * 2;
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
      indices: new Uint32Array(indices)
    };
  }
  function flatRow(r, y, up, v) {
    return { r, y, nr: 0, ny: up ? 1 : -1, v };
  }
  function makeCube() {
    var faces = [
      { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
      { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
      { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
      { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
      { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
      { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] }
    ];
    var corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    var positions = [], normals = [], uvs = [], indices = [];
    faces.forEach(function(f, i) {
      corners.forEach(function(c) {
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
      var down = i / ROWS * Math.PI;
      rows.push({ r: Math.sin(down) * 0.5, y: Math.cos(down) * 0.5, nr: Math.sin(down), ny: Math.cos(down), v: i / ROWS });
    }
    return spin([rows]);
  }
  function makeCylinder() {
    return spin([
      [flatRow(0, 0.5, true, 0), flatRow(0.5, 0.5, true, 0)],
      [{ r: 0.5, y: 0.5, nr: 1, ny: 0, v: 0 }, { r: 0.5, y: -0.5, nr: 1, ny: 0, v: 1 }],
      [flatRow(0.5, -0.5, false, 1), flatRow(0, -0.5, false, 1)]
    ]);
  }
  function makeCone() {
    var len = Math.sqrt(1.25);
    return spin([
      [{ r: 0, y: 0.5, nr: 1 / len, ny: 0.5 / len, v: 0 }, { r: 0.5, y: -0.5, nr: 1 / len, ny: 0.5 / len, v: 1 }],
      [flatRow(0.5, -0.5, false, 1), flatRow(0, -0.5, false, 1)]
    ]);
  }
  function makeTorus() {
    var RING = 0.35, TUBE = 0.15, rows = [], AROUND = 32;
    for (var i = 0; i <= AROUND; i++) {
      var a = i / AROUND * Math.PI * 2;
      rows.push({ r: RING + TUBE * Math.cos(a), y: -TUBE * Math.sin(a), nr: Math.cos(a), ny: -Math.sin(a), v: i / AROUND });
    }
    return spin([rows]);
  }
  function makePlane() {
    return pack(
      [-0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5],
      [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      [0, 1, 1, 1, 1, 0, 0, 0],
      [0, 1, 2, 0, 2, 3]
    );
  }
  var SHAPES = {
    Cube: { make: makeCube, natural: [1, 1, 1], size: [1, 1, 1] },
    Sphere: { make: makeSphere, natural: [1, 1, 1], size: [1, 1, 1] },
    Cylinder: { make: makeCylinder, natural: [1, 1, 1], size: [1, 1, 1] },
    Cone: { make: makeCone, natural: [1, 1, 1], size: [1, 1, 1] },
    Torus: { make: makeTorus, natural: [1, 0.3, 1], size: [1, 0.3, 1] },
    Plane: { make: makePlane, natural: [1, 0, 1], size: [4, 0, 4] }
  };
  var SHAPE_NAMES = {
    cube: "Cube",
    box: "Cube",
    block: "Cube",
    sphere: "Sphere",
    ball: "Sphere",
    cylinder: "Cylinder",
    cone: "Cone",
    torus: "Torus",
    taurus: "Torus",
    donut: "Torus",
    doughnut: "Torus",
    ring: "Torus",
    plane: "Plane",
    floor: "Plane"
  };
  var made3 = {};
  function shapeGeometry(name) {
    if (!made3[name]) made3[name] = SHAPES[name].make();
    return made3[name];
  }

  // src/hidden/three/models.js
  var cache = {};
  function loadModel(url) {
    if (!cache[url]) {
      cache[url] = fetch(url).then(function(response) {
        if (!response.ok) throw oops(`Couldn't load the model "` + url + '" (the server said ' + response.status + ").");
        return response.arrayBuffer();
      }).then(function(bytes) {
        var kind = kindOf(url, bytes);
        if (kind === "glb") return readGlb(bytes, url);
        if (kind === "gltf") return readGltf(JSON.parse(new TextDecoder().decode(bytes)), null, url);
        if (kind === "obj") return readObj(new TextDecoder().decode(bytes));
        throw oops('"' + url + `" isn't a model WebTween can read. Use a .glb, .gltf or .obj file.`);
      }).then(finishModel);
      cache[url].catch(function() {
        delete cache[url];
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
  function readGlb(bytes, url) {
    var view = new DataView(bytes);
    var json = null, bin = null, at = 12;
    while (at < bytes.byteLength) {
      var length = view.getUint32(at, true);
      var type = view.getUint32(at + 4, true);
      if (type === 1313821514) json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, at + 8, length)));
      else if (type === 5130562) bin = bytes.slice(at + 8, at + 8 + length);
      at += 8 + length;
    }
    if (!json) throw oops('"' + url + '" looks like a .glb file but has nothing in it.');
    return readGltf(json, bin, url);
  }
  function readGltf(gltf, glbBuffer, url) {
    var needs = (gltf.extensionsRequired || []).filter(function(name) {
      return ["KHR_materials_unlit", "KHR_texture_transform", "KHR_materials_emissive_strength", "KHR_mesh_quantization"].indexOf(name) < 0;
    });
    if (needs.length) {
      throw oops(
        '"' + url + '" needs ' + needs.join(", ") + ", which WebTween can't read." + (needs.join().indexOf("draco") >= 0 || needs.join().indexOf("meshopt") >= 0 ? ` It's compressed: export it again without compression (in Blender, untick "Compression").` : "")
      );
    }
    var buffers = Promise.all(
      (gltf.buffers || []).map(function(buffer, i) {
        if (buffer.uri === void 0) return glbBuffer;
        return fetch(new URL(buffer.uri, new URL(url, location.href)).href).then(function(r) {
          if (!r.ok) throw oops(`Couldn't load "` + buffer.uri + '", which the model "' + url + '" needs.');
          return r.arrayBuffer();
        });
      })
    );
    return buffers.then(function(buffers2) {
      var images = (gltf.images || []).map(function(image, i) {
        return function() {
          if (image._loading) return image._loading;
          var blob;
          if (image.bufferView !== void 0) {
            var bv = gltf.bufferViews[image.bufferView];
            blob = Promise.resolve(new Blob([new Uint8Array(buffers2[bv.buffer], bv.byteOffset || 0, bv.byteLength)], { type: image.mimeType }));
          } else {
            blob = fetch(new URL(image.uri, new URL(url, location.href)).href).then(function(r) {
              return r.blob();
            });
          }
          image._loading = blob.then(function(b) {
            return createImageBitmap(b);
          }).catch(function() {
            console.warn('WebTween: a picture in the model "' + url + `" didn't load, so it'll be plain.`);
            return null;
          });
          return image._loading;
        };
      });
      var parts = [], waiting = [];
      var scene = gltf.scenes ? gltf.scenes[gltf.scene || 0] : null;
      var roots = scene ? scene.nodes : (gltf.nodes || []).map(function(n, i) {
        return i;
      });
      function visit(nodeIndex, parentMatrix) {
        var node = gltf.nodes[nodeIndex];
        var local;
        if (node.matrix) local = new Float32Array(node.matrix);
        else {
          var t = node.translation || [0, 0, 0], r = node.rotation || [0, 0, 0, 1], s = node.scale || [1, 1, 1];
          local = multiply(translation(t[0], t[1], t[2]), multiply(fromQuaternion(r), scaling(s[0], s[1], s[2])));
        }
        var world = multiply(parentMatrix, local);
        if (node.mesh !== void 0) {
          gltf.meshes[node.mesh].primitives.forEach(function(prim) {
            var part = readPrimitive(gltf, buffers2, prim, world);
            if (!part) return;
            parts.push(part);
            var material = prim.material !== void 0 ? gltf.materials[prim.material] : null;
            var texture = readMaterial(gltf, material, part);
            if (texture !== null && images[texture]) {
              waiting.push(images[texture]().then(function(bitmap) {
                part.image = bitmap;
              }));
            }
          });
        }
        (node.children || []).forEach(function(child) {
          visit(child, world);
        });
      }
      roots.forEach(function(i) {
        visit(i, identity());
      });
      return Promise.all(waiting).then(function() {
        return parts;
      });
    });
  }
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
    if (pbr.roughnessFactor !== void 0) part.roughness = pbr.roughnessFactor;
    if (pbr.metallicFactor !== void 0) part.metallic = pbr.metallicFactor;
    part.alphaMode = material.alphaMode || "OPAQUE";
    if (material.alphaCutoff !== void 0) part.alphaCutoff = material.alphaCutoff;
    part.unlit = !!(material.extensions && material.extensions.KHR_materials_unlit);
    if (!pbr.baseColorTexture) return null;
    var tex = gltf.textures[pbr.baseColorTexture.index];
    return tex && tex.source !== void 0 ? tex.source : null;
  }
  var COUNT = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  var TYPES = {
    5120: [Int8Array, 127],
    5121: [Uint8Array, 255],
    5122: [Int16Array, 32767],
    5123: [Uint16Array, 65535],
    5125: [Uint32Array, 1],
    5126: [Float32Array, 1]
  };
  function readAccessor(gltf, buffers, index) {
    var acc = gltf.accessors[index];
    var size = COUNT[acc.type];
    var out = new Float32Array(acc.count * size);
    if (acc.bufferView === void 0) return out;
    var bv = gltf.bufferViews[acc.bufferView];
    var Kind = TYPES[acc.componentType][0];
    var scale = acc.normalized ? TYPES[acc.componentType][1] : 1;
    var stride = bv.byteStride || size * Kind.BYTES_PER_ELEMENT;
    var data = new DataView(buffers[bv.buffer], (bv.byteOffset || 0) + (acc.byteOffset || 0));
    var getters = {
      5120: "getInt8",
      5121: "getUint8",
      5122: "getInt16",
      5123: "getUint16",
      5125: "getUint32",
      5126: "getFloat32"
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
    if (prim.mode !== void 0 && prim.mode !== 4) return null;
    var attrs = prim.attributes;
    if (attrs.POSITION === void 0) return null;
    var raw = readAccessor(gltf, buffers, attrs.POSITION);
    var count = raw.length / 3;
    var indices;
    if (prim.indices !== void 0) indices = Uint32Array.from(readAccessor(gltf, buffers, prim.indices));
    else {
      indices = new Uint32Array(count);
      for (var i = 0; i < count; i++) indices[i] = i;
    }
    var positions = new Float32Array(raw.length);
    for (var p = 0; p < count; p++) {
      var moved = transformPoint(world, raw[p * 3], raw[p * 3 + 1], raw[p * 3 + 2]);
      positions[p * 3] = moved[0];
      positions[p * 3 + 1] = moved[1];
      positions[p * 3 + 2] = moved[2];
    }
    var normals;
    if (attrs.NORMAL !== void 0) {
      var rawN = readAccessor(gltf, buffers, attrs.NORMAL);
      var nm = normalMatrix(world);
      normals = new Float32Array(rawN.length);
      for (var n = 0; n < count; n++) {
        var x = rawN[n * 3], y = rawN[n * 3 + 1], z = rawN[n * 3 + 2];
        var turned = normalize([
          nm[0] * x + nm[3] * y + nm[6] * z,
          nm[1] * x + nm[4] * y + nm[7] * z,
          nm[2] * x + nm[5] * y + nm[8] * z
        ]);
        normals[n * 3] = turned[0];
        normals[n * 3 + 1] = turned[1];
        normals[n * 3 + 2] = turned[2];
      }
    } else {
      normals = makeNormals(positions, indices);
    }
    if (determinant(world) < 0) {
      for (var t = 0; t < indices.length; t += 3) {
        var keep = indices[t + 1];
        indices[t + 1] = indices[t + 2];
        indices[t + 2] = keep;
      }
    }
    var colors = null;
    if (attrs.COLOR_0 !== void 0) {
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
      positions,
      normals,
      uvs: attrs.TEXCOORD_0 !== void 0 ? readAccessor(gltf, buffers, attrs.TEXCOORD_0) : null,
      colors,
      indices,
      image: null
    };
  }
  function determinant(m) {
    return m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);
  }
  function makeNormals(positions, indices) {
    var normals = new Float32Array(positions.length);
    for (var i = 0; i < indices.length; i += 3) {
      var a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
      var e1 = [positions[b] - positions[a], positions[b + 1] - positions[a + 1], positions[b + 2] - positions[a + 2]];
      var e2 = [positions[c] - positions[a], positions[c + 1] - positions[a + 1], positions[c + 2] - positions[a + 2]];
      var n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      [a, b, c].forEach(function(v) {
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
        var corners = bits.slice(1).map(function(corner) {
          var ids = corner.split("/");
          var pick4 = function(id, list) {
            if (!id) return null;
            var n = parseInt(id, 10);
            return list[n < 0 ? list.length + n : n - 1] || null;
          };
          return { v: pick4(ids[0], vs), vt: pick4(ids[1], vts), vn: pick4(ids[2], vns) };
        });
        for (var k = 1; k < corners.length - 1; k++) {
          [corners[0], corners[k], corners[k + 1]].forEach(function(c) {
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
        indices,
        image: null,
        color: [1, 1, 1, 1],
        alphaMode: "OPAQUE",
        alphaCutoff: 0.5,
        roughness: 0.6,
        metallic: 0,
        unlit: false
      }
    ];
  }
  function weld(positions, indices) {
    var seen = {}, out = new Uint32Array(indices.length);
    for (var i = 0; i < indices.length; i++) {
      var v = indices[i] * 3;
      var key = positions[v].toFixed(5) + "," + positions[v + 1].toFixed(5) + "," + positions[v + 2].toFixed(5);
      if (seen[key] === void 0) seen[key] = indices[i];
      out[i] = seen[key];
    }
    return out;
  }
  function finishModel(parts) {
    if (!parts.length) throw oops("That model has no shapes in it that WebTween can draw.");
    var min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    parts.forEach(function(part) {
      var p = part.positions;
      for (var i = 0; i < p.length; i += 3) {
        for (var k = 0; k < 3; k++) {
          if (p[i + k] < min[k]) min[k] = p[i + k];
          if (p[i + k] > max[k]) max[k] = p[i + k];
        }
      }
    });
    return { parts, min, max };
  }

  // src/public/3d/Element3D.js
  function Element3D(settings) {
    if (!(this instanceof Element3D)) return new Element3D(settings);
    settings = settings || {};
    this._isElement3D = true;
    this._children = [];
    this._parent = null;
    this._visible = settings.Visible !== false;
    this.Loaded = new Signal();
    this.IsLoaded = false;
    var shape = settings.Model ? null : readShape(settings.Shape === void 0 ? "Cube" : settings.Shape);
    this._shape = shape;
    this._v = {
      Position: [0, 0, 0],
      Rotation: [0, 0, 0],
      Size: shape ? SHAPES[shape].size.slice() : [1, 1, 1],
      Color: [0.8, 0.8, 0.82],
      Transparency: [0]
    };
    this._ownColor = settings.Color !== void 0;
    var self = this;
    ["Position", "Rotation", "Size", "Color", "Transparency"].forEach(function(name) {
      if (settings[name] !== void 0) self[name] = settings[name];
    });
    this.Material = settings.Material === void 0 ? settings.Model ? "Auto" : "Plastic" : settings.Material;
    this.Name = settings.Name || shape || String(settings.Model).split("/").pop();
    if (settings.Model) {
      this.Model = settings.Model;
      loadModel(settings.Model).then(
        function(model) {
          self._model = model;
          self._loaded();
        },
        function(err) {
          console.error(err && err.message ? err.message : err);
        }
      );
    } else {
      Promise.resolve().then(function() {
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
    Neon: { spec: 0, shine: 1, unlit: true }
  };
  function readShape(name) {
    var shape = SHAPE_NAMES[String(name).toLowerCase()];
    if (!shape) throw oops('"' + name + `" isn't a shape. Try one of: ` + Object.keys(SHAPES).join(", ") + ".");
    return shape;
  }
  Element3D.prototype._loaded = function() {
    this.IsLoaded = true;
    this._changed();
    this.Loaded._fire();
  };
  Element3D.prototype._sceneOf = function() {
    var at = this._parent;
    while (at && !at._isScene) at = at._parent;
    return at;
  };
  Element3D.prototype._changed = function(name) {
    if (name === "Color") this._ownColor = true;
    var scene = this._sceneOf();
    if (scene) scene._changed();
  };
  Object.defineProperty(Element3D.prototype, "Shape", {
    get: function() {
      return this._shape;
    },
    set: function(value) {
      if (!this._shape) throw oops("This Element3D is a Model, so it can't change Shape. Make a new Element3D instead.");
      this._shape = readShape(value);
      this._changed();
    }
  });
  Object.defineProperty(Element3D.prototype, "Material", {
    get: function() {
      return this._material;
    },
    set: function(value) {
      this._material = pickName(value, MATERIALS, "Material");
      this._changed();
    }
  });
  Object.defineProperty(Element3D.prototype, "Visible", {
    get: function() {
      return this._visible;
    },
    set: function(value) {
      this._visible = !!value;
      this._changed();
    }
  });
  Object.defineProperty(Element3D.prototype, "Parent", {
    get: function() {
      return this._parent;
    },
    set: function(value) {
      if (value === void 0) value = null;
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
    }
  });
  Element3D.prototype._collect = function(parentMatrix, list) {
    if (!this._visible) return;
    var v = this._v;
    var place = multiply(translation(v.Position[0], v.Position[1], v.Position[2]), rotation(v.Rotation[0], v.Rotation[1], v.Rotation[2]));
    var world = parentMatrix ? multiply(parentMatrix, place) : place;
    var self = this;
    this._children.forEach(function(child) {
      child._collect(world, list);
    });
    var see = 1 - Math.max(0, Math.min(1, v.Transparency[0]));
    if (see <= 0) return;
    var look = LOOKS[this._material] || (this._shape ? LOOKS.Plastic : null);
    if (this._shape) {
      var natural = SHAPES[this._shape].natural;
      var stretch = scaling(
        natural[0] ? v.Size[0] / natural[0] : 1,
        natural[1] ? v.Size[1] / natural[1] : 1,
        natural[2] ? v.Size[2] / natural[2] : 1
      );
      list.push({
        geometry: shapeGeometry(this._shape),
        matrix: multiply(world, stretch),
        color: [v.Color[0], v.Color[1], v.Color[2], see],
        seeThrough: see < 1,
        cutoff: -1,
        spec: look.spec,
        shine: look.shine,
        unlit: !!look.unlit
      });
      return;
    }
    var model = this._model;
    if (!model) return;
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
        translation(-(model.min[0] + model.max[0]) / 2, -(model.min[1] + model.max[1]) / 2, -(model.min[2] + model.max[2]) / 2)
      )
    );
    model.parts.forEach(function(part) {
      var color = self._ownColor ? [v.Color[0], v.Color[1], v.Color[2], 1] : part.color.slice();
      color[3] *= see;
      var smooth = 1 - part.roughness;
      var partLook = look || { spec: smooth * smooth * 0.8, shine: 8 + smooth * 90, unlit: part.unlit };
      list.push({
        geometry: part,
        matrix,
        color,
        seeThrough: color[3] < 1 || part.alphaMode === "BLEND",
        cutoff: part.alphaMode === "MASK" ? part.alphaCutoff : -1,
        spec: partLook.spec,
        shine: partLook.shine,
        unlit: !!partLook.unlit
      });
    });
  };
  Element3D.prototype.GetChildren = function() {
    return this._children.slice();
  };
  Element3D.prototype.Destroy = function() {
    this._children.slice().forEach(function(child) {
      child.Destroy();
    });
    this.Parent = null;
  };
  Element3D.prototype.getChildren = Element3D.prototype.GetChildren;
  Element3D.prototype.destroy = Element3D.prototype.Destroy;
  Element3D["new"] = function(settings) {
    return new Element3D(settings);
  };

  // src/index.js
  var WebTween = {
    // animation
    TweenService,
    TweenInfo,
    Enum,
    Color3,
    Vector3,
    Tween,
    Timeline,
    ScrollableFrame,
    Reveal,
    Parallax,
    TextReveal,
    TextRotator,
    CountUp,
    // elements
    Card,
    ImageCard,
    Countdown,
    OpeningHours,
    AddToCalendar,
    // build references
    Carousel,
    Slideshow,
    Marquee,
    Tabs,
    Accordion,
    Lightbox,
    CompareSlider,
    Hotspots,
    Spin360,
    // 3D
    Render3D,
    Element3D
  };
  window.WebTween = WebTween;
  Object.keys(WebTween).forEach(function(name) {
    if (name !== "Tween" && window[name] === void 0) window[name] = WebTween[name];
  });
})();
