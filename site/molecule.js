// Le logo ZelyHub en vraie 3D : huit billes de verre reliées en Z, une par appli.
// Lancer de rayons en WebGL2, sans dépendance. La caméra suit le défilement de bille en bille.
const NB = 8, R = 0.75, TAN = 0.3, S_LOIN = 2, S_PRES = 4.6, DEMI = 1.4 * S_LOIN + R, LARGE = S_LOIN + R;
const BASE = [[-1, 1.4], [0, 1.4], [1, 1.4], [1 / 3, 1.4 / 3], [-1 / 3, -1.4 / 3], [-1, -1.4], [0, -1.4], [1, -1.4]];
const VUES = [[.52, .12], [.4, -.2], [.62, .1], [.42, -.22], [.5, .3], [.44, -.12], [.6, .2], [.42, -.1]]; // lacet, tangage

const VS = `#version 300 es
void main(){ gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0, 1); }`;

const FS = `#version 300 es
precision highp float;
precision highp sampler2DArray;
#define NB ${NB}
out vec4 o;
uniform vec2 uRes, uDec;
uniform vec3 uO, uX, uY, uZ, uP[NB], uCol[NB], uTeinte;
uniform float uR[NB], uE[NB], uTan, uPulse, uPousse, uT;
uniform vec4 uFoc;
uniform vec2 uInc;
uniform sampler2DArray uS;
const float RA = .165, IOR = 1.22;
const vec3 L1 = vec3(-.42, .78, .46);

float carre(vec2 p, vec2 c, vec2 t, float f){ vec2 d = abs(p - c) - t; return smoothstep(f, -f, max(d.x, d.y)); }
// Le studio : un grand panneau au-dessus, une bande sur le côté, du violet partout
vec3 studio(vec3 d){
  vec3 c = mix(vec3(.010, .003, .032), vec3(.085, .028, .27), smoothstep(-.7, .9, d.y));
  c += vec3(.20, .05, .62) * exp(-pow((d.y + .12) * 3.2, 2.)) * (.5 + .5 * d.x);
  if (d.y > .05) c += vec3(9., 7.8, 11.) * carre(d.xz / d.y, vec2(-.55, .5), vec2(.42, .3), .05);
  if (d.x > .05) c += vec3(3.6, 1.9, 8.) * carre(d.yz / d.x, vec2(.1, .55), vec2(.75, .13), .06);
  if (d.x < -.05) c += vec3(.8, .35, 2.6) * carre(d.yz / -d.x, vec2(-.1, .2), vec2(.5, .3), .3);
  return c;
}
vec3 fond(vec2 n, float a){
  vec2 q = (n - uDec) * vec2(a, 1.);
  float g = exp(-dot(q, q) * .55), v = n.y * .5 + .5;
  vec3 c = mix(vec3(.0026, .0006, .0092), vec3(.0074, .0018, .0265), v);
  c += (vec3(.043, .0072, .150) + uTeinte * .012) * g * g + vec3(.008, .002, .030) * g;
  c += vec3(.034, .006, .115) * exp(-pow(length(q * vec2(.6, 1.)) - 1.45 - .06 * sin(uT * .3), 2.) * 5.) * .35;
  return c;
}
float bille(vec3 ro, vec3 rd, int i){
  vec3 oc = ro - uP[i]; float b = dot(oc, rd), h = b * b - dot(oc, oc) + uR[i] * uR[i];
  if (h < 0.) return -1.;
  return -b - sqrt(h);
}
vec3 bout(int i){ return mix(uP[i], uP[i + 1], clamp(uPousse - float(i), 0., 1.)); }
float tige(vec3 ro, vec3 rd, vec3 pa, vec3 pb, out float y){
  vec3 ba = pb - pa, oa = ro - pa;
  float bb = dot(ba, ba), bd = dot(ba, rd), bo = dot(ba, oa), ro2 = dot(rd, oa), oo = dot(oa, oa);
  y = 0.;
  float a = bb - bd * bd; if (bb < .01 || a < 1e-5) return -1.;
  float b = bb * ro2 - bo * bd, c = bb * oo - bo * bo - RA * RA * bb, h = b * b - a * c;
  if (h < 0.) return -1.;
  float t = (-b - sqrt(h)) / a; y = (bo + t * bd) / bb;
  return y > 0. && y < 1. ? t : -1.;
}
float eclat(vec3 p){ vec3 d = p - uFoc.xyz; return mix(1., .035 + .965 * exp(-dot(d, d) * .20), uFoc.w); }
// Tout ce qui est loin de l'appli regardée se fond dans la brume
float brume(vec3 p){ vec3 d = p - uFoc.xyz; return mix(1., exp(-dot(d, d) * .13), uFoc.w); }
vec3 couleurTige(vec3 p, vec3 n, vec3 rd, int i, float y){
  float dif = .5 + .5 * dot(n, L1), f = pow(1. - max(0., dot(-rd, n)), 4.);
  vec3 c = vec3(.46, .27, 1.) * (.05 + .62 * dif * dif * dif) + studio(reflect(rd, n)) * (.075 + .5 * f);
  c += mix(uCol[i], uCol[i + 1], y) * .22 * (pow(1. - y, 5.) + pow(y, 5.));
  float s = (float(i) + y - uPulse);
  c += (vec3(.62, .32, 1.) * 3.6 * exp(-s * s * 70.) + mix(uCol[i], uCol[i + 1], y) * exp(-s * s * 9.)) * (s < 0. ? 1. : .8);
  return c * eclat(p);
}
// Ce que voient les reflets et la réfraction : la scène, en version simple
vec3 second(vec3 ro, vec3 rd, int sauf){
  float t = 1e5, y; vec3 c = studio(rd);
  int kb = -1, kt = -1; float yy = 0.;
  for (int i = 0; i < NB; i++) { if (i == sauf) continue; float h = bille(ro, rd, i); if (h > 0. && h < t) { t = h; kb = i; } }
  for (int i = 0; i < NB - 1; i++) { float h = tige(ro, rd, uP[i], bout(i), y); if (h > .001 && h < t) { t = h; kt = i; yy = y; } }
  if (kt >= 0) { vec3 p = ro + rd * t, a = mix(uP[kt], bout(kt), yy); return couleurTige(p, normalize(p - a), rd, kt, yy); }
  if (kb >= 0) { vec3 p = ro + rd * t, n = (p - uP[kb]) / uR[kb]; float v = max(0., dot(-rd, n));
    return (uCol[kb] * (.10 + .5 * pow(max(0., -n.y * .6 + .5), 2.) + uE[kb] * .5) * (.5 + v * .5) + studio(reflect(rd, n)) * (.06 + .7 * pow(1. - v, 5.))) * eclat(uP[kb]); }
  return c;
}
vec3 verre(int i, vec3 p, vec3 rd, float px, float dist){
  float r = uR[i]; vec3 c0 = uP[i], n = (p - c0) / r, T = uCol[i];
  float v = max(0., dot(-rd, n)), f = .055 + .945 * pow(1. - v, 4.5);
  if (i == 4) { vec3 ir = .5 + .5 * cos(6.283 * (v * .85 + n.y * .22 + vec3(.0, .30, .62)) + 1.4); T = mix(T, ir * ir, .62) * .62; }
  vec3 r1 = refract(rd, n, 1. / IOR); float l = -2. * dot(r1, n) * r;
  vec3 q = p + r1 * l, m = (q - c0) / r, r2 = refract(r1, -m, IOR);
  if (dot(r2, r2) < .01) r2 = reflect(r1, -m);
  vec3 dos = second(q + m * .002, r2, i);
  vec3 c = dos * pow(max(T, vec3(.02)), vec3(.35 + .55 * l / r));
  // Lumière qui se concentre à l'opposé du panneau, comme dans une vraie bille
  float foyer = pow(clamp(dot(m, -L1) * .5 + .5, 0., 1.), 5.);
  c += T * (foyer * 1.15 + .16 * pow(1. - v, 2.2) + .02);
  c += T * uE[i] * (.30 + .9 * pow(1. - v, 1.6));
  // Le logo de l'appli, suspendu au centre du verre
  vec3 ax = normalize(uX + uZ * uInc.x), ay = normalize(uY + uZ * uInc.y), az = normalize(cross(ax, ay));
  float dn = dot(r1, az), t = dot(c0 - p, az) / dn;
  vec3 h = p + r1 * t - c0; vec2 u = vec2(dot(h, ax), dot(h, ay)) / (r * 1.22);
  float coeur = smoothstep(.72, .12, length(u));
  c = mix(c, c * .22 + vec3(.006, .002, .018), coeur * .86);
  if (max(abs(u.x), abs(u.y)) < .5) {
    float lod = log2(max(1., 512. * px * dist / (r * 1.22)));
    vec4 s = textureLod(uS, vec3(u.x + .5, .5 - u.y, float(i)), lod);
    vec3 sc = pow(s.rgb / max(s.a, .004), vec3(2.2));
    c = mix(c, sc * (1.55 + uE[i] * .5), s.a);
  }
  c = mix(c, second(p + n * .002, reflect(rd, n), i), f);
  return c * eclat(c0);
}
vec3 rayon(vec2 frag, out float bord, float px){
  vec2 n = frag / uRes * 2. - 1.; float a = uRes.x / uRes.y; vec2 k = (n - uDec) * uTan;
  vec3 rd = normalize(uZ + k.x * a * uX + k.y * uY);
  float t = 1e5, y, yy = 0.; int kb = -1, kt = -1; bord = 0.;
  float halo = 0.; vec3 lueur = vec3(0);
  for (int i = 0; i < NB; i++) {
    vec3 oc = uP[i] - uO; float b = dot(oc, rd); if (b < 0.) continue;
    float d = sqrt(max(0., dot(oc, oc) - b * b)), w = px * b;
    if (abs(d - uR[i]) < w * 1.2) bord = 1.;
    lueur += mix(uCol[i], vec3(.17, .035, .62), .85 * uFoc.w) * (.018 + uE[i] * .22) * exp(-max(0., d - uR[i]) * 3.4) * eclat(uP[i]);
    float h = bille(uO, rd, i); if (h > 0. && h < t) { t = h; kb = i; }
  }
  for (int i = 0; i < NB - 1; i++) {
    vec3 ba = bout(i) - uP[i]; float lb = length(ba); if (lb < .1) continue;
    vec3 oa = uO - uP[i], cr = cross(rd, ba); float lc = length(cr);
    if (lc > .001 && abs(abs(dot(oa, cr)) / lc - RA) < px * length(oa) * 1.3) bord = 1.;
    float h = tige(uO, rd, uP[i], uP[i] + ba, y); if (h > 0. && h < t) { t = h; kt = i; yy = y * lb / length(uP[i + 1] - uP[i]); }
  }
  if (kt < 0 && kb < 0) return fond(n, a) + lueur;
  vec3 p = uO + rd * t; float w = px * t * 2.;
  if (kt >= 0) {
    vec3 ba = normalize(uP[kt + 1] - uP[kt]), g = p - uP[kt];
    if (abs(length(g) - uR[kt]) < w || abs(length(p - uP[kt + 1]) - uR[kt + 1]) < w) bord = 1.;
    return mix(fond(n, a), couleurTige(p, normalize(g - ba * dot(g, ba)), rd, kt, yy), brume(p));
  }
  float br = brume(uP[kb]);
  return br < .01 ? fond(n, a) : mix(fond(n, a), verre(kb, p, rd, px, t), br);
}
float bruit(vec2 v){ return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  float px = 2. * uTan / uRes.y, b;
  // Un rayon par pixel, quatre de plus sur les contours
  vec3 c = vec3(0); float n = 0., bords = 0.;
  for (int k = 0; k < 5; k++) {
    float an = float(k) * 1.5708 + .32;
    c += rayon(gl_FragCoord.xy + (k > 0 ? vec2(cos(an), sin(an)) * .395 : vec2(0)), b, px); n++;
    if (k == 0) bords = b;
    if (bords < .5) break;
  }
  c /= n;
  c = pow(1. - exp(-c * 1.35), vec3(1. / 2.2));
  o = vec4(c + (bruit(gl_FragCoord.xy + fract(uT) * 60.) - .5) / 160., 1);
}`;

const lin = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const mel = (a, b, t) => a + (b - a) * t;
const doux = t => t * t * t * (t * (6 * t - 15) + 10);
const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const recul = (w, f) => w * Math.sqrt(1 + 1 / (TAN * f) ** 2);

export async function creerMolecule(toile, { couleurs, images, calme, arrets, caseZ, choisir, survoler, suivre }) {
  const gl = toile.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const sh = gl.createShader(t);
    gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  const par = gl.getExtension('KHR_parallel_shader_compile');
  if (par) while (!gl.getProgramParameter(prog, par.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 12));
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error(gl.getAttachedShaders(prog).map(s => gl.getShaderInfoLog(s)).join('\n'), gl.getProgramInfoLog(prog));
    return null;
  }
  const U = new Proxy({}, { get: (c, n) => c[n] ?? (c[n] = gl.getUniformLocation(prog, n)) });
  gl.useProgram(prog);
  gl.bindVertexArray(gl.createVertexArray());

  gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, 512, 512, NB);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  images.forEach((src, i) => {
    const im = new Image();
    im.src = src;
    im.decode().then(() => {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 512, 512, 1, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      reveiller();
    }).catch(() => {});
  });

  const cols = couleurs.map(lin), violet = lin('#7a35ff');
  gl.uniform3fv(U['uCol[0]'], cols.flat());
  gl.uniform1f(U.uTan, TAN);

  // Chaque bille est au bout d'un ressort : elles s'assemblent à l'arrivée et bougent quand on les tire
  const b = BASE.map((_, i) => {
    const a = i * 2.4 + .6;
    return { d: calme ? [0, 0, 0] : [Math.cos(a) * 9, Math.sin(a) * 7, 5 + (i % 3) * 2.5], v: [0, 0, 0], e: 0, h: 0, p: [0, 0, 0] };
  });
  let L = 1, H = 1, qualite = 1, z = { x: 0, y: 0, f: .5 }, v = null, vPrec = 0, cam = null, marche = false, avant = 0, lent = 12, essai = null, fige = false;
  let souris = [0, 0], inc = [0, 0], survol = -1, prise = null, pouls = -3;
  let debut = 0;

  function mesurer() {
    L = innerWidth; H = toile.clientHeight || innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, L < 800 ? 1.5 : 1.75) * qualite;
    toile.width = Math.round(L * dpr); toile.height = Math.round(H * dpr);
    const r = caseZ();
    z = { x: (r.x + r.w / 2) / L * 2 - 1, y: 1 - (r.y + r.h / 2) / H * 2, f: r.h / H };
    reveiller();
  }
  const etroit = () => L / H < .95;
  function arret(k) {
    if (k === 0) return { c: [0, 0], s: S_LOIN, D: recul(DEMI, z.f), dx: z.x, dy: z.y, la: -.3, ta: .1, foc: 0, col: violet };
    if (k > NB) return { c: [0, 0], s: S_LOIN, D: recul(DEMI, Math.min(etroit() ? .66 : .74, .86 * L / H * DEMI / LARGE)), dx: 0, dy: .07, la: 0, ta: .04, foc: 0, col: violet };
    const f = etroit() ? Math.min(.42, .8 * L / H) : Math.min(.66, .43 * L / H);
    return { c: BASE[k - 1], s: S_PRES, D: recul(R, f), dx: etroit() ? 0 : .44, dy: etroit() ? .4 : .02, la: VUES[k - 1][0], ta: VUES[k - 1][1], foc: 1, col: cols[k - 1] };
  }
  function viser(x) {
    const k = Math.min(NB, Math.floor(x)), t = doux(borne((x - k - .1) / .82, 0, 1)), A = arret(k), B = arret(k + 1), m = n => mel(A[n], B[n], t);
    const s = m('s'), entre = A.foc && B.foc ? Math.sin(Math.PI * t) : 0;
    return {
      s, T: [mel(A.c[0], B.c[0], t) * s, mel(A.c[1], B.c[1], t) * s, 0],
      D: Math.exp(mel(Math.log(A.D), Math.log(B.D), t) + entre * .3), dx: m('dx'), dy: m('dy'), la: m('la') + entre * .35, ta: m('ta'), foc: m('foc') * (1 - entre * .45),
      col: A.col.map((c, i) => mel(c, B.col[i], t)), k: x - 1 + (t - (x - k)), libre: 1 - m('foc'),
    };
  }
  function direction(px, py) {
    const nx = (px / L * 2 - 1 - cam.dx) * TAN * L / H, ny = (1 - py / H * 2 - cam.dy) * TAN;
    return [0, 1, 2].map(i => cam.Z[i] + nx * cam.X[i] + ny * cam.Y[i]);
  }
  function sous(px, py) {
    if (!cam) return -1;
    const d = direction(px, py), l = Math.hypot(...d); let mieux = -1, tm = 1e9;
    b.forEach((q, i) => {
      const oc = q.p.map((c, k) => c - cam.O[k]), t = (oc[0] * d[0] + oc[1] * d[1] + oc[2] * d[2]) / l;
      if (t > 0 && t < tm && oc[0] ** 2 + oc[1] ** 2 + oc[2] ** 2 - t * t < (R * 1.08) ** 2) { mieux = i; tm = t; }
    });
    return mieux;
  }
  function ecran(p) {
    const g = p.map((c, k) => c - cam.O[k]), f = i => g[0] * i[0] + g[1] * i[1] + g[2] * i[2], pr = f(cam.Z) * TAN;
    return { x: ((f(cam.X) / pr * H / L + cam.dx) * .5 + .5) * L, y: (.5 - (f(cam.Y) / pr + cam.dy) * .5) * H, r: R / pr * H / 2 };
  }

  toile.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') souris = [e.clientX / L * 2 - 1, e.clientY / H * 2 - 1];
    if (prise) {
      if (Math.hypot(e.clientX - prise.x, e.clientY - prise.y) > 6) prise.tire = true;
      prise.cx = e.clientX; prise.cy = e.clientY;
      return;
    }
    const i = e.pointerType === 'mouse' ? sous(e.clientX, e.clientY) : -1;
    if (i !== survol) { survol = i; toile.style.cursor = i >= 0 ? 'pointer' : ''; survoler(cam.libre > .6 ? i : -1); }
  });
  toile.addEventListener('pointerdown', e => {
    if (e.button) return;
    const i = sous(e.clientX, e.clientY);
    if (i < 0) return;
    prise = { i, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, tire: false, souris: e.pointerType === 'mouse' };
    if (prise.souris) toile.setPointerCapture(e.pointerId);
  });
  const lacher = e => { const p = prise; prise = null; if (p && !p.tire && e.type === 'pointerup') choisir(p.i); };
  toile.addEventListener('pointerup', lacher);
  toile.addEventListener('pointercancel', lacher);
  toile.addEventListener('pointerleave', () => { survol = -1; survoler(-1); });
  document.addEventListener('mouseleave', () => { souris = [0, 0]; });
  toile.addEventListener('webglcontextlost', () => { document.documentElement.classList.replace('gl', 'sans-gl'); marche = false; });

  function dessiner(t) {
    if (document.hidden || gl.isContextLost()) { marche = false; avant = 0; return; }
    debut ||= t;
    const reel = avant ? t - avant : 16, dtImage = Math.min(.12, reel / 1000), age = (t - debut) / 1000;
    if (avant) {
      lent += (Math.min(80, reel) - lent) * .04;
      // Appareil trop lent : moins de définition, et retour en arrière si ça ne change rien
      if (!fige && age > 3.5) {
        if (!essai && lent > 24 && qualite > .45) { essai = { t, lent, qualite }; qualite *= .75; mesurer(); }
        else if (essai && t - essai.t > 1800) { if (lent > essai.lent * .88) { qualite = essai.qualite; fige = true; mesurer(); } essai = null; }
      }
    }
    avant = t;
    const cible = arrets();
    v = v === null ? cible : calme ? Math.round(cible) : v + (cible - v) * (1 - Math.exp(-dtImage * 7));
    const vitesse = borne((v - vPrec) / dtImage, -4, 4); vPrec = v;
    const C = viser(v);
    for (let i = 0; i < 2; i++) inc[i] += ((calme ? 0 : souris[i]) - inc[i]) * Math.min(1, dtImage * 4);
    const balance = calme ? 0 : C.libre;
    const la = C.la + inc[0] * mel(.12, .34, C.libre) + Math.sin(age * .42) * .16 * balance, ta = C.ta - inc[1] * mel(.08, .2, C.libre) + Math.sin(age * .31) * .05 * balance;
    const Z = [-Math.sin(la) * Math.cos(ta), -Math.sin(ta), -Math.cos(la) * Math.cos(ta)], X = [Math.cos(la), 0, -Math.sin(la)];
    const Y = [X[1] * Z[2] - X[2] * Z[1], X[2] * Z[0] - X[0] * Z[2], X[0] * Z[1] - X[1] * Z[0]];
    cam = { X, Y, Z, O: C.T.map((c, i) => c - Z[i] * C.D), dx: C.dx, dy: C.dy, libre: C.libre };

    // Lumière qui court le long du Z : seule à l'accueil, guidée par le défilement ensuite
    const boucle = calme ? -3 : (age * 1.5 - 3.4) % 9 - 1;
    pouls = C.libre > .5 ? (age < 3 ? -3 : boucle) : C.k;

    // Les ressorts avancent par petits pas : même mouvement sur un appareil lent
    const pas = Math.ceil(dtImage / .017), dt = dtImage / pas;
    for (let n = 0; n < pas; n++) { const dep = b.map(q => [...q.d]); b.forEach((q, i) => {
      const actif = calme || age > .15 + i * .09;
      const repos = [BASE[i][0] * C.s, BASE[i][1] * C.s, 0];
      if (actif && !calme) for (let k = 0; k < 3; k++) {
        let f = -q.d[k] * 74 - q.v[k] * 10.5;
        for (const j of [i - 1, i + 1]) if (b[j]) f += (dep[j][k] - q.d[k]) * 16;
        q.v[k] += f * dt;
      }
      if (actif && !calme && age > 2) { q.v[1] += (Math.sin(age * 1.1 + i * 1.7) * .5 - vitesse * (i % 2 ? 1.1 : .7)) * dt; q.v[0] += Math.cos(age * .9 + i * 2.1) * .4 * dt; }
      if (prise && prise.i === i && prise.tire && !calme) {
        const d = direction(prise.cx, prise.cy), g = repos.map((c, k) => c - cam.O[k]);
        const l = (g[0] * Z[0] + g[1] * Z[1] + g[2] * Z[2]) / (d[0] * Z[0] + d[1] * Z[1] + d[2] * Z[2]);
        for (let k = 0; k < 3; k++) q.v[k] += ((borne(cam.O[k] + d[k] * l - repos[k], -2.2, 2.2) - q.d[k]) * 260 - q.v[k] * 18) * dt;
      }
      if (actif && !calme) for (let k = 0; k < 3; k++) q.d[k] += q.v[k] * dt;
      if (calme) q.d = [0, 0, 0];
      q.p = repos.map((c, k) => c + q.d[k]);
      q.h += ((survol === i ? 1 : 0) - q.h) * Math.min(1, dt * 11);
      const passe = Math.exp(-((pouls - i) ** 2) * 7);
      const vise = Math.max(q.h * .8, C.libre > .5 ? passe * .9 : passe * .28);
      q.e += (vise - q.e) * Math.min(1, dt * (vise > q.e ? 14 : 4));
    }); }

    gl.viewport(0, 0, toile.width, toile.height);
    gl.uniform2f(U.uRes, toile.width, toile.height); gl.uniform2f(U.uDec, C.dx, C.dy);
    gl.uniform3fv(U.uO, cam.O); gl.uniform3fv(U.uX, X); gl.uniform3fv(U.uY, Y); gl.uniform3fv(U.uZ, Z);
    gl.uniform3fv(U['uP[0]'], b.flatMap(q => q.p)); gl.uniform1fv(U['uR[0]'], b.map(q => R * (1 + q.h * .07 * C.libre)));
    gl.uniform1fv(U['uE[0]'], b.map(q => q.e)); gl.uniform3fv(U.uTeinte, C.col);
    gl.uniform1f(U.uPulse, pouls); gl.uniform1f(U.uPousse, calme ? 9 : Math.max(0, (age - .95) * 6.5)); gl.uniform1f(U.uT, calme ? 1 : age);
    gl.uniform4f(U.uFoc, C.T[0], C.T[1], C.T[2], C.foc);
    gl.uniform2f(U.uInc, calme ? 0 : inc[0] * .5 + Math.sin(age * .8) * .1 + vitesse * .12, calme ? 0 : -inc[1] * .4 + Math.sin(age * .63) * .07);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    suivre(b.map(q => ecran(q.p)), v, age);
    if (calme && Math.abs(v - arrets()) < .5 && age > 2) { marche = false; avant = 0; return; }
    requestAnimationFrame(dessiner);
  }
  function reveiller() { if (!marche) { marche = true; avant = 0; requestAnimationFrame(dessiner); } }
  addEventListener('resize', mesurer);
  addEventListener('scroll', reveiller, { passive: true });
  document.addEventListener('visibilitychange', reveiller);
  document.fonts?.ready.then(mesurer);
  mesurer();
  return { mesurer, centre: k => { const a = arret(k); return [(a.dx * .5 + .5) * L, (.5 - a.dy * .5) * H]; } };
}
