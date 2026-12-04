// Generates warm, flat garment illustrations used as placeholder product photos.
// Admins can replace any of these with an uploaded photo or an image URL.

export const ART_KINDS = ['saree', 'kasavu', 'veshti', 'shirt', 'kurta', 'pavadai', 'dupatta'];

const HEX = /^[0-9a-fA-F]{6}$/;
const col = (v, d) => '#' + (HEX.test(v || '') ? v : d);
const LINE = 'rgba(43,29,20,.14)';

function fold(id, x, y, w, h, c, { temple = false, band = 18, buttis = true } = {}) {
  const by = y + h - band;
  let tri = '';
  if (temple) {
    let d = `M${x} ${by}`;
    for (let i = x; i < x + w; i += 14) d += ` L${i + 7} ${by - 9} L${Math.min(i + 14, x + w)} ${by}`;
    tri = `<path d="${d} Z" fill="${c.border}"/>`;
  }
  let dots = '';
  if (buttis) {
    let row = 0;
    for (let yy = y + 16; yy < by - 14; yy += 22, row++) {
      for (let xx = x + 18 + (row % 2) * 15; xx < x + w - 10; xx += 30) {
        dots += `<circle cx="${xx}" cy="${yy}" r="2.2" fill="${c.zari}" fill-opacity=".9"/>`;
      }
    }
  }
  const z = band > 12
    ? `<rect x="${x}" y="${by + 4}" width="${w}" height="2" fill="${c.zari}"/><rect x="${x}" y="${by + band - 6}" width="${w}" height="2" fill="${c.zari}"/>`
    : `<rect x="${x}" y="${by + band / 2 - 1}" width="${w}" height="2" fill="${c.zari}"/>`;
  return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/></clipPath>
  <g clip-path="url(#${id})">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c.body}"/>${dots}${tri}
    <rect x="${x}" y="${by}" width="${w}" height="${band}" fill="${c.border}"/>${z}
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#sheen)"/>
  </g>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="none" stroke="${LINE}"/>`;
}

const SHIRT = 'M150 100 L178 88 Q200 104 222 88 L250 100 L318 140 Q326 146 322 154 L296 214 Q292 222 284 218 L268 208 L268 410 Q268 420 258 420 L142 420 Q132 420 132 410 L132 208 L116 218 Q108 222 104 214 L78 154 Q74 146 82 140 Z';
const KURTA = 'M152 96 L180 84 Q200 92 220 84 L248 96 L312 134 Q320 140 317 148 L292 222 Q289 230 281 227 L268 220 L270 440 Q270 450 260 450 L140 450 Q130 450 130 440 L132 220 L119 227 Q111 230 108 222 L83 148 Q80 140 88 134 Z';
const DUPATTA = 'M110 122 L290 122 Q302 260 286 420 L262 442 L240 420 L218 444 L200 420 L182 444 L160 420 L138 442 L114 420 Q98 260 110 122 Z';

function drawing(kind, c) {
  switch (kind) {
    case 'kasavu':
      return fold('f0', 85, 322, 230, 96, c) + fold('f1', 72, 226, 256, 100, c) + fold('f2', 92, 132, 216, 98, c);
    case 'veshti':
      return fold('f0', 70, 300, 260, 112, c, { band: 12, buttis: false }) + fold('f1', 84, 178, 232, 114, c, { band: 12, buttis: false });
    case 'shirt': {
      let buttons = '';
      for (let y = 150; y <= 390; y += 40) buttons += `<circle cx="200" cy="${y}" r="3" fill="${c.zari}" stroke="${LINE}"/>`;
      return `<path d="${SHIRT}" fill="${c.body}" stroke="${LINE}" stroke-width="1.5"/>
        <path d="${SHIRT}" fill="url(#sheen)"/>
        <path d="M200 122 L200 418" stroke="${LINE}" stroke-width="2"/>${buttons}
        <rect x="218" y="160" width="34" height="38" rx="4" fill="none" stroke="${c.border}" stroke-width="2"/>
        <path d="M104 214 L130 203 M296 214 L270 203" stroke="${LINE}" stroke-width="2"/>
        <path d="M178 88 L200 124 L222 88 L214 80 L200 100 L186 80 Z" fill="${c.border}" fill-opacity=".85"/>`;
    }
    case 'kurta': {
      let dots = '';
      for (let y = 104; y <= 196; y += 16) dots += `<circle cx="200" cy="${y}" r="2.4" fill="${c.zari}"/>`;
      return `<path d="${KURTA}" fill="${c.body}" stroke="${LINE}" stroke-width="1.5"/>
        <path d="${KURTA}" fill="url(#sheen)"/>
        <rect x="193" y="92" width="14" height="112" rx="3" fill="${c.border}"/>${dots}
        <path d="M180 84 Q200 94 220 84 L220 74 Q200 84 180 74 Z" fill="${c.border}"/>
        <rect x="131" y="426" width="138" height="12" fill="${c.border}"/><rect x="131" y="431" width="138" height="2" fill="${c.zari}"/>
        <path d="M118 218 L94 146 M282 218 L306 146" stroke="${c.border}" stroke-width="6"/>
        <path d="M132 380 L132 450 M268 380 L268 450" stroke="${LINE}" stroke-width="2"/>`;
    }
    case 'pavadai':
      return `<path d="M156 196 L244 196 Q300 300 330 430 Q200 452 70 430 Q100 300 156 196 Z" fill="${c.body}" stroke="${LINE}" stroke-width="1.5"/>
        <path d="M180 200 L150 436 M200 200 L200 442 M220 200 L250 436" stroke="${LINE}" stroke-width="2"/>
        <path d="M110 300 Q200 318 290 300" stroke="${c.zari}" stroke-width="5" fill="none"/>
        <path d="M78 402 Q200 426 322 402 L330 430 Q200 452 70 430 Z" fill="${c.border}"/>
        <path d="M75 416 Q200 440 326 416" stroke="${c.zari}" stroke-width="3" fill="none"/>
        <path d="M156 196 L244 196 Q300 300 330 430 Q200 452 70 430 Q100 300 156 196 Z" fill="url(#sheen)"/>
        <path d="M168 110 Q200 124 232 110 L262 124 Q274 140 262 158 L246 151 L244 196 L156 196 L154 151 L138 158 Q126 140 138 124 Z" fill="${c.border}" stroke="${LINE}"/>
        <path d="M176 116 Q200 132 224 116" stroke="${c.zari}" stroke-width="3" fill="none"/>
        <rect x="154" y="188" width="92" height="12" rx="3" fill="${c.zari}"/>`;
    case 'dupatta': {
      let tassels = '';
      [114, 138, 160, 182, 200, 218, 240, 262, 286].forEach((x, i) => {
        const y = [420, 442, 420, 444, 420, 444, 420, 442, 420][i];
        tassels += `<path d="M${x} ${y} L${x} ${y + 14}" stroke="${c.zari}" stroke-width="2"/><circle cx="${x}" cy="${y + 17}" r="3" fill="${c.zari}"/>`;
      });
      let motifs = '';
      for (let y = 150; y < 370; y += 34) for (let x = 132 + ((y / 34) % 2) * 17; x < 280; x += 34) motifs += `<circle cx="${x}" cy="${y}" r="2.6" fill="${c.zari}" fill-opacity=".9"/>`;
      return `<clipPath id="dup"><path d="${DUPATTA}"/></clipPath>
        <g clip-path="url(#dup)"><path d="${DUPATTA}" fill="${c.body}"/>${motifs}
          <rect x="90" y="378" width="220" height="22" fill="${c.border}"/><rect x="90" y="384" width="220" height="2" fill="${c.zari}"/><rect x="90" y="393" width="220" height="2" fill="${c.zari}"/>
          <path d="M150 125 Q140 270 150 420 M200 125 Q206 270 200 420 M250 125 Q262 270 250 420" stroke="${LINE}" stroke-width="2" fill="none"/>
          <path d="${DUPATTA}" fill="url(#sheen)"/></g>
        ${tassels}
        <path d="M112 124 L200 92 L288 124" stroke="#6b4a32" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M200 92 L200 76 Q200 62 212 62 Q222 62 222 72" stroke="#6b4a32" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    }
    case 'saree':
    default:
      return fold('f0', 85, 322, 230, 96, c, { temple: true }) + fold('f1', 72, 226, 256, 100, c, { temple: true }) + fold('f2', 92, 132, 216, 98, c, { temple: true });
  }
}

export function garmentSvg(kind, q = {}) {
  if (!ART_KINDS.includes(kind)) kind = 'saree';
  const c = {
    bg: col(q.bg, 'f4e9d8'),
    body: col(q.body, '9b2335'),
    border: col(q.border, 'c9a227'),
    zari: col(q.zari, 'e8c766'),
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="400" height="500">
  <defs>
    <pattern id="dots" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="13" cy="13" r="1.3" fill="#8a5a3c" fill-opacity=".18"/></pattern>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".08"/></linearGradient>
  </defs>
  <rect width="400" height="500" fill="${c.bg}"/>
  <rect width="400" height="500" fill="url(#dots)"/>
  <circle cx="200" cy="270" r="168" fill="#fff" fill-opacity=".4"/>
  <ellipse cx="200" cy="462" rx="140" ry="12" fill="rgba(43,29,20,.1)"/>
  ${drawing(kind, c)}
</svg>`;
}
