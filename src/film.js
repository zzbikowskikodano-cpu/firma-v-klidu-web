// Filmový vzhled: mokrá podlaha s odrazy, světelný kužel, prach, záře a zrno
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}';

export function wetFloor() {
  const f = new Reflector(new THREE.PlaneGeometry(90, 60), { clipBias: .002, textureWidth: 512, textureHeight: 512, multisample: 0, shader: {
    name: 'WetFloor', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uGlow: { value: new THREE.Color() }, uX: { value: 0 } },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 vP;varying vec3 vW;void main(){vP=textureMatrix*vec4(position,1.);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform vec3 uGlow;uniform float uX;varying vec4 vP;varying vec3 vW;${NOISE}
      void main(){vec2 uv=vP.xy/vP.w;float w=n(vW.xz*.55)*.6+n(vW.xz*1.7)*.4,wet=smoothstep(.32,.68,w);
      uv+=(vec2(n(vW.xz*7.),n(vW.xz*7.+9.))-.5)*mix(.03,.006,wet);float r=mix(.016,.004,wet);vec3 c=vec3(0.);
      for(int i=0;i<12;i++){float a=float(i)*2.4,d=sqrt((float(i)+.5)/12.);c+=min(texture2D(tDiffuse,uv+vec2(cos(a)*.6,sin(a)*1.7)*d*r).rgb,vec3(3.));}c/=12.;
      float l=exp(-dot(vW.xz-vec2(uX,0.),vW.xz-vec2(uX,0.))*.035);
      vec3 o=vec3(.006,.0045,.004)+uGlow*l*.05*(.6+w*.8)+c*mix(.16,.5,wet);
      gl_FragColor=vec4(o,1.-smoothstep(16.,30.,distance(vW,cameraPosition)));}` } });
  f.rotation.x = -Math.PI / 2; f.material.transparent = true; f.renderOrder = -1; return f;
}

export function backdrop() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(70, 36), new THREE.ShaderMaterial({ depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms: { uGlow: { value: new THREE.Color() }, uX: { value: 0 } },
    vertexShader: 'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 uGlow;uniform float uX;varying vec3 vW;void main(){vec2 d=(vW.xy-vec2(uX,.5))*vec2(.13,.17);gl_FragColor=vec4(uGlow*(exp(-dot(d,d))*.2+exp(-dot(d,d)*5.)*.1),1.);}' }));
  m.position.z = -13; m.renderOrder = -2; return m;
}

export function shaft() {
  const g = new THREE.CylinderGeometry(.5, 4.4, 14, 64, 1, true); g.translate(0, -7, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthWrite: false, transparent: true, side: 2, blending: THREE.AdditiveBlending, uniforms: { uGlow: { value: new THREE.Color() }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vN,vV;varying vec2 vU;void main(){vU=uv;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: `uniform vec3 uGlow;uniform float uT;varying vec3 vN,vV;varying vec2 vU;${NOISE}void main(){float e=pow(abs(dot(normalize(vN),normalize(vV))),2.6);float d=.65+.35*n(vec2(vU.x*22.+uT*.1,vU.y*3.-uT*.08));gl_FragColor=vec4(uGlow*e*d*pow(vU.y,1.4)*.17,1.);}` }));
  return m;
}

export function dust(count) {
  const p = new Float32Array(count * 3), s = new Float32Array(count); for (let i = 0; i < count; i++) { p[i * 3] = (Math.random() - .5) * 18; p[i * 3 + 1] = (Math.random() - .5) * 10; p[i * 3 + 2] = Math.random() * 15 - 5; s[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms: { uGlow: { value: new THREE.Color() }, uT: { value: 0 }, uP: { value: 1 } },
    vertexShader: 'attribute float s;uniform float uT,uP;varying float a;void main(){vec3 q=position;q.y=mod(q.y+uT*(.05+s*.12)+5.,10.)-5.;q.x+=sin(uT*.25+s*40.)*.5;vec4 p=modelViewMatrix*vec4(q,1.);float d=-p.z;float blur=abs(d-13.)*.35;gl_PointSize=uP*(1.6+blur*2.4)*(.5+s)*8./max(d,1.);a=(.35+s*.5)/(1.+blur*blur*.9)*smoothstep(5.,3.6,abs(q.y));gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform vec3 uGlow;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4((uGlow*.6+.25)*a*smoothstep(.5,.28,d),1.);}' }));
  m.frustumCulled = false; return m;
}

export function composer(renderer, scene, camera, samples) {
  const c = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples }));
  c.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .22, .7, 1.25); c.addPass(bloom); c.addPass(new OutputPass());
  const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uIn: { value: 1 } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float uT,uIn;varying vec2 vU;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){vec2 d=vU-.5;float r=dot(d,d);vec3 c=vec3(texture2D(tDiffuse,vU+d*r*.006).r,texture2D(tDiffuse,vU).g,texture2D(tDiffuse,vU-d*r*.006).b);
    c*=1.-r*.75;c+=(h(gl_FragCoord.xy+fract(uT)*91.)-.5)*.035;gl_FragColor=vec4(c*uIn,1.);}` });
  c.addPass(grade); return { c, bloom, grade };
}
