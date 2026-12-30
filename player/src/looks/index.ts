import { t } from '@/lib/i18n'

export type CoverShape = 'square' | 'circle' | 'vinyl'
export interface Look { id: string; name: string; note: string; shape: CoverShape; origin: 'referenz' | 'erweiterung'; glsl: string }

const look = (id: string, name: string, note: string, glsl: string, shape: CoverShape = 'square', origin: Look['origin'] = 'erweiterung'): Look => ({ id, name, note, shape, origin, glsl })

/** Jede Szene ist eine eigene GLSL-Funktion. Die ersten sechs folgen den Referenzbildern. */
export const LOOKS: Look[] = [
  look('vinyl', 'Vinyl', 'Drehende Platte mit Tonarm, der dem Titelfortschritt folgt', `
vec3 scene(vec2 uv,vec2 st){vec2 c=coverPos();float d=length(uv-c);
vec3 col=mix(uSecond*1.5,uGround*.75,smoothstep(.2,1.35,d));col=mix(col,uLight,.4*smoothstep(.9,.1,length(uv-vec2(.6,.35))));
col+=uAction*.05*uGlow*uBass*exp(-3.*abs(d-coverR()*2.));return col*(1.-.35*smoothstep(.5,1.2,length(uv)));}`, 'vinyl', 'referenz'),

  look('blackhole', 'Schwarzes Loch', 'Geneigte Akkretionsscheibe in zwei Geschwindigkeiten hinter dem runden Cover', `
float disk(vec2 p,float tilt,float t,float s){p=rot(-.16)*p;p.y/=tilt;float r=length(p),a=atan(p.y,p.x);
float n=fbm(vec2(r*9.*s-2.,a*1.2+t))*.6+noise(vec2(r*46.*s,a*2.+t*1.4))*.55;return n*smoothstep(.36,.52,r)*exp(-2.1*max(0.,r-.5));}
vec3 scene(vec2 uv,vec2 st){vec2 p=uv-coverPos();float R=coverR();vec2 q=p*(.42/R);
vec3 col=uGround*.42+uLight*.13*exp(-2.*dot(p,p));
float a=disk(q,.30,uTime*TAU/18.,1.),b=disk(q*.8,.42,-uTime*TAU/29.,.7);
vec3 hot=mix(uLight*1.7,uAction,.55);float near=smoothstep(.1,-.35,q.y);
col+=hot*a*(.75+.8*near+uBass*.5)+mix(uSecond,uAction,.3)*b*.5;
float r=length(q);col+=hot*.55*exp(-26.*abs(r-.455))*(.6+.4*noise(vec2(atan(q.y,q.x)*3.,uTime*.4)));
float s=stars(uv*24.,.10*(.4+uDensity),.10)+stars(uv*42.+9.,.12*(.4+uDensity),.12)*.5;col+=vec3(1.,.9,.8)*s*.8;
return col*(1.-.45*smoothstep(.1,.5,uv.x)*smoothstep(.35,.0,abs(uv.y)));}`, 'circle', 'referenz'),

  look('galaxy', 'Galaxie', 'Violetter Nebel und Partikel in drei Tiefen', `
float layer(vec2 p,float v,float s,float d,float z){return stars(p*s+vec2(.8,.6)*uTime*v,d,z);}
vec3 scene(vec2 uv,vec2 st){vec2 w=vec2(fbm3(uv*1.4+uTime*.012),fbm3(uv*1.4+5.2-uTime*.01));
float n=fbm(uv*1.5+w*1.3),m=fbm(uv*2.4-w+9.);vec3 col=mix(uGround*.85,uLight*.95,smoothstep(.25,.75,n));
col=mix(col,uSecond*1.25,smoothstep(.45,.85,m)*.75);col+=uAction*.07*smoothstep(.6,.9,n)*(.6+uMid);
float d=.16+.5*uDensity;vec3 p=vec3(.86,.88,1.);
col+=p*layer(uv,.055,13.,d*.5,.085)*(.95+uHigh)+p*layer(uv+3.,.07,23.,d*.8,.10)*.6+p*layer(uv+7.,.08,41.,d,.13)*.38;return col;}`, 'square', 'referenz'),

  look('liquid', 'Liquid Glass', 'Verschmelzende Glaskörper mit Lichtsaum, nur der Hintergrund wird gebrochen', `
float field(vec2 p){float t=uTime;vec2 c=coverPos();
float d=length(p-c-vec2(-.22+.07*sin(t*TAU/14.),.36+.05*cos(t*TAU/17.)))-.2;
d=smin(d,length(p-c-vec2(.12+.08*cos(t*TAU/19.),.34+.06*sin(t*TAU/15.)))-.19,.22);
d=smin(d,length(p-c-vec2(.5+.06*sin(t*TAU/21.),.08+.08*cos(t*TAU/18.)))-.18,.24);
d=smin(d,length(p-c-vec2(.52+.05*cos(t*TAU/16.),-.26+.07*sin(t*TAU/24.)))-.1,.26);
d=smin(d,length(p-c-vec2(-.55,-.42+.05*sin(t*TAU/20.)))-.16,.1);
d=min(d,length(p-vec2(.5*uRes.x/uRes.y-.12+.012*sin(t*.5),.41+.015*cos(t*.4)))-.055);return d-.012*uBass;}
vec3 scene(vec2 uv,vec2 st){float d=field(uv);vec2 e=vec2(.004,0);vec2 n=vec2(field(uv+e.xy)-field(uv-e.xy),field(uv+e.yx)-field(uv-e.yx))/.008;
float in_=smoothstep(.002,-.002,d);float rim=exp(-34.*abs(d));float edge=exp(18.*d)*in_;
vec3 col=base(uv);vec3 glass=base(uv-n*edge*edge*.22)*1.08+uAction*.05;
float light=.5+.5*smoothstep(.0,.35,edge)*dot(normalize(n+1e-5),normalize(vec2(-.6,.8)));
glass+=mix(uAction,vec3(1.),.3)*edge*edge*(.22+.6*pow(light,2.5));col=mix(col,glass,in_);
col+=mix(uAction,vec3(1.),.35)*rim*.24*(.35+light)*(.5+uGlow);
float shade=smoothstep(.10,.0,d)*(1.-in_);return col*(1.-.16*shade);}`, 'square', 'referenz'),

  look('neon', 'Neon', 'Perspektivraster, das zum Horizont hin ausläuft, vor einer segmentierten Sonne', `
vec3 scene(vec2 uv,vec2 st){float h=-.09;vec3 c1=mix(uAction,uLight,.45);
vec3 col=mix(uGround*.6,uLight*.75,smoothstep(.75,-.1,uv.y));col+=uAction*.16*exp(-9.*abs(uv.y-h));
vec2 s=uv-vec2(.0,.15);float r=length(s),R=.285;float cut=s.y<.02?step(.28+.42*clamp(-s.y/.25,0.,1.),fract(s.y*15.)):1.;
float sun=smoothstep(R+.003,R-.003,r)*cut*step(h,uv.y);col=mix(col,mix(uLight*1.6,uAction*.85,smoothstep(-.2,.35,s.y)),sun*.86);
float g=1.+.1*sin(uTime*TAU/8.);col+=uAction*.12*uGlow*exp(-5.5*max(0.,r-R)/g)*step(h,uv.y);
if(uv.y<h){float z=.12/(h-uv.y);vec2 p=vec2(uv.x*z*4.2,z*3.2+uTime*.32);vec2 f=abs(fract(p)-.5);vec2 w=fwidth(p)*1.1;
float l=max(smoothstep(.5-w.x*1.6,.5,f.x),smoothstep(.5-w.y*1.6,.5,f.y));float fade=exp(-z*.16);
col=mix(uGround*.55,col*.5,.4);col+=c1*l*fade*(.55+.35*uBass)+uAction*.10*exp(-22.*(h-uv.y));}
else col+=vec3(.8,.95,1.)*stars(uv*22.,.09*(.3+uDensity),.07)*.7;return col;}`, 'square', 'referenz'),

  look('fire', 'Feuer', 'Zwei Rauschfelder ziehen nach oben, darüber steigen Funken', `
vec3 scene(vec2 uv,vec2 st){vec2 p=vec2(uv.x*1.5,uv.y*.62);float t=uTime;
p.x+=.17*sin(uv.y*3.4+t*.55)+.09*sin(uv.y*7.-t*.8);float n=fbm(vec2(p.x*2.6,p.y*2.-t*.26)),m=fbm(vec2(p.x*4.6+4.,p.y*3.4-t*.5));
float ridge=1.-abs(2.*fbm(vec2(p.x*2.2+n,p.y*1.4-t*.2))-1.);float h=st.y*1.18-.16*uBass;
float f=smoothstep(h-.18,h+.30,n*.72+m*.24+ridge*.40-.12);
vec3 col=mix(uGround*.85+uLight*.12,uLight*1.05,f);col=mix(col,mix(uLight,uAction,.62),smoothstep(.6,1.1,f+.3*(1.-st.y))*.62);
col=mix(col,uAction*.86,.34*pow(1.-st.y,3.2));col*=.82+.3*n;
for(int i=0;i<3;i++){float k=float(i);vec2 q=uv*(10.+k*6.);q.y-=t*(1.1+k*.5);q.x+=.5*sin(q.y*.5+k*2.);
col+=mix(uAction,vec3(1.,.95,.8),.6)*stars(q,.05+.13*uDensity,.10)*smoothstep(1.,.25,st.y)*(.7+uHigh);}return col;}`, 'square', 'referenz'),

  look('aurora', 'Polarlicht', 'Senkrechte Lichtvorhänge über einem ruhigen Horizont', `
vec3 scene(vec2 uv,vec2 st){vec3 col=mix(uGround*.45,uGround,st.y);
for(int i=0;i<4;i++){float k=float(i);float x=uv.x*(1.1+k*.25)+k*2.1;float y=.05+.10*k+.13*sin(x*1.6+uTime*(.10+.02*k))+.07*sin(x*3.7-uTime*.13);
float d=uv.y-y+.2;float ray=.5+.5*noise(vec2(x*16.+sin(uv.y*3.),uTime*.35+k));float b=smoothstep(0.,.03,d)*exp(-d*(4.6-k*.5))*ray;
col+=mix(uAction,uSecond*1.7,k/3.)*b*(.42+.35*uMid);}
col+=vec3(.9)*stars(uv*30.,.10*(.3+uDensity),.08)*.55*smoothstep(-.1,.4,uv.y);
float hill=-.36+.05*fbm3(vec2(uv.x*3.,2.));return mix(col,uGround*.22,smoothstep(.006,-.006,uv.y-hill));}`),

  look('deepsea', 'Tiefsee', 'Lichtnetz von der Oberfläche und aufsteigende Blasen', `
vec3 scene(vec2 uv,vec2 st){vec3 col=mix(uGround*.3,uLight*1.05,pow(st.y,1.5));vec2 p=uv*3.2;float c=1.;float t=uTime*.45;vec2 i=p;
for(int n=0;n<4;n++){float k=t*(1.-3.5/float(n+1));i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(p.x/(sin(i.x+k)/.006),p.y/(cos(i.y+k)/.006)));}
c=clamp(1.17-pow(c/4.,1.4),0.,1.);col+=uAction*pow(c,7.)*.55*smoothstep(.2,1.,st.y);
float r=fbm3(vec2(uv.x*3.+uv.y*.8,uTime*.08));col+=uAction*.12*smoothstep(.5,.8,r)*st.y;
for(int k=0;k<3;k++){vec2 q=uv*(6.+float(k)*4.);q.y-=uTime*(.35+.12*float(k));q.x+=.25*sin(q.y*1.3);vec2 id=floor(q),f=fract(q)-.5;
if(hash(id+float(k))<.08+.2*uDensity){float s=.05+.13*hash(id+4.);float d=length(f-(hash2(id)-.5)*.5);col+=uAction*(.45*smoothstep(.02,.0,abs(d-s))+.05*smoothstep(s,.0,d));}}return col;}`),

  look('rain', 'Regenfenster', 'Tropfen auf Glas brechen die Lichter dahinter', `
vec3 lights(vec2 p){vec3 c=mix(uGround*.5,uLight*.6,.5+.5*p.y);for(int i=0;i<9;i++){float k=float(i);vec2 o=vec2(hash(k)*2.2-1.1,hash(k+9.)*.55-.35);
float r=.05+.07*hash(k+3.);c+=mix(uAction,uSecond*1.6,hash(k+5.))*.36*smoothstep(r,r*.55,length(p-o));}return c;}
vec2 drops(vec2 uv,float s,float sp){vec2 a=vec2(1.,.42);vec2 p=uv*s*a;p.y+=uTime*sp;float col=floor(p.x);p.y+=hash(col)*9.;vec2 id=floor(p),f=fract(p)-.5;float h=hash(id);
float y=(h-.5)*.5+.17*sin(uTime*1.1+h*TAU);vec2 q=(f-vec2((h-.5)*.55+.05*sin(p.y*7.),y))/a;float d=length(q);float m=smoothstep(.13,.07,d)*step(1.-.35-.5*uDensity,h);
float tr=smoothstep(.05,.0,abs(q.x))*smoothstep(-.02,.1,q.y)*smoothstep(1.1,.1,q.y)*.25*step(1.-.35-.5*uDensity,h);return q*(m+tr);}
vec3 scene(vec2 uv,vec2 st){vec2 n=drops(uv,5.,.55)+drops(uv+3.1,9.,.8)*.8;vec2 i=floor(uv*46.),f=fract(uv*46.)-.5;float h=hash(i);
n+=f*.045*smoothstep(.3,.1,length(f))*step(.9,h);vec3 c=lights(uv-n*3.4);float l=clamp(dot(n,vec2(-3.,5.)),0.,1.);return c*(.9+.1*uBass)+uAction*l*.35;}`),

  look('snow', 'Schneefall', 'Ruhiger Schnee in vier Tiefen mit wechselndem Wind', `
vec3 scene(vec2 uv,vec2 st){vec3 col=mix(uGround*.7,mix(uLight,uAction,.16),st.y*.9);col=mix(col,uSecond,.25*fbm3(uv*2.+uTime*.03));
for(int i=0;i<4;i++){float k=float(i);vec2 p=uv*(5.+k*5.);p.y+=uTime*(1.-k*.16);p.x+=sin(uTime*.23+k)*.9+.25*sin(p.y+k*3.);
col+=vec3(.93,.95,1.)*stars(p,.12+.36*uDensity,.13-k*.012)*(.85-k*.17);}
float g=-.40+.035*sin(uv.x*2.3)+.02*sin(uv.x*5.+1.);return mix(col,mix(uLight,vec3(.9,.92,1.),.42)*(.55+.5*st.x),smoothstep(.012,-.012,uv.y-g));}`),

  look('dunes', 'Dünen', 'Sandkämme ziehen in Parallaxe, die Sonne bleibt stehen', `
vec3 scene(vec2 uv,vec2 st){vec3 sky=mix(mix(uLight,uAction,.55),uGround,smoothstep(-.2,.65,uv.y));vec3 col=sky;float d=length(uv-vec2(.36,.2));
col=mix(col,mix(uAction,vec3(1.),.45),smoothstep(.095,.09,d));col+=uAction*.16*uGlow*exp(-5.*d);
for(int i=0;i<5;i++){float k=float(i);float x=uv.x*(1.2+k*.3)+uTime*.006*(1.+k*k*.6)+k*3.7;float y=.04-k*.115+.07*sin(x*2.1)+.035*sin(x*4.6+k);
float m=smoothstep(.002,-.002,uv.y-y);float slope=cos(x*2.1)*.5+cos(x*4.6+k)*.35;vec3 s=mix(mix(uAction,uLight,.45),uGround*.35,k/4.);
s*=.86+.24*slope+.035*sin((y-uv.y)*260.+x*14.)*(1.-k/6.);col=mix(col,s,m);}return col;}`),

  look('ink', 'Tusche', 'Farbe löst sich in Wasser auf, geführt von verschachteltem Rauschen', `
vec3 scene(vec2 uv,vec2 st){vec2 p=uv*1.7;float t=uTime*.045;vec2 q=vec2(fbm(p+t),fbm(p+vec2(5.2,1.3)-t));vec2 r=vec2(fbm(p+3.2*q+vec2(1.7,9.2)+t*.7),fbm(p+3.2*q+vec2(8.3,2.8)));
float f=fbm(p+3.4*r);vec3 col=mix(uGround*.45,uLight*1.2,smoothstep(.25,.75,f));col=mix(col,uSecond*1.4,smoothstep(.35,.9,length(q))*.6);
col=mix(col,uAction,smoothstep(.55,.95,r.y*f*2.1)*.55);return col*(.85+.2*uBass);}`),

  look('silk', 'Seide', 'Weite Stofffalten mit wanderndem Glanz', `
vec3 scene(vec2 uv,vec2 st){vec2 p=rot(-.45)*uv;float t=uTime*.11;float w=0.;for(int i=1;i<5;i++){float k=float(i);w+=sin(p.x*k*2.3+t*k*.8+sin(p.y*k*1.4+t)*1.3)/k;}
float h=p.y*2.6+w*.33;float f=fract(h),s=sin(h*PI*2.);float shine=pow(.5+.5*s,5.);
vec3 col=mix(uGround*.55,uLight*1.1,.5+.5*sin(h*PI*2.-.9));col=mix(col,uSecond*1.25,.45*smoothstep(-1.,1.,w));
return col+uAction*shine*(.22+.2*uMid)+.02*f;}`),

  look('prism', 'Prisma', 'Zerlegte Lichtstrahlen treffen sich hinter dem Cover', `
vec3 scene(vec2 uv,vec2 st){vec2 c=coverPos();vec2 p=uv-c;float a=atan(p.y,p.x),r=length(p);vec3 col=uGround*.42+uLight*.13;
for(int i=0;i<7;i++){float k=float(i);float b=-.24+k*.085+.035*sin(uTime*.17+k*.4);float w=.03+.01*sin(uTime*.23+k);float beam=smoothstep(w,.0,abs(a-b))*smoothstep(.1,.5,r);
vec3 h=.55+.45*cos(TAU*(k/7.)+vec3(0.,2.1,4.2)+.6);col+=mix(h,uAction,.45)*beam*(.40+.3*uHigh)*exp(-r*.55);}
float inb=smoothstep(.028,.0,abs(abs(a)-PI+.12+.02*sin(uTime*.2)))*step(p.x,0.);col+=vec3(.9,.93,1.)*inb*.42;
float n=fbm3(uv*4.+uTime*.05);return col*(.82+.36*n);}`),

  look('contours', 'Höhenlinien', 'Eine langsam wandernde Landkarte aus Isolinien', `
vec3 scene(vec2 uv,vec2 st){vec2 p=uv*1.5+vec2(uTime*.012,0.);float h=fbm3(p+.35*vec2(sin(uTime*.05),cos(uTime*.04)))+.04*uBass;float v=h*17.;float w=fwidth(v);
float l=smoothstep(w*1.6,w*.4,abs(fract(v)-.5));float major=step(.8,fract((floor(v)+.5)/5.));
vec3 col=mix(uGround*.65,uLight*.85,smoothstep(.25,.75,h));return col+uAction*l*(.24+.42*major);}`),

  look('glasswork', 'Buntglas', 'Bleiverglasung, deren Felder nacheinander aufleuchten', `
vec3 scene(vec2 uv,vec2 st){vec2 p=uv*4.2;vec2 n=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=n;
for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);vec2 o=.5+.38*sin(uTime*.12+TAU*hash2(n+g));float d=length(g+o-f);if(d<a){b=a;a=d;id=n+g;}else if(d<b)b=d;}
float e=b-a;float h=hash(id);vec3 c=h<.34?uLight*1.35:h<.67?uSecond*1.4:mix(uAction,uLight,.55);
c*=.55+.35*hash(id+2.)+.3*pow(.5+.5*sin(uTime*.45+h*40.),6.)+.2*uMid;c+=uAction*.09*fbm3(p*3.);
return mix(uGround*.16,c,smoothstep(.02,.085,e))*(1.-.25*dot(uv,uv));}`),

  look('kaleido', 'Kaleidoskop', 'Achtfach gespiegelte Muster, die sich langsam falten', `
vec3 scene(vec2 uv,vec2 st){vec2 p=uv-coverPos()*.6;float r=length(p),a=atan(p.y,p.x)+uTime*.03;float s=TAU/8.;a=abs(mod(a,s)-s*.5);p=r*vec2(cos(a),sin(a));
vec2 q=p*3.2-vec2(uTime*.05,0.);float n=fbm3(q+fbm3(q*1.6+uTime*.06)*1.6);float t=abs(sin(n*9.+r*5.-uTime*.3));
vec3 col=mix(uGround*.6,uLight*1.15,n);col=mix(col,uSecond*1.5,smoothstep(.3,.9,t)*.6);col+=uAction*.35*smoothstep(.93,1.,t);return col*(1.05-.5*r);}`),

  look('waveform', 'Wellenlinien', 'Gestaffelte Linien, deren Hub dem Bass und den Mitten folgt', `
vec3 scene(vec2 uv,vec2 st){vec3 col=mix(uGround*.45,uLight*.4,exp(-3.*uv.y*uv.y));
for(int i=0;i<14;i++){float k=float(i)/13.;float e=exp(-2.6*uv.x*uv.x);float amp=(.05+.16*uBass+.08*uMid)*e*(.4+k);
float y=(k-.5)*.42+amp*sin(uv.x*(5.+k*5.)+uTime*(.55+k*.3)+k*5.)+amp*.5*sin(uv.x*13.-uTime*.8+k*8.);
float d=abs(uv.y-y);col+=mix(uSecond*1.7,uAction,k)*(.0016/(d+.0022))*(.32+.5*k);}return col;}`),

  look('spectrum', 'Strahlenkranz', 'Balkenkranz um das Cover, die Länge folgt dem Spektrum', `
vec3 scene(vec2 uv,vec2 st){vec2 p=uv-coverPos();float r=length(p),a=atan(p.y,p.x)/TAU+.5;float R=coverR()*1.48;float n=96.;float i=floor(a*n),f=fract(a*n)-.5;
float u=abs(i/n*2.-1.);float lv=mix(uBass,mix(uMid,uHigh,smoothstep(.4,1.,u)),smoothstep(.0,.45,u));
float h=.014+.15*lv*(.45+.55*noise(vec2(i*.7,uTime*2.2)))+.012*sin(uTime*.8+i*.4);float w=f*TAU*r/n;
float bar=smoothstep(.0032,.0018,abs(w))*smoothstep(R,R+.003,r)*smoothstep(R+h+.003,R+h,r);
vec3 col=base(uv)*.72;col+=mix(uAction,uSecond*1.8,u)*bar*.95;return col+uAction*.10*uGlow*exp(-9.*abs(r-R))*(.4+uBass);}`),

  look('magnet', 'Magnetfeld', 'Feldlinien zweier Pole, die einander langsam umkreisen', `
vec3 scene(vec2 uv,vec2 st){vec2 a=vec2(.42*cos(uTime*.09),.24*sin(uTime*.11)),b=-a*vec2(1.1,.9);vec2 p=uv-a,q=uv-b;
float f=atan(p.y,p.x)-atan(q.y,q.x)+uTime*.05;float v=f*22./TAU;float w=fwidth(v);w=min(w,.4);float l=smoothstep(w*1.8,w*.3,abs(fract(v)-.5));
float e=1./(length(p)*length(q)*9.+.5);vec3 col=uGround*.5+uLight*.25*e;col+=mix(uSecond*1.6,uAction,clamp(e,0.,1.))*l*(.16+.5*clamp(e,0.,1.)+.2*uMid);
return col+uAction*(.012/(length(p)+.02)+.012/(length(q)+.02))*(.5+uGlow);}`),

  look('storm', 'Wetterfront', 'Wolkenschichten mit weichem Glimmen, ohne Blitze', `
vec3 scene(vec2 uv,vec2 st){vec2 p=uv*vec2(1.3,2.);float t=uTime*.035;float a=fbm(p+vec2(t*2.,0.)),b=fbm(p*1.7+vec2(t*3.4,a*1.5));float d=smoothstep(.32,.82,mix(a,b,.55)+.12*uv.y);
vec3 col=mix(uGround*.35,mix(uLight,vec3(.6),.18)*.82,d);float g=pow(.5+.5*sin(uTime*.31),3.);vec2 c=vec2(.5*sin(uTime*.13),.12);
col+=mix(uAction,uSecond,.35)*g*.42*exp(-7.*dot(uv-c,uv-c))*(1.-d*.45);
float r=noise(vec2(uv.x*110.+uv.y*20.,uv.y*5.+uTime*7.));return col+uAction*.045*smoothstep(.72,1.,r)*uDensity*smoothstep(.45,-.4,uv.y);}`),

  look('embers', 'Glut', 'Dunkle Kohle, in deren Rissen es atmet', `
vec3 scene(vec2 uv,vec2 st){vec2 p=uv*3.4;p+=.35*vec2(fbm3(p*1.4),fbm3(p*1.4+7.));vec2 n=floor(p),f=fract(p);float a=9.,b=9.;
for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);float d=length(g+.5+.4*(hash2(n+g)-.5)*2.-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}
float e=b-a;float br=.55+.45*sin(uTime*.55+fbm3(uv*2.)*7.)+.5*uBass;vec3 hot=mix(uLight*1.5,uAction,.6);
vec3 col=uGround*(.22+.3*fbm3(p*3.));col+=hot*(exp(-19.*e)*.85+exp(-5.*e)*.18)*br;
for(int i=0;i<2;i++){vec2 q=uv*(11.+float(i)*7.);q.y-=uTime*.9;q.x+=.6*sin(q.y*.35);col+=uAction*stars(q,.03+.09*uDensity,.08)*(1.-st.y);}return col;}`),

  look('forest', 'Nebelwald', 'Baumreihen im Dunst, jede Ebene mit eigenem Tempo', `
float tree(vec2 p){float x=abs(fract(p.x)-.5);float h=hash(floor(p.x));float y=p.y-.45*h;float w=.30*(1.-y)*(.62+.38*fract(y*6.5));return y<1.&&y>-3.?smoothstep(.02,-.02,x-w*step(0.,1.-y)*.62):0.;}
vec3 scene(vec2 uv,vec2 st){vec3 fog=mix(uLight*.95,mix(uLight,uAction,.4),st.y);vec3 col=mix(fog,uGround,smoothstep(.1,.75,uv.y)*.6);
float m=length(uv-vec2(.4,.27));col+=uAction*(.42*smoothstep(.072,.066,m)+.13*uGlow*exp(-6.*m));
for(int i=0;i<5;i++){float k=float(i);float s=9.-k*1.45;vec2 p=vec2(uv.x*s+k*3.3+uTime*.012*(k+1.),(uv.y+.30+.07*k)*s*.42-.1);
float t=tree(p);float mist=.45*fbm3(vec2(uv.x*2.+uTime*.04*(k+1.),uv.y*4.+k));col=mix(col,mix(fog*.85,uGround*.25,k/4.),t*(1.-mist*(1.-k/5.)));
col=mix(col,fog,.13*mist*smoothstep(.1,-.4,uv.y));}return col;}`),

  look('city', 'Stadtlichter', 'Unscharfe Lichter einer Stadt, die im Takt atmen', `
vec3 scene(vec2 uv,vec2 st){vec3 col=mix(uGround*.35,uLight*.5,smoothstep(.5,-.35,uv.y));
for(int i=0;i<48;i++){float k=float(i);if(k>18.+30.*uDensity)break;float z=hash(k+.5);vec2 o=vec2(mod(hash(k)*2.6+uTime*.008*(.4+z),2.6)-1.3,(hash(k+20.)-.5)*.5*(1.-z*.4)-.08);
float r=.018+.075*z*z;float d=length(uv-o);float disc=smoothstep(r,r*.86,d)*(.55+.45*smoothstep(r*.55,r,d));vec3 h=hash(k+7.)<.5?uAction:mix(uSecond*1.8,vec3(1.,.78,.5),hash(k+8.)*.7);
col+=h*disc*(.16+.34*(1.-z))*(.8+.35*sin(uTime*.5+k)+.5*uBass);}return col;}`),

  look('hologram', 'Dünnschicht', 'Schillernde Interferenz wie auf einer Seifenhaut', `
vec3 scene(vec2 uv,vec2 st){vec2 p=uv*1.25;float t=uTime*.05;float h=fbm(p+vec2(fbm3(p*1.4+t),fbm3(p*1.4-t+4.))*1.7);float th=h*5.5+uv.y*.9+t*2.;
vec3 film=.5+.5*cos(TAU*(th*vec3(.8,.86,.94)+vec3(0.,.06,.14)));vec3 tint=mix(uLight,uAction,.4);
vec3 col=mix(uGround*.6,mix(vec3(dot(film,vec3(.33))),film,.55)*tint*1.1,.5);float s=pow(smoothstep(.42,.62,h),3.);return col+vec3(1.)*s*.10+uAction*.08*uHigh;}`),

  look('crystal', 'Kristall', 'Facetten mit einzeln wanderndem Licht', `
vec3 scene(vec2 uv,vec2 st){vec2 p=uv*2.6;p=mat2(1.,0.,-.5,.866)*p*1.15;vec2 i=floor(p),f=fract(p);float up=step(1.,f.x+f.y);vec2 id=i*2.+up;
vec3 b=up>.5?vec3(1.-f.x,1.-f.y,f.x+f.y-1.):vec3(f.x,f.y,1.-f.x-f.y);float e=min(b.x,min(b.y,b.z));float h=hash(id);
float l=.5+.5*sin(uTime*(.14+.12*h)+h*TAU*3.+dot(uv,vec2(2.,1.4)));vec3 c=mix(uGround*.7,mix(uLight,uSecond,h)*1.35,l);
c+=uAction*.30*pow(l,7.)*(.7+uHigh);c*=.86+.28*b.x;return c+uAction*.16*smoothstep(.018,.004,e);}`),

  look('sonar', 'Sonar', 'Ringe gehen vom Cover aus und werden im Bass stärker', `
vec3 scene(vec2 uv,vec2 st){vec2 p=uv-coverPos();float r=length(p),a=atan(p.y,p.x);vec3 col=base(uv)*.6;
for(int i=0;i<6;i++){float k=fract(uTime*.075+float(i)/6.);float R=coverR()*1.25+k*1.15;float w=.0035+.012*k;
float ring=smoothstep(w,.0,abs(r-R))*(1.-k)*smoothstep(0.,.08,k);col+=mix(uAction,uSecond*1.6,k)*ring*(.32+.75*uBass);}
float s=mod(a-uTime*.22,TAU)/TAU;col+=uAction*.13*pow(s,7.)*smoothstep(coverR()*1.2,coverR()*1.4,r)*exp(-r*.8);
return col+uAction*.4*stars(uv*9.,.05*uDensity,.06)*(.4+.6*pow(s,5.));}`),

  look('blocks', 'Blockregen', 'Fallende Säulen aus kleinen Feldern', `
vec3 scene(vec2 uv,vec2 st){vec2 g=uv*vec2(26.,26.);vec2 i=floor(g),f=fract(g)-.5;float h=hash(i.x);float v=.9+2.*h;float y=i.y+uTime*v+h*60.;float cy=fract(y/22.);
float tail=pow(1.-cy,3.5)*step(.45-.35*uDensity,hash(i.x+4.));float cell=smoothstep(.02,-.02,box(f,vec2(.40),.10));
vec3 col=mix(uGround*.45,uLight*.38,st.y);float n=hash(vec2(i.x,floor(y)));vec3 c=mix(uSecond*1.5,uAction,tail);
return col+c*cell*(tail*.62*(.5+.5*n)+.035)*(1.+.5*uMid);}`),

  look('paper', 'Papierschnitt', 'Geschnittene Bögen mit weichem Schatten', `
vec3 scene(vec2 uv,vec2 st){vec3 col=mix(uAction,uLight,.45)*.95;vec2 c=coverPos()*.55;
for(int i=0;i<7;i++){float k=float(i);vec2 p=uv-c-vec2(.02*sin(uTime*.12+k),.02*cos(uTime*.10+k*1.7));float a=atan(p.y,p.x);
float R=.84-k*.1+.05*sin(a*3.+k*1.3+uTime*.05)+.035*sin(a*5.-k*2.);float d=length(p)-R;vec3 s=mix(mix(uAction,uLight,.5),uGround*.6,(k+1.)/7.5);
float sh=smoothstep(.10,.0,length(p-vec2(.016,-.022))-R)*step(0.,1.);col=mix(col*(1.-.0*sh),s,smoothstep(.0025,-.0025,d));
col*=1.-.32*smoothstep(-.075,.0,d)*smoothstep(.0025,-.0025,d)*step(.0,1.);col*=.985+.03*hash(floor(uv*uRes.y*.5));}return col;}`),

  look('lava', 'Lavalampe', 'Schwere Blasen steigen auf, teilen sich und sinken', `
vec3 scene(vec2 uv,vec2 st){float s=0.;for(int i=0;i<11;i++){float k=float(i);float t=uTime*(.035+.03*hash(k))+hash(k+1.)*TAU;vec2 o=vec2((hash(k+2.)-.5)*1.7+.05*sin(t*2.3),.62*sin(t));
float r=.07+.09*hash(k+3.)+.018*uBass;vec2 d=(uv-o)*vec2(1.,.82+.22*cos(t));s+=r*r/dot(d,d);}
float m=smoothstep(.96,1.08,s);vec3 bg=mix(uGround*.45,uSecond*.75,pow(1.-st.y,1.5));vec3 in_=mix(mix(uLight,uAction,.35)*1.15,uAction,smoothstep(1.1,3.2,s));
in_*=.66+.3*st.y;return mix(bg,in_,m)+uAction*.11*smoothstep(.45,1.,s)*(1.-m)*(.4+uGlow);}`),
]

export const lookById = (id: string) => LOOKS.find((l) => l.id === id) ?? LOOKS[2]!
export const lookName = (l: Look) => t(l.name)

/** Ruhige Lichtbänder für die Begrüßung und den Hintergrund der Kinomodi. */
export const BANDS = `
vec3 scene(vec2 uv,vec2 st){vec3 col=mix(uGround*.5,uGround*.8,st.x);float x=uv.x*.9;
for(int i=0;i<5;i++){float k=float(i);float w=noise(vec2(x*(2.2+k)+k*7.+uTime*.05*(1.+k*.3),uTime*.07+k));float cx=x*3.2+k*1.9+uTime*(.03+.01*k);
float b=pow(.5+.5*sin(cx+2.*w),6.);float v=smoothstep(-.6,.1,uv.y+.22*sin(cx*.7+k))*smoothstep(.75,.0,uv.y);
col+=mix(uLight,uSecond,k/4.)*b*v*(.55+.45*w)*(.8+.35*uMid);}
float h=.5*sin(uv.x*1.7+uTime*.09)*.18-.06;col+=mix(uSecond,uAction,.35)*.38*exp(-16.*abs(uv.y-h))*(.5+.5*noise(vec2(uv.x*3.,uTime*.13)));
return col+vec3(.9,.92,1.)*stars(uv*17.,.07*(.3+uDensity),.05)*.5;}`

/** Hintergrund des DJ-Modus: Lichtwellen heben sich mit dem Bass, jeder Schlag schickt einen Ring los. */
export const DJ = `
vec3 scene(vec2 uv,vec2 st){float b=uBass;vec3 c=base(uv*(1.-.18*b))*.62;
for(int i=0;i<5;i++){float k=float(i);float y=-.46+.13*k+.1*b*(1.-.12*k)+(.035+.13*b)*sin(uv.x*(1.7+.55*k)+uTime*(.35+.13*k)+k*1.9)*(.6+.4*noise(vec2(uv.x*1.3+k,uTime*.3)));
float d=abs(uv.y-y);c+=mix(mix(uLight,uSecond,k/4.),uAction,.35*b)*(exp(-d*(26.-13.*b))*(.10+.42*b)+exp(-d*7.)*.09*(.4+b));}
vec2 o=uv-vec2(0.,-.08);float r=length(o);float R=(1.-uBeat)*1.25;c+=uAction*.34*uBeat*uBeat*exp(-90.*(r-R)*(r-R));c+=uSecond*.30*uBeat*exp(-3.2*r);
c+=vec3(1.,.96,.92)*stars(uv*15.+vec2(0.,uTime*.06),.10*(.3+uDensity),.06)*(.12+.8*uHigh);
c*=.72+.34*b;
// Weiche Obergrenze, damit Text davor lesbar bleibt.
return c/(1.+1.9*dot(c,vec3(.3,.5,.2)));}`

/** Hochformatmotiv für Magazin, Musikvideo und Bühne. Eigene Illustration in den Farben des Titels. */
export const PORTRAIT = `
vec3 scene(vec2 uv,vec2 st){float h=-.16;vec3 top=mix(uGround,uSecond,.55),mid=mix(uSecond,uAction,.45);vec3 col=mix(mid,top,smoothstep(h,.5,uv.y));
col+=uAction*.22*exp(-3.5*abs(uv.y-h-.06));vec2 s=uv-vec2(.02,.06);float r=length(s);col+=uAction*.35*exp(-6.5*max(0.,r-.15))*(.6+.5*uGlow+.3*uBass);
col=mix(col,mix(mix(uAction,uSecond,.35),mix(uAction,vec3(1.,.96,.84),.6),smoothstep(-.16,.17,s.y)),smoothstep(.172,.168,r));
for(int i=0;i<3;i++){float k=float(i);float y=h+.12-.045*k+.035*sin(uv.x*(7.+k*3.)+k*2.+uTime*.01)+.014*sin(uv.x*17.+k*5.);col=mix(col,mix(uSecond,uGround*.5,.35+.25*k),smoothstep(.003,-.003,uv.y-y)*step(h,uv.y));}
if(uv.y<h){float d=h-uv.y;col=mix(mix(uSecond,uGround,.35),uGround*.35,smoothstep(0.,.36,d));float wv=sin(d*240./(1.+d*3.)-uTime*1.1+sin(uv.x*20.+uTime*.6)*.8);
float w=(.12+.25*d)*(.75+.35*noise(vec2(d*46.,uTime*.55)));col+=uAction*.62*smoothstep(.25,.9,wv)*smoothstep(w,w*.35,abs(uv.x-.02))*(1.-d*1.6);}
col+=vec3(1.,.95,.9)*stars(uv*30.,.10,.07)*.6*smoothstep(.1,.4,uv.y);
for(int i=0;i<13;i++){float k=float(i);if(k>3.+10.*uDensity)break;float t=uTime*(.012+.012*hash(k));vec2 o=vec2((hash(k)-.5)*.62+.02*sin(uTime*.3+k),fract(hash(k+3.)+t)*.7-.52);float R=.012+.042*hash(k+6.);
col+=mix(uAction,vec3(1.),.3)*.17*smoothstep(R,R*.8,length(uv-o))*smoothstep(.18,-.05,o.y);}return col;}`
