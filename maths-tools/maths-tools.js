/* MNP Maths Tools - free, local calculation, no external library. Safe parser (no eval). */
(function (global) {
'use strict';
function fmt(n) {
  if (n === null || n === undefined || (typeof n === 'number' && !isFinite(n))) return String(n);
  if (typeof n !== 'number') return String(n);
  var r = Math.round(n * 1e10) / 1e10;
  if (Object.is(r, -0)) r = 0;
  if (Math.abs(r) >= 1e15 || (r !== 0 && Math.abs(r) < 1e-9)) return r.toExponential(6).replace(/\.?0+e/, 'e');
  return String(r);
}
function gcd(a, b) { a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b)); while (b) { var t = a % b; a = b; b = t; } return a || 1; }

/* ---------- Safe expression parser (BODMAS) ---------- */
function tokenize(s) {
  var out = [], i = 0;
  s = String(s).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi').replace(/√/g, 'sqrt');
  while (i < s.length) {
    var c = s[i];
    if (c === ' ' || c === '\t') { i++; continue; }
    if (/[0-9.]/.test(c)) {
      var j = i, dots = 0;
      while (j < s.length && /[0-9.]/.test(s[j])) { if (s[j] === '.') dots++; j++; }
      if (dots > 1) throw new Error('Wrong number: one number cannot have two dots.');
      out.push({ t: 'num', v: parseFloat(s.slice(i, j)) }); i = j; continue;
    }
    if (/[a-zA-Z]/.test(c)) {
      var k = i; while (k < s.length && /[a-zA-Z]/.test(s[k])) k++;
      out.push({ t: 'name', v: s.slice(i, k).toLowerCase() }); i = k; continue;
    }
    if ('+-*/^%(),'.indexOf(c) >= 0) { out.push({ t: c, v: c }); i++; continue; }
    throw new Error('Galat chinh "' + c + '" hai. Sirf number aur + - × ÷ ^ ( ) use karo.');
  }
  return out;
}
function evaluateExpression(expr, xValue, useRadians) {
  if (expr === null || String(expr).trim() === '') throw new Error('Write something first, then press =.');
  var toks = tokenize(expr), pos = 0;
  function peek() { return toks[pos]; }
  function next() { return toks[pos++]; }
  function expect(t) { var tk = next(); if (!tk || tk.t !== t) throw new Error('You forgot to close a bracket. Keep ( and ) equal.'); }
  function parseExpr() {
    var v = parseTerm();
    while (peek() && (peek().t === '+' || peek().t === '-')) { var op = next().t, r = parseTerm(); v = op === '+' ? v + r : v - r; }
    return v;
  }
  function parseTerm() {
    var v = parsePower();
    for (;;) {
      var tk = peek();
      if (tk && (tk.t === '*' || tk.t === '/')) {
        next(); var r = parsePower();
        if (tk.t === '/') { if (r === 0) throw new Error('Division by zero is not possible. Write another number.'); v = v / r; }
        else v = v * r;
      } else if (tk && (tk.t === '(' || tk.t === 'name')) { v = v * parsePower(); }
      else break;
    }
    return v;
  }
  function parsePower() {
    var v = parseUnary();
    if (peek() && peek().t === '^') { next(); var e = parsePower(); v = Math.pow(v, e); }
    return v;
  }
  function parseUnary() {
    var tk = peek();
    if (tk && tk.t === '-') { next(); return -parseUnary(); }
    if (tk && tk.t === '+') { next(); return parseUnary(); }
    return parsePostfix();
  }
  function parsePostfix() {
    var v = parsePrimary();
    while (peek() && peek().t === '%') { next(); v = v / 100; }
    return v;
  }
  var FUNCS = {
    sin: function (a) { return Math.sin(useRadians ? a : a * Math.PI / 180); },
    cos: function (a) { return Math.cos(useRadians ? a : a * Math.PI / 180); },
    tan: function (a) { if (useRadians) { if (Math.abs(Math.cos(a)) < 1e-12) throw new Error('tan is undefined at this point.'); return Math.tan(a); } var m = ((a % 180) + 180) % 180; if (Math.abs(m - 90) < 1e-12) throw new Error('tan 90° is undefined.'); return Math.tan(a * Math.PI / 180); },
    log: function (a) { if (a <= 0) throw new Error('log is only for numbers greater than 0.'); return Math.log10(a); },
    ln: function (a) { if (a <= 0) throw new Error('ln is only for numbers greater than 0.'); return Math.log(a); },
    sqrt: function (a) { if (a < 0) throw new Error('Square root of a negative number is not a real number.'); return Math.sqrt(a); },
    cbrt: function (a) { return Math.cbrt(a); },
    abs: function (a) { return Math.abs(a); }
  };
  function parsePrimary() {
    var tk = next();
    if (!tk) throw new Error('Expression is incomplete. Write a number at the end.');
    if (tk.t === 'num') return tk.v;
    if (tk.t === '(') { var v = parseExpr(); expect(')'); return v; }
    if (tk.t === 'name') {
      if (tk.v === 'pi') return Math.PI;
      if (tk.v === 'e') return Math.E;
      if (tk.v === 'x') { if (xValue === undefined) throw new Error('Value of x is not given.'); return xValue; }
      if (FUNCS[tk.v]) {
        if (peek() && peek().t === '(') { next(); var a = parseExpr(); expect(')'); return FUNCS[tk.v](a); }
        return FUNCS[tk.v](parseUnary());
      }
      throw new Error('"' + tk.v + '" samajh nahi aaya. sin, cos, tan, log, sqrt, pi use kar sakte ho.');
    }
    throw new Error('A number should come here. Check the expression.');
  }
  var result = parseExpr();
  if (pos < toks.length) throw new Error('Something extra is written in the expression. Check it.');
  if (typeof result !== 'number' || isNaN(result)) throw new Error('Its answer is not a real number.');
  return result;
}

/* ---------- Pure tool calculations ---------- */
function rootCalc(n, degree) {
  degree = degree || 2;
  if (!isFinite(n)) throw new Error('Write a correct number.');
  if (!Number.isInteger(degree) || degree < 2 || degree > 10) throw new Error('Keep root as a whole number between 2 and 10.');
  if (n < 0 && degree % 2 === 0) throw new Error('Square root (or even root) of a negative number is not a real number.');
  var val = n < 0 ? -Math.pow(-n, 1 / degree) : Math.pow(n, 1 / degree);
  var nearest = Math.round(val);
  var perfect = Math.abs(Math.pow(nearest, degree) - n) < 1e-9;
  return { value: val, perfect: perfect, nearest: nearest };
}
function percentageCalc(mode, a, b) {
  if (!isFinite(a) || !isFinite(b)) throw new Error('Write both numbers correctly.');
  switch (mode) {
    case 'of': return { value: a / 100 * b, formula: a + '% of ' + b + ' = (' + a + ' ÷ 100) × ' + b };
    case 'what': if (b === 0) throw new Error('Division by zero is not possible. Total number cannot be 0.'); return { value: a / b * 100, formula: '(' + a + ' ÷ ' + b + ') × 100' };
    case 'increase': return { value: a + a * b / 100, formula: a + ' + (' + b + '% of ' + a + ')' };
    case 'decrease': return { value: a - a * b / 100, formula: a + ' − (' + b + '% of ' + a + ')' };
    case 'difference': if (a + b === 0) throw new Error('Sum of both numbers is zero, percentage difference cannot be calculated.'); return { value: Math.abs(a - b) / ((a + b) / 2) * 100, formula: '|' + a + ' − ' + b + '| ÷ ((' + a + ' + ' + b + ') ÷ 2) × 100' };
    case 'marks': if (b === 0) throw new Error('Total marks cannot be zero.'); return { value: a / b * 100, formula: '(Obtained marks ÷ Total marks) × 100 = (' + a + ' ÷ ' + b + ') × 100' };
    case 'discount': return { value: a - a * b / 100, save: a * b / 100, formula: a + ' − (' + b + '% of ' + a + ')' };
    default: throw new Error('Choose a mode.');
  }
}
function needPos(v, name) { if (!isFinite(v) || v <= 0) throw new Error(name + ' must be a number greater than 0.'); return v; }
function areaPerimeter(shape, v) {
  var pi = Math.PI, A, P, fA, fP;
  if (shape === 'square') { var s = needPos(v.a, 'Side'); A = s * s; P = 4 * s; fA = 'Side × Side'; fP = '4 × Side'; }
  else if (shape === 'rectangle') { var l = needPos(v.a, 'Length'), w = needPos(v.b, 'Width'); A = l * w; P = 2 * (l + w); fA = 'Length × Width'; fP = '2 × (Length + Width)'; }
  else if (shape === 'triangle') {
    var base = needPos(v.a, 'Base'), h = needPos(v.b, 'Height');
    A = 0.5 * base * h; fA = '½ × Base × Height';
    if (v.c > 0 && v.d > 0) { P = base + v.c + v.d; fP = 'Sum of all three sides'; } else { P = null; fP = 'Write the other two sides also for perimeter'; }
  }
  else if (shape === 'circle') { var r = needPos(v.a, 'Radius'); A = pi * r * r; P = 2 * pi * r; fA = 'π × r²'; fP = '2 × π × r (Circumference)'; }
  else if (shape === 'semicircle') { var r2 = needPos(v.a, 'Radius'); A = 0.5 * pi * r2 * r2; P = pi * r2 + 2 * r2; fA = '½ × π × r²'; fP = 'π × r + 2 × r'; }
  else if (shape === 'parallelogram') { var b2 = needPos(v.a, 'Base'), h2 = needPos(v.b, 'Height'); A = b2 * h2; fA = 'Base × Height'; if (v.c > 0) { P = 2 * (b2 + v.c); fP = '2 × (Base + Side)'; } else { P = null; fP = 'Write the side also for perimeter'; } }
  else if (shape === 'trapezium') { var p = needPos(v.a, 'First parallel side'), q = needPos(v.b, 'Second parallel side'), h3 = needPos(v.c, 'Height'); A = 0.5 * (p + q) * h3; fA = '½ × (sum of both parallel sides) × Height'; if (v.d > 0 && v.e > 0) { P = p + q + v.d + v.e; fP = 'Sum of all four sides'; } else { P = null; fP = 'Write the remaining two sides also for perimeter'; } }
  else if (shape === 'rhombus') { var d1 = needPos(v.a, 'First diagonal'), d2 = needPos(v.b, 'Second diagonal'); A = 0.5 * d1 * d2; fA = '½ × d₁ × d₂'; var side = Math.sqrt(Math.pow(d1 / 2, 2) + Math.pow(d2 / 2, 2)); P = 4 * side; fP = '4 × Side (side by Pythagoras: √((d₁/2)² + (d₂/2)²) = ' + fmt(side) + ')'; }
  else throw new Error('Choose a shape.');
  return { area: A, perimeter: P, formulaArea: fA, formulaPerimeter: fP };
}
function ageCalc(dobStr, todayStr) {
  var dob = new Date(dobStr + 'T00:00:00'), today = todayStr ? new Date(todayStr + 'T00:00:00') : new Date();
  today = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (isNaN(dob)) throw new Error('Choose a correct Date of Birth.');
  if (dob > today) throw new Error('Date of Birth is after today. Choose a correct date.');
  var y = today.getFullYear() - dob.getFullYear(), m = today.getMonth() - dob.getMonth(), d = today.getDate() - dob.getDate();
  if (d < 0) { m--; d += new Date(today.getFullYear(), today.getMonth(), 0).getDate(); }
  if (m < 0) { y--; m += 12; }
  var totalDays = Math.floor((today - dob) / 86400000);
  var next = new Date(today.getFullYear(), dob.getMonth(), dob.getDate());
  if (next < today) next = new Date(today.getFullYear() + 1, dob.getMonth(), dob.getDate());
  var daysToNext = Math.round((next - today) / 86400000);
  return { years: y, months: m, days: d, totalMonths: y * 12 + m, totalDays: totalDays, nextBirthday: next, daysToNext: daysToNext, turning: next.getFullYear() - dob.getFullYear() };
}
function sdtCalc(find, o) {
  /* o: distanceKm, timeH, speedKmh (jo chahiye wo chhod do) */
  if (find === 'speed') { needPos(o.distanceKm, 'Distance'); needPos(o.timeH, 'Time'); return { value: o.distanceKm / o.timeH, unit: 'km/h', formula: 'चाल = दूरी ÷ समय' }; }
  if (find === 'distance') { needPos(o.speedKmh, 'Speed'); needPos(o.timeH, 'Time'); return { value: o.speedKmh * o.timeH, unit: 'km', formula: 'Distance = Speed × Time' }; }
  if (find === 'time') { needPos(o.distanceKm, 'Distance'); needPos(o.speedKmh, 'Speed'); return { value: o.distanceKm / o.speedKmh, unit: 'hour', formula: 'Time = Distance ÷ Speed' }; }
  throw new Error('Choose what to calculate.');
}
var UNITS = {
  length: { label: 'Length', units: { mm: ['Millimeter (mm)', 0.001], cm: ['Centimeter (cm)', 0.01], m: ['Meter (m)', 1], km: ['Kilometer (km)', 1000], inch: ['Inch', 0.0254], ft: ['Foot (ft)', 0.3048], yard: ['Yard', 0.9144], mile: ['Mile', 1609.344] } },
  weight: { label: 'Weight', units: { mg: ['Milligram (mg)', 0.000001], g: ['Gram (g)', 0.001], kg: ['Kilogram (kg)', 1], quintal: ['Quintal', 100], tonne: ['Tonne', 1000], pound: ['Pound (lb)', 0.45359237] } },
  time: { label: 'Time', units: { s: ['Second (s)', 1], min: ['Minute (min)', 60], h: ['Hour (hr)', 3600], day: ['Day', 86400], week: ['Week', 604800] } },
  area: { label: 'Area', units: { cm2: ['Sq Centimeter (cm²)', 0.0001], m2: ['Sq Meter (m²)', 1], km2: ['Sq Kilometer (km²)', 1e6], acre: ['Acre', 4046.8564224], hectare: ['Hectare', 10000], ft2: ['Sq Foot (ft²)', 0.09290304] } },
  volume: { label: 'Volume', units: { ml: ['Milliliter (ml)', 0.001], l: ['Liter (L)', 1], m3: ['Cubic Meter (m³)', 1000], cm3: ['Cubic Centimeter (cm³)', 0.001] } },
  speed: { label: 'Speed', units: { ms: ['Meter/second (m/s)', 1], kmh: ['Kilometer/hour (km/h)', 1000 / 3600], mph: ['Mile/hour (mph)', 0.44704] } },
  temperature: { label: 'Temperature', units: { c: ['Celsius (°C)', null], f: ['Fahrenheit (°F)', null], k: ['Kelvin (K)', null] } }
};
function convertUnit(cat, from, to, val) {
  if (!isFinite(val)) throw new Error('Write a correct number.');
  if (cat === 'temperature') {
    var c = from === 'c' ? val : from === 'f' ? (val - 32) * 5 / 9 : val - 273.15;
    return to === 'c' ? c : to === 'f' ? c * 9 / 5 + 32 : c + 273.15;
  }
  var u = UNITS[cat]; if (!u || !u.units[from] || !u.units[to]) throw new Error('Choose a unit.');
  return val * u.units[from][1] / u.units[to][1];
}
function volumeCalc(shape, v) {
  var pi = Math.PI, V, S, fV, fS;
  if (shape === 'cube') { var a = needPos(v.a, 'Side'); V = a * a * a; S = 6 * a * a; fV = 'Side³'; fS = '6 × Side²'; }
  else if (shape === 'cuboid') { var l = needPos(v.a, 'Length'), w = needPos(v.b, 'Width'), h = needPos(v.c, 'Height'); V = l * w * h; S = 2 * (l * w + w * h + h * l); fV = 'Length × Width × Height'; fS = '2 × (lw + wh + hl)'; }
  else if (shape === 'cylinder') { var r = needPos(v.a, 'Radius'), h2 = needPos(v.b, 'Height'); V = pi * r * r * h2; S = 2 * pi * r * (r + h2); fV = 'π × r² × h'; fS = '2 × π × r × (r + h)'; }
  else if (shape === 'cone') { var r2 = needPos(v.a, 'Radius'), h3 = needPos(v.b, 'Height'); var slant = Math.sqrt(r2 * r2 + h3 * h3); V = pi * r2 * r2 * h3 / 3; S = pi * r2 * (r2 + slant); fV = '⅓ × π × r² × h'; fS = 'π × r × (r + l), l = √(r²+h²) = ' + fmt(slant); }
  else if (shape === 'sphere') { var r3 = needPos(v.a, 'Radius'); V = 4 / 3 * pi * Math.pow(r3, 3); S = 4 * pi * r3 * r3; fV = '4⁄3 × π × r³'; fS = '4 × π × r²'; }
  else if (shape === 'hemisphere') { var r4 = needPos(v.a, 'Radius'); V = 2 / 3 * pi * Math.pow(r4, 3); S = 3 * pi * r4 * r4; fV = '2⁄3 × π × r³'; fS = '3 × π × r² (total surface area)'; }
  else throw new Error('Choose a shape.');
  return { volume: V, surface: S, formulaVolume: fV, formulaSurface: fS };
}
function trigCalc(fn, angle, unit) {
  if (!isFinite(angle)) throw new Error('Write a correct angle number.');
  var deg = unit === 'rad' ? angle * 180 / Math.PI : angle;
  var rad = deg * Math.PI / 180, s = Math.sin(rad), c = Math.cos(rad);
  var near = function (x) { return Math.abs(x) < 1e-12; };
  var val;
  if (fn === 'sin') val = s;
  else if (fn === 'cos') val = c;
  else if (fn === 'tan') { if (near(c)) throw new Error('tan ' + fmt(deg) + '° is undefined (cos becomes 0).'); val = s / c; }
  else if (fn === 'cosec') { if (near(s)) throw new Error('cosec ' + fmt(deg) + '° is undefined (sin becomes 0).'); val = 1 / s; }
  else if (fn === 'sec') { if (near(c)) throw new Error('sec ' + fmt(deg) + '° is undefined (cos becomes 0).'); val = 1 / c; }
  else if (fn === 'cot') { if (near(s)) throw new Error('cot ' + fmt(deg) + '° is undefined (sin becomes 0).'); val = c / s; }
  else throw new Error('Choose a function.');
  if (Math.abs(val) < 1e-12) val = 0;
  return { value: val, degrees: deg, radians: rad };
}
function statsCalc(arr) {
  if (!arr || !arr.length) throw new Error('Write at least one number, like 10, 20, 30, 40');
  var sorted = arr.slice().sort(function (a, b) { return a - b; });
  var sum = arr.reduce(function (a, b) { return a + b; }, 0), n = arr.length, mean = sum / n;
  var median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  var freq = {}, maxF = 0;
  arr.forEach(function (x) { freq[x] = (freq[x] || 0) + 1; if (freq[x] > maxF) maxF = freq[x]; });
  var modes = Object.keys(freq).filter(function (k) { return freq[k] === maxF; }).map(Number).sort(function (a, b) { return a - b; });
  var variance = arr.reduce(function (a, x) { return a + Math.pow(x - mean, 2); }, 0) / n;
  return { count: n, sum: sum, mean: mean, median: median, modes: maxF === 1 ? [] : modes, range: sorted[n - 1] - sorted[0], min: sorted[0], max: sorted[n - 1], variance: variance, sd: Math.sqrt(variance), sorted: sorted };
}
function discountCalc(price, pct, extraPct) {
  if (!isFinite(price) || price < 0) throw new Error('Write a correct original price (0 or more).');
  if (!isFinite(pct) || pct < 0 || pct > 100) throw new Error('Keep Discount % between 0 and 100.');
  extraPct = extraPct || 0;
  if (!isFinite(extraPct) || extraPct < 0 || extraPct > 100) throw new Error('Keep extra discount % between 0 and 100.');
  var save1 = price * pct / 100, after1 = price - save1;
  var save2 = after1 * extraPct / 100, final = after1 - save2;
  return { final: final, save: price - final, save1: save1, after1: after1, save2: save2, effectivePct: price ? (price - final) / price * 100 : 0 };
}
function simplifyFraction(n, d) {
  if (!Number.isInteger(n) || !Number.isInteger(d)) throw new Error('Write whole numbers (integers) in the fraction.');
  if (d === 0) throw new Error('Denominator cannot be zero.');
  if (d < 0) { n = -n; d = -d; }
  var g = gcd(n, d);
  return { n: n / g, d: d / g, g: g };
}
function fractionCalc(op, a, b, c, d) {
  var r, raw;
  if (op === 'simplify') { var s = simplifyFraction(a, b); return { n: s.n, d: s.d, g: s.g, rawN: a, rawD: b }; }
  if (b === 0 || d === 0) throw new Error('Denominator cannot be zero.');
  if (op === 'add') raw = [a * d + c * b, b * d];
  else if (op === 'subtract') raw = [a * d - c * b, b * d];
  else if (op === 'multiply') raw = [a * c, b * d];
  else if (op === 'divide') { if (c === 0) throw new Error('Cannot divide by a fraction that is zero.'); raw = [a * d, b * c]; }
  else throw new Error('Choose an operation.');
  r = simplifyFraction(raw[0], raw[1]);
  return { n: r.n, d: r.d, g: r.g, rawN: raw[0], rawD: raw[1] };
}
function mixedToImproper(whole, n, d) {
  if (d === 0) throw new Error('Denominator cannot be zero.');
  var sign = whole < 0 ? -1 : 1;
  return simplifyFraction(sign * (Math.abs(whole) * Math.abs(d) + Math.abs(n)), Math.abs(d));
}
function improperToMixed(n, d) {
  var s = simplifyFraction(n, d);
  var whole = Math.trunc(s.n / s.d), rem = Math.abs(s.n % s.d);
  return { whole: whole, n: rem, d: s.d, simple: s };
}

/* ---------- 15-22 Average, Ratio, Interest, LCM-HCF, BODMAS, Equation, Table, Prime ---------- */
function parseList(s) {
  if (!s || !String(s).trim()) throw new Error('Enter at least one number, separated by commas.');
  return String(s).split(',').map(function (p) {
    p = p.trim();
    if (p === '') throw new Error('A number is missing between commas.');
    var v = Number(p);
    if (!isFinite(v)) throw new Error(p + ' is not a valid number. Use commas between numbers.');
    return v;
  });
}
function wholeNum(v, label) {
  if (!isFinite(v) || !Number.isInteger(v) || Math.abs(v) > 1e9) throw new Error(label + ' must be a whole number.');
  return v;
}
function averageCalc(mode, o) {
  if (mode === 'average') {
    var arr = parseList(o.nums), sum = arr.reduce(function (a, b) { return a + b; }, 0);
    return { value: sum / arr.length, sum: sum, count: arr.length };
  }
  if (mode === 'sum') { wholeNum(o.count, 'Count'); needPos(o.count, 'Count'); return { value: o.average * o.count }; }
  if (mode === 'missing') { wholeNum(o.count, 'Count'); needPos(o.count, 'Count'); return { value: o.average * o.count - o.known, total: o.average * o.count }; }
  throw new Error('Choose a mode.');
}
function ratioCalc(mode, o) {
  if (mode === 'simplify') {
    wholeNum(o.a, 'First Number'); wholeNum(o.b, 'Second Number');
    if (o.a === 0 && o.b === 0) throw new Error('Both numbers cannot be 0.');
    var g = gcd(o.a, o.b); return { a: o.a / g, b: o.b / g, g: g };
  }
  if (mode === 'divide') {
    needPos(o.a, 'First Part'); needPos(o.b, 'Second Part');
    var one = o.total / (o.a + o.b);
    return { first: one * o.a, second: one * o.b, one: one, parts: o.a + o.b };
  }
  if (mode === 'missing') { if (o.a === 0) throw new Error('a cannot be 0 (division by zero).'); return { value: o.b * o.c / o.a }; }
  throw new Error('Choose a mode.');
}
function interestCalc(mode, P, R, T, n) {
  needPos(P, 'Principal'); needPos(T, 'Time');
  if (!isFinite(R) || R < 0) throw new Error('Rate cannot be negative.');
  if (mode === 'si') { var si = P * R * T / 100; return { interest: si, amount: P + si }; }
  wholeNum(n, 'Times Compounded');
  if (n < 1 || n > 12) throw new Error('Times Compounded must be between 1 and 12.');
  var amt = P * Math.pow(1 + R / (100 * n), n * T);
  return { interest: amt - P, amount: amt };
}
function primeFactors(v) {
  var out = [], x = v;
  for (var d = 2; d * d <= x; d++) while (x % d === 0) { out.push(d); x /= d; }
  if (x > 1) out.push(x);
  return out.length ? out : [v];
}
function lcmHcfCalc(nums) {
  var arr = parseList(nums);
  if (arr.length < 2) throw new Error('Enter at least two numbers, like 12, 18.');
  if (arr.length > 6) throw new Error('Enter at most 6 numbers.');
  var hcf = 0, lcm = 1;
  arr.forEach(function (v) {
    wholeNum(v, 'Number');
    if (v <= 0) throw new Error('Numbers must be greater than 0.');
    hcf = gcd(hcf, v);
    var g = gcd(lcm, v);
    if (lcm / g > 1e9 / v) throw new Error('LCM is too big. Try smaller numbers.');
    lcm = lcm / g * v;
  });
  return { hcf: hcf, lcm: lcm, numbers: arr };
}
function equationCalc(mode, a, b, c) {
  if (!isFinite(a) || !isFinite(b) || !isFinite(c)) throw new Error('Write a, b and c correctly.');
  if (mode === 'linear') {
    if (a === 0) throw new Error('a cannot be 0 in a linear equation.');
    return { x: (c - b) / a };
  }
  if (a === 0) throw new Error('a cannot be 0 in a quadratic equation.');
  var D = b * b - 4 * a * c;
  if (D < 0) return { D: D, roots: [] };
  var sq = Math.sqrt(D);
  return { D: D, sq: sq, roots: D === 0 ? [-b / (2 * a)] : [(-b + sq) / (2 * a), (-b - sq) / (2 * a)] };
}
function isPrime(v) {
  if (v < 2) return false;
  if (v % 2 === 0) return v === 2;
  for (var d = 3; d * d <= v; d += 2) if (v % d === 0) return false;
  return true;
}
function primeCalc(mode, v) {
  wholeNum(v, 'Number');
  if (mode === 'list') {
    if (v < 2) throw new Error('Enter a number of 2 or more.');
    if (v > 1000) throw new Error('Primes up to must be between 2 and 1000.');
    var list = []; for (var i = 2; i <= v; i++) if (isPrime(i)) list.push(i);
    return { list: list, count: list.length };
  }
  if (v < 1) throw new Error('Enter a number of 1 or more.');
  if (v > 10000000) throw new Error('Number is too big. Enter up to 10000000.');
  if (mode === 'factors') {
    var f = [];
    for (var d = 1; d * d <= v; d++) if (v % d === 0) { f.push(d); if (d * d !== v) f.push(v / d); }
    f.sort(function (a, b) { return a - b; });
    return { factors: f, count: f.length, primeFactors: primeFactors(v) };
  }
  var next = v + 1; while (!isPrime(next)) next++;
  var small = 2; if (v > 1 && !isPrime(v)) { while (v % small !== 0) small++; }
  return { prime: isPrime(v), next: next, small: small, primeFactors: primeFactors(v) };
}

var FORMULAS = [
 {cat:'Algebra',name:'Pythagoras Theorem',f:'a² + b² = c²',exp:'समकोण त्रिभुज में a, b छोटी भुजाएँ हैं और c सबसे लंबी भुजा (कर्ण) है।',ex:'a=3, b=4 हो तो c²=9+16=25, इसलिए c=5।'},
 {cat:'Algebra',name:'Square of Sum',f:'(a + b)² = a² + 2ab + b²',exp:'दो संख्याओं के योग का वर्ग।',ex:'(10+2)² = 100 + 40 + 4 = 144.'},
 {cat:'Algebra',name:'Square of Difference',f:'(a − b)² = a² − 2ab + b²',exp:'दो संख्याओं के अंतर का वर्ग।',ex:'(10−2)² = 100 − 40 + 4 = 64.'},
 {cat:'Algebra',name:'Difference of Squares',f:'a² − b² = (a + b)(a − b)',exp:'बड़े वर्ग में से छोटा वर्ग घटाओ तो यह बनता है।',ex:'25 − 9 = (5+3)(5−3) = 8×2 = 16.'},
 {cat:'Algebra',name:'Cube of Sum',f:'(a + b)³ = a³ + 3a²b + 3ab² + b³',exp:'दो संख्याओं के योग का घन।',ex:'(2+1)³ = 8+12+6+1 = 27.'},
 {cat:'Algebra',name:'Quadratic Formula',f:'x = (−b ± √(b² − 4ac)) ÷ 2a',exp:'ax² + bx + c = 0 के दोनों उत्तर निकालने के लिए।',ex:'x²−5x+6=0 में a=1, b=−5, c=6, उत्तर x=2 और x=3।'},
 {cat:'Geometry',name:'त्रिभुज के कोणों का योग',f:'∠A + ∠B + ∠C = 180°',exp:'किसी भी त्रिभुज के तीनों अंदर वाले कोण मिलाकर 180° होते हैं।',ex:'60° + 70° हो तो तीसरा कोण 50°।'},
 {cat:'Geometry',name:'वृत्त की परिधि',f:'परिधि = 2 × π × r',exp:'r वृत्त की त्रिज्या है, π ≈ 3.14159।',ex:'r=7 हो तो परिधि = 2×(22/7)×7 = 44।'},
 {cat:'Geometry',name:'Exterior Angle',f:'बाहरी कोण = दूसरे दो अंदर के कोणों का योग',exp:'त्रिभुज की एक भुजा बढ़ाने से बना बाहरी कोण।',ex:'अंदर के कोण 50° और 60° हों तो बाहरी कोण 110°।'},
 {cat:'Mensuration',name:'वर्ग का क्षेत्रफल',f:'क्षेत्रफल = भुजा × भुजा',exp:'चारों भुजाएँ बराबर वाली आकृति।',ex:'भुजा 5 हो तो क्षेत्रफल 25 वर्ग इकाई।'},
 {cat:'Mensuration',name:'आयत का क्षेत्रफल',f:'क्षेत्रफल = लंबाई × चौड़ाई',exp:'लंबाई और चौड़ाई का गुणा।',ex:'8 × 5 = 40 वर्ग इकाई।'},
 {cat:'Mensuration',name:'त्रिभुज का क्षेत्रफल',f:'क्षेत्रफल = ½ × आधार × ऊँचाई',exp:'ऊँचाई आधार पर सीधी (लंब) दूरी है।',ex:'आधार 10, ऊँचाई 6 हो तो क्षेत्रफल 30।'},
 {cat:'Mensuration',name:'वृत्त का क्षेत्रफल',f:'क्षेत्रफल = π × r²',exp:'r त्रिज्या है।',ex:'r=7 हो तो क्षेत्रफल = (22/7)×49 = 154।'},
 {cat:'Mensuration',name:'घन का आयतन',f:'आयतन = भुजा³',exp:'भुजा को तीन बार गुणा करो।',ex:'भुजा 5 हो तो आयतन 125 घन इकाई।'},
 {cat:'Mensuration',name:'बेलन का आयतन',f:'आयतन = π × r² × h',exp:'r त्रिज्या, h ऊँचाई है।',ex:'r=7, h=10 हो तो आयतन = (22/7)×49×10 = 1540।'},
 {cat:'Trigonometry',name:'sin, cos, tan',f:'sinθ = लंब ÷ कर्ण, cosθ = आधार ÷ कर्ण, tanθ = लंब ÷ आधार',exp:'समकोण त्रिभुज में θ कोण के सामने वाली भुजा लंब है।',ex:'लंब 3, आधार 4, कर्ण 5 हो तो sinθ = 3/5 = 0.6।'},
 {cat:'Trigonometry',name:'मुख्य सर्वसमिका',f:'sin²θ + cos²θ = 1',exp:'हर कोण θ के लिए यह हमेशा सही है।',ex:'θ=30° पर (1/2)² + (√3/2)² = 1/4+3/4 = 1।'},
 {cat:'Trigonometry',name:'tan Identity',f:'1 + tan²θ = sec²θ',exp:'tan और sec का संबंध।',ex:'θ=45° पर 1+1 = 2 = (√2)²।'},
 {cat:'Arithmetic',name:'Average (Mean)',f:'औसत = सबका योग ÷ कुल संख्याएँ',exp:'सब संख्याएँ जोड़ो, फिर जितनी संख्याएँ हैं उससे भाग दो।',ex:'10,20,30,40 का औसत = 100÷4 = 25।'},
 {cat:'Arithmetic',name:'Speed, Distance, Time',f:'चाल = दूरी ÷ समय',exp:'दूरी = चाल × समय, समय = दूरी ÷ चाल।',ex:'120 km, 2 घंटे में = 60 km/h।'},
 {cat:'Arithmetic',name:'LCM × HCF',f:'दो संख्याओं का LCM × HCF = दोनों संख्याओं का गुणनफल',exp:'सिर्फ़ दो संख्याओं के लिए यह नियम है।',ex:'12 और 18: HCF 6, LCM 36, 6×36 = 216 = 12×18।'},
 {cat:'Percentage',name:'Percentage',f:'प्रतिशत = (मान ÷ कुल मान) × 100',exp:'हर 100 में कितना, वही प्रतिशत है।',ex:'200 में 50 = 50÷200×100 = 25%।'},
 {cat:'Percentage',name:'संख्या का %',f:'x% of N = (x ÷ 100) × N',exp:'पहले % को 100 से भाग दो, फिर संख्या से गुणा करो।',ex:'200 का 10% = 0.10×200 = 20।'},
 {cat:'Percentage',name:'% Increase',f:'नया = पुराना + (पुराना × % ÷ 100)',exp:'बढ़ोतरी जोड़ दो।',ex:'500 में 10% बढ़े तो 550।'},
 {cat:'Profit & Loss',name:'Profit',f:'लाभ = बिक्री कीमत − लागत कीमत',exp:'बेचने की कीमत ज़्यादा हो तो लाभ।',ex:'CP 400, SP 500 हो तो लाभ 100।'},
 {cat:'Profit & Loss',name:'Profit %',f:'लाभ % = (लाभ ÷ लागत कीमत) × 100',exp:'लाभ % हमेशा लागत कीमत पर निकलता है।',ex:'लाभ 100, CP 400 हो तो 25%।'},
 {cat:'Profit & Loss',name:'Loss %',f:'हानि % = (हानि ÷ लागत कीमत) × 100',exp:'हानि = लागत कीमत − बिक्री कीमत।',ex:'CP 500, SP 400, हानि 100 = 20%।'},
 {cat:'Profit & Loss',name:'Discount',f:'छूट = अंकित कीमत − बिक्री कीमत',exp:'छूट % अंकित कीमत पर निकलता है।',ex:'MRP 1000, 20% छूट हो तो कीमत 800, बचत 200।'},
 {cat:'SI & CI',name:'Simple Interest (SI)',f:'SI = (P × R × T) ÷ 100',exp:'P मूलधन, R साल का ब्याज %, T साल।',ex:'P=1000, R=10, T=2 हो तो SI = 200।'},
 {cat:'SI & CI',name:'Compound Interest (CI)',f:'रकम = P × (1 + R÷100)^T, CI = रकम − P',exp:'हर साल ब्याज पर भी ब्याज जुड़ता है।',ex:'P=1000, R=10, T=2 हो तो रकम 1210, CI 210।'},
 {cat:'SI & CI',name:'कुल रकम (SI में)',f:'रकम = P + SI',exp:'मूलधन और ब्याज का योग।',ex:'1000 + 200 = 1200.'}
];

/* Result Hindi me aata hai; upar corner ke Translate button se English ho jata hai. */
var MT_HINDI = [["HCF = biggest number dividing all numbers, LCM = smallest number divisible by all numbers", "HCF = सबसे बड़ी संख्या जो सभी को काटे, LCM = सबसे छोटी संख्या जो सभी से कटे"],["Amount = Principal × (1 + Rate ÷ (100 × n))^(n × Time),  CI = Amount − Principal", "रकम = मूलधन × (1 + दर ÷ (100 × n))^(n × समय),  CI = रकम − मूलधन"],["D is negative, so √D is not a real number. This equation has no real value of x.", "D ऋणात्मक है, इसलिए √D वास्तविक संख्या नहीं है। इस समीकरण का x का कोई वास्तविक मान नहीं है।"],["Expression is wrong. Check brackets and signs, like 8 + 4 × (6 − 2) ÷ 2.", "व्यंजक गलत है। ब्रैकेट और चिह्न जाँचो, जैसे 8 + 4 × (6 − 2) ÷ 2।"],["1 has only one factor (1 itself), so it is neither prime nor composite.", "1 का सिर्फ़ एक गुणनखंड है (खुद 1), इसलिए यह न अभाज्य है, न भाज्य।"],["BODMAS: Bracket first, then power, then ÷ and ×, finally + and −", "BODMAS: पहले ब्रैकेट, फिर घात, फिर ÷ और ×, आख़िर में + और −"],["Missing Number = (Average × Count) − Sum of Known Numbers", "गुम संख्या = (औसत × कुल संख्याएँ) − ज्ञात संख्याओं का योग"],["Square = number × number, Cube = number × number × number", "वर्ग = संख्या × संख्या, घन = संख्या × संख्या × संख्या"],["A prime number has exactly two factors: 1 and itself", "अभाज्य संख्या के ठीक दो गुणनखंड होते हैं: 1 और खुद"],["is not a valid number. Use commas between numbers.", "सही संख्या नहीं है। संख्याओं के बीच कॉमा लगाओ।"],["Then division and multiplication (left to right)", "फिर भाग और गुणा (बाएँ से दाएँ)"],["Finally addition and subtraction (left to right)", "आख़िर में जोड़ और घटाव (बाएँ से दाएँ)"],["Factors are numbers that divide the number fully", "गुणनखंड वो संख्याएँ हैं जो संख्या को पूरा काटती हैं"],["Average = Sum of all numbers ÷ Count of numbers", "औसत = सभी संख्याओं का योग ÷ कुल संख्याएँ"],["Enter at least one number, separated by commas.", "कॉमा लगाकर कम से कम एक संख्या डालो।"],["One Part = Total ÷ (First Part + Second Part)", "एक भाग = कुल ÷ (पहला भाग + दूसरा भाग)"],["A prime number divides only by 1 and itself", "अभाज्य संख्या सिर्फ़ 1 और खुद से कटती है"],["Times Compounded must be between 1 and 12.", "साल में ब्याज जुड़ने की संख्या 1 से 12 के बीच होनी चाहिए।"],["Write an expression first, like 8 + 4 × 2.", "पहले व्यंजक लिखो, जैसे 8 + 4 × 2।"],["Enter at least two numbers, like 12, 18.", "कम से कम दो संख्याएँ डालो, जैसे 12, 18।"],["Multiply the number by 1, 2, 3 and so on", "संख्या को 1, 2, 3 से गुणा करते जाओ"],["Primes up to must be between 2 and 1000.", "अभाज्य सूची 2 से 1000 तक ही हो सकती है।"],["Number is too big. Enter up to 10000000.", "संख्या बहुत बड़ी है। 10000000 तक डालो।"],["a cannot be 0 in a quadratic equation.", "द्विघात समीकरण में a 0 नहीं हो सकता।"],["Table up to must be between 1 and 100.", "पहाड़ा 1 से 100 तक ही हो सकता है।"],["List up to must be between 1 and 100.", "सूची 1 से 100 तक ही हो सकती है।"],["SI = (Principal × Rate × Time) ÷ 100", "SI = (मूलधन × दर × समय) ÷ 100"],["LCM is too big. Try smaller numbers.", "LCM बहुत बड़ा है। छोटी संख्याएँ डालो।"],["A number is missing between commas.", "कॉमा के बीच एक संख्या छूट गई है।"],["a cannot be 0 in a linear equation.", "रैखिक समीकरण में a 0 नहीं हो सकता।"],["a cannot be 0 (division by zero).", "a 0 नहीं हो सकता (शून्य से भाग नहीं होता)।"],["is not a prime number (composite)", "अभाज्य संख्या नहीं है (भाज्य है)"],["Divide both numbers by their HCF", "दोनों संख्याओं को उनके HCF से भाग दो"],["No real solution (D is negative)", "कोई वास्तविक हल नहीं (D ऋणात्मक है)"],["1 is neither prime nor composite", "1 न अभाज्य है, न भाज्य"],["so it has more than two factors.", "इसलिए इसके दो से ज़्यादा गुणनखंड हैं।"],["Numbers must be greater than 0.", "संख्याएँ 0 से बड़ी होनी चाहिए।"],["D = 0, so both roots are equal.", "D = 0 है, इसलिए दोनों मूल बराबर हैं।"],["Enter a number of 2 or more.", "2 या उससे बड़ी संख्या डालो।"],["Enter a number of 1 or more.", "1 या उससे बड़ी संख्या डालो।"],["Solve the bracket ( ) first", "पहले ब्रैकेट ( ) हल करो"],["Write a, b and c correctly.", "a, b और c सही लिखो।"],["Both numbers cannot be 0.", "दोनों संख्याएँ 0 नहीं हो सकतीं।"],["Rate cannot be negative.", "दर ऋणात्मक नहीं हो सकती।"],["Enter at most 6 numbers.", "ज़्यादा से ज़्यादा 6 संख्याएँ डालो।"],["must be a whole number.", "पूरा नंबर होना चाहिए।"],["product of both numbers", "दोनों संख्याओं का गुणनफल"],["Next prime number after", "इसके बाद अगली अभाज्य संख्या"],["Sum = Average × Count", "योग = औसत × कुल संख्याएँ"],["divides only by 1 and", "सिर्फ़ 1 और खुद से कटती है:"],["Square and Cube list", "वर्ग और घन की सूची"],["prime numbers up to", "तक अभाज्य संख्याएँ"],["Interest this year", "इस साल का ब्याज"],["Compound Interest", "चक्रवृद्धि ब्याज"],["is a prime number", "एक अभाज्य संख्या है"],["Simplified Ratio", "सरल अनुपात"],["Times Compounded", "साल में कितनी बार ब्याज"],["both roots equal", "दोनों मूल बराबर"],["Simple Interest", "साधारण ब्याज"],["Missing Number", "गुम संख्या"],["Then power (^)", "फिर घात (^)"],["Discriminant D", "विविक्तकर D"],["Prime factors:", "अभाज्य गुणनखंड:"],["Second Number", "दूसरी संख्या"],["Second Share", "दूसरा हिस्सा"],["First Number", "पहली संख्या"],["Total Amount", "कुल रकम"],["First Share", "पहला हिस्सा"],["Total Parts", "कुल भाग"],["Second Part", "दूसरा भाग"],["First Part", "पहला भाग"],["After Year", "साल के बाद"],["Factors of", "गुणनखंड:"],["Total Sum", "कुल योग"],["Principal", "मूलधन"],["One Part", "एक भाग"],["Table of", "पहाड़ा:"],[" factors", " गुणनखंड हैं"],["Average", "औसत"],["Amount", "रकम"],["Count", "कुल संख्याएँ"],["Total", "कुल"],["up to", "तक"],["Ratio", "अनुपात"],["Rate", "दर"],["Sum", "योग"],["is ", "है "],["Final Answer", "अंतिम उत्तर"], ["Formula Used", "सूत्र"], ["Steps", "चरण (स्टेप-बाय-स्टेप)"], ["BODMAS: first bracket, then power, then × ÷, finally + −", "BODMAS: पहले ब्रैकेट, फिर घात, फिर × ÷, आख़िर में + −"], ["solved using the BODMAS rule", "BODMAS नियम से हल किया"], ["Answer =", "उत्तर ="], ["Find ", "निकालो: "], ["Multiplying ", ""], [" by itself ", " को अपने आप से "], [" times gives ", " बार गुणा करने पर "], [", so this is a perfect ", ", इसलिए यह एक पूर्ण "], [", so the answer came in decimal. Nearest whole number is ", ", इसलिए उत्तर दशमलव में आया। सबसे पास का पूरा नंबर है "], ["√n, where answer × answer = n", "√n, जहाँ उत्तर × उत्तर = n"], ["Put values in formula:", "सूत्र में मान रखे:"], ["After calculation, answer =", "गणना के बाद उत्तर ="], ["(Saving ₹", "(बचत ₹"], ["Area formula:", "क्षेत्रफल का सूत्र:"], ["Perimeter formula:", "परिमाप का सूत्र:"], [", so only area was calculated.", ", इसलिए सिर्फ़ क्षेत्रफल निकाला।"], ["Sum of all three sides", "तीनों भुजाओं का योग"], ["Write the other two sides also for perimeter", "परिमाप के लिए दूसरी दोनों भुजाएँ भी लिखो"], ["Write the side also for perimeter", "परिमाप के लिए भुजा भी लिखो"], ["sum of both parallel sides", "दोनों समांतर भुजाओं का योग"], ["Sum of all four sides", "चारों भुजाओं का योग"], ["Write the remaining two sides also for perimeter", "परिमाप के लिए बाकी दोनों भुजाएँ भी लिखो"], ["side by Pythagoras:", "भुजा पाइथागोरस से:"], ["First parallel side", "पहली समांतर भुजा"], ["Second parallel side", "दूसरी समांतर भुजा"], ["First diagonal", "पहला विकर्ण"], ["Second diagonal", "दूसरा विकर्ण"], ["Today date − Date of Birth", "आज की तारीख़ − जन्म तारीख़"], ["Total months:", "कुल महीने:"], ["Total days:", "कुल दिन:"], [" days lived", " दिन जी चुके हो"], ["Birthday is today! 🎂 You turned ", "आज ही जन्मदिन है! 🎂 आप "], [" years old.", " साल के हो गए।"], ["Next birthday is on ", "अगला जन्मदिन "], [" days left, then you will be ", " दिन बाकी हैं, तब आप "], ["To convert into m/s, divide by 3.6:", "m/s में बदलने के लिए 3.6 से भाग दो:"], ["Converted ", "बदला: "], [" into ", " को "], ["Volume formula:", "आयतन का सूत्र:"], ["Surface area formula:", "पृष्ठीय क्षेत्रफल का सूत्र:"], ["total surface area", "कुल पृष्ठीय क्षेत्रफल"], ["Remember: sin²θ + cos²θ = 1 is true for every angle.", "याद रखो: sin²θ + cos²θ = 1 हर कोण पर सही है।"], ["ratio in a right triangle", "समकोण त्रिभुज का अनुपात"], ["no mode", "कोई बहुलक नहीं"], ["Mean = Sum ÷ Count", "माध्य = योग ÷ कुल संख्याएँ"], ["Numbers from smallest to biggest:", "छोटे से बड़े क्रम में संख्याएँ:"], ["Median (middle value)", "माध्यिका (बीच वाला मान)"], ["Mode (most frequent)", "बहुलक (सबसे ज़्यादा बार आया)"], ["no number repeated, so no mode", "कोई संख्या दोहराई नहीं, इसलिए बहुलक नहीं है"], ["Graph of ", "ग्राफ़: "], [" is ready", " तैयार है"], ["Put each x value to get y, then joined the points", "हर x का मान रखकर y निकाला, फिर बिंदु जोड़े"], ["Price after first discount =", "पहली छूट के बाद कीमत ="], ["extra discount applies on remaining price, so ", "अतिरिक्त छूट बची हुई कीमत पर लगती है, इसलिए "], [" do not add directly", " सीधे नहीं जुड़ते"], ["(total ", "(कुल "], ["% off)", "% छूट)"], ["Improper = (Whole × Denominator + Numerator) ÷ Denominator", "विषम भिन्न = (पूरा भाग × हर + अंश) ÷ हर"], ["So answer =", "इसलिए उत्तर ="], ["(in decimal ", "(दशमलव में "], ["Divide numerator by denominator: quotient = whole, remainder = new numerator", "अंश को हर से भाग दो: भागफल = पूरा भाग, शेष = नया अंश"], ["In ", "में "], [", quotient is ", ", भागफल है "], [", remainder is ", ", शेष है "], ["So mixed fraction =", "इसलिए मिश्रित भिन्न ="], ["Numerator and denominator both divide by ", "अंश और हर दोनों कटते हैं "], ["HCF of numerator and denominator is 1, so this fraction is already simplified.", "अंश और हर का HCF 1 है, इसलिए यह भिन्न पहले से सरल है।"], ["Simplified:", "सरल रूप:"], ["Made denominators equal:", "हर बराबर किए:"], ["Numerator × numerator, denominator × denominator:", "अंश × अंश, हर × हर:"], ["Simplified by HCF ", "HCF से सरल किया: "], ["Answer in decimal =", "दशमलव में उत्तर ="], ["Numerator × numerator, denominator × denominator", "अंश × अंश, हर × हर"], ["Make denominators equal, then add/subtract numerators", "हर बराबर करो, फिर अंश जोड़ो/घटाओ"], ["Obtained marks", "मिले अंक"], ["Total marks", "कुल अंक"], ["must be a number greater than 0.", "0 से बड़ा नंबर होना चाहिए।"], ["Side", "भुजा"], ["Length", "लंबाई"], ["Width", "चौड़ाई"], ["Base", "आधार"], ["Height", "ऊँचाई"], ["Radius", "त्रिज्या"], ["Wrong number: one number cannot have two dots.", "गलत संख्या: एक संख्या में दो बिंदु नहीं होते।"], ["Write something first, then press =.", "पहले कुछ लिखो, फिर = दबाओ।"], ["Division by zero is not possible. Write another number.", "शून्य से भाग नहीं होता। दूसरा नंबर लिखो।"], ["tan is undefined at this point.", "tan इस बिंदु पर परिभाषित नहीं है।"], ["tan 90° is undefined.", "tan 90° परिभाषित नहीं है।"], ["log is only for numbers greater than 0.", "log सिर्फ़ 0 से बड़े नंबर का होता है।"], ["ln is only for numbers greater than 0.", "ln सिर्फ़ 0 से बड़े नंबर का होता है।"], ["Square root of a negative number is not a real number.", "ऋणात्मक संख्या का वर्गमूल वास्तविक संख्या नहीं होता।"], ["Expression is incomplete. Write a number at the end.", "व्यंजक अधूरा है। आख़िर में नंबर लिखो।"], ["Value of x is not given.", "x का मान नहीं दिया गया।"], ["A number should come here. Check the expression.", "यहाँ नंबर आना चाहिए था। व्यंजक जाँचो।"], ["Something extra is written in the expression. Check it.", "व्यंजक में कुछ अतिरिक्त लिखा है। जाँचो।"], ["Its answer is not a real number.", "इसका उत्तर वास्तविक संख्या नहीं बनता।"], ["Write a correct number.", "सही नंबर लिखो।"], ["Keep root as a whole number between 2 and 10.", "Root 2 से 10 के बीच का पूरा नंबर रखो।"], ["Square root (or even root) of a negative number is not a real number.", "ऋणात्मक संख्या का वर्गमूल (या सम मूल) वास्तविक संख्या नहीं होता।"], ["Write both numbers correctly.", "दोनों नंबर सही लिखो।"], ["Division by zero is not possible. Total number cannot be 0.", "शून्य से भाग नहीं होता। कुल नंबर 0 नहीं हो सकता।"], ["Sum of both numbers is zero, percentage difference cannot be calculated.", "दोनों नंबरों का योग शून्य है, प्रतिशत अंतर नहीं निकल सकता।"], ["Total marks cannot be zero.", "कुल अंक शून्य नहीं हो सकते।"], ["Choose a mode.", "Mode चुनो।"], ["Choose a shape.", "आकृति चुनो।"], ["Choose a correct Date of Birth.", "सही जन्म तारीख़ चुनो।"], ["Date of Birth is after today. Choose a correct date.", "जन्म तारीख़ आज से आगे की है। सही तारीख़ चुनो।"], ["Choose what to calculate.", "क्या निकालना है, वो चुनो।"], ["Choose a unit.", "इकाई चुनो।"], ["Write a correct angle number.", "कोण का सही नंबर लिखो।"], ["Choose a function.", "Function चुनो।"], ["Write at least one number, like 10, 20, 30, 40", "कम से कम एक नंबर लिखो, जैसे 10, 20, 30, 40"], ["Write a correct original price (0 or more).", "मूल कीमत सही लिखो (0 या उससे बड़ी)।"], ["Keep Discount % between 0 and 100.", "छूट % 0 से 100 के बीच रखो।"], ["Keep extra discount % between 0 and 100.", "अतिरिक्त छूट % 0 से 100 के बीच रखो।"], ["Write whole numbers (integers) in the fraction.", "भिन्न में पूरे नंबर लिखो।"], ["Denominator cannot be zero.", "हर शून्य नहीं हो सकता।"], ["Cannot divide by a fraction that is zero.", "शून्य वाली भिन्न से भाग नहीं होता।"], ["Choose an operation.", "क्रिया चुनो।"], ["Write a number or expression first, like 125×8+40", "पहले नंबर या व्यंजक लिखो, जैसे 125×8+40"], ["Write a number, like 144", "नंबर लिखो, जैसे 144"], ["Choose Date of Birth.", "जन्म तारीख़ चुनो।"], ["Write a value, like 100", "मान लिखो, जैसे 100"], ["Write an angle, like 30", "कोण लिखो, जैसे 30"], ["Write numbers with commas, like 10, 20, 30, 40", "नंबर कॉमा से लिखो, जैसे 10, 20, 30, 40"], ["Write only numbers, separated by commas. Letters will not work.", "सिर्फ़ नंबर लिखो, कॉमा से अलग करके। अक्षर नहीं चलेंगे।"], ["Write a function, like x^2 or 2x+3 or sin(x)", "Function लिखो, जैसे x^2 या 2x+3 या sin(x)"], ["Keep the \"To\" number bigger than the \"From\" number in range.", "Range में \"To\" वाला नंबर \"From\" से बड़ा रखो।"], ["Write whole numbers in the fraction, like 3 and 4.", "भिन्न में पूरे नंबर लिखो, जैसे 3 और 4।"], ["Write the whole part, like 2.", "पूरा भाग लिखो, जैसे 2।"], ["Write whole numbers in the second fraction too.", "दूसरी भिन्न में भी पूरे नंबर लिखो।"], ["You forgot to close a bracket. Keep ( and ) equal.", "ब्रैकेट बंद करना भूल गए हो। ( और ) बराबर रखो।"], ["is undefined (cos becomes 0)", "परिभाषित नहीं है (cos 0 हो जाता है)"], ["is undefined (sin becomes 0)", "परिभाषित नहीं है (sin 0 हो जाता है)"], ["Convert through the base unit", "पहले मूल इकाई में बदलकर फिर दूसरी इकाई में बदलो"], ["(base unit)", "(मूल इकाई)"], ["Total Surface Area (with base)", "कुल पृष्ठीय क्षेत्रफल (आधार सहित)"], ["Total Surface Area", "कुल पृष्ठीय क्षेत्रफल"], ["Curved Surface Area", "वक्र पृष्ठीय क्षेत्रफल"], ["Surface Area", "पृष्ठीय क्षेत्रफल"], ["Millimetre", "मिलीमीटर"], ["Centimetre", "सेंटीमीटर"], ["Kilometre", "किलोमीटर"], ["Metre", "मीटर"], ["Milligram", "मिलीग्राम"], ["Kilogram", "किलोग्राम"], ["Gram", "ग्राम"], ["Tonne", "टन"], ["Pound", "पाउंड"], ["Ounce", "औंस"], ["Inch", "इंच"], ["Foot", "फुट"], ["Yard", "गज़"], ["Mile", "मील"], ["Seconds", "सेकंड"], ["Minutes", "मिनट"], ["Hours", "घंटे"], ["Days", "दिन"], ["Weeks", "सप्ताह"], ["Years (365 days)", "साल (365 दिन)"], ["Sq. ", "वर्ग "], ["Cubic ", "घन "], ["Acre", "एकड़"], ["Hectare", "हेक्टेयर"], ["Millilitre", "मिलीलीटर"], ["Litre", "लीटर"], ["Gallon (US)", "गैलन (US)"], ["Celsius", "सेल्सियस"], ["Fahrenheit", "फ़ारेनहाइट"], ["Kelvin", "केल्विन"], ["Final Answer:", "अंतिम उत्तर:"], ["Formula:", "सूत्र:"], ["Steps:", "चरण (स्टेप-बाय-स्टेप):"], ["means the number which, raised to power", "का मतलब है वह संख्या, जिसकी घात"], [", gives x.", " करने पर x मिलता है।"], ["We need a number r with", "हमें एक संख्या r चाहिए, जिसमें"], ["Check:", "जाँच:"], ["is not a perfect square. It lies between", "पूर्ण वर्ग नहीं है। यह"], ["is a perfect square", "एक पूर्ण वर्ग है"], ["is a perfect cube", "एक पूर्ण घन है"], ["th power.", "वीं घात वाली संख्या है।"], ["is a perfect", "एक पूर्ण"], ["Root (n) cannot be 0.", "Root (n) 0 नहीं हो सकता।"], ["Root (n) must be a positive whole number like 2, 3, 4.", "Root (n) 2, 3, 4 जैसा धनात्मक पूरा नंबर होना चाहिए।"], ["An even root of a negative number is not a real number.", "ऋणात्मक संख्या का सम मूल (even root) वास्तविक संख्या नहीं होता।"], ["Percentage of a number = (% × number) ÷ 100", "किसी संख्या का प्रतिशत = (% × संख्या) ÷ 100"], ["Percentage = (value ÷ total) × 100", "प्रतिशत = (मान ÷ कुल मान) × 100"], ["Percentage change = ((new − original) ÷ original) × 100", "प्रतिशत बदलाव = ((नया − मूल) ÷ मूल) × 100"], ["Percentage difference =", "प्रतिशत अंतर ="], ["|a − b| ÷ average(a, b) × 100", "|a − b| ÷ औसत(a, b) × 100"], ["अंक % = (मिले अंक ÷ कुल अंक) × 100", "अंक % = (मिले अंक ÷ कुल अंक) × 100"], ["Note: obtained marks are more than total marks.", "नोट: मिले अंक कुल अंकों से ज़्यादा हैं।"], ["Discount % = ((original − selling) ÷ original) × 100", "छूट % = ((मूल कीमत − बिक्री कीमत) ÷ मूल कीमत) × 100"], ["% discount (you save", "% छूट (आपकी बचत"], ["% increase", "% बढ़ोतरी"], ["% decrease", "% कमी"], ["Change =", "बदलाव ="], ["Difference =", "अंतर ="], ["औसत (Average) =", "औसत ="], ["Saving =", "बचत ="], ["out of", "में से"], ["cannot be 0 (division by zero).", "0 नहीं हो सकता (शून्य से भाग नहीं होता)।"], ["Original Value cannot be 0.", "मूल मान 0 नहीं हो सकता।"], ["औसत (Average) of the two values is 0, percentage difference is not defined.", "दोनों मानों का औसत 0 है, प्रतिशत अंतर नहीं निकल सकता।"], ["Marks cannot be negative.", "अंक ऋणात्मक नहीं हो सकते।"], ["Original Price must be greater than 0.", "मूल कीमत 0 से बड़ी होनी चाहिए।"], ["enter Side 2 and Side 3 to get perimeter", "परिमाप जानने के लिए भुजा 2 और भुजा 3 भी डालो"], ["enter Side to get perimeter", "परिमाप जानने के लिए भुजा भी डालो"], ["enter both non-parallel sides to get perimeter", "परिमाप जानने के लिए दोनों असमांतर भुजाएँ भी डालो"], ["(curved part + diameter)", "(घुमावदार भाग + व्यास)"], ["from diagonals:", "विकर्णों से:"], ["Circumference", "परिधि"], ["Perimeter", "परिमाप"], ["Area", "क्षेत्रफल"], ["sq. units", "वर्ग इकाई"], ["cu. units", "घन इकाई"], ["units", "इकाई"], ["side", "भुजा"], ["Side", "भुजा"], ["length", "लंबाई"], ["width", "चौड़ाई"], ["base", "आधार"], ["height", "ऊँचाई"], ["Born 15-08-2004 → exact age in years, months and days", "जन्म 15-08-2004 → सही उम्र साल, महीने और दिन में"], ["Age = today − date of birth", "उम्र = आज की तारीख़ − जन्म तारीख़"], ["Date of birth:", "जन्म तारीख़:"], ["Exact age:", "सही उम्र:"], ["Total completed months:", "कुल पूरे महीने:"], ["Total days lived:", "अब तक के कुल दिन:"], ["Happy Birthday! Your birthday is today.", "जन्मदिन मुबारक! आज आपका जन्मदिन है।"], ["Next birthday:", "अगला जन्मदिन:"], ["Day must be between 1 and 31.", "दिन 1 से 31 के बीच होना चाहिए।"], ["Month must be between 1 and 12.", "महीना 1 से 12 के बीच होना चाहिए।"], ["Year looks wrong. Enter a year like 2004.", "साल गलत लग रहा है। 2004 जैसा साल डालो।"], ["This date does not exist in the calendar. Check day and month.", "यह तारीख़ कैलेंडर में नहीं है। दिन और महीना जाँचो।"], ["Date of birth is in the future. Please check it.", "जन्म तारीख़ भविष्य की है। कृपया जाँचो।"], [" years,", " साल,"], [" months,", " महीने,"], [" years", " साल"], [" months", " महीने"], [" days", " दिन"], [" day", " दिन"], [" Jan ", " जनवरी "], [" Feb ", " फ़रवरी "], [" Mar ", " मार्च "], [" Apr ", " अप्रैल "], [" May ", " मई "], [" Jun ", " जून "], [" Jul ", " जुलाई "], [" Aug ", " अगस्त "], [" Sep ", " सितंबर "], [" Oct ", " अक्टूबर "], [" Nov ", " नवंबर "], [" Dec ", " दिसंबर "], ["Speed", "चाल"], ["Distance", "दूरी"], ["Time", "समय"], ["hours", "घंटे"], ["minutes", "मिनट"], ["In m/s:", "m/s में:"], ["Convert through the base unit", "पहले मूल इकाई में बदलकर फिर दूसरी इकाई में बदलो"], ["(base unit)", "(मूल इकाई)"], ["Temperature cannot go below absolute zero (−273.15 °C).", "तापमान परम शून्य (−273.15 °C) से नीचे नहीं जा सकता।"], ["Value cannot be negative for", "के लिए मान ऋणात्मक नहीं हो सकता:"], ["Total Surface Area (with base)", "कुल पृष्ठीय क्षेत्रफल (आधार सहित)"], ["Total Surface Area", "कुल पृष्ठीय क्षेत्रफल"], ["Curved Surface Area", "वक्र पृष्ठीय क्षेत्रफल"], ["Surface Area", "पृष्ठीय क्षेत्रफल"], ["Volume", "आयतन"], ["Slant height", "तिरछी ऊँचाई"], ["opposite/hypotenuse", "लंब/कर्ण"], ["adjacent/hypotenuse", "आधार/कर्ण"], ["Angle =", "कोण ="], ["radians", "रेडियन"], ["This is a standard angle — remember this exact value for exams.", "यह एक मानक कोण है — परीक्षा के लिए यह सही मान याद रखो।"], ["is undefined (cos of this angle is 0).", "परिभाषित नहीं है (इस कोण का cos 0 है)।"], ["is undefined (sin of this angle is 0).", "परिभाषित नहीं है (इस कोण का sin 0 है)।"], ["No mode (all numbers appear once)", "कोई बहुलक नहीं (सभी संख्याएँ एक-एक बार आई हैं)"], ["(appears ", "("], [" times)", " बार आया है)"], ["Mean = sum ÷ count,  Variance = average of (x − mean)²,  Std. Deviation = √variance", "माध्य = योग ÷ कुल संख्याएँ,  प्रसरण = (x − माध्य)² का औसत,  मानक विचलन = √प्रसरण"], ["Sorted numbers:", "छोटे से बड़े क्रम में संख्याएँ:"], ["Count =", "कुल संख्याएँ ="], ["Sum =", "योग ="], ["Min =", "सबसे छोटी ="], ["Max =", "सबसे बड़ी ="], ["Range =", "परास (Range) ="], ["Variance (population)", "प्रसरण (Variance)"], ["Variance (sample)", "प्रसरण (नमूना)"], ["Standard Deviation", "मानक विचलन"], ["Mean", "माध्य"], ["Median", "माध्यिका"], ["Mode", "बहुलक"], ["Enter at least one number, separated by commas.", "कॉमा लगाकर कम से कम एक संख्या डालो।"], ["is not a valid number. Use commas between numbers.", "सही संख्या नहीं है। संख्याओं के बीच कॉमा लगाओ।"], ["Enter at least one number.", "कम से कम एक संख्या डालो।"], ["Final Price", "अंतिम कीमत"], ["You Save", "आपकी बचत"], ["Discount amount = price × discount% ÷ 100 (applied one by one for multiple discounts)", "छूट की रकम = कीमत × छूट% ÷ 100 (कई छूट हों तो एक-एक करके लगती हैं)"], ["Original price =", "मूल कीमत ="], [" off →", " छूट →"], ["Total saving =", "कुल बचत ="], ["Effective total discount =", "कुल प्रभावी छूट ="], ["Discount % must be between 0 and 100.", "छूट % 0 से 100 के बीच होना चाहिए।"], ["with 20% discount → Final", "पर 20% छूट → अंतिम"], ["You save", "आपकी बचत"], ["simplified =", "का सरल रूप ="], ["Divide numerator and denominator by their HCF", "अंश और हर को उनके HCF से भाग दो"], ["HCF of", "HCF:"], ["Simplified fraction =", "सरल भिन्न ="], ["Improper fraction = (whole × denominator + numerator) / denominator", "विषम भिन्न = (पूरा भाग × हर + अंश) / हर"], ["Divide numerator by denominator: quotient is whole part, remainder is new numerator", "अंश को हर से भाग दो: भागफल पूरा भाग है, शेष नया अंश है"], ["Mixed fraction =", "मिश्रित भिन्न ="], ["Make denominators equal (LCM), then add numerators", "हर बराबर करो (LCM), फिर अंश जोड़ो"], ["Make denominators equal (LCM), then subtract numerators", "हर बराबर करो (LCM), फिर अंश घटाओ"], ["LCM of", "LCM:"], ["Multiply numerators, multiply denominators", "अंशों को गुणा करो, हरों को गुणा करो"], ["Flip the second fraction and multiply", "दूसरी भिन्न को उलटकर गुणा करो"], ["Simplify by HCF", "HCF से काटकर सरल करो:"], ["Result =", "परिणाम ="], ["decimal ≈", "दशमलव ≈"], ["Decimal ≈", "दशमलव ≈"], ["remainder", "शेष"], ["Numerator and denominator must be whole numbers.", "अंश और हर पूरे नंबर होने चाहिए।"], ["Denominator cannot be 0.", "हर 0 नहीं हो सकता।"], ["Second denominator cannot be 0.", "दूसरी भिन्न का हर 0 नहीं हो सकता।"], ["Denominator must be positive in a mixed fraction.", "मिश्रित भिन्न में हर धनात्मक होना चाहिए।"], ["Cannot divide by a fraction that is 0.", "0 वाली भिन्न से भाग नहीं हो सकता।"], ["simplifies to", "का सरल रूप"], ["is required.", "डालना ज़रूरी है।"], ["must be a valid number.", "सही संख्या होनी चाहिए।"], ["must be greater than 0.", "0 से बड़ा होना चाहिए।"], ["Please check your inputs and try again.", "कृपया डाली गई जानकारी जाँचकर फिर कोशिश करो।"], ["First value", "पहली संख्या"], ["Second value", "दूसरी संख्या"], ["Original Price", "मूल कीमत"], ["Selling Price", "बिक्री कीमत"], ["Total Marks", "कुल अंक"], ["Marks Obtained", "मिले अंक"], ["Additional Discount", "अतिरिक्त छूट"], ["Third Discount", "तीसरी छूट"], ["Whole Number Part", "पूरा भाग"], ["Second Numerator", "दूसरा अंश"], ["Second Denominator", "दूसरा हर"], ["Numerator", "अंश"], ["Denominator", "हर"], ["Percentage (%)", "प्रतिशत (%)"], ["Number", "संख्या"], ["Value", "मान"], ["Angle", "कोण"], ["Radius", "त्रिज्या"], ["Length", "लंबाई"], ["Width", "चौड़ाई"], ["Height", "ऊँचाई"], ["Base", "आधार"], ["Day", "दिन"], ["Month", "महीना"], ["Year", "साल"], ["Discount", "छूट"],  [" in ", " में "], [" for ", " के लिए "],["is not a perfect square", "पूर्ण वर्ग नहीं है"], ["is not a perfect cube", "पूर्ण घन नहीं है"], ["is not a perfect power", "पूर्ण घात वाली संख्या नहीं है"], ["perfect square", "पूर्ण वर्ग"], ["perfect cube", "पूर्ण घन"], ["perfect power", "पूर्ण घात"], ["January", "जनवरी"], ["February", "फ़रवरी"], ["March", "मार्च"], ["April", "अप्रैल"], ["May", "मई"], ["June", "जून"], ["July", "जुलाई"], ["August", "अगस्त"], ["September", "सितंबर"], ["October", "अक्टूबर"], ["November", "नवंबर"], ["December", "दिसंबर"], ["Millimeter", "मिलीमीटर"], ["Centimeter", "सेंटीमीटर"], ["Kilometer", "किलोमीटर"], ["Meter", "मीटर"], ["Milligram", "मिलीग्राम"], ["Kilogram", "किलोग्राम"], ["Gram", "ग्राम"], ["Quintal", "क्विंटल"], ["Tonne", "टन"], ["Pound", "पाउंड"], ["Inch", "इंच"], ["Foot", "फुट"], ["Yard", "गज़"], ["Mile", "मील"], ["Second", "सेकंड"], ["Minute", "मिनट"], ["Hour", "घंटा"], ["Day", "दिन"], ["Week", "सप्ताह"], ["Sq ", "वर्ग "], ["Cubic ", "घन "], ["Acre", "एकड़"], ["Hectare", "हेक्टेयर"], ["Milliliter", "मिलीलीटर"], ["Liter", "लीटर"], ["Celsius", "सेल्सियस"], ["Fahrenheit", "फ़ारेनहाइट"], ["Kelvin", "केल्विन"], ["square", "वर्ग"], ["cube", "घन"]];
function mtHindi(t) {
  if (t === null || t === undefined) return '';
  t = String(t);
  t = t.replace(/([0-9.]+)% of ₹([0-9.]+)/g, '₹$2 का $1%');
  t = t.replace(/([0-9.]+) is ([0-9.]+)% of ([0-9.]+)/g, '$1, $3 का $2% है');
  t = t.replace(/([0-9.]+)% of ([0-9.]+)/g, '$2 का $1%');
  t = t.replace(/at x=([^,]+), y=/g, 'x=$1 पर y=');
  t = t.replace(/Table of ([0-9.]+) up to ([0-9]+)/g, '$1 का पहाड़ा $2 तक');
  t = t.replace(/([0-9]+) prime numbers up to ([0-9]+)/g, '$2 तक कुल $1 अभाज्य संख्याएँ');
  t = t.replace(/Square and Cube list up to ([0-9]+)/g, '$1 तक वर्ग और घन की सूची');
  for (var i = 0; i < MT_HINDI.length; i++) t = t.split(MT_HINDI[i][0]).join(MT_HINDI[i][1]);
  return t;
}

var API = { fmt: fmt, gcd: gcd, evaluateExpression: evaluateExpression, rootCalc: rootCalc, percentageCalc: percentageCalc,
  areaPerimeter: areaPerimeter, ageCalc: ageCalc, sdtCalc: sdtCalc, convertUnit: convertUnit, UNITS: UNITS,
  volumeCalc: volumeCalc, trigCalc: trigCalc, statsCalc: statsCalc, discountCalc: discountCalc,
  simplifyFraction: simplifyFraction, fractionCalc: fractionCalc, mixedToImproper: mixedToImproper,
  improperToMixed: improperToMixed, FORMULAS: FORMULAS, mtHindi: mtHindi, parseList: parseList,
  averageCalc: averageCalc, ratioCalc: ratioCalc, interestCalc: interestCalc, lcmHcfCalc: lcmHcfCalc,
  equationCalc: equationCalc, primeCalc: primeCalc, isPrime: isPrime, primeFactors: primeFactors };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
global.MNPTools = API;
if (typeof document === 'undefined') return;


/* ---------- DOM helpers ---------- */
function $(id) { return document.getElementById(id); }
function num(id) { var el = $(id); if (!el || el.value === '') return NaN; return parseFloat(el.value); }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function showErr(msg) { var e = $('err'); if (e) { e.textContent = '⚠ ' + mtHindi(msg); e.className = 'err show'; } var r = $('result'); if (r) r.className = 'result'; var em = $('empty'); if (em) em.style.display = 'none'; }
function showResult(ans, formula, steps) {
  var e = $('err'); if (e) e.className = 'err';
  var em = $('empty'); if (em) em.style.display = 'none';
  var r = $('result'); if (!r) return;
  var hindi = true;
  function render() {
    var A = hindi ? mtHindi(ans) : ans;
    var F = formula ? (hindi ? mtHindi(formula) : formula) : '';
    var html = '<div class="rhead"><span class="lab">' + (hindi ? '✓ अंतिम उत्तर' : '✓ Final Answer') + '</span>' +
      '<button type="button" class="trbtn" id="trBtn">🌐 ' + (hindi ? 'Translate' : 'हिंदी') + '</button></div>' +
      '<div class="ans">' + esc(A) + '</div>';
    if (F) html += '<div class="fx">' + (hindi ? 'सूत्र: ' : 'Formula Used: ') + esc(F) + '</div>';
    if (steps && steps.length) html += '<div class="lab" style="color:#0b5ed7">' + (hindi ? 'चरण (स्टेप-बाय-स्टेप)' : 'Steps') + '</div><ol>' +
      steps.map(function (x) { return '<li>' + esc(hindi ? mtHindi(x) : x) + '</li>'; }).join('') + '</ol>';
    html += '<div class="btns"><button type="button" class="btn small ghost" id="copyBtn">📋 ' + (hindi ? 'उत्तर कॉपी करो' : 'Copy Result') + '</button></div>';
    r.innerHTML = html; r.className = 'result show';
    var tb = $('trBtn');
    if (tb) tb.onclick = function () { hindi = !hindi; render(); };
    var cb = $('copyBtn');
    if (cb) cb.onclick = function () { copyText(A + (F ? '  (' + F + ')' : ''), cb); };
  }
  render();
}
function copyText(text, btn) {
  function done() { if (btn) { var old = btn.textContent; btn.textContent = '✓ कॉपी हो गया'; setTimeout(function () { btn.textContent = old; }, 1600); } }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallback(); });
  else fallback();
  function fallback() {
    var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta);
    ta.select(); try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta); done();
  }
}
function resetAll() {
  document.querySelectorAll('.toolbox input,.toolbox textarea').forEach(function (el) { if (el.type !== 'button') el.value = el.getAttribute('data-default') || ''; });
  var r = $('result'); if (r) { r.className = 'result'; r.innerHTML = ''; }
  var e = $('err'); if (e) e.className = 'err';
  var em = $('empty'); if (em) em.style.display = '';
}
function chips(id, cb) {
  var box = $(id); if (!box) return;
  box.querySelectorAll('.chip').forEach(function (ch) {
    ch.onclick = function () {
      box.querySelectorAll('.chip').forEach(function (c) { c.classList.remove('on'); });
      ch.classList.add('on'); cb(ch.getAttribute('data-v'));
    };
  });
}
function on(id, ev, fn) { var el = $(id); if (el) el.addEventListener(ev, fn); }
function guard(fn) { return function () { try { fn(); } catch (e) { showErr(e.message); } }; }

/* ---------- 1 Calculator ---------- */
function initCalculator() {
  var disp = $('disp'), hist = [];
  try { hist = JSON.parse(localStorage.getItem('mnp_calc_hist') || '[]'); } catch (e) { hist = []; }
  function renderHist() {
    var h = $('hist'); if (!h) return;
    h.innerHTML = hist.length ? '<b>इतिहास</b>' + hist.slice(0, 8).map(function (x) {
      return '<div><span>' + esc(x.e) + ' = <b>' + esc(x.r) + '</b></span><button type="button" class="btn small ghost" data-copy="' + esc(x.r) + '">Copy</button></div>';
    }).join('') + '<div><button type="button" class="btn small ghost" id="histClear">इतिहास साफ़ करो</button></div>' : '';
    h.querySelectorAll('[data-copy]').forEach(function (b) { b.onclick = function () { copyText(b.getAttribute('data-copy'), b); }; });
    var hc = $('histClear'); if (hc) hc.onclick = function () { hist = []; try { localStorage.removeItem('mnp_calc_hist'); } catch (e) {} renderHist(); };
  }
  function solve() {
    var expr = disp.value.trim(); if (!expr) throw new Error('Write a number or expression first, like 125×8+40');
    var v = evaluateExpression(expr);
    showResult(fmt(v), 'BODMAS: first bracket, then power, then × ÷, finally + −',
      [expr + ' solved using the BODMAS rule', 'Answer = ' + fmt(v)]);
    hist.unshift({ e: expr, r: fmt(v) }); hist = hist.slice(0, 20);
    try { localStorage.setItem('mnp_calc_hist', JSON.stringify(hist)); } catch (e) {}
    renderHist();
  }
  document.querySelectorAll('.keys button').forEach(function (b) {
    b.onclick = function () {
      var k = b.getAttribute('data-k');
      if (k === 'C') { disp.value = ''; }
      else if (k === 'back') { disp.value = disp.value.slice(0, -1); }
      else if (k === '=') { guard(solve)(); }
      else if (k === 'sq') { disp.value += '^2'; }
      else if (k === 'cube') { disp.value += '^3'; }
      else if (k === 'sqrt') { disp.value += 'sqrt('; }
      else if (k === 'cbrt') { disp.value += 'cbrt('; }
      else if (['sin', 'cos', 'tan', 'log', 'ln'].indexOf(k) >= 0) { disp.value += k + '('; }
      else disp.value += k;
      disp.focus();
    };
  });
  on('calcBtn', 'click', guard(solve));
  disp.addEventListener('keydown', function (e) { if (e.key === 'Enter') guard(solve)(); });
  chips('modeChips', function (v) { $('sciKeys').style.display = v === 'scientific' ? '' : 'none'; });
  renderHist();
}

/* ---------- 2 Square Root ---------- */
function initRoot() {
  var degree = 2, hist = [];
  chips('rootChips', function (v) {
    degree = parseInt(v, 10);
    $('nthWrap').style.display = v === 'nth' ? '' : 'none';
    if (v === 'nth') degree = 0;
  });
  function solve() {
    var n = num('n'); if (!isFinite(n)) throw new Error('Write a number, like 144');
    var deg = degree === 0 ? parseInt($('nth').value, 10) : degree;
    var r = rootCalc(n, deg);
    var sym = deg === 2 ? '√' + fmt(n) : deg === 3 ? '∛' + fmt(n) : deg + 'th root of ' + fmt(n);
    var steps = ['Find ' + sym];
    if (r.perfect) steps.push('Multiplying ' + fmt(r.nearest) + ' by itself ' + deg + ' times gives ' + fmt(n) + ', so this is a perfect ' + (deg === 2 ? 'square' : deg === 3 ? 'cube' : 'power') + '.');
    else steps.push(fmt(n) + ' is not a perfect ' + (deg === 2 ? 'square' : 'power') + ', so the answer came in decimal. Nearest whole number is ' + fmt(r.nearest) + ' (' + fmt(Math.pow(r.nearest, deg)) + ').');
    steps.push('Check: ' + fmt(r.value) + '^' + deg + ' ≈ ' + fmt(Math.pow(r.value, deg)));
    showResult(sym + ' = ' + fmt(r.value), deg === 2 ? '√n, where answer × answer = n' : 'n^(1/' + deg + ')', steps);
    hist.unshift(sym + ' = ' + fmt(r.value));
    $('hist').innerHTML = '<b>इतिहास</b>' + hist.slice(0, 6).map(function (x) { return '<div><span>' + esc(x) + '</span></div>'; }).join('');
  }
  on('calcBtn', 'click', guard(solve));
}

/* ---------- 3 Percentage ---------- */
function initPercentage() {
  var labels = {
    of: ['Percentage (%)', 'Number', 'Jaise: 200 ka 10%'],
    what: ['Kitna hai (value)', 'Kul kitna hai', 'Jaise: 50, 200 ka kitna % hai'],
    increase: ['Purana number', 'Kitna % badhana hai', 'Jaise: 500 me 10% badhao'],
    decrease: ['Purana number', 'Kitna % ghatana hai', 'Jaise: 500 me 10% ghatao'],
    difference: ['Pehla number', 'Doosra number', 'Dono ke beech % ka antar'],
    marks: ['Mile hue marks', 'Kul marks', 'Jaise: 450 mile, kul 500'],
    discount: ['Original price (₹)', 'Discount (%)', 'Jaise: ₹1000 par 20% off']
  };
  var mode = 'of';
  function setMode(v) {
    mode = v; var L = labels[v];
    $('labA').textContent = L[0]; $('labB').textContent = L[1]; $('modeNote').textContent = L[2];
  }
  $('mode').addEventListener('change', function () { setMode(this.value); });
  setMode('of');
  on('calcBtn', 'click', guard(function () {
    var a = num('a'), b = num('b');
    var r = percentageCalc(mode, a, b);
    var ans, steps = ['Put values in formula: ' + r.formula, 'After calculation, answer = ' + fmt(r.value)];
    if (mode === 'of') ans = fmt(a) + '% of ' + fmt(b) + ' = ' + fmt(r.value);
    else if (mode === 'what' || mode === 'marks' || mode === 'difference') ans = fmt(r.value) + '%';
    else if (mode === 'discount') { ans = '₹' + fmt(r.value) + ' (Saving ₹' + fmt(r.save) + ')'; steps.push('Saving = ' + fmt(b) + '% of ' + fmt(a) + ' = ₹' + fmt(r.save)); }
    else ans = fmt(r.value);
    showResult(ans, r.formula, steps);
  }));
}

/* ---------- 4 Area & Perimeter ---------- */
var AREA_SHAPES = {
  square: { name: 'Square', fields: [['a', 'Side']], svg: '<rect x="45" y="25" width="110" height="110" fill="#dceaff" stroke="#0b5ed7" stroke-width="4"/>' },
  rectangle: { name: 'Rectangle', fields: [['a', 'Length'], ['b', 'Width']], svg: '<rect x="25" y="45" width="150" height="80" fill="#e7f8ec" stroke="#159947" stroke-width="4"/>' },
  triangle: { name: 'Triangle', fields: [['a', 'Base'], ['b', 'Height'], ['c', 'Doosri side (perimeter ke liye, optional)'], ['d', 'Teesri side (perimeter ke liye, optional)']], svg: '<polygon points="100,20 30,140 170,140" fill="#fff3d9" stroke="#e08a00" stroke-width="4"/><line x1="100" y1="20" x2="100" y2="140" stroke="#e08a00" stroke-dasharray="6 5" stroke-width="3"/>' },
  circle: { name: 'Circle', fields: [['a', 'Radius (r)']], svg: '<circle cx="100" cy="80" r="58" fill="#ffe9ec" stroke="#e11d48" stroke-width="4"/><line x1="100" y1="80" x2="158" y2="80" stroke="#e11d48" stroke-width="3"/>' },
  semicircle: { name: 'Semicircle', fields: [['a', 'Radius (r)']], svg: '<path d="M35 115 A65 65 0 0 1 165 115 Z" fill="#f0e8ff" stroke="#7c3aed" stroke-width="4"/>' },
  parallelogram: { name: 'Parallelogram', fields: [['a', 'Base'], ['b', 'Height'], ['c', 'Side (perimeter ke liye, optional)']], svg: '<polygon points="60,30 175,30 140,130 25,130" fill="#e6f6fb" stroke="#0284c7" stroke-width="4"/>' },
  trapezium: { name: 'Trapezium', fields: [['a', 'Pehli parallel side'], ['b', 'Doosri parallel side'], ['c', 'Height'], ['d', 'Teesri side (perimeter ke liye, optional)'], ['e', 'Chauthi side (perimeter ke liye, optional)']], svg: '<polygon points="55,35 145,35 175,125 25,125" fill="#e7f8ec" stroke="#159947" stroke-width="4"/>' },
  rhombus: { name: 'Rhombus', fields: [['a', 'Pehla diagonal (d₁)'], ['b', 'Doosra diagonal (d₂)']], svg: '<polygon points="100,15 170,80 100,145 30,80" fill="#ffe9ec" stroke="#e11d48" stroke-width="4"/><line x1="100" y1="15" x2="100" y2="145" stroke="#e11d48" stroke-dasharray="6 5"/><line x1="30" y1="80" x2="170" y2="80" stroke="#e11d48" stroke-dasharray="6 5"/>' }
};
function shapeFields(shapes, shape, boxId, svgId) {
  var s = shapes[shape];
  $(boxId).innerHTML = s.fields.map(function (f) {
    return '<label class="f" for="in_' + f[0] + '">' + esc(f[1]) + '</label><input class="in" id="in_' + f[0] + '" type="number" inputmode="decimal" placeholder="' + esc(f[1]) + ' likho">';
  }).join('');
  if (svgId && $(svgId)) $(svgId).innerHTML = '<svg viewBox="0 0 200 160" role="img" aria-label="' + esc(s.name) + ' ki aakriti">' + s.svg + '</svg>';
}
function shapeValues() { var v = {}; ['a', 'b', 'c', 'd', 'e'].forEach(function (k) { var el = $('in_' + k); v[k] = el && el.value !== '' ? parseFloat(el.value) : NaN; }); return v; }
function initArea() {
  var shape = 'square';
  function set(s) { shape = s; shapeFields(AREA_SHAPES, s, 'fields', 'shapeSvg'); }
  $('shape').addEventListener('change', function () { set(this.value); });
  set('square');
  on('calcBtn', 'click', guard(function () {
    var r = areaPerimeter(shape, shapeValues());
    var ans = 'Area = ' + fmt(r.area) + ' sq. units' + (r.perimeter !== null ? '  •  Perimeter = ' + fmt(r.perimeter) + ' units' : '');
    var steps = ['Area formula: ' + r.formulaArea + ' = ' + fmt(r.area) + ' sq. units'];
    steps.push(r.perimeter !== null ? 'Perimeter formula: ' + r.formulaPerimeter + ' = ' + fmt(r.perimeter) + ' units' : r.formulaPerimeter + ', so only area was calculated.');
    showResult(ans, 'Area: ' + r.formulaArea + ' | Perimeter: ' + r.formulaPerimeter, steps);
  }));
}

/* ---------- 5 Age ---------- */
function initAge() {
  on('calcBtn', 'click', guard(function () {
    var dob = $('dob').value; if (!dob) throw new Error('Choose Date of Birth.');
    var r = ageCalc(dob);
    var nb = r.nextBirthday.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    showResult(r.years + ' years, ' + r.months + ' months, ' + r.days + ' days',
      'Today date − Date of Birth',
      ['Exact age: ' + r.years + ' years ' + r.months + ' months ' + r.days + ' days',
       'Total months: ' + r.totalMonths + ' months',
       'Total days: ' + r.totalDays + ' days lived',
       r.daysToNext === 0 ? 'Birthday is today! 🎂 You turned ' + r.turning + ' years old.' : 'Next birthday is on ' + nb + ' — ' + r.daysToNext + ' days left, then you will be ' + r.turning + ' years old.']);
  }));
}

/* ---------- 6 Speed Distance Time ---------- */
function initSDT() {
  var find = 'speed';
  function set(v) {
    find = v;
    $('wrapSpeed').style.display = v === 'speed' ? 'none' : '';
    $('wrapDist').style.display = v === 'distance' ? 'none' : '';
    $('wrapTime').style.display = v === 'time' ? 'none' : '';
  }
  chips('findChips', set); set('speed');
  on('calcBtn', 'click', guard(function () {
    var distKm = num('dist') * ($('distUnit').value === 'm' ? 0.001 : 1);
    var timeH = num('time') * ($('timeUnit').value === 'min' ? 1 / 60 : $('timeUnit').value === 's' ? 1 / 3600 : 1);
    var speedKmh = num('speed') * ($('speedUnit').value === 'ms' ? 3.6 : 1);
    var r = sdtCalc(find, { distanceKm: distKm, timeH: timeH, speedKmh: speedKmh });
    var ans, steps = [];
    if (find === 'speed') {
      ans = 'Speed = ' + fmt(r.value) + ' km/h (' + fmt(r.value / 3.6) + ' m/s)';
      steps = ['Distance = ' + fmt(distKm) + ' km, Time = ' + fmt(timeH) + ' hour', fmt(distKm) + ' ÷ ' + fmt(timeH) + ' = ' + fmt(r.value) + ' km/h', 'To convert into m/s, divide by 3.6: ' + fmt(r.value / 3.6) + ' m/s'];
    } else if (find === 'distance') {
      ans = 'Distance = ' + fmt(r.value) + ' km (' + fmt(r.value * 1000) + ' m)';
      steps = ['Speed = ' + fmt(speedKmh) + ' km/h, Time = ' + fmt(timeH) + ' hour', fmt(speedKmh) + ' × ' + fmt(timeH) + ' = ' + fmt(r.value) + ' km'];
    } else {
      var totalMin = r.value * 60, hh = Math.floor(r.value), mm = Math.round(totalMin - hh * 60);
      ans = 'Time = ' + fmt(r.value) + ' hour (' + hh + ' hours ' + mm + ' minutes)';
      steps = ['Distance = ' + fmt(distKm) + ' km, Speed = ' + fmt(speedKmh) + ' km/h', fmt(distKm) + ' ÷ ' + fmt(speedKmh) + ' = ' + fmt(r.value) + ' hour = ' + fmt(totalMin) + ' minutes'];
    }
    showResult(ans, r.formula, steps);
  }));
}

/* ---------- 7 Unit Converter ---------- */
function initUnit() {
  var cat = 'length';
  function fillUnits() {
    var u = UNITS[cat].units, keys = Object.keys(u);
    var opts = keys.map(function (k) { return '<option value="' + k + '">' + esc(u[k][0]) + '</option>'; }).join('');
    $('from').innerHTML = opts; $('to').innerHTML = opts;
    if (cat === 'length') { $('from').value = 'm'; $('to').value = 'km'; }
    else if (keys.length > 1) $('to').value = keys[1];
  }
  chips('catChips', function (v) { cat = v; fillUnits(); });
  fillUnits();
  on('swapBtn', 'click', function () { var t = $('from').value; $('from').value = $('to').value; $('to').value = t; });
  on('calcBtn', 'click', guard(function () {
    var val = num('val'); if (!isFinite(val)) throw new Error('Write a value, like 100');
    var from = $('from').value, to = $('to').value;
    var r = convertUnit(cat, from, to, val);
    var fl = UNITS[cat].units[from][0], tl = UNITS[cat].units[to][0];
    showResult(fmt(val) + ' ' + fl + ' = ' + fmt(r) + ' ' + tl,
      cat === 'temperature' ? '°F = °C × 9/5 + 32, K = °C + 273.15' : 'Convert through the base unit',
      ['Converted ' + fmt(val) + ' ' + fl + ' into ' + tl, 'Answer = ' + fmt(r) + ' ' + tl]);
  }));
}

/* ---------- 8 Formula Helper ---------- */
function initFormulas() {
  var cats = ['All'].concat(FORMULAS.map(function (f) { return f.cat; }).filter(function (v, i, a) { return a.indexOf(v) === i; }));
  var favs = [];
  try { favs = JSON.parse(localStorage.getItem('mnp_fav_formulas') || '[]'); } catch (e) { favs = []; }
  $('cat').innerHTML = cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '<option value="__fav">★ मेरे पसंदीदा</option>';
  function render() {
    var em = $('empty'); if (em) em.style.display = 'none';
    var q = ($('search').value || '').toLowerCase(), cat = $('cat').value;
    var list = FORMULAS.filter(function (f) {
      if (cat === '__fav' && favs.indexOf(f.name) < 0) return false;
      if (cat !== 'All' && cat !== '__fav' && f.cat !== cat) return false;
      return !q || (f.name + ' ' + f.f + ' ' + f.cat).toLowerCase().indexOf(q) >= 0;
    });
    $('list').innerHTML = list.length ? list.map(function (f) {
      var fav = favs.indexOf(f.name) >= 0;
      return '<div class="fxcard"><button type="button" class="fav" data-fav="' + esc(f.name) + '" aria-label="Favourite">' + (fav ? '★' : '☆') + '</button>' +
        '<div class="note">' + esc(f.cat) + '</div><b>' + esc(f.name) + '</b><div class="f">' + esc(f.f) + '</div>' +
        '<p>' + esc(f.exp) + '</p><p class="example"><b>उदाहरण:</b> ' + esc(f.ex) + '</p>' +
        '<div class="btns"><button type="button" class="btn small ghost" data-copy="' + esc(f.name + ': ' + f.f) + '">📋 सूत्र कॉपी करो</button></div></div>';
    }).join('') : '<div class="empty">इस नाम का सूत्र नहीं मिला। दूसरा शब्द आज़माओ, jaise "area" ya "interest".</div>';
    $('list').querySelectorAll('[data-copy]').forEach(function (b) { b.onclick = function () { copyText(b.getAttribute('data-copy'), b); }; });
    $('list').querySelectorAll('[data-fav]').forEach(function (b) {
      b.onclick = function () {
        var name = b.getAttribute('data-fav'), i = favs.indexOf(name);
        if (i >= 0) favs.splice(i, 1); else favs.push(name);
        try { localStorage.setItem('mnp_fav_formulas', JSON.stringify(favs)); } catch (e) {}
        render();
      };
    });
  }
  on('search', 'input', render); on('cat', 'change', render); on('calcBtn', 'click', render); on('resetBtn', 'click', function () { setTimeout(render, 0); }); render();
}

/* ---------- 9 Volume ---------- */
var VOL_SHAPES = {
  cube: { name: 'Cube', fields: [['a', 'Side']], svg: '<polygon points="55,45 125,45 150,20 80,20" fill="#bcd8ff" stroke="#0b5ed7" stroke-width="3"/><rect x="55" y="45" width="70" height="70" fill="#dceaff" stroke="#0b5ed7" stroke-width="3"/><polygon points="125,45 150,20 150,90 125,115" fill="#9ec5fb" stroke="#0b5ed7" stroke-width="3"/>' },
  cuboid: { name: 'Cuboid', fields: [['a', 'Length'], ['b', 'Width'], ['c', 'Height']], svg: '<polygon points="35,60 135,60 165,35 65,35" fill="#cdeeda" stroke="#159947" stroke-width="3"/><rect x="35" y="60" width="100" height="55" fill="#e7f8ec" stroke="#159947" stroke-width="3"/><polygon points="135,60 165,35 165,90 135,115" fill="#a9e5bf" stroke="#159947" stroke-width="3"/>' },
  cylinder: { name: 'Cylinder', fields: [['a', 'Radius (r)'], ['b', 'Height (h)']], svg: '<ellipse cx="100" cy="35" rx="48" ry="16" fill="#dceaff" stroke="#0b5ed7" stroke-width="3"/><path d="M52 35 V115 A48 16 0 0 0 148 115 V35" fill="#eef5ff" stroke="#0b5ed7" stroke-width="3"/>' },
  cone: { name: 'Cone', fields: [['a', 'Radius (r)'], ['b', 'Height (h)']], svg: '<polygon points="100,20 48,118 152,118" fill="#fff3d9" stroke="#e08a00" stroke-width="3"/><ellipse cx="100" cy="118" rx="52" ry="14" fill="#ffe9bd" stroke="#e08a00" stroke-width="3"/>' },
  sphere: { name: 'Sphere', fields: [['a', 'Radius (r)']], svg: '<circle cx="100" cy="78" r="56" fill="#ffe9ec" stroke="#e11d48" stroke-width="3"/><ellipse cx="100" cy="78" rx="56" ry="17" fill="none" stroke="#e11d48" stroke-dasharray="6 5"/>' },
  hemisphere: { name: 'Hemisphere', fields: [['a', 'Radius (r)']], svg: '<path d="M40 105 A60 60 0 0 1 160 105 Z" fill="#f0e8ff" stroke="#7c3aed" stroke-width="3"/><ellipse cx="100" cy="105" rx="60" ry="14" fill="#e2d4ff" stroke="#7c3aed" stroke-width="3"/>' }
};
function initVolume() {
  var shape = 'cube';
  function set(s) { shape = s; shapeFields(VOL_SHAPES, s, 'fields', 'shapeSvg'); }
  $('shape').addEventListener('change', function () { set(this.value); });
  set('cube');
  on('calcBtn', 'click', guard(function () {
    var r = volumeCalc(shape, shapeValues());
    showResult('Volume = ' + fmt(r.volume) + ' cu. units  •  Surface Area = ' + fmt(r.surface) + ' sq. units',
      'Volume: ' + r.formulaVolume + ' | Surface Area: ' + r.formulaSurface,
      ['Volume formula: ' + r.formulaVolume + ' = ' + fmt(r.volume) + ' cu. units',
       'Surface area formula: ' + r.formulaSurface + ' = ' + fmt(r.surface) + ' sq. units']);
  }));
}

/* ---------- 10 Trigonometry ---------- */
function initTrig() {
  var fn = 'sin', unit = 'deg';
  chips('fnChips', function (v) { fn = v; });
  chips('unitChips', function (v) { unit = v; $('labAngle').textContent = v === 'deg' ? 'Angle (degree °)' : 'Angle (radian)'; });
  on('calcBtn', 'click', guard(function () {
    var a = num('angle'); if (!isFinite(a)) throw new Error('Write an angle, like 30');
    var r = trigCalc(fn, a, unit);
    showResult(fn + ' ' + fmt(a) + (unit === 'deg' ? '°' : ' rad') + ' = ' + fmt(r.value),
      fn === 'tan' ? 'tanθ = sinθ ÷ cosθ' : fn === 'cosec' ? 'cosecθ = 1 ÷ sinθ' : fn === 'sec' ? 'secθ = 1 ÷ cosθ' : fn === 'cot' ? 'cotθ = cosθ ÷ sinθ' : fn + 'θ (ratio in a right triangle)',
      ['Angle = ' + fmt(r.degrees) + '° = ' + fmt(r.radians) + ' radians',
       fn + ' ' + fmt(r.degrees) + '° = ' + fmt(r.value),
       'Remember: sin²θ + cos²θ = 1 is true for every angle.']);
  }));
}

/* ---------- 11 Statistics ---------- */
function initStats() {
  on('calcBtn', 'click', guard(function () {
    var raw = $('nums').value.trim(); if (!raw) throw new Error('Write numbers with commas, like 10, 20, 30, 40');
    var parts = raw.split(/[,\s]+/).filter(Boolean), arr = parts.map(Number);
    if (arr.some(function (x) { return !isFinite(x); })) throw new Error('Write only numbers, separated by commas. Letters will not work.');
    var r = statsCalc(arr);
    showResult('Mean = ' + fmt(r.mean) + '  •  Median = ' + fmt(r.median) + '  •  Mode = ' + (r.modes.length ? r.modes.map(fmt).join(', ') : 'no mode'),
      'Mean = Sum ÷ Count',
      ['Numbers from smallest to biggest: ' + r.sorted.map(fmt).join(', '),
       'Count = ' + r.count + ', Sum = ' + fmt(r.sum),
       'Mean = ' + fmt(r.sum) + ' ÷ ' + r.count + ' = ' + fmt(r.mean),
       'Median (middle value) = ' + fmt(r.median),
       'Mode (most frequent) = ' + (r.modes.length ? r.modes.map(fmt).join(', ') : 'no number repeated, so no mode'),
       'Min = ' + fmt(r.min) + ', Max = ' + fmt(r.max) + ', Range = ' + fmt(r.range),
       'Variance = ' + fmt(r.variance) + ', Standard Deviation = ' + fmt(r.sd)]);
  }));
}

/* ---------- 12 Graph Plotter ---------- */
function initGraph() {
  var canvas = $('graph'), ctx = canvas.getContext('2d');
  var range = 5, expr = 'x^2';
  function draw() {
    var W = canvas.width, H = canvas.height, cx = W / 2, cy = H / 2, scale = W / (2 * range);
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#e2edfb'; ctx.lineWidth = 1; ctx.fillStyle = '#526b8f'; ctx.font = '12px system-ui'; ctx.textAlign = 'center';
    for (var i = -range; i <= range; i++) {
      if (i === 0) continue;
      ctx.beginPath(); ctx.moveTo(cx + i * scale, 0); ctx.lineTo(cx + i * scale, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, cy + i * scale); ctx.lineTo(W, cy + i * scale); ctx.stroke();
      ctx.fillText(String(i), cx + i * scale, cy + 16);
      ctx.fillText(String(-i), cx - 14, cy + i * scale + 4);
    }
    ctx.strokeStyle = '#0b2a5b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(W, cy); ctx.moveTo(cx, 0); ctx.lineTo(cx, H); ctx.stroke();
    ctx.fillText('0', cx - 12, cy + 16); ctx.fillText('x', W - 14, cy - 8); ctx.fillText('y', cx + 14, 16);
    ctx.strokeStyle = '#0b5ed7'; ctx.lineWidth = 3; ctx.beginPath();
    var started = false;
    for (var px = 0; px <= W; px += 2) {
      var x = (px - cx) / scale, y;
      try { y = evaluateExpression(expr, x, true); } catch (e) { started = false; continue; }
      if (!isFinite(y) || Math.abs(y) > range * 4) { started = false; continue; }
      var py = cy - y * scale;
      if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  function plot() {
    var e = $('fn').value.trim().replace(/^y\s*=\s*/i, '');
    if (!e) throw new Error('Write a function, like x^2 or 2x+3 or sin(x)');
    evaluateExpression(e, 1, true); /* pehle check */
    expr = e;
    var from = num('from'), to = num('to');
    if (isFinite(from) && isFinite(to)) {
      if (to <= from) throw new Error('Keep the "To" number bigger than the "From" number in range.');
      range = Math.max(1, Math.round((to - from) / 2));
    }
    draw();
    var pts = [-2, -1, 0, 1, 2].map(function (x) {
      var y; try { y = fmt(evaluateExpression(expr, x, true)); } catch (err) { y = 'undefined'; }
      return 'at x=' + x + ', y=' + y;
    });
    showResult('Graph of y = ' + expr + ' is ready', 'Put each x value to get y, then joined the points', pts);
  }
  on('calcBtn', 'click', guard(plot));
  on('zoomIn', 'click', function () { range = Math.max(1, Math.round(range / 1.5)); $('from').value = -range; $('to').value = range; draw(); });
  on('zoomOut', 'click', function () { range = Math.min(50, Math.round(range * 1.5) || 2); $('from').value = -range; $('to').value = range; draw(); });
  on('graphReset', 'click', function () { range = 5; expr = 'x^2'; $('fn').value = 'x^2'; $('from').value = -5; $('to').value = 5; draw(); $('coord').textContent = 'ग्राफ़ पर उँगली/माउस घुमाओ, x और y दिखेगा।'; });
  function readout(ev) {
    var rect = canvas.getBoundingClientRect();
    var px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - rect.left;
    var x = (px / rect.width - 0.5) * 2 * range, y;
    try { y = fmt(evaluateExpression(expr, x, true)); } catch (e) { y = 'undefined'; }
    $('coord').textContent = 'x = ' + fmt(Math.round(x * 100) / 100) + '  •  y = ' + y;
  }
  canvas.addEventListener('mousemove', readout);
  canvas.addEventListener('touchmove', function (e) { readout(e); }, { passive: true });
  canvas.addEventListener('click', readout);
  chips('fnChips', function (v) { $('fn').value = v; guard(plot)(); });
  draw();
}

/* ---------- 13 Discount ---------- */
function initDiscount() {
  on('calcBtn', 'click', guard(function () {
    var price = num('price'), pct = num('pct'), extra = $('extra').value === '' ? 0 : num('extra');
    var r = discountCalc(price, pct, extra);
    var steps = ['Discount = ' + fmt(pct) + '% of ₹' + fmt(price) + ' = ₹' + fmt(r.save1),
      'Price after first discount = ₹' + fmt(price) + ' − ₹' + fmt(r.save1) + ' = ₹' + fmt(r.after1)];
    if (extra > 0) steps.push('Extra ' + fmt(extra) + '% discount = ' + fmt(extra) + '% of ₹' + fmt(r.after1) + ' = ₹' + fmt(r.save2) + ' (extra discount applies on remaining price, so ' + fmt(pct) + '% + ' + fmt(extra) + '% do not add directly)');
    steps.push('Total saving = ₹' + fmt(r.save) + ' (total ' + fmt(r.effectivePct) + '% off)');
    showResult('Final Price: ₹' + fmt(r.final) + '  •  You Save: ₹' + fmt(r.save),
      'Final = Price − (Price × Discount% ÷ 100)', steps);
  }));
}

/* ---------- 14 Fraction ---------- */
function initFraction() {
  var op = 'simplify';
  function set(v) {
    op = v;
    $('secondWrap').style.display = (v === 'simplify' || v === 'mixed' || v === 'improper') ? 'none' : '';
    $('wholeWrap').style.display = v === 'mixed' ? '' : 'none';
    $('calcBtn').textContent = v === 'simplify' ? 'Simplify Karo' : 'Calculate';
  }
  chips('opChips', set); set('simplify');
  function fracText(n, d) { return d === 1 ? fmt(n) : fmt(n) + '/' + fmt(d); }
  on('calcBtn', 'click', guard(function () {
    var a = num('a'), b = num('b');
    if (!Number.isInteger(a) || !Number.isInteger(b)) throw new Error('Write whole numbers in the fraction, like 3 and 4.');
    if (op === 'mixed') {
      var whole = num('whole'); if (!Number.isInteger(whole)) throw new Error('Write the whole part, like 2.');
      var r1 = mixedToImproper(whole, a, b);
      showResult(whole + ' ' + a + '/' + b + ' = ' + fracText(r1.n, r1.d),
        'Improper = (Whole × Denominator + Numerator) ÷ Denominator',
        ['(' + Math.abs(whole) + ' × ' + Math.abs(b) + ' + ' + Math.abs(a) + ') = ' + (Math.abs(whole) * Math.abs(b) + Math.abs(a)),
         'So answer = ' + fracText(r1.n, r1.d) + ' (in decimal ' + fmt(r1.n / r1.d) + ')']);
      return;
    }
    if (op === 'improper') {
      var r2 = improperToMixed(a, b);
      var ans = r2.n === 0 ? fmt(r2.whole) : r2.whole + ' ' + r2.n + '/' + r2.d;
      showResult(a + '/' + b + ' = ' + ans, 'Divide numerator by denominator: quotient = whole, remainder = new numerator',
        ['In ' + a + ' ÷ ' + b + ', quotient is ' + r2.whole + ', remainder is ' + r2.n,
         'So mixed fraction = ' + ans + ' (in decimal ' + fmt(a / b) + ')']);
      return;
    }
    var c = num('c'), d = num('d');
    if (op !== 'simplify' && (!Number.isInteger(c) || !Number.isInteger(d))) throw new Error('Write whole numbers in the second fraction too.');
    var r = fractionCalc(op, a, b, c, d);
    var sym = { add: '+', subtract: '−', multiply: '×', divide: '÷' }[op];
    var steps = [];
    if (op === 'simplify') {
      steps.push(r.g > 1 ? 'Numerator and denominator both divide by ' + r.g + ' (HCF = ' + r.g + ').' : 'HCF of numerator and denominator is 1, so this fraction is already simplified.');
      steps.push(a + '/' + b + ' = ' + fracText(r.n, r.d) + ' (in decimal ' + fmt(r.n / r.d) + ')');
      showResult('Simplified: ' + fracText(r.n, r.d), 'Divide numerator and denominator by their HCF', steps);
    } else {
      if (op === 'add' || op === 'subtract') steps.push('Made denominators equal: (' + a + '×' + d + ' ' + sym + ' ' + c + '×' + b + ') ÷ (' + b + '×' + d + ') = ' + r.rawN + '/' + r.rawD);
      else if (op === 'multiply') steps.push('Numerator × numerator, denominator × denominator: (' + a + '×' + c + ') ÷ (' + b + '×' + d + ') = ' + r.rawN + '/' + r.rawD);
      else steps.push('Flip the second fraction and multiply: ' + a + '/' + b + ' × ' + d + '/' + c + ' = ' + r.rawN + '/' + r.rawD);
      if (r.g > 1) steps.push('Simplified by HCF ' + r.g + ': ' + fracText(r.n, r.d));
      steps.push('Answer in decimal = ' + fmt(r.n / r.d));
      showResult(a + '/' + b + ' ' + sym + ' ' + c + '/' + d + ' = ' + fracText(r.n, r.d),
        op === 'divide' ? 'Flip the second fraction and multiply' : op === 'multiply' ? 'Numerator × numerator, denominator × denominator' : 'Make denominators equal, then add/subtract numerators', steps);
    }
  }));
}


/* ---------- 15 Average ---------- */
function initAverage() {
  var mode = 'average';
  function set(v) { mode = v; $('avgNumsWrap').style.display = v === 'average' ? '' : 'none';
    $('avgWrap').style.display = v === 'average' ? 'none' : '';
    $('knownWrap').style.display = v === 'missing' ? '' : 'none'; }
  chips('modeChips', set); set('average');
  on('calcBtn', 'click', guard(function () {
    if (mode === 'average') {
      var r = averageCalc(mode, { nums: $('nums').value });
      showResult('Average = ' + fmt(r.value), 'Average = Sum of all numbers ÷ Count of numbers',
        ['Sum = ' + fmt(r.sum), 'Count = ' + r.count, 'Average = ' + fmt(r.sum) + ' ÷ ' + r.count + ' = ' + fmt(r.value)]);
    } else if (mode === 'sum') {
      var r2 = averageCalc(mode, { average: num('avg'), count: num('count') });
      showResult('Sum = ' + fmt(r2.value), 'Sum = Average × Count',
        ['Sum = ' + fmt(num('avg')) + ' × ' + fmt(num('count')) + ' = ' + fmt(r2.value)]);
    } else {
      var r3 = averageCalc(mode, { average: num('avg'), count: num('count'), known: num('known') });
      showResult('Missing Number = ' + fmt(r3.value),
        'Missing Number = (Average × Count) − Sum of Known Numbers',
        ['Total Sum = ' + fmt(num('avg')) + ' × ' + fmt(num('count')) + ' = ' + fmt(r3.total),
         'Missing Number = ' + fmt(r3.total) + ' − ' + fmt(num('known')) + ' = ' + fmt(r3.value)]);
    }
  }));
}
/* ---------- 16 Ratio ---------- */
function initRatio() {
  var mode = 'simplify';
  function set(v) { mode = v;
    $('totalWrap').style.display = v === 'divide' ? '' : 'none';
    $('cWrap').style.display = v === 'missing' ? '' : 'none'; }
  chips('modeChips', set); set('simplify');
  on('calcBtn', 'click', guard(function () {
    var a = num('a'), b = num('b');
    if (mode === 'simplify') {
      var r = ratioCalc(mode, { a: a, b: b });
      showResult(a + ' : ' + b + ' = ' + r.a + ' : ' + r.b, 'Divide both numbers by their HCF',
        ['HCF of ' + a + ' and ' + b + ' = ' + r.g, a + ' ÷ ' + r.g + ' = ' + r.a + ',  ' + b + ' ÷ ' + r.g + ' = ' + r.b,
         'Simplified Ratio = ' + r.a + ' : ' + r.b]);
    } else if (mode === 'divide') {
      var t = num('total'), r2 = ratioCalc(mode, { total: t, a: a, b: b });
      showResult('First Share = ' + fmt(r2.first) + ',  Second Share = ' + fmt(r2.second),
        'One Part = Total ÷ (First Part + Second Part)',
        ['Total Parts = ' + fmt(a) + ' + ' + fmt(b) + ' = ' + fmt(r2.parts),
         'One Part = ' + fmt(t) + ' ÷ ' + fmt(r2.parts) + ' = ' + fmt(r2.one),
         'First Share = ' + fmt(r2.one) + ' × ' + fmt(a) + ' = ' + fmt(r2.first),
         'Second Share = ' + fmt(r2.one) + ' × ' + fmt(b) + ' = ' + fmt(r2.second)]);
    } else {
      var c = num('c'), r3 = ratioCalc(mode, { a: a, b: b, c: c });
      showResult('x = ' + fmt(r3.value), 'x = (b × c) ÷ a',
        ['x = (' + fmt(b) + ' × ' + fmt(c) + ') ÷ ' + fmt(a) + ' = ' + fmt(r3.value)]);
    }
  }));
}
/* ---------- 17 SI & CI ---------- */
function initInterest() {
  var mode = 'si';
  function set(v) { mode = v; $('nWrap').style.display = v === 'ci' ? '' : 'none'; }
  chips('modeChips', set); set('si');
  on('calcBtn', 'click', guard(function () {
    var P = num('p'), R = num('r'), T = num('t'), n = $('n').value === '' ? 1 : num('n');
    var r = interestCalc(mode, P, R, T, n);
    if (mode === 'si') {
      showResult('Simple Interest = ₹' + fmt(r.interest) + ',  Total Amount = ₹' + fmt(r.amount),
        'SI = (Principal × Rate × Time) ÷ 100',
        ['SI = (' + fmt(P) + ' × ' + fmt(R) + ' × ' + fmt(T) + ') ÷ 100 = ₹' + fmt(r.interest),
         'Total Amount = ₹' + fmt(P) + ' + ₹' + fmt(r.interest) + ' = ₹' + fmt(r.amount)]);
    } else {
      var steps = [], cur = P;
      for (var yr = 1; yr <= Math.min(Math.floor(T), 10); yr++) {
        var next = interestCalc('ci', P, R, yr, n).amount;
        steps.push('After Year ' + yr + ': Amount = ₹' + fmt(next) + ' (Interest this year = ₹' + fmt(next - cur) + ')');
        cur = next;
      }
      steps.push('Compound Interest = ₹' + fmt(r.amount) + ' − ₹' + fmt(P) + ' = ₹' + fmt(r.interest));
      showResult('Compound Interest = ₹' + fmt(r.interest) + ',  Total Amount = ₹' + fmt(r.amount),
        'Amount = Principal × (1 + Rate ÷ (100 × n))^(n × Time),  CI = Amount − Principal', steps);
    }
  }));
}
/* ---------- 18 LCM & HCF ---------- */
function initLcmHcf() {
  on('calcBtn', 'click', guard(function () {
    var r = lcmHcfCalc($('nums').value);
    var steps = r.numbers.map(function (v) { return v + ' = ' + primeFactors(v).join(' × '); });
    steps.push('HCF = ' + r.hcf); steps.push('LCM = ' + r.lcm);
    if (r.numbers.length === 2) steps.push('Check: HCF × LCM = ' + r.hcf + ' × ' + r.lcm + ' = ' + (r.hcf * r.lcm) + ' = product of both numbers');
    showResult('HCF = ' + r.hcf + ',  LCM = ' + r.lcm,
      'HCF = biggest number dividing all numbers, LCM = smallest number divisible by all numbers', steps);
  }));
}
/* ---------- 19 BODMAS ---------- */
function initBodmas() {
  on('calcBtn', 'click', guard(function () {
    var e = $('expr').value.trim();
    if (!e) throw new Error('Write an expression first, like 8 + 4 × 2.');
    var v;
    try { v = evaluateExpression(e); }
    catch (err) { throw new Error('Expression is wrong. Check brackets and signs, like 8 + 4 × (6 − 2) ÷ 2.'); }
    showResult(e + ' = ' + fmt(v),
      'BODMAS: Bracket first, then power, then ÷ and ×, finally + and −',
      ['1. Solve the bracket ( ) first', '2. Then power (^)',
       '3. Then division and multiplication (left to right)',
       '4. Finally addition and subtraction (left to right)', 'Answer = ' + fmt(v)]);
  }));
}
/* ---------- 20 Equation ---------- */
function initEquation() {
  var mode = 'linear';
  chips('modeChips', function (v) { mode = v; }); 
  on('calcBtn', 'click', guard(function () {
    var a = num('a'), b = num('b'), c = num('c'), r = equationCalc(mode, a, b, c);
    if (mode === 'linear') {
      showResult('x = ' + fmt(r.x), 'x = (c − b) ÷ a',
        [fmt(a) + 'x + ' + fmt(b) + ' = ' + fmt(c),
         fmt(a) + 'x = ' + fmt(c) + ' − ' + fmt(b) + ' = ' + fmt(c - b),
         'x = ' + fmt(c - b) + ' ÷ ' + fmt(a) + ' = ' + fmt(r.x),
         'Check: ' + fmt(a) + ' × ' + fmt(r.x) + ' + ' + fmt(b) + ' = ' + fmt(a * r.x + b)]);
    } else if (!r.roots.length) {
      showResult('No real solution (D is negative)', 'x = (−b ± √(b² − 4ac)) ÷ (2a)',
        ['Discriminant D = b² − 4ac = ' + fmt(r.D),
         'D is negative, so √D is not a real number. This equation has no real value of x.']);
    } else if (r.roots.length === 1) {
      showResult('x = ' + fmt(r.roots[0]) + ' (both roots equal)', 'x = (−b ± √(b² − 4ac)) ÷ (2a)',
        ['Discriminant D = b² − 4ac = 0', 'D = 0, so both roots are equal.',
         'x = ' + fmt(-b) + ' ÷ ' + fmt(2 * a) + ' = ' + fmt(r.roots[0])]);
    } else {
      showResult('x = ' + fmt(r.roots[0]) + '  and  x = ' + fmt(r.roots[1]),
        'x = (−b ± √(b² − 4ac)) ÷ (2a)',
        ['Discriminant D = b² − 4ac = ' + fmt(r.D), '√D = ' + fmt(r.sq),
         'x = (' + fmt(-b) + ' + ' + fmt(r.sq) + ') ÷ ' + fmt(2 * a) + ' = ' + fmt(r.roots[0]),
         'x = (' + fmt(-b) + ' − ' + fmt(r.sq) + ') ÷ ' + fmt(2 * a) + ' = ' + fmt(r.roots[1])]);
    }
  }));
}
/* ---------- 21 Table & Powers ---------- */
function initTable() {
  var mode = 'table';
  function set(v) { mode = v; $('upWrap').style.display = v === 'table' ? '' : 'none'; }
  chips('modeChips', set); set('table');
  on('calcBtn', 'click', guard(function () {
    var v = num('n');
    if (mode === 'table') {
      var up = wholeNum(num('up'), 'Table up to');
      if (!isFinite(v)) throw new Error('Write a correct number.');
      if (up < 1 || up > 100) throw new Error('Table up to must be between 1 and 100.');
      var steps = [];
      for (var i = 1; i <= up; i++) steps.push(fmt(v) + ' × ' + i + ' = ' + fmt(v * i));
      showResult('Table of ' + fmt(v) + ' up to ' + up,
        'Multiply the number by 1, 2, 3 and so on', steps);
    } else {
      var u = wholeNum(v, 'Number');
      if (u < 1 || u > 100) throw new Error('List up to must be between 1 and 100.');
      var steps2 = [];
      for (var j = 1; j <= u; j++) steps2.push(j + '² = ' + (j * j) + ',   ' + j + '³ = ' + (j * j * j));
      showResult('Square and Cube list up to ' + u,
        'Square = number × number, Cube = number × number × number', steps2);
    }
  }));
}
/* ---------- 22 Prime ---------- */
function initPrime() {
  var mode = 'check';
  chips('modeChips', function (v) { mode = v; });
  on('calcBtn', 'click', guard(function () {
    var v = num('n'), r = primeCalc(mode, v);
    if (mode === 'list') {
      showResult(r.count + ' prime numbers up to ' + v,
        'A prime number divides only by 1 and itself', [r.list.join(', ')]);
    } else if (mode === 'factors') {
      showResult(v + ' has ' + r.count + ' factors',
        'Factors are numbers that divide the number fully',
        ['Factors of ' + v + ': ' + r.factors.join(', '),
         'Prime factors: ' + v + ' = ' + r.primeFactors.join(' × ')]);
    } else if (v === 1) {
      showResult('1 is neither prime nor composite',
        'A prime number has exactly two factors: 1 and itself',
        ['1 has only one factor (1 itself), so it is neither prime nor composite.']);
    } else if (r.prime) {
      showResult(v + ' is a prime number', 'A prime number divides only by 1 and itself',
        [v + ' divides only by 1 and ' + v + '.', 'Next prime number after ' + v + ' is ' + r.next + '.']);
    } else {
      showResult(v + ' is not a prime number (composite)',
        'A prime number divides only by 1 and itself',
        [v + ' = ' + r.small + ' × ' + (v / r.small) + ', so it has more than two factors.',
         'Prime factors: ' + v + ' = ' + r.primeFactors.join(' × ')]);
    }
  }));
}


var INITS = { calculator: initCalculator, 'square-root': initRoot, percentage: initPercentage, area: initArea,
  age: initAge, sdt: initSDT, unit: initUnit, formulas: initFormulas, volume: initVolume, trig: initTrig,
  stats: initStats, graph: initGraph, discount: initDiscount, fraction: initFraction,
  average: initAverage, ratio: initRatio, interest: initInterest, 'lcm-hcf': initLcmHcf,
  bodmas: initBodmas, equation: initEquation, table: initTable, prime: initPrime };
document.addEventListener('DOMContentLoaded', function () {
  var tool = document.body.getAttribute('data-tool');
  if (tool && INITS[tool]) INITS[tool]();
  var rb = $('resetBtn'); if (rb) rb.addEventListener('click', resetAll);
});
})(typeof window !== 'undefined' ? window : this);
