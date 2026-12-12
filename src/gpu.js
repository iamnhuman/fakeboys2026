import {clamp} from './geometry.js'

const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec4 oldPosition;
layout(location=1) in vec4 oldColor;
layout(location=2) in vec4 newPosition;
layout(location=3) in vec4 newColor;
uniform vec2 scale;
uniform vec2 pointer;
uniform float clock;
uniform float dpr;
uniform float phase;
uniform float intro;
uniform float orbital;
uniform float loud;
uniform float burst;
uniform float gain;
uniform float reel;
out vec4 color;
out float glow;
void main(){
  float id=float(gl_VertexID);
  float seed=fract(id*.6180339);
  float t=smoothstep(.15*seed, .75+.25*seed, phase);
  vec4 p=mix(oldPosition,newPosition,t);
  vec4 tint=mix(oldColor,newColor,t);
  float swell=sin(t*3.14159);
  float wave=clock*.52;
  float r=length(p.xy);
  float a=atan(p.y,p.x+.00001);
  float w=sin(wave+6.*a+2.1*p.z)+.7*cos(wave*1.6-4.*a+7.*r);
  vec2 direction=vec2(cos(a),sin(a));
  vec2 tangent=vec2(-direction.y,direction.x);
  float travel=orbital*(.012*w+.008*sin(15.*a+wave+4.*p.z)+.018*loud);
  vec2 pos=p.xy+direction*travel;
  pos+=tangent*orbital*(.019*sin(3.*a-wave+5.*p.z)+.035*p.z*sin(wave*.8));
  pos+=mix(.005,.009,orbital)*vec2(sin(clock*.7+id),cos(clock*.58+id*.61));
  pos+=pointer*p.z*mix(.028,.105,orbital);
  pos+=direction*(seed-.3)*(.48*swell+.48*burst);
  pos+=tangent*sin(id*.61)*(.36*swell+.23*burst);
  pos*=1.+(1.-intro)*(.75+seed);
  float spin=(1.-intro)*1.6+sin(seed*6.28)*.12*swell;
  float lens=1.;
  if(reel>=0.){
    // One full turn per month. Three crests line up with the three stories.
    // The deformation returns to zero before the next month's vertices arrive.
    float turn=6.2831853*reel;
    float cycle=3.*turn;
    float crest=.5-.5*cos(cycle);
    float braid=sin(3.*a-cycle+3.*p.z);
    float roll=sin(2.*a+turn-2.*p.z);
    pos+=direction*crest*(.058*braid+.035*roll+.018);
    spin+=turn-.09*sin(cycle)+.24*crest*p.z;

    // Rotate the ring out of plane around a precessing axis, then project it.
    vec2 axis=vec2(cos(turn),sin(turn));
    float tilt=.38*crest;
    float side=dot(pos,axis);
    float depth=side*sin(tilt)+p.z*cos(tilt);
    pos+=axis*(side*(cos(tilt)-1.)-p.z*sin(tilt));
    lens=1./(1.-.19*crest*depth);
    pos*=lens;

    float highlight=pow(max(0.,cos(a+turn-cycle+depth)),12.);
    tint.rgb=mix(tint.rgb,vec3(.86,.96,1.),.36*highlight*crest);
    tint.a*=1.+crest*(.45*depth+.45*highlight);
    tint.a*=smoothstep(.43,.61,length(pos));
  }
  pos=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*pos;
  gl_Position=vec4(pos*scale,0.,1.);
  glow=step(8.,p.w);
  float blink=.82+.2*sin(clock*1.6+id*31.);
  float flash=pow(max(0.,cos(a-wave)),24.)*orbital;
  float size=p.w*gain*lens*(.96+.18*flash+.16*loud);
  gl_PointSize=max(1.,size*dpr);
  color=vec4(tint.rgb,tint.a*(blink+.24*flash)*intro*(1.+loud*.35));
}`
const fragment=`#version 300 es
precision highp float;
in vec4 color;
in float glow;
out vec4 fragmentColor;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float rr=dot(p,p);
  if(rr>1.) discard;
  float mask=mix(1.-smoothstep(.17,1.,rr),exp(-5.*rr),glow);
  fragmentColor=vec4(color.rgb*color.a*mask,1.);
}`

export function particleRenderer(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:false})
  if(!gl) return null
  const program=gl.createProgram()
  function compile(kind,source){
    const shader=gl.createShader(kind)
    gl.shaderSource(shader,source); gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
  }
  compile(gl.VERTEX_SHADER,vertex); compile(gl.FRAGMENT_SHADER,fragment)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE)
  gl.disable(gl.DEPTH_TEST)
  const buffers=[gl.createBuffer(),gl.createBuffer()]
  const locations=Object.fromEntries('scale pointer clock dpr phase intro orbital loud burst gain reel'.split(' ').map(k=>[k,gl.getUniformLocation(program,k)]))
  let count=0
  function assign(from,to) {
    count=to.length/8
    for(let j=0;j<2;j++){
      gl.bindBuffer(gl.ARRAY_BUFFER,buffers[j])
      gl.bufferData(gl.ARRAY_BUFFER,j?to:from,gl.STATIC_DRAW)
      for(let k=0;k<2;k++){
        const attr=j*2+k
        gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,4,gl.FLOAT,false,32,k*16)
      }
    }
  }
  function render(frame){
    const {w,h,rx,u,dpr,px,py}=frame
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform2f(locations.scale,2*rx/w,-2*u/h)
    gl.uniform2f(locations.pointer,px,py)
    gl.uniform1f(locations.gain,clamp(u/310,.58,1.85))
    gl.uniform1f(locations.reel,frame.reel??-1)
    for(const key of ['phase','intro','clock','dpr','orbital','loud','burst']) gl.uniform1f(locations[key],frame[key])
    gl.drawArrays(gl.POINTS,0,count)
  }
  return {assign,render}
}
