// The truck and the yard share the scene's material, flashlight and NVG.
// Area strips use the nearest point on their axis (no samples, no shadow maps).
// station.xy = threshold, .z = weather profile (0 disables this entire branch).
export const stationLight = `
  bool outdoors=station.z>.5&&world.z>=station.y+.021&&hands<.5&&studio<.5;
  if(outdoors){
    vec3 P=world-vec3(station.x,0.,station.y);
    float ax=abs(P.x),z=P.z,y=P.y;
    bool cargo=ax<1.411&&z>8.021&&z<14.50&&y<2.355;
    vec3 ray,energy;
    float rad,diff;
    if(cargo){
      // Colour separation: warm task light over workbench, blue-white overhead.
      float edge=min(1.35-ax,min(z-8.,14.47-z));
      float sideShade=smoothstep(.01,.34,min(edge+.36*(1.-abs(base.y)),min(y,2.37-y)+abs(base.y)*.41));
      ao=.48+.52*sideShade;
      ao*=.73+.27*smoothstep(.03,.29,min(1.39-ax+.2*abs(base.x),14.52-z+.2*abs(base.z)));
      ambient=vec3(.196,.227,.246)*(.94+.26*n.y);
      direct=vec3(0.);shine=vec3(0.);
      float segment=clamp(floor((z-8.0)/2.13),0.,2.)*2.13+9.07;
      ray=vec3(.0,2.205,clamp(z,segment-.668,segment+.668))-P;
      rad=dot(ray,ray);
      vec3 a=ray*inversesqrt(max(.001,rad));
      diff=max(0.,dot(n,a));
      float cut=.50+.50*smoothstep(.0,.14,2.3-y);
      energy=vec3(.85,.98,1.04)*cut/(.72+rad*.70);
      direct+=energy*(.08+.87*diff);
      shine+=energy*fresnel*(.15+.42*metal)*pow(max(.0,dot(n,normalize(a-v))),specExp);
      // LED task bar above each row and a low-frequency shadow under the lip.
      float rack=smoothstep(.3,.99,P.x)*smoothstep(8.71,9.07,z)*(1.-smoothstep(12.91,13.35,z));
      float row=y<1.312?1.296:1.85;
      ray=vec3(.91-P.x,row-y,.0);
      a=normalize(ray+.00001);
      float led=rack*smoothstep(.0,.058,row-y)*(1.-smoothstep(.36,.57,row-y));
      energy=led*vec3(.88,.849,.71)*.77;
      direct+=energy*(.19+.91*max(0.,dot(n,a)));
      shine+=energy*fresnel*.37*pow(max(.0,dot(n,normalize(a-v))),specExp);
      float cabinet=max(0.,smoothstep(.75,1.18,ax)*(.86-smoothstep(.38,.84,y)));
      ao*=1.-.41*cabinet;
      ray=vec3(-.856,1.89,12.365)-P;
      rad=dot(ray,ray);
      a=ray*inversesqrt(max(.001,rad));
      energy=vec3(1.0,.628,.286)*.286/(.25+rad*1.08);
      direct+=energy*(.18+.71*max(0.,dot(n,a)));
      shine+=energy*.38*fresnel*pow(max(.0,dot(n,normalize(a-v))),specExp);
      ambient+=vec3(.021,.105,.131)*(1.-smoothstep(.18,1.05,distance(P,vec3(-1.1,1.48,10.32))));
    }else{
      bool snow=station.z>1.5&&station.z<2.5;
      vec3 moon=snow?vec3(.255,.348,.445):station.z>2.5?vec3(.183,.259,.297):vec3(.156,.209,.292);
      ao=.65+.35*smoothstep(.045,.56,max(.0,y)+.54*abs(base.y));
      ao*=.63+.37*smoothstep(.05,.48,z+.49*abs(base.z));
      if(y<.2){
        float contact=min(length(vec2(ax-1.76,z-1.29))-.088,min(abs(ax-3.49),length(max(abs(vec2(P.x,z-11.27))-vec2(1.556,3.24),0.))));
        ao*=.42+.58*smoothstep(.02,.57,contact+y*.97);
      }
      ambient=moon*(.74+n.y*.31+n.z*.1);
      direct=moon*.40*max(.0,dot(n,vec3(-.358,.635,.661)));shine=vec3(.0);
      // The porch light and side lamp illuminate both people and dropped tools.
      for(int k=0;k<3;k++){
        vec3 source=k==0?vec3(.0,2.63,.887):k==1?vec3(-4.45,4.53,5.45):vec3(.0,2.16,7.97);
        vec3 color=k==0?vec3(1.,.641,.364):k==1?vec3(.85,.504,.275):vec3(.621,.813,1.);
        ray=source-P;rad=dot(ray,ray);vec3 a=ray*inversesqrt(max(.001,rad));
        float lampCut=k==0?1.-smoothstep(2.76,3.,y):k==1?1.:1.-smoothstep(7.93,8.31,z);
        energy=color*lampCut*(k==1?3.48:k==0?1.65:1.32)/(.73+rad*(k==1?.74:.833));
        direct+=energy*(.076+.97*max(.0,dot(n,a)));
        float wet=.73+1.4*max(.0,base.y)*(snow?.045:1.);
        shine+=energy*fresnel*wet*pow(max(.0,dot(n,normalize(a-v))),specExp);
      }
      if(ax>1.54&&z<11.9){
        vec3 nearby=vec3(sign(P.x)*3.458,1.263,1.275+3.405*clamp(floor((z+.428)/3.405),.0,3.))-P;
        float gap=dot(nearby,nearby);
        float fall=1.-smoothstep(.8,8.1,gap);
        direct+=vec3(.94,.565,.263)*(.154+.75*max(0.,dot(n,normalize(nearby))))*fall/(.55+gap);
        ambient+=vec3(.162,.081,.046)*fall;
      }
      // Broken amber and blue streaks in the wet aggregate. No reflection pass.
      if(!snow&&y>-.067&&y<.039&&base.y>.8){
        float coat=sin(P.x*3.+P.z*.81)*.16+sin(P.z*4.61+P.x)*.11+.618+.109*n.z;
        float material=textureGrad(scan,(vec2(5.,3.)+.004+.992*fract(P.xz*.356))/8.,wallDx*.044,wallDy*.044).r;
        float puddle=smoothstep(.476,.86,coat+material*.24);
        float resolved=1.-smoothstep(.017,.089,max(abs(wx.z),abs(wy.z)));
        float ripple=.595+.119*n.z+.246*resolved*sin(P.z*53.+P.x*11.+material*29.);
        float streak=pow(max(0.,1.-abs(P.x+.43*n.x+.437*(material-.4))*.81),2.)*puddle*ripple;
        shine+=streak*(.01+.89*pow(1.-max(0.,-v.y),3.))*mix(vec3(.141,.218,.36),vec3(.67,.338,.127),step(.0,-v.z));
        paint*=1.-.26*puddle;
      }
    }
  }
`;
export const stationFog = `
  if(outdoors){
    vec3 haze=station.z>2.5?vec3(.161,.206,.235):station.z>1.5?vec3(.121,.177,.24):vec3(.066,.105,.151);
    float mist=smoothstep(station.z>2.5?3.:5.6,station.z>2.5?16.:24.,d);
    col=mix(col,haze,mist*.921);
  }else col=mix(col,vec3(.075,.101,.128),smoothstep(3.,19.,d)*.83);
`;
