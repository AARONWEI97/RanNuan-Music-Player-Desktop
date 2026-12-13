// Bake a fixed celestial sphere once. The observer moves through it by
// direction, so the same star can appear on several lensed paths.
export const vertex = `
varying vec2 tex;
void main() {
  tex = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}`;

export const skyFragment = `
varying vec2 tex;

float hash(vec3 p) {
  p = fract(p * vec3(.1031,.1030,.0973));
  p += dot(p,p.yxz+33.33);
  return fract((p.x+p.y)*p.z);
}

float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  vec2 e = vec2(0.,1.);
  return mix(
    mix(mix(hash(i),hash(i+e.yxx),f.x),mix(hash(i+e.xyx),hash(i+e.yyx),f.x),f.y),
    mix(mix(hash(i+e.xxy),hash(i+e.yxy),f.x),mix(hash(i+e.xyy),hash(i+e.yyy),f.x),f.y),f.z);
}

float clouds(vec3 p) {
  float sum=0., amp=.52;
  for(int i=0;i<7;i++){
    sum+=amp*noise(p);
    p=p.yzx*2.11+vec3(2.1,1.4,3.8);
    amp*=.51;
  }
  return sum;
}

vec3 stars(vec2 scale, float density, float radius, float seed){
  vec2 grid=tex*scale;
  vec3 cell=vec3(mod(floor(grid),scale),seed);
  float roll=hash(cell);
  if(roll>density) return vec3(0.);
  vec2 offset=vec2(hash(cell+11.),hash(cell+23.));
  vec2 delta=(fract(grid)-.19-.62*offset)*vec2(4096.,2048.)/scale;
  float r2=dot(delta,delta)/(radius*radius);
  float intensity=exp(-r2*1.6)+.12*exp(-r2*.16)+.02*exp(-r2*.022);
  return intensity * mix(vec3(.63,.79,1.),vec3(1.,.81,.59),offset.x)
    * (.28+1.42*pow(1.-roll/density,3.));
}

void main(){
  vec2 a=(tex-.5)*vec2(6.2831853,3.14159265);
  vec3 d=vec3(sin(a.x)*cos(a.y),sin(a.y),cos(a.x)*cos(a.y));
  float lat=dot(d,normalize(vec3(-.36,.94,.064)));
  float mass=clouds(d*5.2+6.5);
  float grit=clouds(d*63.+mass*4.);
  float lane=lat+.12*(mass-.5)+.042*(grit-.5);
  float band=exp(-abs(lane)*10.);
  float bulge=pow(max(0.,dot(d,normalize(vec3(-.27,-.165,1.)))),9.);
  float extinction=smoothstep(.32,.66,clouds(d*27.+mass*5.)+.35*(grit-.5));
  float dust=exp(-abs(lane+.012)*26.)*extinction;
  vec3 color=vec3(.008,.014,.029)+vec3(.064,.107,.163)*mass*mass;
  vec3 tint=mix(vec3(.44,.64,.94),vec3(1.,.78,.51),bulge);
  color+=tint*(.24+.78*bulge)*band*pow(max(.01,grit+.42*(mass-.46)),1.55);
  color+=vec3(.23,.34,.56)*bulge*mass*exp(-abs(lat)*4.);
  color*=exp(-3.4*dust);
  color+=stars(vec2(1600.,800.),.23,.85,2.)*(.20+band*.65)*(1.-dust);
  color+=stars(vec2(580.,290.),.32,1.1,3.)*(.65+.32*band);
  color+=stars(vec2(134.,67.),.23,2.1,6.)*1.85;
  gl_FragColor=vec4(color,1.);
}`;

export const lensFragment = `
varying vec2 tex;
uniform sampler2D sky;
uniform sampler2D home;
uniform sampler2D paths;
uniform vec2 extent;
uniform vec2 aim;
uniform float bank;
uniform float handoff;
uniform float speed;
uniform float mouth;

vec3 starsAt(vec3 d) {
  vec2 uv=vec2(atan(d.x,d.z)*.15915494,asin(clamp(d.y,-1.,1.))*.31830989)+.5;
  return texture2D(sky,uv).rgb;
}

void main(){
  vec2 screen=tex*2.-1.;
  vec2 p=screen*extent-aim;
  float r=length(p);
  vec2 axis=p/max(.000001,r);
  float theta=atan(r);
  // The path table stores sine/cosine instead of angles to interpolate
  // across multiple turns at the critical impact parameter.
  float x=theta*.636619772*2047.;
  vec4 path=mix(texelFetch(paths,ivec2(int(x),0),0),
                texelFetch(paths,ivec2(int(x)+1,0),0),fract(x));
  vec3 ray=normalize(vec3(axis*path.x,path.y));
  float c=cos(bank),s=sin(bank);
  ray.xy=mat2(c,s,-s,c)*ray.xy;
  vec3 outside=starsAt(vec3(ray.xy,-ray.z));
  vec3 inside=starsAt(vec3(-ray.y,ray.x,ray.z))*vec3(.64,.82,1.12);
  vec2 uv=ray.xy/(max(.001,ray.z)*extent);
  float edge=length(uv);
  float windowWeight=(1.-smoothstep(.38,1.,edge))*smoothstep(.1,.52,ray.z);
  vec3 local=linearToOutputTexel(texture2D(home,clamp(.5+.5*uv,0.,1.))).rgb;
  vec3 destination=inside*(1.-windowWeight*handoff)+local*windowWeight;
  vec3 color=mix(outside,destination,path.z);
  float dist=abs(theta-mouth);
  float critical=exp(-dist*520.)+.18*exp(-dist*74.);
  color+=vec3(.73,.85,1.)*critical*(.22+.38*outside.r);
  color*=1.-.18*dot(screen,screen);
  color+=vec3(.045,.064,.095)*speed*pow(min(1.,r),2.);
  color=mix(color,linearToOutputTexel(texture2D(home,tex)).rgb,handoff);
  gl_FragColor=vec4(color,1.);
}`;
