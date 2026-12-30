// Shaders GLSL ES 3.00
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
`;
const LIGHT = `
uniform vec3 uKeyDir,uKey,uSky,uGnd,uEye;uniform mat4 uSM;uniform sampler2DShadow uShadow;uniform float uShadowOn;
uniform vec4 uLP[4];uniform vec3 uLC[4];
float shadow(vec3 w,float b){if(uShadowOn<.5)return 1.;vec4 p=uSM*vec4(w,1.);vec3 q=p.xyz/p.w*.5+.5;if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return 1.;
 float s=0.,t=(1.1+clamp(w.y,0.,2.)*1.2)/1024.,g=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283;
 for(int i=0;i<12;i++){float r=sqrt((float(i)+.5)/12.),h=float(i)*2.39996+g;s+=texture(uShadow,vec3(q.xy+vec2(cos(h),sin(h))*r*t*2.2,q.z-b));}return s/12.;}
float ggx(float nh,float a){a*=a;float d=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*d*d);}
vec3 spec(vec3 N,vec3 Ve,vec3 L,float r,vec3 F0){vec3 H=normalize(L+Ve);float nl=max(dot(N,L),0.),nh=max(dot(N,H),0.),vh=max(dot(Ve,H),0.);
 vec3 F=F0+(1.-F0)*pow(1.-vh,5.);return F*ggx(nh,r)*nl*.35;}
vec3 points(vec3 w,vec3 N,vec3 Ve,vec3 alb,float r,vec3 F0,float wrap){vec3 o=vec3(0.);for(int i=0;i<4;i++){if(uLP[i].w<=0.)continue;vec3 d=uLP[i].xyz-w;float l=length(d);d/=l;
 float at=uLP[i].w/(1.+l*l*1.6);o+=uLC[i]*at*(alb*max((dot(N,d)+wrap)/(1.+wrap),0.)+spec(N,Ve,d,r,F0));}return o;}
`;
export const FIGHTER_VS = `
layout(location=0)in vec3 a;
uniform mat4 uVP;uniform vec4 uFr;uniform vec2 uAt;uniform vec2 uAx;uniform vec3 uPos;uniform float uDir,uRot,uYaw,uLean,uThick,uMir;uniform vec2 uScl;uniform sampler2D uNor;
out vec2 vUV;out vec3 vW;out float vSide;out vec2 vL;out mat3 vT;
void main(){vec2 px=uFr.xy+a.xy*uFr.zw;vUV=px/uAt;vL=a.xy;vSide=a.z;
 float h=textureLod(uNor,vUV,0.).b*42.;vec3 p=vec3((a.x*uFr.z-uAx.x)*uAx.y,(1.-a.y)*uFr.w*uAx.y,a.z*h*uAx.y*uThick);
 p.xy*=uScl;p.x+=uLean*p.y*p.y;
 float c=cos(uYaw),s=sin(uYaw);mat3 Y=mat3(c,0,-s,0,1,0,s,0,c);p=Y*p;
 float cy=.95*uScl.y;c=cos(uRot);s=sin(uRot);mat3 Z=mat3(c,s,0,-s,c,0,0,0,1);vec3 q=p;q.y-=cy*min(1.,abs(uRot)*1.2);q=Z*q;q.y+=cy*min(1.,abs(uRot)*1.2);p=q;
 p.x*=uDir;vT=mat3(vec3(uDir,0,0),vec3(0,1,0),vec3(0,0,1))*Z*Y;
 vW=uPos+p;if(uMir>.5)vW.y=-vW.y;gl_Position=uVP*vec4(vW,1.);}`;
export const FIGHTER_FS = NOISE + LIGHT + `
in vec2 vUV;in vec3 vW;in float vSide;in vec2 vL;in mat3 vT;out vec4 o;
uniform sampler2D uTex,uNor;uniform vec2 uAt;uniform vec4 uFr;uniform float uAlpha,uFlash,uWear,uEmis,uMir,uTime,uArmor,uParry,uGhost,uSil,uDark;uniform vec3 uAura,uRimC;
vec4 cub(vec2 uv){vec2 p=uv*uAt-.5,f=fract(p);p=floor(p);vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,t0=(p-.5)/uAt,t1=(p+.5+w2/w)/uAt,t3=(p+2.5)/uAt;
 vec4 c=vec4(0.);c+=texture(uTex,vec2(t1.x,t0.y))*w.x*w0.y;c+=texture(uTex,vec2(t0.x,t1.y))*w0.x*w.y;c+=texture(uTex,t1)*w.x*w.y;c+=texture(uTex,vec2(t3.x,t1.y))*w3.x*w.y;c+=texture(uTex,vec2(t1.x,t3.y))*w.x*w3.y;
 return clamp(c/(w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y),0.,1.);}
void main(){vec4 t=cub(vUV);float al=smoothstep(.30,.72,t.a);if(al<.06)discard;
 if(uGhost>.5){float e=dot(t.rgb,vec3(.33));o=vec4(lin(t.rgb)*(.55+e*.3)*uAlpha*al,uAlpha*al);return;}
 vec3 nm=texture(uNor,vUV).xyz;vec3 n=vec3(nm.xy*2.-1.,0.);
 n.z=sqrt(max(.04,1.-dot(n.xy,n.xy)));if(vSide<0.)n.z=-n.z;vec3 N=normalize(vT*n);if(uMir>.5)N.y=-N.y;
 vec3 Ve=normalize(uEye-vW);if(dot(N,Ve)<0.&&vSide>0.)N=normalize(N-Ve*dot(N,Ve)*1.02);
 vec3 alb=lin(t.rgb);float L0=dot(t.rgb,vec3(.3,.59,.11)),sat=max(t.r,max(t.g,t.b))-min(t.r,min(t.g,t.b));
 // Anime pintado a mano: el dibujo manda; sólo dos tonos planos de luz con borde suave, como acuarela sobre celuloide
 float sh=shadow(vW+N*.03,.0025),nl=dot(N,uKeyDir),fr=pow(1.-max(dot(N,Ve),0.),3.);
 float lit=smoothstep(-.22,.10,nl)*mix(.55,1.,sh);
 vec3 warm=mix(vec3(1.),uKey/max(dot(uKey,vec3(.3,.59,.11)),.01),.22),cool=mix(vec3(.74,.72,.86),uSky/max(dot(uSky,vec3(.3,.59,.11)),.01)*.76,.30);
 float dimK=clamp(dot(uKey,vec3(.36)),.35,1.);vec3 c=alb*mix(cool,warm*1.10,lit)*dimK*1.02;
 c+=points(vW,N,Ve,alb,.9,vec3(0.),.6)*.7;
 float em=uEmis*smoothstep(.62,.95,max(t.r,max(t.g,t.b)))*smoothstep(.68,.9,L0+sat*.25);c=mix(c,alb*1.5+uAura*.12,em);
 if(uArmor>0.){float s=fbm(vL*vec2(5.,9.)+vec2(0.,uTime*2.5));float k=smoothstep(.56,.62,s+fr*.30);c=mix(c,c*.55+vec3(1.,.82,.58)*(fr*1.5+k*.10),uArmor);}
 if(uParry>0.)c+=vec3(.55,.82,1.)*fr*uParry*1.6;
 c+=uAura*fr*uSil*1.6;c=mix(c,c*1.5+vec3(.10,.09,.07),uFlash);
 o=vec4(c*uAlpha*al,uAlpha*al);}`;
export const FSHADOW_FS = `in vec2 vUV;uniform sampler2D uTex;out vec4 o;void main(){if(texture(uTex,vUV).a<.5)discard;o=vec4(1.);}`;

// Escenario: la pintura se proyecta sobre geometría 3D real (suelo + fondo en profundidad)
// El fondo es la pintura plana, sin perspectiva: uBg = [centro u, ancho visible u, altura del horizonte en pantalla, inclinación]
export const STAGE_VS = `layout(location=0)in vec3 a;uniform mat4 uVP;uniform float uGround,uFarZ,uAsp,uYB;uniform vec4 uBg;out vec3 vW;out vec2 vBG;
void main(){vW=a;vBG=vec2(0.);if(uGround>.5){gl_Position=uVP*vec4(a,1.);return;}
 vec2 p=(a.xy-vec2(0.,uBg.z))*vec2(uAsp,1.);float c=cos(uBg.w),s=sin(uBg.w);p=vec2(p.x*c+p.y*s,p.y*c-p.x*s);float k=.5*uBg.y/uAsp;
 vBG=vec2(uBg.x+p.x*k,uYB-p.y*k*16./9.);vW=vec3(p.x*6.,max(p.y,0.)*6.,-20.);gl_Position=vec4(a.xy,uFarZ,1.);}`;
export const STAGE_FS = NOISE + LIGHT + `
in vec3 vW;in vec2 vBG;out vec4 o;uniform sampler2D uTex;uniform float uYB,uV0,uTime,uGround,uWet,uDark;uniform vec4 uFlow[2];uniform vec2 uFV;uniform vec4 uAO;uniform vec3 uAcc;
void main(){vec2 uv=vBG;
 vec2 m=abs(mod(uv+1.,2.)-1.);vec2 q=m;vec3 s0=texture(uTex,m).rgb,s1=texture(uTex,m,3.).rgb;float agua=smoothstep(-.02,.06,s0.b-s0.r*.96)*smoothstep(-.02,.06,s1.b-s1.r*.96);
 for(int i=0;i<2;i++){vec4 r=uFlow[i];if(r.z<=r.x)continue;vec2 e=smoothstep(r.xy,r.xy+.02,m)*smoothstep(r.zw,r.zw-.02,m);float k=e.x*e.y;float v=i==0?uFV.x:uFV.y;
  vec2 d=v>.5?vec2(vn(vec2(m.x*90.,m.y*24.-uTime*5.))-.5,(vn(vec2(m.x*120.,m.y*14.-uTime*3.6))-.5)*3.):vec2((vn(m*vec2(30.,90.)+uTime*vec2(.5,1.1))-.5)*1.6,(vn(m*vec2(40.,120.)-uTime*vec2(.7,.4))-.5)*.8);q+=d*k*agua*.0045;}
 vec3 s=texture(uTex,q).rgb;
 vec3 c=lin(s);
 for(int i=0;i<2;i++){vec4 r=uFlow[i];if(r.z<=r.x)continue;vec2 e=smoothstep(r.xy,r.xy+.03,m)*smoothstep(r.zw,r.zw-.03,m);float k=e.x*e.y*agua*smoothstep(.55,.8,dot(s,vec3(.33)));c+=k*pow(vn(vec2(m.x*160.,m.y*60.-uTime*7.)),6.)*.9;}
 // Súper Arte: el mismo escenario en penumbra, con foco sobre los luchadores y humo iluminado
 if(uDark>0.){float l=dot(c,vec3(.3,.59,.11));float pool=exp(-vW.x*vW.x*.05)*smoothstep(uYB-.04,uYB+.12,m.y);
  vec3 k=mix(vec3(l),c,.62)*vec3(.70,.80,1.)*(.15+pool*.55);k+=c*uAcc*pool*.22;
  float f=fbm(vW.xy*vec2(.30,.55)+vec2(-uTime*.10+vW.z*.2,uTime*.03));k+=mix(vec3(.05,.06,.09),uAcc*.16,.55)*smoothstep(.36,.85,f)*exp(-max(vW.y,0.)*.28)*(1.-uGround*.6)*.75;c=mix(c,k,uDark);}
 o=vec4(c,1.);}`;
// Piso 2D: la pintura no se toca; esta capa transparente sólo recibe la sombra, el contacto de los pies y la luz de los golpes
export const CATCH_FS = NOISE + LIGHT + `
in vec3 vW;in vec2 vBG;out vec4 o;uniform vec4 uAO;uniform float uZEnd,uDark;
void main(){float sh=shadow(vW,.0015),ao=1.;for(int i=0;i<2;i++){vec2 p=i==0?uAO.xy:uAO.zw;vec2 d=(vW.xz-vec2(p.x,0.))*vec2(1.,1.9);ao*=1.-.50*exp(-dot(d,d)*6.)/(1.+p.y*4.);}
 float a=(1.-sh)*.56;a=1.-(1.-a)*ao;a*=smoothstep(0.,1.2,vW.z-uZEnd);vec3 l=points(vW,vec3(0.,1.,0.),vec3(0.,1.,0.),vec3(.16,.12,.09),.6,vec3(0.),0.);
 o=vec4(uSky*vec3(.05,.035,.035)*a+l*(1.-a),a);}`;
export const PROP_VS = `
layout(location=0)in vec3 a;layout(location=1)in vec3 n;layout(location=2)in vec4 iP;layout(location=3)in vec4 iQ;
uniform mat4 uVP;uniform float uTime;uniform int uKind;out vec3 vW,vN;out vec3 vL;out vec4 vC;
void main(){vec3 p=a;vec3 N=n;float s=iP.w,r=iQ.w;vL=a;vC=iQ;
 if(uKind==0){p.y*=.7+fract(r*7.)*.8;float w=sin(uTime*2.1+iP.x*1.7+iP.z)*.5+sin(uTime*3.7+iP.x*4.)*.25;p.x+=(w*.16+(fract(r*3.)-.5)*.5)*a.y*a.y;p.z+=(fract(r*11.)-.5)*.4*a.y*a.y;}
 if(uKind==1){float k=1.+.35*sin(a.x*3.1+r*9.)*sin(a.y*2.7+r*5.)+.18*sin(a.z*6.+r*3.+a.x*4.);p*=k;p.y*=.68;}
 if(uKind==2&&a.z>.5){float x=a.x;p.z=sin(x*4.5-uTime*4.+r*5.+a.y*1.4)*.16*x;p.y+=sin(x*3.-uTime*3.+r)*.05*x;N=normalize(vec3(-cos(x*4.5-uTime*4.+r*5.+a.y*1.4)*.7*x,.1,1.));}
 if(uKind==4){p.y+=abs(a.x)*sin(uTime*9.+r*20.)*.8;}
 float c=cos(r*6.283),t=sin(r*6.283);if(uKind==2||uKind==4||uKind==3){c=1.;t=0.;}mat3 R=mat3(c,0,-t,0,1,0,t,0,c);vN=R*N;vW=R*p*s+iP.xyz;
 if(uKind==4){float T=uTime*(.5+fract(r*5.)*.5)+r*60.;vW.x=mod(iP.x+T,34.)-17.;vW.y+=sin(T*.7)*.4;}
 gl_Position=uVP*vec4(vW,1.);}`;
export const PROP_FS = NOISE + LIGHT + `
in vec3 vW,vN,vL;in vec4 vC;out vec4 o;uniform int uKind;uniform float uDark,uTime;
void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 al=lin(vC.rgb);float r=.7;
 if(uKind==0){al*=.22+vL.y*.62;N=normalize(mix(N,vec3(0,1,0),.6));}
 if(uKind==1){float n=fbm(vW.xy*5.+vW.z*3.),n2=fbm(vW.xz*17.+vW.y*9.);N=normalize(N+vec3(n-.5,n2-.5,n-n2)*.7);al*=.55+n*.7+n2*.25;al=mix(al,al*vec3(.6,.95,.45),smoothstep(.35,.9,N.y)*.45);}
 if(uKind==2){if(vL.z>.5){vec2 u=vec2(vL.x,vL.y);float z=abs(fract(u.y*3.)-.5)*2.,tr=step(z,abs(fract(u.x*4.)-.5)*2.);float bd=step(.82,fract(u.y*1.5+.1));al=mix(al,lin(vec3(.96,.86,.62)),tr*.85*step(.2,fract(u.y*1.5)));al=mix(al,vec3(.02),bd);r=.8;}else{al=lin(vec3(.36,.22,.13))*(.7+.5*vn(vL.xy*vec2(40.,6.)));}}
 if(uKind==3){float n=fbm(vL.xy*9.);al=mix(lin(vec3(.30,.19,.12)),lin(vec3(.12,.10,.10)),step(.86,vL.y))*(.6+n);r=.5;}
 vec3 Ve=normalize(uEye-vW);float sh=shadow(vW+N*.03,.003);
 vec3 c=al*(mix(uGnd,uSky,N.y*.5+.5)*.8+uKey*max((dot(N,uKeyDir)+.3)/1.3,0.)*(.2+.8*sh)*1.2)+uKey*spec(N,Ve,uKeyDir,r,vec3(.04))*sh+points(vW,N,Ve,al,r,vec3(.04),.2);
 if(uKind==0)c+=al*uKey*max(dot(-Ve,uKeyDir),0.)*.5;
 if(uKind==4)c=vec3(.05,.05,.07);
 c=mix(c,c*.14,uDark);o=vec4(c,1.);}`;
export const PSHADOW_FS = `out vec4 o;void main(){o=vec4(1.);}`;

// Partículas y manchas: un solo dibujo con instancias
export const PART_VS = `
layout(location=0)in vec2 a;layout(location=1)in vec4 iP;layout(location=2)in vec4 iC;layout(location=3)in vec4 iS;layout(location=4)in vec4 iM;
uniform mat4 uVP;uniform vec3 uR,uU;out vec2 vUV,vQ;out vec4 vC;out vec2 vM;out vec3 vW;
void main(){vec2 q=a*iS.xy;float c=cos(iS.z),s=sin(iS.z);q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);vec3 w=iP.xyz;
 if(iM.y<.5)w+=uR*q.x+uU*q.y;else if(iM.y<1.5)w+=vec3(q.x,0.,q.y*.9);else if(iM.y<2.5)w+=vec3(q.x,q.y,0.);else w+=vec3(0.,q.y,q.x);
 float i=iM.x;vUV=(vec2(mod(i,4.),floor(i/4.))+clamp(a*.5+.5,.01,.99)*vec2(1.))/4.;vQ=a;vC=iC;vM=iM.zw;vW=w;gl_Position=uVP*vec4(w,1.);}`;
export const PART_FS = `in vec2 vUV,vQ;in vec4 vC;in vec2 vM;in vec3 vW;out vec4 o;uniform sampler2D uTex;uniform vec3 uKey;
void main(){vec4 t=texture(uTex,vUV);float a=t.a;vec3 c=pow(vC.rgb,vec3(2.2));
 if(vM.y>.5){float k=smoothstep(.40,.55,a),e=.006;float gx=texture(uTex,vUV+vec2(e,0.)).a-texture(uTex,vUV-vec2(e,0.)).a,gy=texture(uTex,vUV+vec2(0.,e)).a-texture(uTex,vUV-vec2(0.,e)).a;
  vec3 n=normalize(vec3(-gx,-gy,.55));float s=pow(max(dot(n,normalize(vec3(.4,.6,.7))),0.),28.);c=c*(.62+.55*n.y+.35*n.z)*.95+uKey*s*.55*smoothstep(.6,.9,a);a=k;}
 a*=vC.a;if(a<.004)discard;o=vec4(c*a*(1.+vM.x*.35),a*(1.-min(1.,vM.x)));}`;

const Q = `in vec2 vUV;out vec4 o;`;
export const QUAD_VS = `out vec2 vUV;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vUV=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
export const DOWN_FS = Q + `uniform sampler2D uTex;uniform vec2 uPx;uniform float uTh;void main(){vec3 c=texture(uTex,vUV+uPx*vec2(-.5,-.5)).rgb+texture(uTex,vUV+uPx*vec2(.5,-.5)).rgb+texture(uTex,vUV+uPx*vec2(-.5,.5)).rgb+texture(uTex,vUV+uPx*vec2(.5,.5)).rgb;c*=.25;if(uTh>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uTh,uTh+.7,l);c=min(c,vec3(6.));}o=vec4(c,1.);}`;
export const BLUR_FS = Q + `uniform sampler2D uTex;uniform vec2 uD;void main(){vec3 c=texture(uTex,vUV).rgb*.227;c+=(texture(uTex,vUV+uD*1.385).rgb+texture(uTex,vUV-uD*1.385).rgb)*.316;c+=(texture(uTex,vUV+uD*3.23).rgb+texture(uTex,vUV-uD*3.23).rgb)*.0703;o=vec4(c,1.);}`;
export const RAYS_FS = Q + `uniform sampler2D uTex,uDep;uniform vec2 uSun;uniform float uAmt;void main(){vec2 d=(uSun-vUV)/18.*.95,p=vUV;float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5);p+=d*j;vec3 s=vec3(0.);float w=1.;for(int i=0;i<18;i++){float k=step(.9925,texture(uDep,clamp(p,0.,1.)).r);vec3 c=texture(uTex,p).rgb;s+=c*k*w*smoothstep(.35,1.,dot(c,vec3(.33)))*smoothstep(1.1,.1,length((p-uSun)*vec2(1.6,1.)));w*=.94;p+=d;}o=vec4(s/11.*uAmt,1.);}`;
// Reconstrucción de posición a partir de la profundidad
const DEP = `uniform sampler2D uDep;uniform float uNear,uFar;uniform vec3 uEye,uCR,uCU,uCF;uniform vec2 uTan;
float ld(float d){return 2.*uNear*uFar/(uFar+uNear-(d*2.-1.)*(uFar-uNear));}
vec3 vp(vec2 uv){float z=ld(texture(uDep,uv).r);return vec3((uv*2.-1.)*uTan*z,z);}
vec3 wp(vec3 v){return uEye+uCR*v.x+uCU*v.y+uCF*v.z;}
`;
// Oclusión ambiental en espacio de pantalla (GTAO simplificado, media resolución)
export const AO_FS = Q + DEP + `uniform vec2 uPx;uniform int uN;
void main(){vec3 p=vp(vUV);if(p.z>16.){o=vec4(1.);return;}
 vec3 l=vp(vUV-vec2(uPx.x,0.)),r=vp(vUV+vec2(uPx.x,0.)),b=vp(vUV-vec2(0.,uPx.y)),t=vp(vUV+vec2(0.,uPx.y));
 vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l,dy=abs(t.z-p.z)<abs(p.z-b.z)?t-p:p-b;vec3 n=normalize(cross(dx,dy));if(n.z>0.)n=-n;
 float g=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283,R=.42,s=0.;
 for(int i=0;i<uN;i++){float f=(float(i)+.5)/float(uN),h=float(i)*2.39996+g;vec2 q=vUV+vec2(cos(h),sin(h))*f*R/(p.z*uTan*2.);vec3 d=vp(q)-p;float m=dot(d,d);s+=max(dot(d,n)-.02*p.z*.2,0.)/(m+.01)*smoothstep(R*R*1.6,0.,m);}
 o=vec4(vec3(clamp(1.-s*.62/float(uN)*2.,0.,1.)),1.);}`;
export const AOB_FS = Q + DEP + `uniform sampler2D uTex;uniform vec2 uD;void main(){float z=ld(texture(uDep,vUV).r),s=0.,w=0.;for(int i=-3;i<=3;i++){vec2 q=vUV+uD*float(i);float k=exp(-abs(ld(texture(uDep,q).r)-z)*9.);s+=texture(uTex,q).r*k;w+=k;}o=vec4(vec3(s/max(w,.001)),1.);}`;
// Desenfoque de lente: disco en espiral áurea, las luces fuertes pesan más
export const BOKEH_FS = Q + `uniform sampler2D uTex;uniform vec2 uD;void main(){vec3 s=vec3(0.);float w=0.;for(int i=0;i<22;i++){float r=sqrt((float(i)+.5)/22.),h=float(i)*2.39996;vec3 c=texture(uTex,vUV+vec2(cos(h),sin(h))*r*uD).rgb;float k=1.+dot(c,vec3(.33))*2.5;s+=c*k;w+=k;}o=vec4(s/w,1.);}`;
export const FINAL_FS = NOISE + Q + DEP + `uniform sampler2D uTex,uBlur,uB1,uB2,uRay,uAOT;uniform float uFocus,uDof,uTime,uBloom,uCA,uFlash,uLines,uRad,uSat,uAsp,uMB,uFog,uDark;uniform vec2 uC;uniform vec3 uLineC,uTint,uFogC;uniform vec4 uShock[3];uniform mat4 uPrev;
void main(){vec2 uv=vUV;vec3 c;bool bg=ld(texture(uDep,vUV).r)>20.; // paisaje: sin ondas, sin barridos, siempre nítido
 if(!bg)for(int i=0;i<3;i++){vec4 s=uShock[i];if(s.w<=0.)continue;vec2 v=(uv-s.xy)*vec2(uAsp,1.);float r=length(v),w=.022+s.z*.20,b=(r-s.z)/w;uv-=v/max(r,.001)/vec2(uAsp,1.)*exp(-b*b)*s.w;}
 uv=clamp(uv,.001,.999);vec2 d=uv-uC;vec3 v=vp(uv);float z=v.z;vec3 W=wp(v);
 vec2 mv=vec2(0.);if(uMB>0.&&!bg){vec4 q=uPrev*vec4(W,1.);mv=clamp((uv-(q.xy/q.w*.5+.5))*uMB,-.018,.018);}
 if(uRad>.001&&!bg){c=vec3(0.);for(int i=0;i<8;i++)c+=texture(uTex,uv-d*uRad*float(i)/8.).rgb;c/=8.;}
 else if(dot(mv,mv)>1e-6){c=vec3(0.);float j=h21(gl_FragCoord.xy)-.5;for(int i=0;i<7;i++)c+=texture(uTex,uv-mv*((float(i)+j)/6.-.5)).rgb;c/=7.;}
 else if(uCA>.0005&&!bg){c=vec3(texture(uTex,uv+d*uCA).r,texture(uTex,uv).g,texture(uTex,uv-d*uCA).b);}
 else c=texture(uTex,uv).rgb;
 c*=mix(vec3(1.),mix(vec3(.20,.13,.12),vec3(1.),texture(uAOT,uv).r),smoothstep(16.,9.,z));
 if(uDof>0.&&!bg){float k=z>uFocus?smoothstep(3.,11.,z-uFocus)*.50:smoothstep(.9,2.2,uFocus-z);c=mix(c,texture(uBlur,uv).rgb,k*uDof);}
 // niebla volumétrica a ras de suelo, sólo detrás del plano de combate
 if(uFog>0.&&!bg){float n=fbm(vec2(W.x*.32-uTime*.09,W.y*.8+W.z*.18+uTime*.02));float h=exp(-max(W.y,0.)*.55)*(.35+1.1*n),a=smoothstep(.5,2.,z-uFocus)*smoothstep(4.6,3.,z-uFocus);c=mix(c,uFogC,clamp(h*a*uFog,0.,.55)*(1.-uDark));}
 c+=(texture(uB1,uv).rgb*.55+texture(uB2,uv).rgb*.75)*uBloom+texture(uRay,uv).rgb;
 if(uLines>0.){vec2 q=d*vec2(uAsp,1.);float a=atan(q.y,q.x),r=length(q);float n=vn(vec2(a*26.,floor(uTime*18.)*3.7));float l=smoothstep(.62,.80,n)*smoothstep(.34,.95,r+n*.12);c+=uLineC*l*uLines*.28;}
 c=mix(c,vec3(1.05,1.,.92),min(uFlash,1.)*.7);c*=uTint;float g=dot(c,vec3(.25,.6,.15));c=max(mix(vec3(g),c,uSat),0.);
 // gradación de cine: sombras frías, luces cálidas y hombro suave
 g=dot(c,vec3(.25,.6,.15));c*=mix(vec3(.97,.99,1.05),vec3(1.02,1.,.98),smoothstep(.02,.55,g))*1.06;
 vec3 x=max(c-.62,0.);c=min(c,.62)+x/(1.+x*1.55)*.80;
 c=pow(max(c,0.),vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.16);
 float vg=length((vUV-.5)*vec2(1.05,1.15));c*=1.-smoothstep(.45,1.,vg)*.24;o=vec4(c,1.);}`;
// Antialias de bordes (FXAA), enfoque adaptativo y grano fino
export const AA_FS = NOISE + Q + `uniform sampler2D uTex;uniform vec2 uPx;uniform float uTime;float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){vec3 m=texture(uTex,vUV).rgb,n=texture(uTex,vUV+vec2(0.,uPx.y)).rgb,s=texture(uTex,vUV-vec2(0.,uPx.y)).rgb,e=texture(uTex,vUV+vec2(uPx.x,0.)).rgb,w=texture(uTex,vUV-vec2(uPx.x,0.)).rgb;
 float nw=L(texture(uTex,vUV+uPx*vec2(-1.,1.)).rgb),ne=L(texture(uTex,vUV+uPx).rgb),sw=L(texture(uTex,vUV-uPx).rgb),se=L(texture(uTex,vUV+uPx*vec2(1.,-1.)).rgb),M=L(m),lo=min(M,min(min(nw,ne),min(sw,se))),hi=max(M,max(max(nw,ne),max(sw,se)));
 vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));float r=max((nw+ne+sw+se)*.03125,.0078);d=clamp(d/(min(abs(d.x),abs(d.y))+r),-8.,8.)*uPx;
 vec3 a=.5*(texture(uTex,vUV-d/6.).rgb+texture(uTex,vUV+d/6.).rgb),b=a*.5+.25*(texture(uTex,vUV-d*.5).rgb+texture(uTex,vUV+d*.5).rgb);float lb=L(b);vec3 f=lb<lo||lb>hi?a:b;
 float k=smoothstep(.05,.20,hi-lo);vec3 mn=min(m,min(min(n,s),min(e,w))),mx=max(m,max(max(n,s),max(e,w))),sh=clamp(m+(m*4.-n-s-e-w)*.16,mn,mx);vec3 c=mix(sh,f,k);
 c+=(fract(52.9829*fract(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(.06711,.00584))))-.5)*.010;o=vec4(c,1.);}`;
