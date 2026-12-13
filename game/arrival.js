// The truck backs up to a raised pavement. The cargo deck, landing and porch all
// have the same physical datum, including for loose equipment and crouching.
export function arrival(entry){
  const X=entry.x,Z=entry.z+3.2;
  const threshold={x:X,z:Z};
  const spawns=[[-.29,12.36],[.32,13.26],[-.34,13.71],[.36,11.50]]
    .map(([x,z])=>({x:X+x,z:Z+z,yaw:.18,pitch:-.06}));
  const racks=Array.from({length:10},(_,tool)=>({
    kind:'rack',id:tool,tool,x:X+1.14,y:tool<5?1.58:1.04,
    z:Z+9.32+tool%5*.8,yaw:-Math.PI/2,radius:1.7
  }));
  const checkout={id:entry.id,kind:'exit',x:X-1.17,y:1.39,z:Z+8.52,radius:1.8};
  // Coordinates below are local to the doorstep. Dense fittings are solid at
  // foot level but not a line‑of‑sight blocker between a player and a shelf.
  const solid=[],feet=[];
  function rect(x0,z0,x1,z1,foot=false){
    (foot?feet:solid).push({x0:X+x0,z0:Z+z0,x1:X+x1,z1:Z+z1});
  }
  function pair(x0,z0,x1,z1,foot=false){
    rect(x0,z0,x1,z1,foot);rect(-x1,z0,-x0,z1,foot);
  }
  pair(.97,-.12,3.53,.13);                  // wall either side of the opening
  pair(1.68,1.21,1.84,1.37);               // canopy supports
  pair(3.44,.01,3.64,11.70);               // perimeter railing
  pair(1.50,11.5,3.55,11.69);              // road barriers
  pair(1.36,8,1.57,14.63);                  // bodywork
  pair(1.57,9.33,1.69,10.29);              // rear wheel arches
  pair(.96,8.04,1.36,14.54,true);          // lockers and desk
  rect(-1.53,14.42,1.53,14.62);             // cab bulkhead
  const zone=p=>p.z<Z?null:p.z>=Z+8&&Math.abs(p.x-X)<1.36?'van':'yard';
  const overlaps=(p,r,w)=>p.x>w.x0-r&&p.x<w.x1+r&&p.z>w.z0-r&&p.z<w.z1+r;
  function free(p,r=.22){
    const z=p.z-Z,x=Math.abs(p.x-X);
    if(!(r>=0&&z>=0&&z<=14.42-r&&x<=3.44-r))return false;
    if(z>11.5-r&&x>.96-r)return false;
    return !solid.some(w=>overlaps(p,r,w))&&!feet.some(w=>overlaps(p,r,w));
  }
  function clear(a,b){
    if(a.z<Z-.12&&b.z<Z-.12)return true;
    const u=1/(b.x-a.x||1e-10),v=1/(b.z-a.z||1e-10);
    return !solid.some(w=>{
      const xn=(w.x0-a.x)*u,xf=(w.x1-a.x)*u,zn=(w.z0-a.z)*v,zf=(w.z1-a.z)*v;
      return Math.max(0,Math.min(xn,xf),Math.min(zn,zf))<Math.min(1,Math.max(xn,xf),Math.max(zn,zf));
    });
  }
  return {spawn:spawns[0],spawns,threshold,racks,checkout,zone,free,clear};
}
