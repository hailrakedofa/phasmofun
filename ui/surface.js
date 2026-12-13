import {stationLight,stationFog} from './arrival-light.js';
import {archive} from './records.js';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export function makeSurface(sheet){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{
      station:{value:new T.Vector3()},scan:{value:archive.diffuse},relief:{value:archive.normal},survey:{value:archive.meshes.size?1:0},
      lightMatrix:{value:new T.Matrix4()},shadowIndex:{value:-100},occluders:{value:null},
      sheet:{value:sheet}, lamps:{value:Array.from({length:12},()=>new T.Vector4(999,999,0,0))},
      partner:{value:new T.Vector4(0,0,0,0)},aim:{value:new T.Vector3()},
      torch:{value:1},direction:{value:new T.Vector3()},uvLight:{value:0},night:{value:0},
      lens:{value:1},pulse:{value:0},ether:{value:new T.Vector3(100,0,100)},clock:{value:0},
      laser:{value:new T.Vector3(100,0,100)},flame:{value:new T.Vector3(100,0,100)},studio:{value:0},shadowMapLocal:{value:null},baked:{value:0},hands:{value:0},grade:{value:new T.Vector3(1,1,1)}
    },
    vertexShader:`
      attribute vec3 tone;attribute vec3 style;
      varying vec3 world; varying vec3 orient; varying vec3 tint; varying vec3 spec; varying vec2 st;
      void main(){
        vec4 v=modelMatrix*vec4(position,1.);
        world=v.xyz; orient=normalize(mat3(modelMatrix)*normal);
        tint=tone; spec=style; st=uv;gl_Position=projectionMatrix*viewMatrix*v;
      }`,
    fragmentShader:`
      precision highp float;
      varying vec3 world; varying vec3 orient;varying vec3 tint;varying vec3 spec;varying vec2 st;
      uniform vec4 lamps[12];uniform sampler2D sheet,scan,relief,shadowMapLocal,occluders;
      uniform float torch,uvLight,night,lens,pulse,clock,hands,studio,baked,survey,shadowIndex;
      uniform vec4 partner;uniform vec3 aim;
      uniform vec3 direction,ether,laser,grade,flame,station;
      uniform mat4 lightMatrix;
      const vec3 grey=vec3(.26,.64,.10);
      float rand(vec2 p){
        vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
      }
      vec3 embossed(vec3 n,vec3 dp1,vec3 dp2,vec2 dx,vec2 dy,vec2 nm){
        vec3 t2=cross(dp2,n),t1=cross(n,dp1);
        vec3 a=t2*dx.x+t1*dy.x,b=t2*dx.y+t1*dy.y;
        float len=inversesqrt(max(.0000000000000001,max(dot(a,a),dot(b,b))));
        return normalize(n*sqrt(max(.12,1.-dot(nm,nm)))+(a*nm.x+b*nm.y)*len);
      }
      float depthAt(vec3 ndc,vec2 ofs){
        return step(ndc.z,texture2D(occluders,ndc.xy+ofs/1024.).r);
      }
      float shadow(vec3 n,float incidence){
        vec4 light=lightMatrix*vec4(world+n*.009,1.);
        vec3 pix=(light.xyz/light.w)*.5+.5;
        if(light.w<.04||min(pix.x,pix.y)<.004||max(pix.x,pix.y)>.996||pix.z>1.)return 1.;
        pix.z-=.00023+.00084*(1.-incidence);
        vec2 off=vec2(.78,.29);
        float visibility=depthAt(pix,vec2(0.))+depthAt(pix,off)+depthAt(pix,-off)+depthAt(pix,vec2(-off.y,off.x))+depthAt(pix,vec2(off.y,-off.x));
        return .17+.166*visibility;
      }
      void main(){
        vec3 base=normalize(orient)*(gl_FrontFacing?1.:-1.),n=base;
        vec3 view=world-cameraPosition;float d=max(.02,length(view));vec3 v=view/d;
        float src=floor(spec.x+.5),id=src;
        bool pane=src>=31.&&src<35.;
        bool horiz=abs(base.y)>.66;
        vec2 planar=horiz?world.xz:vec2(abs(base.x)>.65?world.z:world.x,world.y);
        bool wearable=spec.z==3.;
        vec2 st0=st*(wearable?1.:spec.z),grid=st0;
        // Preserve scale across every wall segment, including joined openings and narrow mouldings.
        if(survey>.5){
          if(src==1.){id=20.;grid=planar*(horiz?.49:.77);}
          if(src==2.){id=16.;grid=planar*.324;}
          if(src==3.){id=17.;grid=planar*.34;}
          if(src==6.){id=24.;grid=st0*1.72;}
          if(src==7.){id=19.;grid=planar*.355;}
          if(src==8.){id=27.;grid=st0*1.75;}
          if(src==11.){id=30.;grid=wearable?st*.97:planar*1.21+st*.08;}
          if(src>=16.&&src<24.)grid=planar*(src==18.?.485:src==19.?.422:src==23.?.381:src==20.?.64:.317);
          if(src==28.||src==29.||src==30.)grid=planar*(src==28.?.544:.438);
        }
        vec2 dx=dFdx(grid),dy=dFdy(grid),wallDx=dFdx(planar),wallDy=dFdy(planar);vec3 wx=dFdx(world),wy=dFdy(world);
        vec3 paint=tint;float rough=.71,metal=0.;
        if(id>=16.){
          float count=id<24.?4.:8.,k=id-(id<24.?16.:24.);
          vec2 tile=vec2(mod(k,count),3.-floor(k/count));
          vec2 at=(tile+.002+.996*fract(grid))/count;
          vec3 texel=textureGrad(scan,at,dx/count,dy/count).rgb;
          vec3 bump=textureGrad(relief,at,dx/count,dy/count).rgb;
          float luma=dot(texel,grey);
          rough=clamp(bump.z,.18,.94);
          float intensity=id>=35.?.62:id==24.?.62:1.;
          n=embossed(n,wx,wy,dx,dy,(bump.xy*2.-1.)*intensity);
          if(src==1.)paint*=mix(vec3(luma),texel,.18)*2.29+.22;
          else if(src==6.){
            // Broken fibres and mottled wear; large stains stay fixed in object UV space.
            vec2 stain=fract(st*vec2(.541,.437)+vec2(.213,.37));
            vec3 age=textureGrad(scan,(vec2(1.,3.)+.002+.996*stain)/4.,dx*.072,dy*.072).rgb;
            float soil=clamp(dot(age,grey)*1.69+.17,.42,1.16);
            paint*=vec3(.127+luma*1.04)*soil;
          }
          else if(src==8.)paint*=.25+texel*1.9;
          else if(src==11.){paint*=vec3(.17+luma*2.82);metal=.47;rough*=.76;}
          else {
            paint*=texel;
            if(id==16.){paint=mix(paint,vec3(luma),.43)*1.26;rough*=.72;}
            if(id==17.)paint*=1.26;
            if(id==18.){paint=mix(paint,vec3(dot(paint,grey)),.61);rough*=.52;}
            if(id==19.)paint=mix(paint,vec3(dot(paint,grey)),.54);
            if(id==21.)paint=mix(paint,vec3(dot(paint,grey)),.62);
            if(id==22.)paint=mix(paint,vec3(.58),.25);
            if(id==23.){paint=mix(paint,vec3(luma),.61)*1.83;rough*=.53;}
            if(id==26.||id==30.)metal=.44;
            if(id==27.||id==28.||id==29.)paint*=1.53;
          }
        }else{
          vec2 tile=vec2(mod(id,4.),3.-floor(id/4.));
          vec2 tc=(tile+.009+.982*fract(st0))*.25;
          paint*=textureGrad(sheet,tc,dx*.245,dy*.245).rgb;
        }
        vec2 cell=mod(world.xz+3.2,6.4)-3.2;
        vec2 corner=3.2-abs(cell);
        float rim=min(corner.x,corner.y);
        float ao=.54+.46*smoothstep(0.,.74,rim+.67*(1.-abs(base.y)));
        ao*=.70+.30*smoothstep(.08,1.01,max(corner.x,corner.y));
        ao*=.48+.52*smoothstep(0.,.47,min(world.y,3.12-world.y)+abs(base.y)*.47);
        vec4 field=vec4(0.);
        if(baked>.5){
          field=texture2D(shadowMapLocal,(world.xz+3.2)/25.6);
          ao*=1.-field.r*.78*(1.-smoothstep(.015,.68,world.y));
          // Dirt and dark moisture where horizontal and vertical planes meet.
          float seam=min(max(.0,world.y),max(.0,3.12-world.y));
          if(abs(base.y)<.2&&rim<.12){
            vec2 wallCoord=planar;
            vec2 stainUV=fract(vec2(wallCoord.x,wallCoord.y*.365)*.527+vec2(.261,.304));
            float dirt=textureGrad(scan,(vec2(5.,3.)+.002+.996*stainUV)/8.,wallDx*.065,wallDy*.065).r;
            float grime=smoothstep(.21,.42,dirt)*(.29+.34*(1.-smoothstep(.09,.93,seam)));
            paint*=1.-grime;
            paint*=.69+.31*smoothstep(.012,.41,seam+.091*sin(world.x*7.+world.z*9.));
          }
        }
        vec3 ambient=vec3(.112,.158,.201)*(.84+.23*n.y+.09*n.z);
        ambient+=vec3(.136,.213,.319)*field.g*(.75+.25*n.y);
        vec3 direct=vec3(0.),shine=vec3(0.);
        float circuit=studio;
        float specExp=4.+128.*pow(1.-rough,2.);
        float fresnel=.078+.18*metal+.23*pow(1.-abs(dot(n,v)),3.);
        for(int i=0;i<12;i++){
          vec4 L=lamps[i];if(L.z<=.001)continue;
          vec2 delta=L.xy-world.xz;
          float farEdge=max(abs(delta.x),abs(delta.y));
          if(farEdge>4.35)continue;
          vec3 ray=vec3(delta.x,2.474-world.y,delta.y);
          float rr=dot(ray,ray);vec3 a=normalize(ray);float diff=max(0.,dot(n,a));
          vec3 warmth=mix(vec3(1.,.766,.531),vec3(.727,.889,.918),L.w);
          float b=L.z*(1.-smoothstep(3.02,4.26,farEdge));
          float fall=clamp((2.77-world.y)*4.,.07,1.);
          if(farEdge<=3.2)circuit=b;
          float mask=1.-field.b*.74*(1.-smoothstep(.03,.25,world.y));
          if(abs(float(i)-shadowIndex)<.4)mask=shadow(base,max(0.,dot(base,a)));
          float radiance=fall*mask*b*(.64+.36*max(0.,a.y))/(.28+.149*rr);
          direct+=warmth*radiance*diff;
          vec3 H=normalize(a-v);
          shine+=pow(max(.0,dot(n,H)),specExp)*fresnel*warmth*radiance*(.8+1.3*(1.-rough));
          if(farEdge<3.21)direct+=vec3(.93,.546,.228)*b*field.a*(1.-smoothstep(.04,.833,abs(world.y-1.09)))*(.49+.71*max(0.,n.y));
          ambient+=b*mix(warmth,vec3(.82,.76,.72),.33)*(.196+.067*n.y+.084*max(0.,-n.y));
        }
        ${stationLight}
        if(studio>.5){
          vec3 key=vec3(-.342,1.22,-.254)-world;
          float r2=dot(key,key);vec3 a=normalize(key);
          float incidence=max(0.,dot(n,a));
          ambient*=.43;direct*=.47;shine*=.5;
          vec3 glow=vec3(.92,.587,.30)*(.093+.76*incidence)/(.33+r2);
          direct+=glow;shine+=glow*.23*pow(max(.0,dot(n,normalize(a-v))),specExp);
          ambient+=vec3(.19,.34,.49)*smoothstep(.14,1.47,world.x)*(.78+.22*n.y);
          direct+=vec3(.46,.395,.288)*smoothstep(.017,.52,world.x)*max(.0,dot(n,normalize(vec3(-.12,.74,.75))));
          if(world.y<.802&&world.y>.72){
            vec2 q=world.xz-vec2(.622,.021);
            q=mat2(.949,-.315,.315,.949)*q;
            float radioShadow=length(max(abs(q)-vec2(.52,.34),0.));
            float booksShadow=length(max(abs(world.xz-vec2(-1.2,.23))-vec2(.49,.28),0.));
            float nearLamp=length(world.xz-vec2(-.342,-.254));
            ao*=.21+.79*smoothstep(0.,.23,min(min(radioShadow,booksShadow),nearLamp-.11));
          }
        }
        float toFlame=distance(flame,world);
        direct+=vec3(1.,.51,.16)*(.29+.98*max(0.,dot(normalize(flame-world),n)))/(.62+toFlame*toFlame*1.51);
        float cone=dot(direction,v);
        float spot=.32*smoothstep(.816,.965,cone)+.78*smoothstep(.948,.998,cone)+.29*smoothstep(.989,.9999,cone);
        float optics=.986+.014*cos(cone*491.)+.056*smoothstep(.967,.975,cone)*(1.-smoothstep(.975,.984,cone));
        float bulb=optics*(spot+.049)*torch/(.95+d*d*.044);
        float lambert=clamp(-dot(n,v),.0,1.);
        direct+=vec3(1.028,1.051,1.01)*bulb*(.17+lambert*1.04);
        shine+=bulb*vec3(.72,.80,.83)*pow(lambert,specExp)*fresnel;
        direct+=uvLight*vec3(.57,.28,1.39)*smoothstep(.875,.988,cone)/(1.+d*d*.10);
        if(partner.w>.5){
          vec3 rel=world-partner.xyz;
          float r2=dot(rel,rel)+.0001;
          vec3 beam=rel*inversesqrt(r2);
          float wash=smoothstep(.846,.991,dot(beam,aim))*(.12+max(.0,-dot(n,beam)))/(.82+r2*.106);
          direct+=vec3(.57,.63,.65)*wash;
          shine+=vec3(.28,.33,.34)*wash*pow(max(0.,dot(n,normalize(-beam-v))),specExp)*fresnel;
        }
        vec3 ghost=world-ether;
        float presence=pulse*(1.-smoothstep(.02,1.72,length(ghost.xz)));
        ao*=1.-presence*.91*(1.-smoothstep(.012,.36,world.y));
        ambient+=vec3(.081,.127,.159)*presence;
        float zone=1.-smoothstep(2.2,2.65,distance(world.xz,laser.xz));
        if(zone>0.){
          float dots=1.-smoothstep(.04,.135,length(fract(vec2(world.x+world.y*.74,world.z+world.y*.46)*6.)-.5));
          direct+=zone*vec3(.025,.176,.104);shine+=zone*dots*vec3(.14,1.13,.56);
        }
        if(hands>.5){
          ao=1.;ambient=vec3(.413,.473,.502)*(.85+.2*n.y);
          if(wearable&&src==6.)paint*=1.24;
          vec3 key=normalize(vec3(-.25,.71,.60));
          direct=vec3(.82,.78,.63)*(.36+.49*torch)*max(.0,dot(n,key));
          direct+=vec3(.22,.27,.3)*max(.0,dot(n,normalize(vec3(.73,.26,-.62))));
          shine=vec3(.97,.90,.85)*pow(max(.0,dot(n,normalize(key-v))),specExp)*fresnel;
        }
        if(pane){
          float mist=.15+.10*(1.-smoothstep(.06,.91,st.y));
          paint=paint*vec3(.42,.63,.82)+vec3(.24,.376,.464)*mist;
          ambient=vec3(1.);direct*=.037;shine*=.19;
          float edge=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
          ao*=.48+.52*smoothstep(0.,.104,edge);
          float rain=sin(st.x*1327.+3.*sin(st.y*12.))*.5+.5;
          paint+=vec3(.008,.012,.014)*rain;
        }
        float emissive=spec.y<0.?-spec.y*circuit:spec.y;
        vec3 col=paint*(ambient*ao+direct*(.25+ao*.75)+emissive)+shine*ao;
        // Soft shoulder and natural black level; keep colour in the shadows.
        col=mix(col,vec3(dot(col,grey)),.095);
        col=col/(.862+col*.399);
        col=pow(max(col,vec3(.0)),vec3(1.065));
        if(night>.0){float b=dot(col,vec3(.21,.74,.05));col=mix(col,vec3(.718,.982,.885)*pow(b,.77)*1.09,night);}
        ${stationFog}
        col+=(rand(gl_FragCoord.xy)-.5)*(.011+.013*night);
        gl_FragColor=vec4(col*grade*lens,1.);
      }`
  });
}
const core={
  cube:new T.BoxGeometry(1,1,1),tube:new T.CylinderGeometry(1,1,1,12),
  fine:new T.CylinderGeometry(1,1,1,28),orb:new T.SphereGeometry(1,10,7),
  smooth:new T.SphereGeometry(1,18,14),round:new RoundedBoxGeometry(1,1,1,1,.085),
  cap:new T.CylinderGeometry(.53,1,1,20),point:new T.ConeGeometry(1,1,12)
};
const upright=new T.Vector3(0,1,0);
const V=(x,y,z)=>new T.Vector3(x,y,z);
export class Batch {
  constructor(){
    this.pos=[];this.norm=[];this.uv=[];this.tint=[];this.style=[];this.idx=[];
    this.origin=new T.Matrix4();this.stack=[];
  }
  push(x,y,z,ry=0,rx=0,rz=0){
    this.stack.push(this.origin);this.origin=this.origin.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z));
    return this;
  }
  pop(){this.origin=this.stack.pop();return this}
  use(kind,x,y,z,w,h,d,c=0xffffff,t=0,glow=0,rot=null,repeat=1){
    const geo=core[kind],attr=geo.attributes;
    let m=new T.Matrix4();
    if(rot?.isQuaternion)m.makeRotationFromQuaternion(rot);
    else if(rot)m.makeRotationFromEuler(new T.Euler(...rot,'YXZ'));
    m.scale(V(w,h,d)).setPosition(x,y,z).premultiply(this.origin);
    const normal=new T.Matrix3().getNormalMatrix(m);
    const r=(c>>16)/255,b=(c&255)/255,g=((c>>8)&255)/255,offset=this.pos.length/3;
    const p=new T.Vector3();
    for(let i=0;i<attr.position.count;i++){
      p.fromBufferAttribute(attr.position,i).applyMatrix4(m);this.pos.push(p.x,p.y,p.z);
      p.fromBufferAttribute(attr.normal,i).applyNormalMatrix(normal);this.norm.push(p.x,p.y,p.z);
      this.uv.push(attr.uv.getX(i),attr.uv.getY(i));this.tint.push(r,g,b);this.style.push(t,glow,repeat);
    }
    if(geo.index){for(const n of geo.index.array)this.idx.push(offset+n)}
    else for(let i=0;i<attr.position.count;i++)this.idx.push(offset+i);
    return this;
  }
  box(...a){return this.use('cube',...a)}
  round(...a){return this.use('round',...a)}
  cyl(x,y,z,r,h,c,t=0,glow=0,rot=null){return this.use('tube',x,y,z,r,h,r,c,t,glow,rot)}
  ball(...a){return this.use('orb',...a)}
  rod(a,b,r,c,t=0,glow=0){
    const start=V(...a),v=V(...b).sub(start),mid=start.addScaledVector(v,.5);
    const h=v.length();return this.cyl(mid.x,mid.y,mid.z,r,h,c,t,glow,new T.Quaternion().setFromUnitVectors(upright,v.normalize()));
  }
  asset(key,x,y,z,width,height,depth,ry=0,rx=0,rz=0,color=0xffffff){
    const record=archive.meshes.get(key);if(!record)return false;
    const [w,h,d]=record.extent,k=width/w;
    this.push(x,y,z,ry,rx,rz);
    this.origin.scale(V(k,height?height/h:k,depth?depth/d:k));
    const m=this.origin,n=new T.Matrix3().getNormalMatrix(m),p=new T.Vector3();
    const cr=(color>>16)/255,cg=((color>>8)&255)/255,cb=(color&255)/255;
    for(const a of record.surfaces){
      const offset=this.pos.length/3;
      for(let i=0;i<a.position.length/3;i++){
        p.fromArray(a.position,i*3).applyMatrix4(m);this.pos.push(p.x,p.y,p.z);
        p.fromArray(a.normal,i*3).applyNormalMatrix(n);this.norm.push(p.x,p.y,p.z);
        this.uv.push(a.uv[i*2],a.uv[i*2+1]);this.tint.push(cr,cg,cb);this.style.push(a.slot,0,1);
      }
      for(const id of a.index)this.idx.push(offset+id);
    }
    this.pop();return true;
  }
  // Grid patch for cloth and other soft surfaces, with smooth vertex normals.
  fabric(u,v,point,color,tile,repeat=1){
    const g=new T.PlaneGeometry(1,1,u,v),a=g.attributes;
    for(let i=0;i<a.position.count;i++)a.position.setXYZ(i,...point(a.uv.getX(i),a.uv.getY(i)));
    g.computeVertexNormals();
    core.patch=g;this.use('patch',0,0,0,1,1,1,color,tile,0,null,repeat);delete core.patch;g.dispose();return this;
  }
  mesh(material){
    const geom=new T.BufferGeometry();
    for(const [key,data,k] of [['position',this.pos,3],['normal',this.norm,3],['uv',this.uv,2],['tone',this.tint,3],['style',this.style,3]])
      geom.setAttribute(key,new T.Float32BufferAttribute(data,k));
    geom.setIndex(this.idx);geom.computeBoundingSphere();
    return new T.Mesh(geom,material);
  }
}
