/** Leuchtturm aus dem Cover „Nachtfahrten“. uAux: Winkel, Helligkeit, Lampe x und y in uv. */
export const LIGHTHOUSE = `
vec3 scene(vec2 uv,vec2 st){float h=-.30;vec2 lamp=uAux.zw;vec3 warm=vec3(1.,.90,.70);
vec3 sky=mix(uGround*.42,uLight*.62,exp(-5.*max(0.,uv.y-h)));sky=mix(sky,uSecond*1.1,.55*exp(-14.*max(0.,uv.y-h)));
sky+=vec3(.9,.92,1.)*stars(uv*26.,.16,.08)*.75*smoothstep(h,.25,uv.y);
float cl=fbm3(vec2(uv.x*1.3+uTime*.02,uv.y*4.));sky=mix(sky,uLight*.5,.35*smoothstep(.45,.8,cl));
vec2 p=uv-lamp;float r=length(p);float a=atan(p.x,p.y)-uAux.x;float w=.030+.012*sin(uTime*.7);
float fog=.62+.75*fbm3(p*vec2(3.2,3.2)+vec2(-uTime*.10,uTime*.05));
float beam=(smoothstep(w*2.6,0.,abs(a))*.55+smoothstep(w*.9,0.,abs(a))*.35)*exp(-r*1.15)*fog*uAux.y;
vec3 col=sky+warm*beam*.62*step(-1.6,a);col+=warm*(.020/(r+.018))*(.35+.65*uAux.y);
for(int i=0;i<2;i++){float k=float(i);float y=h+.075-.05*k+.03*sin(uv.x*(4.+3.*k)+k*2.4)+.012*sin(uv.x*13.+k);col=mix(col,mix(uSecond*.5,uGround*.5,k),smoothstep(.002,-.002,uv.y-y)*step(h,uv.y));}
if(uv.y<h){float d=h-uv.y;float wv=sin(d*210./(1.+d*4.)-uTime*1.3+sin(uv.x*17.+uTime*.7)*.9);vec2 m=vec2(uv.x+.018*wv*(.3+d*2.),2.*h-uv.y);
vec2 q=m-lamp;float ma=atan(q.x,q.y)-uAux.x;float mb=smoothstep(w*3.4,0.,abs(ma))*exp(-length(q)*.9)*uAux.y;
col=mix(mix(uLight*.42,uSecond*.5,.4),uGround*.3,smoothstep(0.,.22,d));col+=warm*mb*.55*(.55+.45*wv);
col+=warm*.5*smoothstep(.2,.9,wv)*smoothstep(.02+.12*d,.0,abs(uv.x-lamp.x))*(1.-d*3.)*(.35+.65*uAux.y);col+=uAction*.05*smoothstep(.6,1.,wv);}
float ty=lamp.y-uv.y;float tw=.013+.018*clamp(ty/.3,0.,1.);float tower=smoothstep(.0016,-.0016,abs(p.x)-tw)*step(.012,ty);
float rock=uv.y-(h-.05+.075*exp(-26.*p.x*p.x)+.012*sin(uv.x*31.));float island=smoothstep(.003,-.003,rock)*smoothstep(.46,.30,abs(p.x)+.12*(uv.y-h));
col=mix(col,uGround*.16,max(tower,island));
float band=step(.5,fract(ty*11.))*tower*(1.-island);col+=uSecond*.16*band;
float cap=smoothstep(.0016,-.0016,box(p-vec2(0.,.0),vec2(.0135,.0125),.003));col=mix(col,warm*(.65+.35*uAux.y),cap);
float roof=smoothstep(.0016,-.0016,max(abs(p.x)-.019+max(0.,(p.y-.0125))*1.2,abs(p.y-.021)-.0085));col=mix(col,uGround*.12,roof);
return col;}`

/** Der Lichtring aus dem App-Zeichen, gleiche Wellen und Farben. uAux.x: Größe, uAux.yz: Zeiger. */
export const RING = `
vec3 scene(vec2 uv,vec2 st){vec2 p=uv-vec2(0.,.02);float r=length(p),a=atan(p.y,p.x);vec2 m=uAux.yz;
float pull=exp(-7.*dot(uv-m,uv-m));float R=uAux.x*(1.+.075*sin(3.*a+.7+uTime*.35)+.045*sin(5.*a-1.1-uTime*.27)+.10*pull+.10*uBass)+.014*noise(vec2(cos(a),sin(a))*2.4+uTime*.6);
float d=abs(r-R);float w=.020+.020*pull+.018*uBass;float g=clamp(.5+.5*(p.x-p.y)/(R*1.5),0.,1.);
vec3 hue=mix(mix(vec3(.54,.94,1.),vec3(.73,.71,1.),smoothstep(0.,.5,g)),vec3(1.,.62,.77),smoothstep(.5,1.,g));
vec3 col=mix(uGround*.32,uGround*.9,exp(-2.2*r));float core=smoothstep(w+.003,w-.003,d);
float lit=.72+.28*sin(a*2.-uTime*.5);col+=hue*exp(-d*13.)*.30*(.6+uGlow*.5+uBass);
col=mix(col,hue*lit*(1.-.35*smoothstep(0.,w,d))+.12,core);
for(int i=0;i<3;i++){float k=float(i);float tr=R*(1.32+.24*k)+.02*sin(a*(3.+k)+uTime*(.3+.1*k));float dash=smoothstep(.55,.35,abs(fract(a/TAU*(72.+24.*k)+uTime*.05*(k-1.))-.5)*2.);
col+=mix(uAction,hue,.5)*dash*smoothstep(.007+.012*uMid,.002,abs(r-tr))*(.34-.09*k);}
return col+vec3(.9,.92,1.)*stars(uv*20.+vec2(uTime*.02,0.),.08,.06)*.45;}`
