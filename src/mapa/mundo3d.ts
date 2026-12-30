import { CAMPOS, Solidos } from "./construcoes.ts";
import { ESCALA, LADO, MAR, N, alturaEm } from "../../compartilhado/terreno.ts";
import type { Terreno } from "../../compartilhado/terreno.ts";

const COMUM = `#version 300 es
precision highp float;precision highp int;
uniform mat4 vista;uniform vec3 olho;uniform vec3 astro;uniform float noite,subida,tempo;uniform sampler2D alt,tin;uniform int sombras;uniform vec4 pincel;
const float N=${N}.,LADO=${LADO}.,MAR=${MAR}.,ESC=${ESCALA}.;
vec2 uv(vec2 p){return (((p+LADO*.5)/LADO)*(N-1.)+.5)/N;}
float alto(vec2 p){return (textureLod(alt,uv(p),0.).r*255.-MAR)/255.*ESC*subida-(1.-subida)*.4;}
float macio(vec2 p){vec2 g=((p+LADO*.5)/LADO)*(N-1.);vec2 b=floor(g),f=g-b;vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3;
vec2 s0=w0+w1,s1=w2+w3,a=(b-1.+w1/s0+.5)/N,c=(b+1.+w3/s1+.5)/N;
float h=(textureLod(alt,a,0.).r*s0.x+textureLod(alt,vec2(c.x,a.y),0.).r*s1.x)*s0.y+(textureLod(alt,vec2(a.x,c.y),0.).r*s0.x+textureLod(alt,c,0.).r*s1.x)*s1.y;
return (h*255.-MAR)/255.*ESC*subida-(1.-subida)*.4;}
vec3 lin(int c){return pow(vec3(float((c>>16)&255),float((c>>8)&255),float(c&255))/255.,vec3(2.2));}
float acaso(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 horizonte(){return mix(lin(0xD3E9EB),lin(0x1C525B),noite);}
vec3 longe(vec3 c,float d){return mix(c,horizonte(),(1.-exp(-d*d*.00006))*.96);}
vec3 anel(vec3 c,vec2 p){float d=abs(distance(p,pincel.xy)-pincel.z);float l=distance(olho.xz,p)*.0022+.012;return pincel.w>0.?mix(c,lin(0xF7D154),smoothstep(l,l*.4,d)*.95):c;}
vec4 fim(vec3 c){return vec4(pow(c,vec3(1./2.2)),1.);}
`;
const CEU_V = `${COMUM}out vec2 q;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);q=p;gl_Position=vec4(p,.9999,1.);}`;
const CEU_F = `${COMUM}in vec2 q;out vec4 cor;uniform vec3 fr,di,ci;
void main(){vec3 d=normalize(fr+di*q.x+ci*q.y);float a=max(d.y,0.);
vec3 c=mix(horizonte(),mix(lin(0x7FB8C0),lin(0x071D22),noite),pow(a,.55));
float r=acos(clamp(dot(d,astro),-1.,1.));float f=fwidth(r)*1.2;
vec3 g=floor(d*90.);float e=acaso(g.xy+g.z*7.1);vec3 o=fract(d*90.)-.5;c+=noite*step(.9965,e)*smoothstep(.28,.05,length(o))*smoothstep(0.,.2,d.y);
c=mix(c,mix(vec3(1.),lin(0xF7D154),.35+.65*noite),smoothstep(.115+f,.115-f,r)*mix(.75,1.,noite)*smoothstep(-.02,.0,d.y));
cor=fim(c);}`;
const TERRA_V = `${COMUM}out vec3 p;void main(){int c=gl_VertexID/6,v=gl_VertexID%6;ivec2 o=v==0?ivec2(0,0):v==1||v==3?ivec2(0,1):v==2||v==5?ivec2(1,0):ivec2(1,1);
if(v==5)o=ivec2(1,0);ivec2 g=ivec2(c%int(N-1.),c/int(N-1.))+o;vec2 w=vec2(g)/(N-1.)*LADO-LADO*.5;p=vec3(w.x,(texelFetch(alt,g,0).r*255.-MAR)/255.*ESC*subida-(1.-subida)*.4,w.y);gl_Position=vista*vec4(p,1.);}`;
const TERRA_F = `${COMUM}in vec3 p;out vec4 cor;
float peso(float tipo){vec2 g=((p.xz+LADO*.5)/LADO)*(N-1.);ivec2 b=ivec2(floor(g));vec2 f=fract(g);ivec2 m=ivec2(int(N)-1);
float a=abs(texelFetch(tin,min(b,m),0).r*255.-tipo)<.5?1.:0.,c=abs(texelFetch(tin,min(b+ivec2(1,0),m),0).r*255.-tipo)<.5?1.:0.,d=abs(texelFetch(tin,min(b+ivec2(0,1),m),0).r*255.-tipo)<.5?1.:0.,e=abs(texelFetch(tin,min(b+ivec2(1,1),m),0).r*255.-tipo)<.5?1.:0.;
return smoothstep(.34,.56,mix(mix(a,c,f.x),mix(d,e,f.x),f.y));}
void main(){vec3 n=normalize(cross(dFdx(p),dFdy(p)));if(n.y<0.)n=-n;
float m=acaso(floor(p.xz*3.2))*.05+acaso(floor(p.xz*7.))*.03;float y=p.y+m;
vec3 c=mix(lin(0x9CCBA0),lin(0x5FA08C),smoothstep(.15,.95,y));
c=mix(lin(0xF3DE9A),c,smoothstep(.07,.17,mix(y,macio(p.xz)+m,.7)));
float pedra=max(smoothstep(.82,.66,n.y)*smoothstep(.25,.5,y),smoothstep(1.05,1.45,y));c=mix(c,mix(lin(0x9A8CC6),lin(0x7566A3),m*8.),pedra);
c=mix(c,lin(0xF6F2FC),smoothstep(1.7,1.95,y)*smoothstep(.45,.62,n.y));
c=mix(c,lin(0x4F9080),peso(1.)*.8*(1.-pedra));c=mix(c,lin(0xEBD3A4),peso(2.));float rio=peso(3.);c=mix(c,lin(0x3F93A0),rio);
vec3 L=normalize(mix(vec3(.55,.62,.4),astro+vec3(0.,.28,0.),noite));float s=1.;vec3 r=p+vec3(0.,.03,0.);
for(int i=0;i<sombras;i++){r+=L*.16*(1.+float(i)*.12);s=min(s,smoothstep(-.05,.05,r.y-alto(r.xz)));}
float l=max(dot(n,L),0.)*mix(.25,1.,s);
vec3 dia=c*(vec3(.40,.46,.52)+vec3(.92,.85,.74)*l),nte=c*(vec3(.07,.13,.18)+vec3(.62,.55,.34)*l);
c=mix(dia,nte,noite);c=mix(c,c*.45,smoothstep(0.,-.35,p.y));cor=fim(longe(anel(c,p.xz),distance(olho,p)));}`;
const AGUA_V = `${COMUM}out vec3 p;void main(){vec2 o=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:-1.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:-1.);p=vec3(o.x*160.,0.,o.y*160.);gl_Position=vista*vec4(p,1.);}`;
const AGUA_F = `${COMUM}in vec3 p;out vec4 cor;
void main(){vec2 u=abs(p.xz);float h=max(u.x,u.y)<LADO*.5?macio(p.xz):-.78;float f=clamp(-h/.6,0.,1.);f=max(f,smoothstep(.55,.97,max(u.x,u.y)/(LADO*.5)));float d=distance(olho,p);
vec3 c=mix(lin(0x8FD3D0),lin(0x3E9BA6),smoothstep(0.,.35,f));c=mix(c,lin(0x2C7C89),smoothstep(.3,1.,f));
vec3 e=mix(lin(0x1F5F69),lin(0x0C2F36),smoothstep(0.,.9,f));
float o=fract(f*4.5+tempo*.07);float linha=smoothstep(.1,.0,abs(o-.5)-.02)*smoothstep(.42,.04,f)*.55;float beira=smoothstep(.05,.0,f)*.8;
float mancha=smoothstep(.93,.99,sin(p.x*2.1+sin(p.z*1.3+tempo*.3)*1.4)*sin(p.z*3.4+tempo*.22))*.22*smoothstep(45.,12.,d);
c=mix(c,vec3(1.),max(linha,beira*.85)+mancha);e=mix(e,lin(0x8FC0C6),(max(linha,beira)*.5+mancha*.5));
vec2 v=normalize(p.xz-olho.xz),w=normalize(astro.xz);float lado=abs(v.x*w.y-v.y*w.x);float faixa=.5+.5*sin(d*2.6-tempo*.8);
float brilho=step(0.,dot(v,w))*smoothstep(.11,.02,lado*(1.+.7*sin(floor(d*.83)*4.)))*step(.45,faixa)*smoothstep(3.,10.,d)*smoothstep(.3,.12,(olho.y)/d);
e=mix(e,lin(0xF7D154),brilho*.8);c=mix(c,vec3(1.),brilho*.1);
cor=fim(longe(anel(mix(c,e,noite),p.xz),d));}`;
const PECA_V = `${COMUM}layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 k;out vec3 p;out vec4 tom;out vec3 loc;
void main(){int v=gl_VertexID;vec3 o;
if(v<24){int l=v/6,q=v%6;float s=(q==1||q==2||q==4)?1.:-1.,t=(q==2||q==4||q==5)?1.:0.;float r=mix(1.,b.z,t);vec2 e=l==0?vec2(s,1.):l==1?vec2(1.,-s):l==2?vec2(-s,-1.):vec2(-1.,s);o=vec3(e.x*r*.5,t,e.y*r*.5);loc=vec3(s,t,float(l));}
else{int q=v-24;vec2 e=vec2((q==1||q==2||q==4)?1.:-1.,(q==2||q==4||q==5)?1.:-1.);o=vec3(e.x*b.z*.5,1.,e.y*b.z*.5);loc=vec3(0.,2.,9.);}
o*=vec3(a.w,b.x,b.y);float c=cos(b.w),s=sin(b.w);o.xz=vec2(o.x*c-o.z*s,o.x*s+o.z*c);
p=vec3(a.x+o.x,alto(a.xz)+a.y*subida+o.y*subida,a.z+o.z);tom=k;gl_Position=vista*vec4(p,1.);}`;
const PECA_F = `${COMUM}in vec3 p;in vec4 tom;in vec3 loc;out vec4 cor;
void main(){vec3 n=normalize(cross(dFdx(p),dFdy(p)));if(dot(n,olho-p)<0.)n=-n;vec3 c=pow(tom.rgb,vec3(2.2));
vec3 L=normalize(mix(vec3(.55,.62,.4),astro+vec3(0.,.28,0.),noite));float l=max(dot(n,L),0.);
vec3 dia=c*(vec3(.46,.5,.56)+vec3(.86,.8,.7)*l),nte=c*(vec3(.08,.14,.19)+vec3(.55,.49,.32)*l);vec3 r=mix(dia,nte,noite);
float j=step(abs(loc.x),.34)*step(.42,loc.y)*step(loc.y,.78);
if(tom.a>1.5)r=mix(c,vec3(1.,.72,.2)*1.25,noite);else if(tom.a>.1)r=mix(r,mix(lin(0x2C6B75),lin(0xF7C94A)*1.15,noite),j);
cor=fim(longe(r,distance(olho,p)));}`;

type Vetor = [number, number, number];
export type Camera = { x: number; z: number; dist: number; giro: number; inclina: number };
export type Ponto = { x: number; y: number; visivel: boolean; dist: number };
const limita = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const norma = (v: Vetor): Vetor => { const n = Math.hypot(...v) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
const vetorial = (a: Vetor, b: Vetor): Vetor => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const ALTURA_DOS_OLHOS = 0.17;
const CORPO = 0.05;
const LADEIRA = 1.35;
export const temWebGL = () => { try { return Boolean(document.createElement("canvas").getContext("webgl2")); } catch { return false; } };

export class Mundo3D {
  terreno: Terreno;
  camera: Camera = { x: 0, z: 0, dist: 23, giro: -0.3, inclina: 0.3 };
  andando = false;
  noite = 0;
  subida = 0;
  pincel: [number, number, number] | null = null;
  passos = { frente: 0, lado: 0 };
  solidos = new Solidos();
  aoQuadro: () => void = () => {};
  aoAndar: (x: number, z: number) => void = () => {};
  private tela: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private programas: { p: WebGLProgram; u: Map<string, WebGLUniformLocation | null> }[] = [];
  private pecas: WebGLBuffer;
  private malha: WebGLVertexArrayObject;
  private vazia: WebGLVertexArrayObject;
  private quantas = 0;
  private texturas: WebGLTexture[];
  private vista = new Float32Array(16);
  private olho: Vetor = [0, 20, 30];
  private mira: Vetor = [0, -0.5, -1];
  private direita: Vetor = [1, 0, 0];
  private cima: Vetor = [0, 1, 0];
  private noiteAgora = 0;
  private abertura = 0.72;
  private quadro = 0;
  private ultimo = 0;
  private uso = performance.now();
  private escala = 1;
  private lentos = 0;
  private antes = "";
  private vivo = true;
  private calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(tela: HTMLCanvasElement, terreno: Terreno) {
    this.tela = tela;
    this.terreno = terreno;
    const gl = tela.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "low-power" });
    if (!gl) throw new Error("sem 3D");
    this.gl = gl;
    for (const [v, f] of [[CEU_V, CEU_F], [TERRA_V, TERRA_F], [AGUA_V, AGUA_F], [PECA_V, PECA_F]]) {
      const p = gl.createProgram()!;
      for (const [tipo, fonte] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
        const s = gl.createShader(tipo)!;
        gl.shaderSource(s, fonte);
        gl.compileShader(s);
        gl.attachShader(p, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "sombreador");
      }
      gl.linkProgram(p);
      this.programas.push({ p, u: new Map() });
    }
    this.vazia = gl.createVertexArray()!;
    this.malha = gl.createVertexArray()!;
    this.pecas = gl.createBuffer()!;
    gl.bindVertexArray(this.malha);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pecas);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, CAMPOS * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    this.texturas = [gl.LINEAR, gl.NEAREST].map((filtro, i) => {
      const t = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, w] of [[gl.TEXTURE_MIN_FILTER, filtro], [gl.TEXTURE_MAG_FILTER, filtro], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, w);
      return t;
    });
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.enable(gl.DEPTH_TEST);
    this.atualizar();
    if (this.calmo) this.subida = 1;
    this.quadro = requestAnimationFrame(this.passo);
  }

  acordar() {
    this.uso = performance.now();
  }

  atualizar() {
    this.acordar();
    const gl = this.gl;
    [this.terreno.altura, this.terreno.tinta].forEach((dados, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.texturas[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, dados);
    });
  }

  vestir({ pecas, solidos }: { pecas: Float32Array; solidos: Solidos }) {
    this.acordar();
    this.solidos = solidos;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pecas);
    gl.bufferData(gl.ARRAY_BUFFER, pecas, gl.DYNAMIC_DRAW);
    this.quantas = pecas.length / CAMPOS;
  }

  astro(): Vetor {
    return norma([0.35, 0.155, -1]);
  }

  private desejado(): [Vetor, Vetor] {
    const c = this.camera, co = Math.cos(c.inclina);
    if (this.andando) return [[c.x, Math.max(0.02, this.chao(c.x, c.z)) + ALTURA_DOS_OLHOS, c.z], [-Math.sin(c.giro) * co, -Math.sin(c.inclina), -Math.cos(c.giro) * co]];
    const alvo: Vetor = [c.x, Math.max(0, alturaEm(this.terreno, c.x, c.z)) * 0.5, c.z];
    const mira: Vetor = [-Math.sin(c.giro) * co, -Math.sin(c.inclina), -Math.cos(c.giro) * co];
    const olho: Vetor = [alvo[0] - mira[0] * c.dist, alvo[1] - mira[1] * c.dist, alvo[2] - mira[2] * c.dist];
    olho[1] = Math.max(olho[1], alturaEm(this.terreno, olho[0], olho[2]) * (Math.max(Math.abs(olho[0]), Math.abs(olho[2])) < LADO / 2 ? 1 : 0) + 0.35);
    return [olho, mira];
  }

  saltar() {
    [this.olho, this.mira] = this.desejado();
    this.abertura = this.andando ? 1.05 : 0.72;
    this.noiteAgora = this.noite;
  }

  private passo = (agora: number) => {
    if (!this.vivo) return;
    this.quadro = requestAnimationFrame(this.passo);
    const c = this.camera, agoraEstado = `${c.x},${c.z},${c.dist},${c.giro},${c.inclina},${this.noite},${this.pincel},${this.andando},${this.passos.frente},${this.passos.lado},${this.tela.clientWidth},${this.tela.clientHeight}`;
    if (agoraEstado !== this.antes || this.passos.frente || this.passos.lado) { this.antes = agoraEstado; this.uso = agora; }
    const parado = agora - this.uso, espera = parado < 1600 ? 15 : parado < 25000 && !this.calmo ? 66 : Infinity;
    if (document.hidden || agora - this.ultimo < espera) return;
    const bruto = agora - this.ultimo, dt = Math.min(0.05, bruto / 1000);
    if (espera === 15 && bruto < 400) {
      this.lentos = Math.max(0, this.lentos + (bruto > 30 ? 1 : -0.5));
      if (this.lentos > 24 && this.escala > 0.45) { this.escala *= 0.78; this.lentos = 0; }
    }
    this.ultimo = agora;
    if (this.andando && (this.passos.frente || this.passos.lado)) {
      const v = 1.15 * dt, s = Math.sin(c.giro), k = Math.cos(c.giro), limite = LADO / 2 - 0.6;
      const [x, z] = this.solidos.afastar(limita(c.x + (-s * this.passos.frente + k * this.passos.lado) * v, -limite, limite), limita(c.z + (-k * this.passos.frente - s * this.passos.lado) * v, -limite, limite), CORPO);
      if (this.passa(c.x, c.z, x, z)) { c.x = x; c.z = z; } else if (this.passa(c.x, c.z, x, c.z)) c.x = x; else if (this.passa(c.x, c.z, c.x, z)) c.z = z;
      this.aoAndar(c.x, c.z);
    }
    const [olho, mira] = this.desejado(), t = this.calmo ? 1 : 1 - Math.exp(-dt * (this.andando ? 7 : 6));
    for (let i = 0; i < 3; i++) { this.olho[i] += (olho[i] - this.olho[i]) * t; this.mira[i] += (mira[i] - this.mira[i]) * t; }
    this.abertura += ((this.andando ? 1.05 : 0.72) - this.abertura) * t;
    this.noiteAgora += (this.noite - this.noiteAgora) * (this.calmo ? 1 : 1 - Math.exp(-dt * 2.4));
    this.subida = Math.min(1, this.subida + (1 - this.subida) * (1 - Math.exp(-dt * 2.6)) + dt * 0.05);
    this.desenhar(this.calmo ? 0 : agora / 1000);
    this.aoQuadro();
  };

  private passa(dex: number, dez: number, x: number, z: number): boolean {
    const passo = Math.hypot(x - dex, z - dez), daqui = this.chao(dex, dez), ali = this.chao(x, z);
    if (passo < 1e-6 || !this.solidos.livre(x, z, CORPO * 0.9)) return false;
    return ali > -0.12 || ali > daqui ? (ali - daqui) / passo < LADEIRA : false;
  }

  private chao(x: number, z: number): number {
    return Math.max(alturaEm(this.terreno, x, z), this.solidos.chao(x, z));
  }

  podeFicar(x: number, z: number): boolean {
    return Math.max(Math.abs(x), Math.abs(z)) < LADO / 2 - 0.7 && alturaEm(this.terreno, x, z) > 0 && this.solidos.livre(x, z, CORPO * 2.5);
  }

  private desenhar(tempo: number) {
    const { gl, tela } = this, dpr = Math.min(devicePixelRatio || 1, 1.6) * this.escala, l = Math.max(1, Math.round(tela.clientWidth * dpr)), a = Math.max(1, Math.round(tela.clientHeight * dpr));
    if (tela.width !== l || tela.height !== a) { tela.width = l; tela.height = a; }
    gl.viewport(0, 0, l, a);
    const f = norma(this.mira), d = norma(vetorial(f, [0, 1, 0])), c = vetorial(d, f), o = this.olho, foco = 1 / Math.tan((l < a ? Math.min(1.25, this.abertura * 1.35) : this.abertura) / 2), prop = l / a, perto = this.andando ? 0.02 : 0.1, longe = 400;
    this.direita = d; this.cima = c;
    const p = (v: Vetor) => -(v[0] * o[0] + v[1] * o[1] + v[2] * o[2]), sx = foco / prop, z1 = (longe + perto) / (longe - perto), z2 = (-2 * longe * perto) / (longe - perto);
    this.vista.set([d[0] * sx, c[0] * foco, f[0] * z1, f[0], d[1] * sx, c[1] * foco, f[1] * z1, f[1], d[2] * sx, c[2] * foco, f[2] * z1, f[2], p(d) * sx, p(c) * foco, p(f) * z1 + z2, p(f)]);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    const usar = (i: number) => {
      const { p: prog, u } = this.programas[i], onde = (n: string) => { if (!u.has(n)) u.set(n, gl.getUniformLocation(prog, n)); return u.get(n)!; };
      gl.useProgram(prog);
      gl.uniformMatrix4fv(onde("vista"), false, this.vista);
      gl.uniform3fv(onde("olho"), o); gl.uniform3fv(onde("astro"), this.astro());
      gl.uniform1f(onde("noite"), this.noiteAgora); gl.uniform1f(onde("subida"), this.subida); gl.uniform1f(onde("tempo"), tempo);
      gl.uniform1i(onde("alt"), 0); gl.uniform1i(onde("tin"), 1); gl.uniform1i(onde("sombras"), this.escala < 0.8 ? 6 : 14);
      gl.uniform4f(onde("pincel"), this.pincel?.[0] ?? 0, this.pincel?.[1] ?? 0, this.pincel?.[2] ?? 0, this.pincel ? 1 : 0);
      if (!i) { gl.uniform3fv(onde("fr"), f.map((v) => v * foco)); gl.uniform3fv(onde("di"), d.map((v) => v * prop)); gl.uniform3fv(onde("ci"), c); }
    };
    gl.bindVertexArray(this.vazia);
    gl.depthMask(false); usar(0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    usar(1); gl.drawArrays(gl.TRIANGLES, 0, 6 * (N - 1) ** 2);
    usar(2); gl.drawArrays(gl.TRIANGLES, 0, 6);
    if (this.quantas) { gl.bindVertexArray(this.malha); usar(3); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, this.quantas); }
  }

  projetar(x: number, z: number, sobe = 0.5): Ponto {
    const y = Math.max(0, alturaEm(this.terreno, x, z)) + sobe, m = this.vista, w = m[3] * x + m[7] * y + m[11] * z + m[15], o = this.olho;
    let visivel = w > 0.05;
    if (visivel && this.andando) for (let i = 1; i < 26 && visivel; i++) { const t = i / 27; if (o[1] + (y - o[1]) * t < alturaEm(this.terreno, o[0] + (x - o[0]) * t, o[2] + (z - o[2]) * t) - 0.02) visivel = false; }
    return { x: ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) / 2 * this.tela.clientWidth, y: (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) / 2 * this.tela.clientHeight, visivel, dist: Math.hypot(x - o[0], z - o[2]) };
  }

  unidadeEm(plano: number): number {
    const alto = Math.max(0, this.olho[1] - 0.3), d = Math.hypot(plano, alto);
    return (2 * d * Math.tan(this.abertura / 2)) / this.tela.clientHeight;
  }

  tocar(px: number, py: number): [number, number] | null {
    const r = this.tela.getBoundingClientRect(), l = r.width, a = r.height, foco = 1 / Math.tan((l < a ? Math.min(1.25, this.abertura * 1.35) : this.abertura) / 2), u = (((px - r.left) / l) * 2 - 1) * (l / a) / foco, v = (1 - ((py - r.top) / a) * 2) / foco, f = norma(this.mira);
    const d = norma([f[0] + this.direita[0] * u + this.cima[0] * v, f[1] + this.direita[1] * u + this.cima[1] * v, f[2] + this.direita[2] * u + this.cima[2] * v]);
    let antes = 0;
    for (let t = 0.05; t < 90; t += 0.05 + t * 0.004) {
      const x = this.olho[0] + d[0] * t, y = this.olho[1] + d[1] * t, z = this.olho[2] + d[2] * t, dentro = Math.max(Math.abs(x), Math.abs(z)) < LADO / 2;
      if (y < (dentro ? Math.max(0, alturaEm(this.terreno, x, z)) : 0)) {
        const k = (antes + t) / 2, q: [number, number] = [this.olho[0] + d[0] * k, this.olho[2] + d[2] * k];
        return Math.max(Math.abs(q[0]), Math.abs(q[1])) < LADO / 2 - 0.3 ? q : null;
      }
      antes = t;
    }
    return null;
  }

  foto(nomes: { nome: string; x: number; z: number }[], titulo: string): Promise<Blob | null> {
    const p = this.pincel;
    this.pincel = null;
    this.desenhar(0);
    this.pincel = p;
    const c = document.createElement("canvas"), e = this.tela.width / this.tela.clientWidth;
    c.width = this.tela.width; c.height = this.tela.height;
    const x = c.getContext("2d")!;
    x.drawImage(this.tela, 0, 0);
    x.textAlign = "center"; x.lineJoin = "round";
    const escreve = (t: string, px: number, py: number, tam: number) => { x.font = `650 ${tam * e}px "Google Sans Flex", sans-serif`; x.lineWidth = tam * 0.3 * e; x.strokeStyle = "rgba(7,29,34,.72)"; x.strokeText(t, px * e, py * e); x.fillStyle = "#fff"; x.fillText(t, px * e, py * e); };
    for (const l of nomes) { const q = this.projetar(l.x, l.z); if (q.visivel) escreve(l.nome, q.x, q.y, 17); }
    escreve(titulo, this.tela.clientWidth / 2, 50, 30);
    return new Promise((r) => c.toBlob(r, "image/png"));
  }

  fechar() {
    this.vivo = false;
    cancelAnimationFrame(this.quadro);
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
