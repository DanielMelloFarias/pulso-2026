/* PULSO · versão 3 · motor dos fios de luz (WebGL2, sem biblioteca).
   Cada instância é um fio e cada fio é um voto. Quem existe em cada cena vem em bits (`mascara`),
   então a quantidade de fios parados numa cena é sempre a quantidade de votos daquela eleição.
   Estrutura do motor a partir de "Energy Fibres" (Motionsites-AI, MIT): fios em tiras instanciadas,
   largura em espaço de tela, corpo gaussiano com núcleo quente, soma aditiva e brilho em dois níveis. */

const SEG = 96, SEG_CEL = 72;

/* Um programa por passagem (cena a para a + 1): com o par fixo, o compilador descarta as formas que não usa */
const COMUM = (a) => `#version 300 es
precision highp float; precision highp int;
layout(location=1) in vec4 aS0;
layout(location=2) in vec4 aS1;
layout(location=3) in vec4 aR;   // y do ramo em 2020, y do ramo em 2024, sorteio do ramo 2020, sorteio do ramo 2024
layout(location=4) in vec4 aK;   // bits das cenas, posição no anel (0..1), dourado, ordem de saída
uniform vec2 uH;                 // meia largura e meia altura do quadro em z = 0
const int uA = ${a}, uB = ${a + 1};
uniform float uF, uT, uDpr, uLarg, uRet, uIntro;
uniform vec4 uCam;               // avanço, giro, inclinação, foco
uniform vec4 uLeque;             // origem x, y, comprimento curto, comprimento longo
uniform vec4 uC1a, uC1b, uC1r, uC2a, uC2b, uC2r;  // dois feixes: caminho (4 pontos) e raios
uniform vec4 uG1, uG2;           // árvore 2020 e 2024: entrada x, entrada y, y do tronco, x das pontas
uniform vec4 uAn, uIr;           // anel: centro x, y, raio, grossura · íris: centro x, y, raio interno, externo
uniform vec4 uGo;                // de onde vem o feixe dourado: início x,y e curva x,y
const float TAU = 6.2831853;

float X(float x){ return (x - .5) * 2. * uH.x; }
float Y(float y){ return (.5 - y) * 2. * uH.y; }
float mac(float a, float b, float x){ x = clamp((x - a) / (b - a), 0., 1.); return x*x*x*(x*(x*6. - 15.) + 10.); }

float onda(float u, float fr, float sp){ return sin(u * fr * (1.6 + 2. * aS1.y) + aS0.w * TAU - uT * sp * (.5 + aS1.x)); }

/* 0 · leque que abraça o nome */
vec3 leque(float u){
  float ab = 2.3;
  float a = (aS0.z - .5) * ab, cam = (floor(aS0.z * 9.) + .5) / 9.;
  a = mix(a, (cam - .5) * ab + (aS1.x - .5) * .13, step(aS1.y, .55));
  float an = abs(a) / (ab * .5);
  float L = mix(uLeque.z, uLeque.w, smoothstep(.12, .8, an)) * (.8 + .36 * aS0.x);
  float s0 = .16 + .2 * aS1.z, volta = (.30 + .5 * aS1.w) * smoothstep(.25, 1., an);
  vec2 p = vec2(X(uLeque.x), Y(uLeque.y) + (aS0.y - .5) * .05);
  float ds = u * L / 9.;
  for (int i = 0; i < 9; i++) {
    float s = (float(i) + .5) / 9. * u, q = s / s0;
    float bend = mix(1. - exp(-q), 1. - exp(-q * q), aS1.w);
    float h = a * bend * (1. - volta * mac(.18, 1., s)) - .16 * s * s
            + .05 * sin(s * 4.2 + a * 3. - uT * .32) + .055 * sin(s * (5. + 4. * aS1.y) + aS0.w * TAU - uT * (.25 + .3 * aS1.x)) * smoothstep(.05, .4, s);
    p += ds * vec2(-cos(h), sin(h));
  }
  return vec3(p, (aS0.w - .45) * 1.5 * u * (.35 + an));
}

/* 1 e 2 · feixe torcido ao longo de um caminho */
vec3 feixe(float u, vec4 a, vec4 b, vec4 r){
  vec2 p0 = vec2(X(a.x), Y(a.y)), p1 = vec2(X(a.z), Y(a.w)), p2 = vec2(X(b.x), Y(b.y)), p3 = vec2(X(b.z), Y(b.w));
  float v = 1. - u;
  vec2 c = v*v*v*p0 + 3.*v*v*u*p1 + 3.*v*u*u*p2 + u*u*u*p3;
  vec2 d = normalize(3.*v*v*(p1-p0) + 6.*v*u*(p2-p1) + 3.*u*u*(p3-p2) + 1e-4), n = vec2(-d.y, d.x);
  float uw = .47 + .06 * (aS1.z - .5), k = u < uw ? (uw - u) / uw : (u - uw) / (1. - uw);
  float R = mix(r.y, u < uw ? r.x : r.z, pow(k, 1.55));
  float solto = step(.93, aS1.w) * .9;
  float q = sqrt(.05 + .95 * aS0.y) * (1. + solto);
  float ph = aS0.x * TAU + r.w * TAU * (u - .5) * (.72 + .56 * aS1.x) + uT * .05;
  float w = onda(u, 5., .55) * .10 + onda(u, 2.3, .35) * .13;
  return vec3(c + n * (cos(ph) * q + w) * R, (sin(ph) * q + w) * R);
}

/* 3 e 4 · tronco que se abre nas escolas */
vec3 arvore(float u, vec4 g, float yr, float sr){
  float x = mix(g.x, g.w - .028 * aS1.z * aS1.z, u);
  float tr = mix(g.y, g.z, mac(0., .52, u));
  float ph = aS0.x * TAU + u * 3.4 * (.6 + .8 * aS1.x) + uT * .06, q = sqrt(.05 + .95 * aS0.y) * .15 * mix(1.7, 1., mac(0., .3, u));
  float k = mac(.24 + .12 * sr, .84 + .1 * sr, u);
  float w = (onda(u, 4., .5) * .055 + onda(u, 1.9, .3) * .05) * (1. - k * .93);
  return vec3(X(x), mix(Y(tr) + (cos(ph) * q + w), Y(yr) + w * .4 * (1. - u), k), mix(sin(ph) * q, (aS0.w - .5) * .22 * (1. - u * .8), k));
}

/* 5 e 6 · anel: um fio por posição */
uniform float uParte;              // parte do anel que ele já tem: votos de 2024 ÷ votos do anel
float angulo(){ return -.25 * TAU - .5 * uParte * TAU + aK.y * TAU; }
vec3 anel(float u){
  float th = angulo() + (u - .5) * .55 * (.5 + aS1.z) + .025 * sin(uT * .23);
  float ph = aS0.x * TAU + u * TAU * (.66 + .3 * aS1.x) + uT * .12;
  float a = uAn.w * (.42 + .75 * aS0.y) * (1. + .1 * sin(uT * .5 + aS0.w * TAU));
  float solta = step(.9, aS1.w) * u * u * .5 * uAn.w;
  float r = uAn.z + a * cos(ph) + solta;
  vec3 p = vec3(cos(th) * r, sin(th) * r, a * sin(ph));
  float t = .34 + .03 * sin(uT * .19), c = cos(t), s = sin(t);
  p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
  return p + vec3(X(uAn.x), Y(uAn.y), 0.);
}

/* 7 · íris atrás do painel */
vec3 iris(float u){
  float th = angulo() + u * (.34 + .3 * aS1.x) + .03 * onda(u, 3., .4);
  float r = mix(uIr.z * (.9 + .2 * aS0.y), uIr.w * (.62 + .6 * aS0.x), u * (.6 + .4 * u));
  return vec3(X(uIr.x) + cos(th) * r, Y(uIr.y) + sin(th) * r * .82, -.5 * u + (aS0.w - .5) * .5 * u);
}

vec3 forma(int k, float u){
  if (k == 0) return leque(u);
  if (k == 1) return feixe(u, uC1a, uC1b, uC1r);
  if (k == 2) return feixe(u, uC2a, uC2b, uC2r);
  if (k == 3) return arvore(u, uG1, aR.x, aR.z);
  if (k == 4) return arvore(u, uG2, aR.y, aR.w);
  if (k <= 6) return anel(u);
  return iris(u);
}
vec3 chegadaDourada(float u){
  vec4 a = vec4(uGo.xy, uGo.zw), b = vec4(mix(uGo.z, uAn.x, .55), mix(uGo.w, uAn.y, .3), uAn.x, uAn.y);
  return feixe(u, a, b, vec4(.34, .10, .16, .9));
}

struct Fio { bool a, b; float m, alfa, cresce; };
Fio estado(){
  int bits = int(aK.x + .5);
  Fio f; f.a = ((bits >> uA) & 1) == 1; f.b = ((bits >> uB) & 1) == 1;
  float ord = (uA == 5 && aK.z > .5) ? 1. - abs(aK.w * 2. - 1.) : aS1.y, st = uA == 3 ? .10 : .55;   // de 2020 para 2024 a árvore sobe inteira, para se ver o que se solta
  f.m = clamp(uF * (1. + st) - st * ord, 0., 1.); f.m = f.m*f.m*(3. - 2.*f.m);
  f.alfa = 1.; f.cresce = 1.;
  if (f.a && !f.b) {
    if (uA == 3) { float o = aS1.y * .5; f.m = clamp((uF - o * .5) / (1. - o * .5), 0., 1.); }  // cada voto se solta no seu tempo
    f.alfa = 1. - smoothstep(.2, uA == 3 ? .74 : .95, f.m);
  }
  if (!f.a && f.b) { f.alfa = smoothstep(0., .22, f.m); f.cresce = smoothstep(0., .72, f.m); }
  if (uA == 0 && uB == 1) f.cresce = min(f.cresce, mix(uIntro * (1. + .35 * aS0.x), 1., step(1., uIntro)));
  return f;
}
vec3 lugar(Fio f, float u){
  if (f.a && f.b) {
    vec3 p = f.m <= 0. ? forma(uA, u) : f.m >= 1. ? forma(uB, u) : mix(forma(uA, u), forma(uB, u), f.m);
    float o = sin(f.m * 3.14159);
    return p + o * vec3(.10 * sin(u * 5. + aS0.x * TAU), .16 * sin(u * 4. + aS0.y * TAU), (aS0.w - .35) * .9);
  }
  if (f.a) {                                   // voto que não se repetiu: solta-se e apaga
    vec3 p = forma(uA, u); float m = f.m;
    return p + m * m * vec3((aS0.x - .35) * .7 + .3 * sin(u * 3. + aS0.w * TAU), -(.35 + 1.2 * aS0.z) * (.35 + u), (aS0.w - .4) * 1.6)
             + m * vec3(0., .16 * sin(u * 6. + aS1.x * TAU + uT), 0.);
  }
  if (aK.z > .5) return mix(chegadaDourada(u), forma(uB, u), smoothstep(.28, 1., f.m));
  float r = (1. - f.m) * (1. - f.m);
  return forma(uB, u) + r * vec3(-.5 + (aS0.x - .5), (aS0.y - .5) * 2.6, 1.3 * (aS0.w - .2));
}
/* câmera: gira o mundo e devolve posição de recorte com w = distância */
vec4 camera(vec3 p){
  float cy = cos(uCam.y), sy = sin(uCam.y), cx = cos(uCam.z), sx = sin(uCam.z);
  p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);
  float w = 6. - uCam.x - p.z;
  return vec4(p.x * 6. / uH.x, p.y * 6. / uH.y, 0., w);
}
`;

const VS_FIO = (a) => COMUM(a) + `
layout(location=0) in vec2 aV;
uniform vec2 uRes; uniform float uPasso, uDof;
out float vX; out float vU; out float vA; flat out vec4 vI;
void main(){
  Fio f = estado();
  if ((!f.a && !f.b) || f.alfa <= 0. || f.cresce <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float u = aV.x * f.cresce, e = uPasso * max(f.cresce, .08);
  vec4 c = camera(lugar(f, u)), d = camera(lugar(f, u + (aV.x > .5 ? -e : e)));
  vec2 dir = (d.xy / max(d.w, .05) - c.xy / max(c.w, .05)) * uRes * (aV.x > .5 ? -1. : 1.);
  float cl = length(dir); dir = cl > 1e-5 ? dir / cl : vec2(1., 0.);
  float base = uLarg * uDpr * (6. / max(c.w, .6)) * (.55 + .9 * aS0.x);
  float borra = abs(c.w - uCam.w) * uDof * uDpr * (.6 + .8 * aS1.x);
  float larg = base + borra, minimo = 1.05 * uDpr;
  float g = max(larg, minimo);
  vA = f.alfa * (base / (base + borra * .8)) * min(1., larg / minimo) * smoothstep(.5, 1.7, c.w);
  vX = aV.y * 1.9; vU = u; vI = vec4(aS1.z, aK.z, f.cresce, aS0.w);
  vec2 n = vec2(-dir.y, dir.x) * aV.y * 1.9 * g / uRes * 2. * .5;
  gl_Position = vec4(c.xy + n * c.w, 0., c.w);
}`;

const FS_FIO = `#version 300 es
precision highp float;
in float vX; in float vU; in float vA; flat in vec4 vI;
uniform float uT, uExp, uRet; uniform vec3 uAzul, uAzul2, uFundo, uNucleo, uOuro, uOuroN, uOuroF; uniform vec2 uPontas;
out vec4 o;
void main(){
  float corpo = exp(-vX * vX * 2.4), nucleo = exp(-vX * vX * 14.);
  float ponta = 1. - smoothstep(vI.z - .06, vI.z, vU);
  float extremos = mix(1., smoothstep(0., .1, vU), uPontas.x) * mix(1., ponta, uPontas.y);
  float viaja = fract(vU * .8 - uT * (.05 + .06 * vI.x) + vI.w * 7.);
  float pulso = exp(-pow((viaja - .5) * 11., 2.)) * (1. - uRet);
  vec3 cor = mix(mix(uAzul, uAzul2, vI.x), uFundo, smoothstep(.45, 1., vU) * .55), nu = uNucleo;
  if (vI.y > .5) { cor = mix(uOuro, uOuroF, smoothstep(.3, 1., vU) * .35 + vI.x * .3); nu = uOuroN; }
  float br = (.62 + .75 * vI.x) * uExp;
  vec3 c = (cor * corpo * (.62 + .5 * pulso) + nu * nucleo * (.42 + .95 * pulso)) * br * extremos * vA;
  o = vec4(c, 1.);
}`;

const VS_PONTO = (a) => COMUM(a) + `
uniform float uPonto; out float vA; flat out vec4 vI;
void main(){
  Fio f = estado(); vA = 0.; vI = vec4(0.);
  gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.;
  if ((!f.a && !f.b) || f.alfa <= 0. || f.cresce <= .02) return;
  vec4 c = camera(lugar(f, f.cresce));
  if (c.w < .7) return;
  float disco = step(.94, aS1.z), r = aS0.y;
  float px = (2.6 + r * r * 7.) * uDpr * (6. / c.w) * uPonto;
  px = min(px, 12. * uDpr) * mix(1., 6., disco);
  gl_PointSize = min(px, 96. * uDpr); gl_Position = c;
  vA = f.alfa * mix(.7 + 1.1 * aS1.x, .10, disco) * (.82 + .18 * sin(uT * (.8 + aS0.z) + aS0.w * TAU));
  vI = vec4(aK.z, disco, 0., 0.);
}`;
const FS_PONTO = `#version 300 es
precision highp float; in float vA; flat in vec4 vI; out vec4 o;
uniform vec3 uAzul, uNucleo, uOuro, uOuroN; uniform float uExpP;
void main(){
  vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard;
  float g = mix(exp(-r * 5.5), 1. - smoothstep(.55, 1., r), vI.y), h = exp(-r * 26.) * (1. - vI.y);
  o = vec4((mix(uAzul, uOuro, vI.x) * g + mix(uNucleo, uOuroN, vI.x) * h) * vA * uExpP, 1.);
}`;

const VS_TELA = `#version 300 es
out vec2 v; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); v = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
const FS_BORRA = `#version 300 es
precision highp float; in vec2 v; uniform sampler2D s; uniform vec2 d; out vec4 o;
void main(){ vec3 c = texture(s, v).rgb * .2270270270;
  c += (texture(s, v + d * 1.3846153846).rgb + texture(s, v - d * 1.3846153846).rgb) * .3162162162;
  c += (texture(s, v + d * 3.2307692308).rgb + texture(s, v - d * 3.2307692308).rgb) * .0702702703; o = vec4(c, 1.); }`;
const FS_FINAL = `#version 300 es
precision highp float; in vec2 v; uniform sampler2D s, b1, b2; uniform vec4 uLuz; uniform vec2 uProp; uniform float uSom; out vec4 o;
float ru(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec3 c = texture(s, v).rgb + texture(b1, v).rgb * .26 + texture(b2, v).rgb * .34;
  vec2 q = (v - uLuz.xy) * uProp; float g = exp(-dot(q, q) * uLuz.z);
  vec3 fundo = mix(vec3(.0125, .0335, .060), vec3(.030, .098, .175), g * uLuz.w);
  fundo *= 1. - .38 * smoothstep(.35, 1.05, length((v - .5) * vec2(1., .9)));
  vec3 luz = 1. - exp(-c * .95);
  luz = pow(luz, vec3(.4545));
  vec3 f = 1. - (1. - fundo) * (1. - luz * uSom);
  o = vec4(f + (ru(gl_FragCoord.xy) - .5) / 255., 1.);
}`;

const cor = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.7);   // expoente acima do gama: a soma de muitos fios clareia, então a cor de base entra mais saturada

export function criarFios(canvas, { instancias, reduzido }) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const flutua = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
  gl.getExtension("OES_texture_float_linear");

  /* Compila em segundo plano: só pergunta o resultado quando o navegador diz que terminou */
  const paralelo = gl.getExtension("KHR_parallel_shader_compile");
  const compila = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
  const prog = (vs, fs) => { const p = gl.createProgram(), v = compila(gl.VERTEX_SHADER, vs); gl.attachShader(p, v); gl.attachShader(p, fs); gl.linkProgram(p); return { p, v, fs, u: null }; };
  const pronto = (P, forca) => {
    if (P.u) return true;
    if (!forca && paralelo && !gl.getProgramParameter(P.p, paralelo.COMPLETION_STATUS_KHR)) return false;
    const { p } = P;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(P.v) || gl.getShaderInfoLog(P.fs) || gl.getProgramInfoLog(p) || "programa");
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = { l: gl.getUniformLocation(p, a.name), t: a.type }; }
    P.u = u; return true;
  };
  const poe = (P, vals) => { for (const k in vals) { const x = P.u[k]; if (!x) continue; const v = vals[k];
    x.t === gl.INT || x.t === gl.SAMPLER_2D ? gl.uniform1i(x.l, v) : x.t === gl.FLOAT ? gl.uniform1f(x.l, v) : x.t === gl.FLOAT_VEC2 ? gl.uniform2fv(x.l, v) : x.t === gl.FLOAT_VEC3 ? gl.uniform3fv(x.l, v) : gl.uniform4fv(x.l, v); } };
  const pBorra = prog(VS_TELA, compila(gl.FRAGMENT_SHADER, FS_BORRA)), pFinal = prog(VS_TELA, compila(gl.FRAGMENT_SHADER, FS_FINAL));
  const fsFio = compila(gl.FRAGMENT_SHADER, FS_FIO), fsPonto = compila(gl.FRAGMENT_SHADER, FS_PONTO), pares = [];
  const par = (a) => (pares[a] ||= { fio: prog(VS_FIO(a), fsFio), ponto: prog(VS_PONTO(a), fsPonto) });
  const parPronto = (a, forca) => { const x = par(a); return [x.fio, x.ponto, pBorra, pFinal].every((P) => pronto(P, forca)); };

  const n = instancias.n, seg = Math.min(innerWidth, innerHeight) < 700 ? SEG_CEL : SEG;
  const tira = new Float32Array((seg + 1) * 4);
  for (let i = 0; i <= seg; i++) tira.set([i / seg, -1, i / seg, 1], i * 4);
  const buf = (d, uso = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, uso); return b; };
  const bS0 = buf(instancias.s0), bS1 = buf(instancias.s1), bR = buf(instancias.ramos, gl.DYNAMIC_DRAW), bK = buf(instancias.k);
  const vao = (comTira) => {
    const a = gl.createVertexArray(); gl.bindVertexArray(a);
    if (comTira) { buf(tira); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); }
    [[1, bS0], [2, bS1], [3, bR], [4, bK]].forEach(([l, b]) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(l, 1); });
    gl.bindVertexArray(null); return a;
  };
  const aFio = vao(true), aPonto = vao(false), aTela = gl.createVertexArray();

  let W = 0, H = 0, dpr = 1, alvos = null, teto = 1.6;
  const alvo = (w, h) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    flutua ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };
  const solta = () => alvos && Object.values(alvos).forEach((a) => { gl.deleteTexture(a.t); gl.deleteFramebuffer(a.f); });
  function medir(w, h) {
    dpr = Math.min(devicePixelRatio || 1, teto); const a = Math.max(2, Math.round(w * dpr)), b = Math.max(2, Math.round(h * dpr));
    if (a === W && b === H) return; W = canvas.width = a; H = canvas.height = b; solta();
    const q = (k) => [Math.max(2, Math.ceil(W / k)), Math.max(2, Math.ceil(H / k))];
    alvos = { cheio: alvo(W, H), a1: alvo(...q(4)), b1: alvo(...q(4)), a2: alvo(...q(8)), b2: alvo(...q(8)) };
  }
  const tela = (P, dest, tex, vals) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, dest ? dest.f : null); gl.viewport(0, 0, dest ? dest.w : W, dest ? dest.h : H); gl.useProgram(P.p);
    tex.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.t); }); poe(P, vals); gl.bindVertexArray(aTela); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const CORES = { uAzul: cor("#38BDF8"), uAzul2: cor("#3987e5"), uFundo: cor("#1c5cab"), uNucleo: cor("#c4e4ff"), uOuro: cor("#F9AF2B"), uOuroN: cor("#ffdd96"), uOuroF: cor("#d9801a") };

  return {
    gl, medir, paralelo: !!paralelo,
    get dpr() { return dpr; },
    ramos(d) { gl.bindBuffer(gl.ARRAY_BUFFER, bR); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); },
    piora() { if (teto > .8) { teto = Math.max(.8, teto * .8); const w = W / dpr, h = H / dpr; W = 0; medir(w, h); return true; } return false; },
    /* pede a compilação da passagem a; devolve se ela já pode ser desenhada */
    pronto: parPronto,
    /* desenha um quadro. q: cena A, cena B, fração, tempo, câmera, composição */
    desenha(q, forca) {
      if (!alvos || !parPronto(q.a, forca)) return false;
      const { fio: pFio, ponto: pPonto } = pares[q.a], hh = 6 * Math.tan(Math.PI / 12), com = { uH: [hh * W / H, hh], uF: q.f, uT: q.t, uDpr: dpr, uLarg: q.larg, uRet: reduzido() ? 1 : 0, uIntro: q.intro, uCam: q.cam, ...q.comp, ...CORES };
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, alvos.cheio.f); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(pFio.p); poe(pFio, { ...com, uRes: [W, H], uPasso: 1 / seg, uDof: q.dof, uExp: q.exp, uPontas: q.pontas }); gl.bindVertexArray(aFio); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (seg + 1) * 2, n);
      gl.useProgram(pPonto.p); poe(pPonto, { ...com, uPonto: q.ponto, uExpP: q.expPonto }); gl.bindVertexArray(aPonto); gl.drawArraysInstanced(gl.POINTS, 0, 1, n);
      gl.disable(gl.BLEND);
      const { cheio, a1, b1, a2, b2 } = alvos;
      const passa = (de, x, y) => { for (let i = 0; i < 2; i++) { tela(pBorra, y, [i ? x : de], { s: 0, d: [1 / x.w, 0] }); tela(pBorra, x, [y], { s: 0, d: [0, 1 / x.h] }); } };
      passa(cheio, a1, b1); passa(a1, a2, b2);
      tela(pFinal, null, [cheio, a1, a2], { s: 0, b1: 1, b2: 2, uLuz: q.luz, uProp: [W / H, 1], uSom: 1 });
      gl.bindVertexArray(null); return true;
    },
  };
}
