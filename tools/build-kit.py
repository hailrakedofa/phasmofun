"""Build original handheld meshes in Blender 4.5 LTS, no other assets or add-ons required.
blender --background --factory-startup --offline-mode --python tools/build-kit.py
Append -- --blend FILE.blend for an editable, material-split collection of all 14 objects and six wearables.
Source and binary use metres, Y up, front panel facing +Z; the blend collection is Z up.
"""
import bpy, bmesh, math, struct, json, random, sys
from mathutils import Vector, Matrix, Euler
from pathlib import Path
from math import sin,cos,pi,tau
out=Path(__file__).resolve().parent.parent/'art'/'field-kit.bin'
bpy.ops.wm.read_factory_settings(use_empty=True)
black=0x151b1c
graphite=0x333a38
rubber=0x23292a
brass=0xb0925b
nickel=0xa7aba2
paper=0xe2d5b0
red=0xb34d32
bronze=0x7f653a
reel=0x38332d
palm=0x42564c
green=0x689c7c
glass=0x405963
widths=[111,111,94,119,178,200,253,166,55,106,115,97,123,116]
catalog=[]
blob=bytearray()
names=['Probe','Field reader','UV lantern','Band receiver','Video camera','Laser grid','Slate','Seal','Wormwood','Salt','Mug','Flask','Tin','Vacuum bottle',
       'Rain hood','Glove - receiver','Glove - torch','Glove - palm up','Glove - optics','Glove - reach']
def put(b,c,material=0,glow=0,part=0,smooth=False):
    b.normal_update()
    bmesh.ops.triangulate(b,faces=list(b.faces))
    b.normal_update()
    dest=segments[part]
    points,idx=dest
    for f in b.faces:
        for v in f.verts:
            n=v.normal if smooth else f.normal
            key=struct.pack('<3h3bBBBBB',*(round(u*100) for u in v.co),*(round(u*127) for u in n),
                c>>16,(c>>8)&255,c&255,material,round(glow*100))
            idx.append(points.setdefault(key,len(points)))
    b.free()

def box(x,y,z,w,h,d,c,m=0,r=0,rot=None,part=0,glow=0):
    b=bmesh.new()
    bmesh.ops.create_cube(b,size=1)
    bmesh.ops.scale(b,vec=(w,h,d),verts=list(b.verts))
    if r>0 and (not low or r>=3):
        bmesh.ops.bevel(b,geom=list(b.edges),offset=min(r,.47*min(w,h,d)),segments=1 if low or r<2.5 else 3,affect='EDGES',profile=.5)
    if rot:bmesh.ops.rotate(b,cent=(0,0,0),matrix=Euler(rot).to_matrix(),verts=list(b.verts))
    bmesh.ops.translate(b,vec=(x,y,z),verts=list(b.verts))
    put(b,c,m,glow,part)

def rod(a,b,r,c,m=0,part=0,glow=0,n=12,tip=None):
    v=Vector(b)-Vector(a)
    mesh=bmesh.new()
    rot=Vector((0,0,1)).rotation_difference(v).to_matrix().to_4x4()
    rot.translation=Vector(a)+v*.5
    bmesh.ops.create_cone(mesh,cap_ends=True,cap_tris=False,segments=max(5,n//2) if low else n,
        radius1=r,radius2=tip or r,depth=v.length,matrix=rot)
    put(mesh,c,m,glow,part)
def cyl(x,y,z,r,h,c,m=0,part=0,glow=0,n=24,tip=None):
    rod((x,y-h/2,z),(x,y+h/2,z),r,c,m,part,glow,n,tip)
def dial(x,y,z,r,d,c,m=11,part=0,glow=0,n=18):
    rod((x,y,z-d/2),(x,y,z+d/2),r,c,m,part,glow,n)
def turned(x,y,z,points,c,m=0,part=0,n=32):
    mesh=bmesh.new()
    steps=12 if low else n
    rings=[]
    for r,dy in points:
        rings.append([mesh.verts.new((x+r*cos(i*tau/steps),y+dy,z+r*sin(i*tau/steps))) for i in range(steps)])
    for a,b in zip(rings,rings[1:]):
        for j in range(steps):
            k=(j+1)%steps
            mesh.faces.new([a[j],b[j],b[k],a[k]])
    put(mesh,c,m,0,part)
def ring(x,y,z,r,w,h,c,m=11,part=0):
    turned(x,y,z,[(r-w,-h*.5),(r-.7,-h*.5),(r,-h*.32),(r,h*.32),(r-.7,h*.5),(r-w,h*.5),(r-w,-h*.5)],c,m,part)
def screw(x,y,z):
    dial(x,y,z,2.8,1.8,nickel,11,n=10)
    box(x,y,z+1.05,4.2,.75,.46,black,rot=(0,0,.84))
def bolts(w,h,y,z):
    if not low:
        for sx in [-1,1]:
            for sy in [-1,1]:screw(sx*(w/2-9),y+sy*(h/2-9),z)
def ribbed(x,y,z,r,h,c,n=22,part=0):
    cyl(x,y,z,r,h,c,11,part)
    if low:return
    for j in range(n):
        a=tau*j/n
        box(x+r*sin(a),y,z+r*cos(a),1.5,h*.9,1.6,c,11,rot=(0,a,0),part=part)
def loop(points,r,c,m=0):
    for a,b in zip(points,points[1:]):rod(a,b,r,c,m,n=6 if low else 9)
def case(i):
    w=widths[i];camera=i==4
    h=114 if camera else (199 if i==1 else 194)
    y=6 if camera else 17
    palette=[0xbd8845,0x447064,0,0x655847,0x4d5254]
    trim=palette[i]
    # Pressure-moulded gasket, removable rear cover, rubber ribs, battery door and vents.
    box(0,y,-7,w+9,h+8,55,trim,11,10)
    box(0,y,-10,w+10,h+9,8,black,11,4)
    box(0,y,10,w,h,53,graphite,11,8)
    box(0,y,-36,w-9,h-10,8,rubber,11,3)
    box(0,y-24,-41,w-23,h*.4,4,0x484a44,11,2)
    if not camera:
        for j in range(7):
            box(0,58+j*5,-40.5,45+12*sin(j*.6),2,2,black,11,1)
        for sx in (-1,1):dial(sx*(w*.5-12),101,-41,3,2,nickel)
        box(0,-30,-44,w*.36,5,2,black,11)
        if i==3:
            box(0,41,-46,31,49,7,graphite,0,3)
            box(0,68,-46,32,8,9,rubber,11,2)
    bolts(w,h,y,37)
    border=144 if camera else w*.804
    hh=74 if camera else 62
    cy=4 if camera else 38
    box(0,cy,39,border+10,hh+11,11,black,0,4)
    box(0,cy,43,border+4,hh+4,5,0x82907d,0,2)
    for s in (-1,1):
        for k in range(3 if low else 9):
            dy=y-42+k*(12 if low else 5.5)
            box(s*(w/2+3),dy,-1,8,3,39,rubber,0,1.45)
    if not camera:
        for k in range(-1,2):
            dial(k*27,-15,38,10,4,black)
            dial(k*27,-15,42,8,6,red if k<0 else nickel,11,1 if k<0 else 0)
            box(k*27,-15,45.3,8,1.15,.8,paper,part=1 if k<0 else 0)
            if k==1:box(k*27,-15,45.3,1.15,8,.8,paper)
        box(0,-47,37,76,30,2,black,0,1)
        for k in range(6):box(0,-59+k*4.6,39,71-abs(k-3)*3,2.3,3,graphite,11)
        box(0,77,37,72,1.8,1.8,trim,11)
        if not low:
            for j in range(12):
                box(-31+j*5.6,-1,37,1,2 if j%3 else 4,1,nickel)
            for s in (-1,1):box(s*(w/2-5),y-31,-41,5,91,3,trim)
    if i==0:
        cyl(0,123,-1,29,19,black,11,tip=24)
        ribbed(0,128,-1,24,11,0x52584f,20)
        cyl(0,149,-1,13,37,nickel,11)
        for j in range(5):ring(0,157+j*6,-1,17,5,3.4,rubber)
        cyl(0,189,-1,11.2,12,0xbbbaa1,11,tip=10)
        cyl(0,195,-1,7.8,2,0x282721)
        box(-w*.5-4,53,2,9,27,21,trim,11,3)
    elif i==1:
        box(0,95,37,96,20,9,black,11,4)
        for k in range(5):
            box((k-2)*17,95,42,14,13,3,0x707267,11,1)
        for k in [-1,1]:
            cyl(k*31,128,0,12,18,nickel,11,tip=10)
            cyl(k*31,139,0,8,7,black,11)
            rod((k*31,142,0),(k*31,154,0),3.5,brass,11)
        rod((-31,154,0),(31,154,0),4.2,brass,11)
        for s in (-1,1):box(s*49,90,4,15,71,62,rubber,0,4)
    elif i==3:
        cyl(-35,177,-7,5,151,black,11,tip=3.5)
        cyl(-35,135,-7,9,46,rubber,11,tip=6)
        cyl(-35,263,-7,3.1,44,0x8b8f84,11)
        cyl(-35,287,-7,5,8,black)
        ribbed(29,127,1,16,23,black,26)
        box(29,139,10,2,2,11,paper)
        for k in range(5):box(7,94-4*k,37,54,2,2,0x656052,11)
        for k in (-1,1):cyl(k*12,117,-14,6,8,brass,11)
    elif camera:
        # Offset optical block, stepped lens rings and a mechanical record switch.
        box(-26,3,-69,113,102,85,0x373c3a,11,9)
        for k,(r,d,col) in enumerate([(50,24,black),(48,8,0x6f706c),(46,17,rubber),(49,7,red),(51,9,0x3b4542),(44,2,0x1d3b43)]):
            depth=[-111,-127,-139,-151,-159,-164][k]
            dial(-26,4,depth,r,d,col,11,n=30)
        for r,z,c in [(43,-166,black),(38,-168,0x263f3a),(29,-169,0x1b2c32),(17,-170,0x131b22),(8,-171,0x314849)]:
            dial(-26,4,z,r,3,c,11,n=28)
        dial(-40,15,-171,6,1,0x7c9f98,11,n=9)
        dial(-36,22,-171,3,1,0xb8c4a9,11,n=8)
        if not low:
            for j in range(32):
                a=j*tau/32
                box(-26+47*cos(a),4+47*sin(a),-139,3,2,15,0x444641,11,rot=(0,0,a))
        box(53,0,-53,53,115,63,rubber,0,10)
        box(-22,68,-28,85,19,72,graphite,11,5)
        box(-22,68,-65,74,14,3,0xacc3bb,0,2)
        ribbed(-65,70,8,14,18,graphite,18)
        cyl(63,66,4,14,12,black,11)
        cyl(63,74,4,10,6,red,11,1)
        dial(82,26,38,3.5,3,red,0,0,.26)

def gear(i):
    if i in (0,1,3,4):return case(i)
    if i==2:
        turned(0,0,0,[(1,-97),(28,-97),(32,-92),(33,-72),(30,-67),(30,56),(34,61),(37,80),(49,98),(49,120),(46,124),(42,123),(41,101),(1,101)],0x424448,11)
        for y in (-84,-78,57,67,75,109,115):ring(0,y,0,34 if y<0 else 38 if y<80 else 51,5,3,rubber)
        ribbed(0,-7,0,31,101,rubber,26)
        cyl(0,108,0,41,5,0x9771bf,11,1,1.14)
        ring(0,116,0,41,4,4,0x886ca8)
        dial(0,41,33,12,9,black);dial(0,41,39,9,6,0x81748c,11,1)
        loop([(0,-93,-17),(0,-114,-34),(9,-153,-27),(27,-169,-4),(40,-131,1),(13,-96,-18)],2.1,black,6)
    if i==5:
        box(0,44,0,224,75,172,0x475945,11,11)
        box(0,61,0,230,18,175,black,11,6)
        box(0,87,0,211,22,158,0x6f7a65,11,8)
        for s in [-1,1]:
            for a in [-1,1]:
                cyl(s*89,9,a*61,13,16,rubber)
                cyl(s*87,99,a*57,4,3,nickel,11)
            for j in range(7):box(s*72,99,-36+j*9,27,2,4,black,0,1)
        cyl(0,108,0,53,25,graphite,11)
        cyl(0,125,0,46,21,black,11,1)
        for k in range(0,12,2 if low else 1):
            a=k*tau/12
            cyl(35*sin(a),138,35*cos(a),5,7,0x73ce91,11,1,.59,9)
        cyl(0,142,0,26,16,0x3c6557,11,1,.28)
        ring(0,147,0,29,4,9,brass,11,1)
        for k in range(4):dial(36+k*15,41,86,3.1,4,green,0,0,.42)
    if i==6:
        for s in (-1,1):
            part=1 if s>0 else 0
            box(s*114,15,0,229,26,314,0x603822,1,5,part=part)
            box(s*114,37,0,213,23,294,0xe1caa2,4,3,part=part)
            for k in range(2 if low else 7):
                box(s*114,33+2.5*k,0,215,1.05,296,0xbbac8d,4,part=part)
            box(s*114,50,0,214,3,293,0xebdfbd,4,1,part=part)
            for k in range(8 if low else 19):
                box(s*112,51.8,-110+k*(30 if low else 12),174,.54,.96,0x8a938d,part=part)
            box(s*35,51.8,0,1.4,.5,270,0x995444,part=part)
        for k in range(8):
            rod((-13,55,-119+k*34),(13,55,-119+k*34),4.5,bronze,11,n=7)
        loop([(-192,60,97),(-161,60,-82)],5.5,black,11)
        rod((-192,60,97),(-195,60,112),4.9,brass,11,tip=.8)
        box(-210,49,-110,42,5,53,0x9a5540,6,2)
    if i==7:
        ring(0,16,0,105,11,18,bronze)
        ring(0,26,0,100,3,3,brass)
        ring(0,19,0,79,4,11,brass)
        for j in range(7):
            a=j*tau/7
            b=a+tau*3/7
            rod((91*sin(a),24,91*cos(a)),(91*sin(b),24,91*cos(b)),4.6,brass,11)
            cyl(98*sin(a),29,98*cos(a),6,8,nickel,11,n=10)
        if not low:
            for j in range(49):
                a=j*tau/49
                box(91*cos(a),27,91*sin(a),7,1.8,1.9,0x544024,11,rot=(0,-a,0))
        cyl(0,28,0,30,13,brass,11,1)
        cyl(0,39,0,22,15,0xbd4730,11,1,.28,tip=9)
        loop([(0,16,98),(0,12,126),(-27,2,134),(-31,7,168)],3.5,0x784b2c,6)
    if i==8:
        for j in range(8 if low else 17):
            a=j*2.39996;r=13+19*rng.random()
            x,z=r*cos(a),r*sin(a)
            end=120+52*rng.random()
            rod((x*.56,-117,z*.56),(x,end,z),3.5,[0xb59c6f,0x887450,0x6e7252][j%3],1,n=6,tip=1.6)
            for n in range(2 if low else 5):
                y=end-16-n*14
                phi=a+1.12*n
                rod((x*.88,y,z*.88),(x+16*cos(phi),y+32,z+16*sin(phi)),5,[0x727f50,0x8d8e63,0x5e693f,0x988753][(j+n)%4],6,n=5,tip=.62)
            if j%3==0:cyl(x,end+3,z,2.1,9,0x9d4d2f,0,1,.52,6)
        for k in range(8):
            ring(0,-50+k*8,0,27+2*sin(k),7,7,0x91533a,6)
        loop([(22,0,11),(25,-34,10),(37,-52,-12),(43,-93,-26)],2.6,0x7b4434,6)
    if i==9:
        turned(0,0,0,[(1,-78),(48,-78),(51,-74),(52,75),(49,88),(41,90),(41,108),(1,108)],0xe2d8bf,4)
        cyl(0,18,0,52.5,101,0x526760,4)
        for y in (-30,65):ring(0,y,0,53.3,2,4,paper,4)
        ribbed(0,106,0,49,23,red,31,1)
        cyl(0,118,0,43,4,0xd98354,11,1)
        for k in range(9):
            a=k*tau/9
            cyl(21*cos(a),120.5,21*sin(a),2.9,2,black,0,1,n=8)
        box(0,21,53,65,62,2,0xefe2be,4,1)
        box(0,-53,52,39,9,2,0x837b65,4)

def civilian(i):
    if i==10:
        turned(0,0,0,[(1,-65),(47,-65),(55,-58),(57,60),(59,63),(57,66),(54,66),(52,60),(50,-53),(47,-58),(1,-58)],0xe0d8c3,4,n=40)
        ring(0,63,0,59,6,6,0x30474d)
        for y in (-34,-26):ring(0,y,0,56.88,1.8,3,0x435b5d)
        loop([(49+45*sin(k*pi/18),1+42*cos(k*pi/18),0) for k in range(19)],7.5,0xbfb6a1,4)
        cyl(0,-58,0,49,3,0xb6a687,4)
        if not low:
            for k in range(18):
                a=rng.random()*tau
                box(58*sin(a),63.3,58*cos(a),1+rng.random()*4,3,2,0x76543a,11,rot=(0,a,.17))
    if i==11:
        turned(0,0,0,[(1,-112),(38,-112),(47,-106),(48,25),(47,41),(41,49),(23,61),(20,70),(20,90),(24,94),(1,94)],0x744426,11,n=32)
        ring(0,-100,0,49,5,9,0x452d20)
        cyl(0,-29,0,48.5,86,0xd0bd8e,4)
        ring(0,-61,0,49,2,3,0x744532,4)
        ring(0,4,0,49,2,3,0x744532,4)
        ribbed(0,98,0,26,28,0x8e682d,24,1)
        ring(0,79,0,23,4,6,0xb4884d)
        cyl(0,112,0,23,3,brass,11,1)
        if not low:rod((-34,-94,34),(-34,27,34),1.4,0xae7548,11)
    if i==12:
        cyl(0,-2,0,62,134,0x374d44,11,n=32)
        for y in (-70,56):ring(0,y,0,65,5,7,brass)
        for y in (-43,-37,24,31):ring(0,y,0,62.7,1,2,0xd6b16e)
        cyl(0,-6,0,62.3,54,0xa57441,4)
        cyl(0,65,0,66,17,0xb89857,11,1,n=32)
        ring(0,74,0,58,6,4,0x916533,11,1)
        cyl(0,74,0,50,3,0x364b3f,11,1)
        if not low:
            for i in range(15):
                a=i*tau/15
                box(62*sin(a),43,62*cos(a),9,11,1.5,brass,11,rot=(0,a,.58))
    if i==13:
        cyl(0,-29,0,58,232,0x5b4131,11,n=32)
        ring(0,-132,0,63,8,34,nickel)
        ring(0,71,0,61,7,25,nickel)
        for k in range(7):ring(0,-90+k*20,0,59,2.5,3,brass)
        ribbed(0,89,0,52,28,rubber,20)
        cyl(0,121,0,61,58,nickel,11,1,tip=58)
        ring(0,148,0,59,8,6,graphite,11,1)
        for y in (-65,54):box(69,y,0,42,15,29,brass,11,4)
        box(93,-7,0,22,132,29,black,0,7)
        for k in range(11):box(103,-55+10*k,0,3,5,24,0x42423e,0,1)

# Wearables use cross-sections instead of stacked blocks. All coordinates in mm refer
# to the wrist or neck socket. Printed marking, LCD, light and ribbon are dynamic in-game.
def loft(rows,c,m=6,n=22,part=0,wrinkle=0):
    b=bmesh.new()
    count=max(7,n//2) if low else n
    rings=[]
    for k,(x,y,z,w,d) in enumerate(rows):
        def vertex(j):
            a=tau*j/count
            f=wrinkle*(.61*cos(7*a+k*.54)+.33*sin(11*a-k*1.1)+.29*sin(3*a+k))
            return b.verts.new((x+sin(a)*(w+f),y,z+cos(a)*(d+f)))
        rings.append([vertex(j) for j in range(count)])
    for u,v in zip(rings,rings[1:]):
        for j in range(count):
            k=(j+1)%count
            b.faces.new([u[j],u[k],v[k],v[j]])
    b.faces.new(rings[-1]);b.faces.new(list(reversed(rings[0])))
    bmesh.ops.recalc_face_normals(b,faces=list(b.faces))
    put(b,c,m,part=part,smooth=True)
def hose(points,c,m=6,n=14,part=0):
    b=bmesh.new();count=max(5,n//2) if low else n
    knots=[Vector(p[:3]) for p in points]
    rings=[];left=Vector((1,0,0))
    for k,p in enumerate(knots):
        t=(knots[min(k+1,len(knots)-1)]-knots[max(k-1,0)]).normalized()
        if abs(left.dot(t))>.97:left=Vector((0,1,0))
        up=t.cross(left).normalized()
        left=up.cross(t).normalized()
        r=points[k][3]
        rings.append([b.verts.new(p+r*(cos(j*tau/count)*left+sin(j*tau/count)*up)) for j in range(count)])
    for u,v in zip(rings,rings[1:]):
        for j in range(count):
            k=(j+1)%count
            b.faces.new([u[j],u[k],v[k],v[j]])
    b.faces.new(rings[-1]);b.faces.new(list(reversed(rings[0])))
    bmesh.ops.recalc_face_normals(b,faces=list(b.faces))
    put(b,c,m,part=part,smooth=True)
def hood():
    cloth=0x545850
    loft([(0,-132,-9,94,92),(0,-110,-7,103,101),(0,-91,-6,111,103),
          (0,-62,1,107,102),(0,-27,7,102,104),(0,5,5,108,107),
          (0,46,-3,113,111),(0,80,-13,107,109),(0,109,-16,91,98),
          (0,132,-19,65,76),(0,142,-20,40,46),(0,146,-21,6,9)],cloth,n=34,wrinkle=4)
    # Wool roll and taped seam wrap the waterproof canvas. No bare face is exposed.
    loft([(0,35,4,113,110),(0,43,5,121,113),(0,61,4,116,113),
          (0,75,1,113,110),(0,81,0,108,104)],0x343a34,6,32,wrinkle=1.8)
    loft([(0,-132,12,105,96),(0,-115,16,124,98),(0,-106,22,124,104),
          (0,-92,31,101,88),(0,-87,31,94,86)],0x484d40,6,28,wrinkle=6)
    loft([(0,-99,82,37,29),(0,-84,86,57,48),(0,-67,85,71,60),
          (0,-49,84,75,64),(0,-21,92,58,43),(0,2,95,24,30),(0,9,95,12,24)],0x383c39,11,28)
    for s in (-1,1):
        # Clipped amber safety goggles, straps and twin filters with machined bezels.
        box(s*46,9,104,89,59,34,black,11,13,rot=(0,.14*s,.055*s))
        box(s*46,9,116,78,48,19,0x756b59,11,9,rot=(0,.14*s,.055*s))
        box(s*46,9,121,73,43,17,0x273a3c,11,8,rot=(0,.14*s,.055*s))
        box(s*47,22,130,48,1.8,1.9,0x8c998c,11,rot=(0,.14*s,.061*s))
        box(s*24,17,133,13,1.2,1.4,0x697e7a,11,rot=(0,.14*s,.063*s))
        loop([(s*82,6,94),(s*106,11,44),(s*110,7,10)],10,black,6)
        rod((s*103,6,33),(s*119,6,33),25,0x333935,11,n=20)
        rod((s*119,6,33),(s*126,6,33),18,0x665848,11,n=18)
        loop([(s*115,54,-8),(s*95,102,-12),(s*59,135,-11),(0,145,-11)],2.2,0x252926,6)
        loop([(s*89,-21,74),(s*110,-47,34),(s*106,-81,24),(s*75,-106,86)],4,black)
        for r,z,d,c in [(33,105,27,black),(29,121,16,0x716349),(31,134,13,graphite),
                         (27,140,8,0x655d47),(24,144,5,black)]:
            dial(s*61,-62,z,r,d,c,n=26)
        for k in range(-3,4):
            box(s*61,-62+k*5,148,39-2*k*k,2,2,0x646356,11,1)
        if not low:
            for j in range(16):
                a=j*tau/16
                box(s*61+31*cos(a),-62+31*sin(a),133,2,4,9,0x474d48,11,rot=(0,0,a))
            for k in range(13):
                x=s*(24+6*k)
                box(x,54,115-(x*x)/206,1.6,25,2,0x474942,6,rot=(0,s*k*.043,.08*s))
    box(0,14,126,24,14,11,rubber,11,4)
    dial(0,-52,142,28,21,black)
    dial(0,-52,151,25,9,0x727666)
    dial(0,-52,157,21,6,0x212929)
    for k in range(-3,4):box(0,-52+5*k,161,36-1.6*k*k,2.4,3,graphite,11)
    for k in range(3):box(0,-20-4*k,138+1.8*k,22+k*8,2,3,0x5e665b,11)
    box(0,59,117,71,49,24,black,11,7)
    for r,z,d,c in [(26,127,24,rubber),(24,141,10,bronze),(22,150,11,black),(19,154,6,0x979282),(16,156,5,0x4a514a)]:
        dial(0,59,z,r,d,c,n=26)
    if not low:
        for j in range(22):
            a=j*tau/22
            box(22*cos(a),59+22*sin(a),148,2.1,1.8,10,0x484d45,11,rot=(0,0,a))
def glove(i):
    # Five poses: electronic grip, cylindrical, palm-up support, lens grip and released hand.
    reach=i==19
    flat=i==17
    slim=i==16
    wide=i==18
    shell=0x5f6052;seam=0x292f2d
    radius=31 if slim else 76 if wide else 52
    rest=27 if wide else 0
    # Segmented rain cuff, wrist band, buckle and folded canvas running off-camera.
    hose([(51,-252,273,86),(44,-212,206,81),(38,-188,166,75),(37,-178,150,79),
          (32,-157,121,73),(31,-159,112,78),(25,-136,81,63),(18,-125,62,60),
          (11,-110,35,47)],0x444d49,n=22)
    rod((24,-140,83),(18,-123,58),64,seam,6,n=26,tip=60)
    for j in range(3):rod((22,-136+j*4,77-j*6),(21,-134+j*4,74-j*6),64,0x60655a,6,n=26,tip=64)
    box(-6,-103,111,36,18,12,0x817969,11,4,rot=(.51,-.33,0))
    box(-6,-102,114,27,14,11,black,6,3,rot=(.51,-.33,0))
    hose([(17,-117,45,48),(12,-99,22,49),(16,-90,3,48),(17,-78,-9,45),
          (14,-54,-25,35),(11,-42,-38,22)],shell,n=18)
    for k in range(4):
        x=radius+6-1.7*k
        y=-23-17*k if not flat else -67-k*6
        if reach:
            pts=[(40-k*17,-77,-5,13),(39-k*18,-53,-29,12),(37-k*20,-25,-61,10),
                 (32-k*21,-17,-87+k*6,9),(27-k*21,-15,-101+k*8,6)]
        elif flat:
            pts=[(31,-82+k*3,-8-k*13,13),(42,-71+k*3,-26-k*13,11),
                 (50,-61+k*3,-51-k*14,9),(45,-49+k*3,-67-k*14,7)]
        else:
            pts=[(rest+15,-59-k*9,-33,12),(x-15,y-2,-40,12),(x,y,-28,12),
                 (x+2,y,-6,11),(x,y+1,15,10),(x-6,y+2,25,10),(x-14,y+2,30,6)]
        hose(pts,shell if k%2 else 0x51564e)
        if not flat and not reach:
            rod((x+1,y,-3),(x+1,y,1),11.9,0x383f39,6,n=10)
            if not low:
                for off in [0,4]:
                    loop([(x+7,y-6,15+off),(x+9,y,15+off),(x+7,y+6,15+off)],.8,0xada27f)
    tx= -44 if reach else -22 if slim else -31
    ty=-22 if reach else -45 if flat else -31
    hose([(13,-91,32,29),(-9,-81,40,21),(tx,-65,44,18),(tx-7,ty-7,46,15),(tx-4,ty,45,12),(tx+1,ty+4,42,7)],shell,n=18,part=1)
    rod((tx-6,ty-15,58),(tx-1,ty-4,58),3.3,0x807958,6,1,n=8)
    if not low:
        for k in range(9):
            rod((tx-3+k*1.7,-72-k*1.1,57),(tx+k*1.7,-68-k*1.1,58),.9,0xaea289 if k%2 else seam,6,1,n=5)

def collection(model,part,pts,idx):
    rows=[struct.unpack('<3h3bBBBBB',v) for v in pts]
    geo=bpy.data.meshes.new(names[model])
    geo.from_pydata([(r[0]/1e5,-r[2]/1e5,r[1]/1e5) for r in rows],[],[idx[k:k+3] for k in range(0,len(idx),3)])
    geo.update()
    obj=bpy.data.objects.new(names[model]+(' • action' if part else ' • body'),geo)
    bpy.context.collection.objects.link(obj)
    obj.location=((model%5)*.62,(model//5)*.65,0)
    colors={}
    for f in geo.polygons:
        rgb=rows[f.vertices[0]][6:9]
        if rgb not in colors:
            colors[rgb]=len(colors)
            mat=bpy.data.materials.new('Pigment %02x%02x%02x'%rgb)
            mat.diffuse_color=tuple((k/255.)**2.2 for k in rgb)+(1,)
            geo.materials.append(mat)
        f.material_index=colors[rgb]
for low in [False,True]:
    for i in range(len(names)):
        segments=[({},[]),({},[])]
        rng=random.Random(1347+i)
        if i<10:gear(i)
        elif i<14:civilian(i)
        elif i==14:hood()
        else:glove(i)
        stats=[]
        for part,(points,indices) in enumerate(segments):
            if not points:continue
            assert len(points)<65535
            if not low and '--blend' in sys.argv:collection(i,part,points,indices)
            catalog.append([i,int(low),part,len(blob),len(points),len(indices)])
            blob.extend(b''.join(points))
            blob.extend(struct.pack('<%dH'%len(indices),*indices))
            stats.append(len(indices)//3)
        print(names[i],'low' if low else 'close',sum(stats))
head=json.dumps(catalog,separators=(',',':')).encode('ascii')
out.write_bytes(b'PFK1'+struct.pack('<I',len(head))+head+blob)
print('Export:',out.name,out.stat().st_size)
if '--blend' in sys.argv:
    dest=Path(sys.argv[sys.argv.index('--blend')+1]).resolve()
    assert not dest.exists()
    bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True)
