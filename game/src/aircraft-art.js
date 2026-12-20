// aircraft-art.js — the seaplane herself, drawn big and built-looking.
// Chase view: rear three-quarter, high wing, struts, twin floats, lit windows.

export function drawChaseSeaplane(ctx, cx, cy, size, plane, spec, time) {
  const [cream, accent, trim] = spec.paint;
  const s = size / 100; // size ~ wingspan in px / 3.4
  ctx.save();
  ctx.translate(cx, cy + Math.sin(time * 2.1) * 3);
  ctx.rotate(plane.bank * 0.82);
  const pitchSquash = 1 - plane.pitch * 0.35;
  ctx.scale(1, pitchSquash);

  // Tail feathers behind everything.
  ctx.fillStyle = accent;
  wingShape(ctx, 0, 40 * s, 168 * s, 20 * s, 10 * s); // tailplane, wide and low
  ctx.fillStyle = trim;
  ctx.beginPath(); // vertical fin
  ctx.moveTo(-4 * s, -30 * s);
  ctx.quadraticCurveTo(2 * s, -86 * s, 20 * s, -92 * s);
  ctx.quadraticCurveTo(26 * s, -58 * s, 18 * s, -28 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = cream;
  ctx.beginPath(); ctx.arc(13 * s, -66 * s, 9 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = accent;
  ctx.font = "900 " + Math.round(13 * s) + "px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("S", 13 * s, -61 * s);

  // Fuselage: tapered body running away from the camera, nose high centre.
  const body = ctx.createLinearGradient(-34 * s, 0, 34 * s, 0);
  body.addColorStop(0, shade(cream, -28));
  body.addColorStop(0.42, cream);
  body.addColorStop(0.72, "#ffffff");
  body.addColorStop(1, shade(cream, -18));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-30 * s, 44 * s);                    // tail cone bottom-left
  ctx.quadraticCurveTo(-38 * s, -6 * s, -26 * s, -44 * s);
  ctx.quadraticCurveTo(-16 * s, -86 * s, 0, -96 * s);   // up to the nose
  ctx.quadraticCurveTo(16 * s, -86 * s, 26 * s, -44 * s);
  ctx.quadraticCurveTo(38 * s, -6 * s, 30 * s, 44 * s);
  ctx.quadraticCurveTo(0, 58 * s, -30 * s, 44 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(39,75,92,0.35)";
  ctx.lineWidth = 2 * s;
  ctx.stroke();

  // Cheatline stripe + registration, the details that say "built, not blob".
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-33 * s, 8 * s);
  ctx.quadraticCurveTo(0, 20 * s, 33 * s, 8 * s);
  ctx.lineTo(31 * s, 24 * s);
  ctx.quadraticCurveTo(0, 36 * s, -31 * s, 24 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#274b5c";
  ctx.font = "800 " + Math.round(11 * s) + "px Trebuchet MS, sans-serif";
  ctx.fillText("SUN-144", 0, 46 * s);

  // Cabin windows, lit warm: instruments-and-crew glow from behind.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const wx = side * (19 - i * 2.5) * s;
      const wy = (-38 + i * 17) * s;
      ctx.fillStyle = "#ffe9a8";
      roundRectPath(ctx, wx - 6.5 * s, wy - 7 * s, 13 * s, 14 * s, 5 * s);
      ctx.fill();
      ctx.strokeStyle = "#274b5c"; ctx.lineWidth = 1.6 * s; ctx.stroke();
    }
  }
  // Windscreen wrap at the front of the cabin.
  ctx.fillStyle = "#bfeaf7";
  ctx.beginPath();
  ctx.moveTo(-17 * s, -62 * s);
  ctx.quadraticCurveTo(0, -74 * s, 17 * s, -62 * s);
  ctx.quadraticCurveTo(12 * s, -46 * s, 0, -44 * s);
  ctx.quadraticCurveTo(-12 * s, -46 * s, -17 * s, -62 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#274b5c"; ctx.lineWidth = 2 * s; ctx.stroke();

  // High wing across the top, slight dihedral, accent tips.
  ctx.save();
  ctx.translate(0, -58 * s);
  const wingGrad = ctx.createLinearGradient(-170 * s, 0, 170 * s, 0);
  wingGrad.addColorStop(0, shade(cream, -22));
  wingGrad.addColorStop(0.5, "#ffffff");
  wingGrad.addColorStop(1, shade(cream, -22));
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-172 * s, 16 * s);
  ctx.quadraticCurveTo(-90 * s, -12 * s, 0, -14 * s);
  ctx.quadraticCurveTo(90 * s, -12 * s, 172 * s, 16 * s);
  ctx.quadraticCurveTo(90 * s, 22 * s, 0, 20 * s);
  ctx.quadraticCurveTo(-90 * s, 22 * s, -172 * s, 16 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(39,75,92,0.4)"; ctx.lineWidth = 2 * s; ctx.stroke();
  ctx.fillStyle = accent;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 172 * s, 16 * s);
    ctx.quadraticCurveTo(side * 138 * s, 2 * s, side * 128 * s, 4 * s);
    ctx.quadraticCurveTo(side * 140 * s, 18 * s, side * 160 * s, 20 * s);
    ctx.closePath(); ctx.fill();
    // nav light: red left, green right, blinking strobe at the tip
    ctx.fillStyle = side < 0 ? "#ff3b30" : "#2ee66b";
    ctx.beginPath(); ctx.arc(side * 168 * s, 13 * s, 4.5 * s, 0, Math.PI * 2); ctx.fill();
    if (Math.sin(time * 5.5) > 0.86) {
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.beginPath(); ctx.arc(side * 168 * s, 13 * s, 9 * s, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Aileron hinge lines.
  ctx.strokeStyle = "rgba(39,75,92,0.35)"; ctx.lineWidth = 1.6 * s;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 70 * s, 16 * s);
    ctx.quadraticCurveTo(side * 115 * s, 13 * s, side * 150 * s, 16 * s);
    ctx.stroke();
  }
  ctx.restore();

  // Wing struts down to the floats.
  ctx.strokeStyle = trim;
  ctx.lineWidth = 5 * s;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 58 * s, -48 * s); ctx.lineTo(side * 44 * s, 58 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 96 * s, -42 * s); ctx.lineTo(side * 46 * s, 58 * s); ctx.stroke();
  }

  // Twin floats with step, spray rails and accent noses.
  for (const side of [-1, 1]) {
    const fx = side * 46 * s;
    const floatGrad = ctx.createLinearGradient(fx - 13 * s, 0, fx + 13 * s, 0);
    floatGrad.addColorStop(0, shade(cream, -30));
    floatGrad.addColorStop(0.5, "#ffffff");
    floatGrad.addColorStop(1, shade(cream, -24));
    ctx.fillStyle = floatGrad;
    ctx.beginPath();
    ctx.moveTo(fx - 12 * s, 108 * s);
    ctx.quadraticCurveTo(fx - 14 * s, 58 * s, fx - 7 * s, 34 * s);
    ctx.quadraticCurveTo(fx, 22 * s, fx + 7 * s, 34 * s);
    ctx.quadraticCurveTo(fx + 14 * s, 58 * s, fx + 12 * s, 108 * s);
    ctx.quadraticCurveTo(fx, 118 * s, fx - 12 * s, 108 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(39,75,92,0.4)"; ctx.lineWidth = 2 * s; ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(fx - 7 * s, 34 * s);
    ctx.quadraticCurveTo(fx, 22 * s, fx + 7 * s, 34 * s);
    ctx.quadraticCurveTo(fx, 44 * s, fx - 7 * s, 34 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(39,75,92,0.3)"; ctx.lineWidth = 1.6 * s;
    ctx.beginPath(); ctx.moveTo(fx - 12 * s, 82 * s); ctx.lineTo(fx + 12 * s, 82 * s); ctx.stroke();
  }
  // Spreader bars between floats.
  ctx.strokeStyle = trim; ctx.lineWidth = 4.5 * s;
  ctx.beginPath(); ctx.moveTo(-46 * s, 52 * s); ctx.lineTo(46 * s, 52 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-46 * s, 96 * s); ctx.lineTo(46 * s, 96 * s); ctx.stroke();

  // Propeller disc peeking over the nose, spinning or feathered still.
  const propY = -104 * s;
  if (plane.engineOn && plane.throttle > 0.04) {
    ctx.fillStyle = "rgba(39,75,92,0.16)";
    ctx.beginPath(); ctx.ellipse(0, propY, 58 * s, 13 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(39,75,92,0.5)"; ctx.lineWidth = 3 * s;
    const a = time * 34;
    for (let i = 0; i < 3; i++) {
      const ang = a + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(0, propY);
      ctx.lineTo(Math.cos(ang) * 56 * s, propY + Math.sin(ang) * 12 * s);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = "#274b5c";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, propY - 3 * s);
      ctx.lineTo(side * 50 * s, propY - side * 10 * s);
      ctx.lineTo(side * 50 * s, propY - side * 2 * s);
      ctx.lineTo(0, propY + 3 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(side * 50 * s, propY - side * 6 * s, 4 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#274b5c";
    }
  }
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.arc(0, propY, 8 * s, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

function wingShape(ctx, cx, cy, span, chord, droop) {
  ctx.beginPath();
  ctx.moveTo(cx - span / 2, cy + droop);
  ctx.quadraticCurveTo(cx, cy - chord * 0.5, cx + span / 2, cy + droop);
  ctx.quadraticCurveTo(cx, cy + chord, cx - span / 2, cy + droop);
  ctx.closePath(); ctx.fill();
}

export function drawPlaneShadow(ctx, W, H, plane, projectFn, cam) {
  const p = projectFn(cam, W, H, plane.x, 0, plane.z);
  if (!p) return;
  const fade = Math.max(0.05, 0.4 - plane.y / 2600);
  const w = Math.max(24, Math.min(230, p.scale * 13));
  ctx.fillStyle = "rgba(4,50,70," + fade.toFixed(2) + ")";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w, w * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(p.x - w * 0.12, p.y - w * 0.34, w * 0.24, w * 0.34);
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp255((n >> 16) + amt), g = clamp255(((n >> 8) & 255) + amt), b = clamp255((n & 255) + amt);
  return "rgb(" + r + "," + g + "," + b + ")";
}
function clamp255(v) { return Math.max(0, Math.min(255, v)); }

export function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
