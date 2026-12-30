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
      if (dots > 1) throw new Error('Galat number: ek number me do dot nahi hote.');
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
  if (expr === null || String(expr).trim() === '') throw new Error('Pehle kuch likho, phir = dabao.');
  var toks = tokenize(expr), pos = 0;
  function peek() { return toks[pos]; }
  function next() { return toks[pos++]; }
  function expect(t) { var tk = next(); if (!tk || tk.t !== t) throw new Error('Bracket band karna bhool gaye ho. ( aur ) barabar rakho.'); }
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
        if (tk.t === '/') { if (r === 0) throw new Error('Zero se divide nahi hota. Doosra number likho.'); v = v / r; }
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
    tan: function (a) { if (useRadians) { if (Math.abs(Math.cos(a)) < 1e-12) throw new Error('tan undefined hai is point par.'); return Math.tan(a); } var m = ((a % 180) + 180) % 180; if (Math.abs(m - 90) < 1e-12) throw new Error('tan 90° undefined hota hai.'); return Math.tan(a * Math.PI / 180); },
    log: function (a) { if (a <= 0) throw new Error('log sirf 0 se bade number ka hota hai.'); return Math.log10(a); },
    ln: function (a) { if (a <= 0) throw new Error('ln sirf 0 se bade number ka hota hai.'); return Math.log(a); },
    sqrt: function (a) { if (a < 0) throw new Error('Negative number ka square root real number me nahi hota.'); return Math.sqrt(a); },
    cbrt: function (a) { return Math.cbrt(a); },
    abs: function (a) { return Math.abs(a); }
  };
  function parsePrimary() {
    var tk = next();
    if (!tk) throw new Error('Expression adhoora hai. Aakhir me number likho.');
    if (tk.t === 'num') return tk.v;
    if (tk.t === '(') { var v = parseExpr(); expect(')'); return v; }
    if (tk.t === 'name') {
      if (tk.v === 'pi') return Math.PI;
      if (tk.v === 'e') return Math.E;
      if (tk.v === 'x') { if (xValue === undefined) throw new Error('x ki value nahi di gayi.'); return xValue; }
      if (FUNCS[tk.v]) {
        if (peek() && peek().t === '(') { next(); var a = parseExpr(); expect(')'); return FUNCS[tk.v](a); }
        return FUNCS[tk.v](parseUnary());
      }
      throw new Error('"' + tk.v + '" samajh nahi aaya. sin, cos, tan, log, sqrt, pi use kar sakte ho.');
    }
    throw new Error('Yahan number aana chahiye tha. Expression check karo.');
  }
  var result = parseExpr();
  if (pos < toks.length) throw new Error('Expression me kuch extra likha hai. Check karo.');
  if (typeof result !== 'number' || isNaN(result)) throw new Error('Iska jawab real number me nahi banta.');
  return result;
}

/* ---------- Pure tool calculations ---------- */
function rootCalc(n, degree) {
  degree = degree || 2;
  if (!isFinite(n)) throw new Error('Sahi number likho.');
  if (!Number.isInteger(degree) || degree < 2 || degree > 10) throw new Error('Root 2 se 10 ke beech ka poora number rakho.');
  if (n < 0 && degree % 2 === 0) throw new Error('Negative number ka square root (ya even root) real number me nahi hota.');
  var val = n < 0 ? -Math.pow(-n, 1 / degree) : Math.pow(n, 1 / degree);
  var nearest = Math.round(val);
  var perfect = Math.abs(Math.pow(nearest, degree) - n) < 1e-9;
  return { value: val, perfect: perfect, nearest: nearest };
}
function percentageCalc(mode, a, b) {
  if (!isFinite(a) || !isFinite(b)) throw new Error('Dono number sahi likho.');
  switch (mode) {
    case 'of': return { value: a / 100 * b, formula: a + '% of ' + b + ' = (' + a + ' ÷ 100) × ' + b };
    case 'what': if (b === 0) throw new Error('Zero se divide nahi hota. Kul number 0 nahi ho sakta.'); return { value: a / b * 100, formula: '(' + a + ' ÷ ' + b + ') × 100' };
    case 'increase': return { value: a + a * b / 100, formula: a + ' + (' + b + '% of ' + a + ')' };
    case 'decrease': return { value: a - a * b / 100, formula: a + ' − (' + b + '% of ' + a + ')' };
    case 'difference': if (a + b === 0) throw new Error('Dono number ka jod zero hai, percentage difference nahi banta.'); return { value: Math.abs(a - b) / ((a + b) / 2) * 100, formula: '|' + a + ' − ' + b + '| ÷ ((' + a + ' + ' + b + ') ÷ 2) × 100' };
    case 'marks': if (b === 0) throw new Error('Kul marks zero nahi ho sakte.'); return { value: a / b * 100, formula: '(Mile marks ÷ Kul marks) × 100 = (' + a + ' ÷ ' + b + ') × 100' };
    case 'discount': return { value: a - a * b / 100, save: a * b / 100, formula: a + ' − (' + b + '% of ' + a + ')' };
    default: throw new Error('Mode chuno.');
  }
}
function needPos(v, name) { if (!isFinite(v) || v <= 0) throw new Error(name + ' 0 se bada number likho.'); return v; }
function areaPerimeter(shape, v) {
  var pi = Math.PI, A, P, fA, fP;
  if (shape === 'square') { var s = needPos(v.a, 'Side'); A = s * s; P = 4 * s; fA = 'Side × Side'; fP = '4 × Side'; }
  else if (shape === 'rectangle') { var l = needPos(v.a, 'Length'), w = needPos(v.b, 'Width'); A = l * w; P = 2 * (l + w); fA = 'Length × Width'; fP = '2 × (Length + Width)'; }
  else if (shape === 'triangle') {
    var base = needPos(v.a, 'Base'), h = needPos(v.b, 'Height');
    A = 0.5 * base * h; fA = '½ × Base × Height';
    if (v.c > 0 && v.d > 0) { P = base + v.c + v.d; fP = 'Teeno side ka jod'; } else { P = null; fP = 'Perimeter ke liye doosri dono side bhi likho'; }
  }
  else if (shape === 'circle') { var r = needPos(v.a, 'Radius'); A = pi * r * r; P = 2 * pi * r; fA = 'π × r²'; fP = '2 × π × r (Circumference)'; }
  else if (shape === 'semicircle') { var r2 = needPos(v.a, 'Radius'); A = 0.5 * pi * r2 * r2; P = pi * r2 + 2 * r2; fA = '½ × π × r²'; fP = 'π × r + 2 × r'; }
  else if (shape === 'parallelogram') { var b2 = needPos(v.a, 'Base'), h2 = needPos(v.b, 'Height'); A = b2 * h2; fA = 'Base × Height'; if (v.c > 0) { P = 2 * (b2 + v.c); fP = '2 × (Base + Side)'; } else { P = null; fP = 'Perimeter ke liye side bhi likho'; } }
  else if (shape === 'trapezium') { var p = needPos(v.a, 'Pehli parallel side'), q = needPos(v.b, 'Doosri parallel side'), h3 = needPos(v.c, 'Height'); A = 0.5 * (p + q) * h3; fA = '½ × (dono parallel side ka jod) × Height'; if (v.d > 0 && v.e > 0) { P = p + q + v.d + v.e; fP = 'Chaaro side ka jod'; } else { P = null; fP = 'Perimeter ke liye baaki dono side bhi likho'; } }
  else if (shape === 'rhombus') { var d1 = needPos(v.a, 'Pehla diagonal'), d2 = needPos(v.b, 'Doosra diagonal'); A = 0.5 * d1 * d2; fA = '½ × d₁ × d₂'; var side = Math.sqrt(Math.pow(d1 / 2, 2) + Math.pow(d2 / 2, 2)); P = 4 * side; fP = '4 × Side (side Pythagoras se: √((d₁/2)² + (d₂/2)²) = ' + fmt(side) + ')'; }
  else throw new Error('Shape chuno.');
  return { area: A, perimeter: P, formulaArea: fA, formulaPerimeter: fP };
}
function ageCalc(dobStr, todayStr) {
  var dob = new Date(dobStr + 'T00:00:00'), today = todayStr ? new Date(todayStr + 'T00:00:00') : new Date();
  today = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (isNaN(dob)) throw new Error('Date of Birth sahi chuno.');
  if (dob > today) throw new Error('Date of Birth aaj se aage ki hai. Sahi date chuno.');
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
  if (find === 'speed') { needPos(o.distanceKm, 'Distance'); needPos(o.timeH, 'Time'); return { value: o.distanceKm / o.timeH, unit: 'km/h', formula: 'Speed = Distance ÷ Time' }; }
  if (find === 'distance') { needPos(o.speedKmh, 'Speed'); needPos(o.timeH, 'Time'); return { value: o.speedKmh * o.timeH, unit: 'km', formula: 'Distance = Speed × Time' }; }
  if (find === 'time') { needPos(o.distanceKm, 'Distance'); needPos(o.speedKmh, 'Speed'); return { value: o.distanceKm / o.speedKmh, unit: 'hour', formula: 'Time = Distance ÷ Speed' }; }
  throw new Error('Kya nikalna hai, wo chuno.');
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
  if (!isFinite(val)) throw new Error('Sahi number likho.');
  if (cat === 'temperature') {
    var c = from === 'c' ? val : from === 'f' ? (val - 32) * 5 / 9 : val - 273.15;
    return to === 'c' ? c : to === 'f' ? c * 9 / 5 + 32 : c + 273.15;
  }
  var u = UNITS[cat]; if (!u || !u.units[from] || !u.units[to]) throw new Error('Unit chuno.');
  return val * u.units[from][1] / u.units[to][1];
}
function volumeCalc(shape, v) {
  var pi = Math.PI, V, S, fV, fS;
  if (shape === 'cube') { var a = needPos(v.a, 'Side'); V = a * a * a; S = 6 * a * a; fV = 'Side³'; fS = '6 × Side²'; }
  else if (shape === 'cuboid') { var l = needPos(v.a, 'Length'), w = needPos(v.b, 'Width'), h = needPos(v.c, 'Height'); V = l * w * h; S = 2 * (l * w + w * h + h * l); fV = 'Length × Width × Height'; fS = '2 × (lw + wh + hl)'; }
  else if (shape === 'cylinder') { var r = needPos(v.a, 'Radius'), h2 = needPos(v.b, 'Height'); V = pi * r * r * h2; S = 2 * pi * r * (r + h2); fV = 'π × r² × h'; fS = '2 × π × r × (r + h)'; }
  else if (shape === 'cone') { var r2 = needPos(v.a, 'Radius'), h3 = needPos(v.b, 'Height'); var slant = Math.sqrt(r2 * r2 + h3 * h3); V = pi * r2 * r2 * h3 / 3; S = pi * r2 * (r2 + slant); fV = '⅓ × π × r² × h'; fS = 'π × r × (r + l), l = √(r²+h²) = ' + fmt(slant); }
  else if (shape === 'sphere') { var r3 = needPos(v.a, 'Radius'); V = 4 / 3 * pi * Math.pow(r3, 3); S = 4 * pi * r3 * r3; fV = '4⁄3 × π × r³'; fS = '4 × π × r²'; }
  else if (shape === 'hemisphere') { var r4 = needPos(v.a, 'Radius'); V = 2 / 3 * pi * Math.pow(r4, 3); S = 3 * pi * r4 * r4; fV = '2⁄3 × π × r³'; fS = '3 × π × r² (kul surface area)'; }
  else throw new Error('Shape chuno.');
  return { volume: V, surface: S, formulaVolume: fV, formulaSurface: fS };
}
function trigCalc(fn, angle, unit) {
  if (!isFinite(angle)) throw new Error('Angle ka sahi number likho.');
  var deg = unit === 'rad' ? angle * 180 / Math.PI : angle;
  var rad = deg * Math.PI / 180, s = Math.sin(rad), c = Math.cos(rad);
  var near = function (x) { return Math.abs(x) < 1e-12; };
  var val;
  if (fn === 'sin') val = s;
  else if (fn === 'cos') val = c;
  else if (fn === 'tan') { if (near(c)) throw new Error('tan ' + fmt(deg) + '° undefined hai (cos = 0 ho jata hai).'); val = s / c; }
  else if (fn === 'cosec') { if (near(s)) throw new Error('cosec ' + fmt(deg) + '° undefined hai (sin = 0 ho jata hai).'); val = 1 / s; }
  else if (fn === 'sec') { if (near(c)) throw new Error('sec ' + fmt(deg) + '° undefined hai (cos = 0 ho jata hai).'); val = 1 / c; }
  else if (fn === 'cot') { if (near(s)) throw new Error('cot ' + fmt(deg) + '° undefined hai (sin = 0 ho jata hai).'); val = c / s; }
  else throw new Error('Function chuno.');
  if (Math.abs(val) < 1e-12) val = 0;
  return { value: val, degrees: deg, radians: rad };
}
function statsCalc(arr) {
  if (!arr || !arr.length) throw new Error('Kam se kam ek number likho, jaise 10, 20, 30, 40');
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
  if (!isFinite(price) || price < 0) throw new Error('Original price sahi likho (0 ya usse bada).');
  if (!isFinite(pct) || pct < 0 || pct > 100) throw new Error('Discount % 0 se 100 ke beech rakho.');
  extraPct = extraPct || 0;
  if (!isFinite(extraPct) || extraPct < 0 || extraPct > 100) throw new Error('Extra discount % 0 se 100 ke beech rakho.');
  var save1 = price * pct / 100, after1 = price - save1;
  var save2 = after1 * extraPct / 100, final = after1 - save2;
  return { final: final, save: price - final, save1: save1, after1: after1, save2: save2, effectivePct: price ? (price - final) / price * 100 : 0 };
}
function simplifyFraction(n, d) {
  if (!Number.isInteger(n) || !Number.isInteger(d)) throw new Error('Fraction me poore number (integer) likho.');
  if (d === 0) throw new Error('Neeche wala number (denominator) zero nahi ho sakta.');
  if (d < 0) { n = -n; d = -d; }
  var g = gcd(n, d);
  return { n: n / g, d: d / g, g: g };
}
function fractionCalc(op, a, b, c, d) {
  var r, raw;
  if (op === 'simplify') { var s = simplifyFraction(a, b); return { n: s.n, d: s.d, g: s.g, rawN: a, rawD: b }; }
  if (b === 0 || d === 0) throw new Error('Neeche wala number (denominator) zero nahi ho sakta.');
  if (op === 'add') raw = [a * d + c * b, b * d];
  else if (op === 'subtract') raw = [a * d - c * b, b * d];
  else if (op === 'multiply') raw = [a * c, b * d];
  else if (op === 'divide') { if (c === 0) throw new Error('Zero wale fraction se divide nahi hota.'); raw = [a * d, b * c]; }
  else throw new Error('Operation chuno.');
  r = simplifyFraction(raw[0], raw[1]);
  return { n: r.n, d: r.d, g: r.g, rawN: raw[0], rawD: raw[1] };
}
function mixedToImproper(whole, n, d) {
  if (d === 0) throw new Error('Neeche wala number zero nahi ho sakta.');
  var sign = whole < 0 ? -1 : 1;
  return simplifyFraction(sign * (Math.abs(whole) * Math.abs(d) + Math.abs(n)), Math.abs(d));
}
function improperToMixed(n, d) {
  var s = simplifyFraction(n, d);
  var whole = Math.trunc(s.n / s.d), rem = Math.abs(s.n % s.d);
  return { whole: whole, n: rem, d: s.d, simple: s };
}

var FORMULAS = [
 {cat:'Algebra',name:'Pythagoras Theorem',f:'a² + b² = c²',exp:'Right triangle me a, b chhoti side (legs) hain aur c sabse lambi side (hypotenuse) hai.',ex:'a=3, b=4 ho to c²=9+16=25, isliye c=5.'},
 {cat:'Algebra',name:'Square of Sum',f:'(a + b)² = a² + 2ab + b²',exp:'Do number ke jod ka square.',ex:'(10+2)² = 100 + 40 + 4 = 144.'},
 {cat:'Algebra',name:'Square of Difference',f:'(a − b)² = a² − 2ab + b²',exp:'Do number ke antar ka square.',ex:'(10−2)² = 100 − 40 + 4 = 64.'},
 {cat:'Algebra',name:'Difference of Squares',f:'a² − b² = (a + b)(a − b)',exp:'Bade square me se chhota square ghatao to ye banta hai.',ex:'25 − 9 = (5+3)(5−3) = 8×2 = 16.'},
 {cat:'Algebra',name:'Cube of Sum',f:'(a + b)³ = a³ + 3a²b + 3ab² + b³',exp:'Do number ke jod ka cube.',ex:'(2+1)³ = 8+12+6+1 = 27.'},
 {cat:'Algebra',name:'Quadratic Formula',f:'x = (−b ± √(b² − 4ac)) ÷ 2a',exp:'ax² + bx + c = 0 ke dono jawab nikalne ke liye.',ex:'x²−5x+6=0 me a=1,b=−5,c=6, jawab x=2 aur x=3.'},
 {cat:'Geometry',name:'Triangle ke kono ka jod',f:'∠A + ∠B + ∠C = 180°',exp:'Kisi bhi triangle ke teeno andar wale kon milakar 180° hote hain.',ex:'60° + 70° ho to teesra kon 50°.'},
 {cat:'Geometry',name:'Circle ki paridhi',f:'Circumference = 2 × π × r',exp:'r circle ki radius hai, π ≈ 3.14159.',ex:'r=7 ho to paridhi = 2×(22/7)×7 = 44.'},
 {cat:'Geometry',name:'Exterior Angle',f:'Bahari kon = doosre do andar ke kono ka jod',exp:'Triangle ki ek side badhane se bana bahari kon.',ex:'Andar ke kon 50° aur 60° ho to bahari kon 110°.'},
 {cat:'Mensuration',name:'Square ka Area',f:'Area = Side × Side',exp:'Chaaro side barabar wali aakriti.',ex:'Side 5 ho to area 25 sq. units.'},
 {cat:'Mensuration',name:'Rectangle ka Area',f:'Area = Length × Width',exp:'Lambai aur chaudai ka guna.',ex:'8 × 5 = 40 sq. units.'},
 {cat:'Mensuration',name:'Triangle ka Area',f:'Area = ½ × Base × Height',exp:'Height base par seedhi (perpendicular) doori hai.',ex:'Base 10, height 6 ho to area 30.'},
 {cat:'Mensuration',name:'Circle ka Area',f:'Area = π × r²',exp:'r radius hai.',ex:'r=7 ho to area = (22/7)×49 = 154.'},
 {cat:'Mensuration',name:'Cube ka Volume',f:'Volume = Side³',exp:'Side ko teen baar guna karo.',ex:'Side 5 ho to volume 125 cu. units.'},
 {cat:'Mensuration',name:'Cylinder ka Volume',f:'Volume = π × r² × h',exp:'r radius, h unchai hai.',ex:'r=7, h=10 ho to volume = (22/7)×49×10 = 1540.'},
 {cat:'Trigonometry',name:'sin, cos, tan',f:'sinθ = Lamb ÷ Karn, cosθ = Aadhar ÷ Karn, tanθ = Lamb ÷ Aadhar',exp:'Right triangle me θ kon ke saamne wali side Lamb (perpendicular) hai.',ex:'Lamb 3, Aadhar 4, Karn 5 ho to sinθ = 3/5 = 0.6.'},
 {cat:'Trigonometry',name:'Mukhya Identity',f:'sin²θ + cos²θ = 1',exp:'Har angle θ ke liye ye hamesha sach hai.',ex:'θ=30° par (1/2)² + (√3/2)² = 1/4+3/4 = 1.'},
 {cat:'Trigonometry',name:'tan Identity',f:'1 + tan²θ = sec²θ',exp:'tan aur sec ka sambandh.',ex:'θ=45° par 1+1 = 2 = (√2)².'},
 {cat:'Arithmetic',name:'Average (Mean)',f:'Average = Sabka jod ÷ Kul sankhya',exp:'Sab number jodo, phir kitne number hain usse divide karo.',ex:'10,20,30,40 ka average = 100÷4 = 25.'},
 {cat:'Arithmetic',name:'Speed, Distance, Time',f:'Speed = Distance ÷ Time',exp:'Distance = Speed × Time, Time = Distance ÷ Speed.',ex:'120 km, 2 ghante me = 60 km/h.'},
 {cat:'Arithmetic',name:'LCM × HCF',f:'Do number ka LCM × HCF = dono number ka guna',exp:'Sirf do number ke liye ye niyam hai.',ex:'12 aur 18: HCF 6, LCM 36, 6×36 = 216 = 12×18.'},
 {cat:'Percentage',name:'Percentage',f:'Percentage = (Value ÷ Kul Value) × 100',exp:'Har 100 me kitna, wahi percentage hai.',ex:'200 me 50 = 50÷200×100 = 25%.'},
 {cat:'Percentage',name:'Number ka %',f:'x% of N = (x ÷ 100) × N',exp:'Pehle % ko 100 se divide karo, phir number se guna.',ex:'200 ka 10% = 0.10×200 = 20.'},
 {cat:'Percentage',name:'% Increase',f:'Naya = Purana + (Purana × % ÷ 100)',exp:'Badhotri jod do.',ex:'500 me 10% badhe to 550.'},
 {cat:'Profit & Loss',name:'Profit',f:'Profit = Selling Price − Cost Price',exp:'Bechne ki keemat zyada ho to profit.',ex:'CP 400, SP 500 ho to profit 100.'},
 {cat:'Profit & Loss',name:'Profit %',f:'Profit % = (Profit ÷ Cost Price) × 100',exp:'Profit % hamesha cost price par niklta hai.',ex:'Profit 100, CP 400 ho to 25%.'},
 {cat:'Profit & Loss',name:'Loss %',f:'Loss % = (Loss ÷ Cost Price) × 100',exp:'Loss = Cost Price − Selling Price.',ex:'CP 500, SP 400, loss 100 = 20%.'},
 {cat:'Profit & Loss',name:'Discount',f:'Discount = Marked Price − Selling Price',exp:'Discount % marked price par niklta hai.',ex:'MRP 1000, 20% off ho to keemat 800, bachat 200.'},
 {cat:'SI & CI',name:'Simple Interest (SI)',f:'SI = (P × R × T) ÷ 100',exp:'P mool dhan, R saal ka byaj %, T saal.',ex:'P=1000, R=10, T=2 ho to SI = 200.'},
 {cat:'SI & CI',name:'Compound Interest (CI)',f:'Amount = P × (1 + R÷100)^T, CI = Amount − P',exp:'Har saal byaj par bhi byaj judta hai.',ex:'P=1000, R=10, T=2 ho to amount 1210, CI 210.'},
 {cat:'SI & CI',name:'Kul Rakam (SI me)',f:'Amount = P + SI',exp:'Mool dhan aur byaj ka jod.',ex:'1000 + 200 = 1200.'}
];

var API = { fmt: fmt, gcd: gcd, evaluateExpression: evaluateExpression, rootCalc: rootCalc, percentageCalc: percentageCalc,
  areaPerimeter: areaPerimeter, ageCalc: ageCalc, sdtCalc: sdtCalc, convertUnit: convertUnit, UNITS: UNITS,
  volumeCalc: volumeCalc, trigCalc: trigCalc, statsCalc: statsCalc, discountCalc: discountCalc,
  simplifyFraction: simplifyFraction, fractionCalc: fractionCalc, mixedToImproper: mixedToImproper,
  improperToMixed: improperToMixed, FORMULAS: FORMULAS };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
global.MNPTools = API;
if (typeof document === 'undefined') return;

/* ---------- DOM helpers ---------- */
function $(id) { return document.getElementById(id); }
function num(id) { var el = $(id); if (!el || el.value === '') return NaN; return parseFloat(el.value); }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function showErr(msg) { var e = $('err'); if (e) { e.textContent = '⚠ ' + msg; e.className = 'err show'; } var r = $('result'); if (r) r.className = 'result'; var em = $('empty'); if (em) em.style.display = 'none'; }
function showResult(ans, formula, steps) {
  var e = $('err'); if (e) e.className = 'err';
  var em = $('empty'); if (em) em.style.display = 'none';
  var r = $('result'); if (!r) return;
  var html = '<span class="tick">✓</span><div class="lab">Final Answer</div><div class="ans">' + esc(ans) + '</div>';
  if (formula) html += '<div class="fx">Formula Used: ' + esc(formula) + '</div>';
  if (steps && steps.length) html += '<div class="lab" style="color:#0b5ed7">Steps</div><ol>' + steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>';
  html += '<div class="btns"><button type="button" class="btn small ghost" id="copyBtn">📋 Copy Result</button></div>';
  r.innerHTML = html; r.className = 'result show';
  var cb = $('copyBtn');
  if (cb) cb.onclick = function () { copyText(ans + (formula ? '  (' + formula + ')' : ''), cb); };
}
function copyText(text, btn) {
  function done() { if (btn) { var old = btn.textContent; btn.textContent = '✓ Copy ho gaya'; setTimeout(function () { btn.textContent = old; }, 1600); } }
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
    h.innerHTML = hist.length ? '<b>History</b>' + hist.slice(0, 8).map(function (x) {
      return '<div><span>' + esc(x.e) + ' = <b>' + esc(x.r) + '</b></span><button type="button" class="btn small ghost" data-copy="' + esc(x.r) + '">Copy</button></div>';
    }).join('') + '<div><button type="button" class="btn small ghost" id="histClear">History saaf karo</button></div>' : '';
    h.querySelectorAll('[data-copy]').forEach(function (b) { b.onclick = function () { copyText(b.getAttribute('data-copy'), b); }; });
    var hc = $('histClear'); if (hc) hc.onclick = function () { hist = []; try { localStorage.removeItem('mnp_calc_hist'); } catch (e) {} renderHist(); };
  }
  function solve() {
    var expr = disp.value.trim(); if (!expr) throw new Error('Pehle number ya expression likho, jaise 125×8+40');
    var v = evaluateExpression(expr);
    showResult(fmt(v), 'BODMAS: pehle bracket, phir power, phir × ÷, aakhir me + −',
      [expr + ' ko BODMAS ke niyam se solve kiya', 'Jawab = ' + fmt(v)]);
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
    var n = num('n'); if (!isFinite(n)) throw new Error('Number likho, jaise 144');
    var deg = degree === 0 ? parseInt($('nth').value, 10) : degree;
    var r = rootCalc(n, deg);
    var sym = deg === 2 ? '√' + fmt(n) : deg === 3 ? '∛' + fmt(n) : deg + 'th root of ' + fmt(n);
    var steps = [sym + ' nikalna hai'];
    if (r.perfect) steps.push(fmt(r.nearest) + ' ko ' + deg + ' baar guna karne par ' + fmt(n) + ' banta hai, isliye ye perfect ' + (deg === 2 ? 'square' : deg === 3 ? 'cube' : 'power') + ' hai.');
    else steps.push(fmt(n) + ' perfect ' + (deg === 2 ? 'square' : 'power') + ' nahi hai, isliye jawab decimal me aaya. Sabse paas ka poora number ' + fmt(r.nearest) + ' hai (' + fmt(Math.pow(r.nearest, deg)) + ').');
    steps.push('Check: ' + fmt(r.value) + '^' + deg + ' ≈ ' + fmt(Math.pow(r.value, deg)));
    showResult(sym + ' = ' + fmt(r.value), deg === 2 ? '√n, jahan jawab × jawab = n' : 'n^(1/' + deg + ')', steps);
    hist.unshift(sym + ' = ' + fmt(r.value));
    $('hist').innerHTML = '<b>History</b>' + hist.slice(0, 6).map(function (x) { return '<div><span>' + esc(x) + '</span></div>'; }).join('');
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
    var ans, steps = ['Formula me value rakhi: ' + r.formula, 'Hisab karke jawab = ' + fmt(r.value)];
    if (mode === 'of') ans = fmt(a) + '% of ' + fmt(b) + ' = ' + fmt(r.value);
    else if (mode === 'what' || mode === 'marks' || mode === 'difference') ans = fmt(r.value) + '%';
    else if (mode === 'discount') { ans = '₹' + fmt(r.value) + ' (Bachat ₹' + fmt(r.save) + ')'; steps.push('Bachat = ' + fmt(a) + ' ka ' + fmt(b) + '% = ₹' + fmt(r.save)); }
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
    var steps = ['Area ka formula: ' + r.formulaArea + ' = ' + fmt(r.area) + ' sq. units'];
    steps.push(r.perimeter !== null ? 'Perimeter ka formula: ' + r.formulaPerimeter + ' = ' + fmt(r.perimeter) + ' units' : r.formulaPerimeter + ', isliye sirf area nikala.');
    showResult(ans, 'Area: ' + r.formulaArea + ' | Perimeter: ' + r.formulaPerimeter, steps);
  }));
}

/* ---------- 5 Age ---------- */
function initAge() {
  on('calcBtn', 'click', guard(function () {
    var dob = $('dob').value; if (!dob) throw new Error('Date of Birth chuno.');
    var r = ageCalc(dob);
    var nb = r.nextBirthday.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    showResult(r.years + ' saal, ' + r.months + ' mahine, ' + r.days + ' din',
      'Aaj ki date − Date of Birth',
      ['Poori umar: ' + r.years + ' saal ' + r.months + ' mahine ' + r.days + ' din',
       'Kul mahine: ' + r.totalMonths + ' mahine',
       'Kul din: ' + r.totalDays + ' din jee chuke ho',
       r.daysToNext === 0 ? 'Aaj hi birthday hai! 🎂 ' + r.turning + ' saal ke ho gaye.' : 'Agla birthday ' + nb + ' ko hai — ' + r.daysToNext + ' din baaki, tab ' + r.turning + ' saal ke hoge.']);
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
      steps = ['Distance = ' + fmt(distKm) + ' km, Time = ' + fmt(timeH) + ' hour', fmt(distKm) + ' ÷ ' + fmt(timeH) + ' = ' + fmt(r.value) + ' km/h', 'm/s me badalne ke liye 3.6 se divide karo: ' + fmt(r.value / 3.6) + ' m/s'];
    } else if (find === 'distance') {
      ans = 'Distance = ' + fmt(r.value) + ' km (' + fmt(r.value * 1000) + ' m)';
      steps = ['Speed = ' + fmt(speedKmh) + ' km/h, Time = ' + fmt(timeH) + ' hour', fmt(speedKmh) + ' × ' + fmt(timeH) + ' = ' + fmt(r.value) + ' km'];
    } else {
      var totalMin = r.value * 60, hh = Math.floor(r.value), mm = Math.round(totalMin - hh * 60);
      ans = 'Time = ' + fmt(r.value) + ' hour (' + hh + ' ghante ' + mm + ' minute)';
      steps = ['Distance = ' + fmt(distKm) + ' km, Speed = ' + fmt(speedKmh) + ' km/h', fmt(distKm) + ' ÷ ' + fmt(speedKmh) + ' = ' + fmt(r.value) + ' hour = ' + fmt(totalMin) + ' minute'];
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
    var val = num('val'); if (!isFinite(val)) throw new Error('Value likho, jaise 100');
    var from = $('from').value, to = $('to').value;
    var r = convertUnit(cat, from, to, val);
    var fl = UNITS[cat].units[from][0], tl = UNITS[cat].units[to][0];
    showResult(fmt(val) + ' ' + fl + ' = ' + fmt(r) + ' ' + tl,
      cat === 'temperature' ? '°F = °C × 9/5 + 32, K = °C + 273.15' : 'Pehle base unit me badlo, phir doosri unit me',
      [fmt(val) + ' ' + fl + ' ko ' + tl + ' me badla', 'Jawab = ' + fmt(r) + ' ' + tl]);
  }));
}

/* ---------- 8 Formula Helper ---------- */
function initFormulas() {
  var cats = ['All'].concat(FORMULAS.map(function (f) { return f.cat; }).filter(function (v, i, a) { return a.indexOf(v) === i; }));
  var favs = [];
  try { favs = JSON.parse(localStorage.getItem('mnp_fav_formulas') || '[]'); } catch (e) { favs = []; }
  $('cat').innerHTML = cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '<option value="__fav">★ Mere Favourite</option>';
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
        '<p>' + esc(f.exp) + '</p><p class="example"><b>Example:</b> ' + esc(f.ex) + '</p>' +
        '<div class="btns"><button type="button" class="btn small ghost" data-copy="' + esc(f.name + ': ' + f.f) + '">📋 Formula Copy Karo</button></div></div>';
    }).join('') : '<div class="empty">Is naam ka formula nahi mila. Doosra shabd try karo, jaise "area" ya "interest".</div>';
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
      ['Volume ka formula: ' + r.formulaVolume + ' = ' + fmt(r.volume) + ' cu. units',
       'Surface area ka formula: ' + r.formulaSurface + ' = ' + fmt(r.surface) + ' sq. units']);
  }));
}

/* ---------- 10 Trigonometry ---------- */
function initTrig() {
  var fn = 'sin', unit = 'deg';
  chips('fnChips', function (v) { fn = v; });
  chips('unitChips', function (v) { unit = v; $('labAngle').textContent = v === 'deg' ? 'Angle (degree °)' : 'Angle (radian)'; });
  on('calcBtn', 'click', guard(function () {
    var a = num('angle'); if (!isFinite(a)) throw new Error('Angle likho, jaise 30');
    var r = trigCalc(fn, a, unit);
    showResult(fn + ' ' + fmt(a) + (unit === 'deg' ? '°' : ' rad') + ' = ' + fmt(r.value),
      fn === 'tan' ? 'tanθ = sinθ ÷ cosθ' : fn === 'cosec' ? 'cosecθ = 1 ÷ sinθ' : fn === 'sec' ? 'secθ = 1 ÷ cosθ' : fn === 'cot' ? 'cotθ = cosθ ÷ sinθ' : fn + 'θ (right triangle ka ratio)',
      ['Angle = ' + fmt(r.degrees) + '° = ' + fmt(r.radians) + ' radian',
       fn + ' ' + fmt(r.degrees) + '° = ' + fmt(r.value),
       'Yaad rakho: sin²θ + cos²θ = 1 har angle par sach hai.']);
  }));
}

/* ---------- 11 Statistics ---------- */
function initStats() {
  on('calcBtn', 'click', guard(function () {
    var raw = $('nums').value.trim(); if (!raw) throw new Error('Number comma se likho, jaise 10, 20, 30, 40');
    var parts = raw.split(/[,\s]+/).filter(Boolean), arr = parts.map(Number);
    if (arr.some(function (x) { return !isFinite(x); })) throw new Error('Sirf number likho, comma se alag karke. Akshar nahi chalenge.');
    var r = statsCalc(arr);
    showResult('Mean = ' + fmt(r.mean) + '  •  Median = ' + fmt(r.median) + '  •  Mode = ' + (r.modes.length ? r.modes.map(fmt).join(', ') : 'koi mode nahi'),
      'Mean = Jod ÷ Kul sankhya',
      ['Number chhote se bade: ' + r.sorted.map(fmt).join(', '),
       'Count = ' + r.count + ', Sum (jod) = ' + fmt(r.sum),
       'Mean = ' + fmt(r.sum) + ' ÷ ' + r.count + ' = ' + fmt(r.mean),
       'Median (beech wala) = ' + fmt(r.median),
       'Mode (sabse zyada baar aaya) = ' + (r.modes.length ? r.modes.map(fmt).join(', ') : 'koi number dohraaya nahi, mode nahi hai'),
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
    if (!e) throw new Error('Function likho, jaise x^2 ya 2x+3 ya sin(x)');
    evaluateExpression(e, 1, true); /* pehle check */
    expr = e;
    var from = num('from'), to = num('to');
    if (isFinite(from) && isFinite(to)) {
      if (to <= from) throw new Error('Range me "To" wala number "From" se bada rakho.');
      range = Math.max(1, Math.round((to - from) / 2));
    }
    draw();
    var pts = [-2, -1, 0, 1, 2].map(function (x) {
      var y; try { y = fmt(evaluateExpression(expr, x, true)); } catch (err) { y = 'undefined'; }
      return 'x=' + x + ' par y=' + y;
    });
    showResult('y = ' + expr + ' ka graph ban gaya', 'Har x ki value rakhkar y nikala, phir point jode', pts);
  }
  on('calcBtn', 'click', guard(plot));
  on('zoomIn', 'click', function () { range = Math.max(1, Math.round(range / 1.5)); $('from').value = -range; $('to').value = range; draw(); });
  on('zoomOut', 'click', function () { range = Math.min(50, Math.round(range * 1.5) || 2); $('from').value = -range; $('to').value = range; draw(); });
  on('graphReset', 'click', function () { range = 5; expr = 'x^2'; $('fn').value = 'x^2'; $('from').value = -5; $('to').value = 5; draw(); $('coord').textContent = 'Graph par ungli/mouse ghumao, x aur y dikhega.'; });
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
    var steps = ['Discount = ₹' + fmt(price) + ' ka ' + fmt(pct) + '% = ₹' + fmt(r.save1),
      'Pehle discount ke baad keemat = ₹' + fmt(price) + ' − ₹' + fmt(r.save1) + ' = ₹' + fmt(r.after1)];
    if (extra > 0) steps.push('Extra ' + fmt(extra) + '% discount = ₹' + fmt(r.after1) + ' ka ' + fmt(extra) + '% = ₹' + fmt(r.save2) + ' (extra discount bachi hui keemat par lagta hai, isliye ' + fmt(pct) + '% + ' + fmt(extra) + '% seedha nahi judta)');
    steps.push('Kul bachat = ₹' + fmt(r.save) + ' (kul ' + fmt(r.effectivePct) + '% off)');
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
    if (!Number.isInteger(a) || !Number.isInteger(b)) throw new Error('Fraction me poore number likho, jaise 3 aur 4.');
    if (op === 'mixed') {
      var whole = num('whole'); if (!Number.isInteger(whole)) throw new Error('Poora number (whole part) likho, jaise 2.');
      var r1 = mixedToImproper(whole, a, b);
      showResult(whole + ' ' + a + '/' + b + ' = ' + fracText(r1.n, r1.d),
        'Improper = (Whole × Neeche + Upar) ÷ Neeche',
        ['(' + Math.abs(whole) + ' × ' + Math.abs(b) + ' + ' + Math.abs(a) + ') = ' + (Math.abs(whole) * Math.abs(b) + Math.abs(a)),
         'Isliye jawab = ' + fracText(r1.n, r1.d) + ' (decimal me ' + fmt(r1.n / r1.d) + ')']);
      return;
    }
    if (op === 'improper') {
      var r2 = improperToMixed(a, b);
      var ans = r2.n === 0 ? fmt(r2.whole) : r2.whole + ' ' + r2.n + '/' + r2.d;
      showResult(a + '/' + b + ' = ' + ans, 'Upar wale ko neeche wale se divide karo: bhaag = whole, shesh = naya upar',
        [a + ' ÷ ' + b + ' me bhaag ' + r2.whole + ' aata hai, shesh ' + r2.n + ' bachta hai',
         'Isliye mixed fraction = ' + ans + ' (decimal me ' + fmt(a / b) + ')']);
      return;
    }
    var c = num('c'), d = num('d');
    if (op !== 'simplify' && (!Number.isInteger(c) || !Number.isInteger(d))) throw new Error('Doosre fraction me bhi poore number likho.');
    var r = fractionCalc(op, a, b, c, d);
    var sym = { add: '+', subtract: '−', multiply: '×', divide: '÷' }[op];
    var steps = [];
    if (op === 'simplify') {
      steps.push(r.g > 1 ? 'Upar aur neeche dono ' + r.g + ' se kat-te hain (HCF = ' + r.g + ').' : 'Upar aur neeche ka HCF 1 hai, isliye ye fraction pehle se sabse chhota (simplified) hai.');
      steps.push(a + '/' + b + ' = ' + fracText(r.n, r.d) + ' (decimal me ' + fmt(r.n / r.d) + ')');
      showResult('Simplified: ' + fracText(r.n, r.d), 'Upar aur neeche ko unke HCF se divide karo', steps);
    } else {
      if (op === 'add' || op === 'subtract') steps.push('Neeche wale barabar kiye: (' + a + '×' + d + ' ' + sym + ' ' + c + '×' + b + ') ÷ (' + b + '×' + d + ') = ' + r.rawN + '/' + r.rawD);
      else if (op === 'multiply') steps.push('Upar × upar, neeche × neeche: (' + a + '×' + c + ') ÷ (' + b + '×' + d + ') = ' + r.rawN + '/' + r.rawD);
      else steps.push('Doosra fraction ulta karke guna: ' + a + '/' + b + ' × ' + d + '/' + c + ' = ' + r.rawN + '/' + r.rawD);
      if (r.g > 1) steps.push('HCF ' + r.g + ' se kaatkar simplify kiya: ' + fracText(r.n, r.d));
      steps.push('Decimal me jawab = ' + fmt(r.n / r.d));
      showResult(a + '/' + b + ' ' + sym + ' ' + c + '/' + d + ' = ' + fracText(r.n, r.d),
        op === 'divide' ? 'Doosra fraction ulta karke guna karo' : op === 'multiply' ? 'Upar × upar, neeche × neeche' : 'Neeche wale (denominator) barabar karke upar jodo/ghatao', steps);
    }
  }));
}

var INITS = { calculator: initCalculator, 'square-root': initRoot, percentage: initPercentage, area: initArea,
  age: initAge, sdt: initSDT, unit: initUnit, formulas: initFormulas, volume: initVolume, trig: initTrig,
  stats: initStats, graph: initGraph, discount: initDiscount, fraction: initFraction };
document.addEventListener('DOMContentLoaded', function () {
  var tool = document.body.getAttribute('data-tool');
  if (tool && INITS[tool]) INITS[tool]();
  var rb = $('resetBtn'); if (rb) rb.addEventListener('click', resetAll);
});
})(typeof window !== 'undefined' ? window : this);
