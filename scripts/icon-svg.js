// Generates the Pro app icon SVG: near-black tile, terracotta starburst, cream graduation cap, gold PRO ribbon.
// Usage: node scripts/icon-svg.js out.svg [full|glyph|bg]   (glyph and bg are the Android adaptive-icon layers)
const fs = require('fs');
const out = process.argv[2];
const mode = process.argv[3] || 'full';
const cx = 512, cy = 640;
const lens = [178, 150, 172, 146, 182, 154, 176, 148, 180, 152, 170, 146].map((l) => l * 0.85);
const rays = lens.map((len, i) => {
  const a = (i * 30 - 90) * Math.PI / 180;
  const x1 = cx + Math.cos(a) * 46, y1 = cy + Math.sin(a) * 46;
  const x2 = cx + Math.cos(a) * len, y2 = cy + Math.sin(a) * len;
  return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
}).join('');
const bg = `<rect x="32" y="32" width="960" height="960" rx="216" fill="url(#bg)"/>`;
const glyph = `<g stroke="#E5906D" stroke-width="52" stroke-linecap="round">${rays}</g>
  <circle cx="${cx}" cy="${cy}" r="66" fill="#E5906D"/>
  <!-- graduation cap -->
  <path d="M352 372 L352 468 Q512 548 672 468 L672 372 Z" fill="#FBF3E8"/>
  <path d="M512 176 L838 312 L512 448 L186 312 Z" fill="#FBF3E8" stroke="#FBF3E8" stroke-width="20" stroke-linejoin="round"/>
  <path d="M512 312 L770 360 L770 508" fill="none" stroke="#F4BE4F" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="512" cy="312" r="24" fill="#F4BE4F"/>
  <path d="M746 500 L794 500 L806 580 L734 580 Z" fill="#F4BE4F" stroke="#F4BE4F" stroke-width="10" stroke-linejoin="round"/>
  <!-- PRO ribbon (letters drawn as strokes, so no font is needed) -->
  <rect x="332" y="818" width="360" height="116" rx="58" fill="#F4BE4F"/>
  <g fill="none" stroke="#141413" stroke-width="17" stroke-linecap="round" stroke-linejoin="round">
    <path d="M414 906 V846 H438 a17 17 0 0 1 0 34 H414"/>
    <path d="M484 906 V846 H508 a17 17 0 0 1 0 34 H484 M502 880 L524 906"/>
    <ellipse cx="584" cy="876" rx="27" ry="30"/>
  </g>`;
const body = mode === 'bg' ? '<rect width="1024" height="1024" fill="url(#bg)"/>' : mode === 'glyph' ? glyph : `${bg}\n  ${glyph}`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#3A2E27"/>
      <stop offset="1" stop-color="#141413"/>
    </linearGradient>
  </defs>
  ${body}
</svg>
`;
fs.writeFileSync(out, svg);
