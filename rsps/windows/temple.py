"""
The temple the prestige window shows: three steps, each higher than the one before, and the sky
behind them. Draws windows/temple.png, and temple-level.png with the steps as high as each other; windows/prestige.mjs puts it in a window. Our own drawing, made with Blender:

    python rsps/windows/temple.py        (needs the module bpy)
"""
import pathlib
import bpy,math,random
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;random.seed(4)
def mat(n,c,r=.55,e=0,metal=0,noise=0):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes["Principled BSDF"];b.inputs["Base Color"].default_value=(*c,1);b.inputs["Roughness"].default_value=r;b.inputs["Metallic"].default_value=metal
    if e:b.inputs["Emission Color"].default_value=(*c,1);b.inputs["Emission Strength"].default_value=e
    if noise:
        t=m.node_tree;no=t.nodes.new("ShaderNodeTexNoise");no.inputs["Scale"].default_value=noise;no.inputs["Detail"].default_value=8;no.inputs["Distortion"].default_value=.5;r_=t.nodes.new("ShaderNodeValToRGB");r_.color_ramp.elements[0].position=.42;r_.color_ramp.elements[0].color=(c[0]*.6,c[1]*.56,c[2]*.56,1);r_.color_ramp.elements[1].position=.56;r_.color_ramp.elements[1].color=(*c,1);t.links.new(no.outputs[0],r_.inputs[0]);t.links.new(r_.outputs[0],b.inputs["Base Color"])
    return m
stone=mat("s",(.5,.45,.42),.35,noise=1.6);gold=mat("g",(.75,.42,.08),.45,metal=1);pillar=mat("p",(.2,.15,.2),.7,noise=1.2);floor=mat("f",(.16,.12,.16),.22,noise=1.1)
def cyl(x,y,z0,z1,r,m,n=8,r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r2 if r2 else r,depth=z1-z0,location=(x,y,(z0+z1)/2),rotation=(0,0,math.pi/n));o=bpy.context.object;o.data.materials.append(m)
    b=o.modifiers.new("b","BEVEL");b.width=.025;b.segments=2;return o
def box(x,y,z,sx,sy,sz,m):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),scale=(sx,sy,sz));o=bpy.context.object;o.data.materials.append(m);b=o.modifiers.new("b","BEVEL");b.width=.02;return o
F=-1.35
def steps(tops):
    made=set(bpy.data.objects)
    for x,t in zip((-3.24,0,3.24),tops):
        cyl(x,0,F,F+.14,1.28,stone);cyl(x,0,F+.14,F+.26,1.1,stone);cyl(x,0,F+.26,t-.2,.84,stone,r2=.78);cyl(x,0,t-.2,t-.12,.9,gold);cyl(x,0,t-.12,t,1.0,stone);cyl(x,0,t,t+.02,.72,gold)
    return set(bpy.data.objects)-made
for i in range(-8,9):
    for j in range(0,11):box(i*1.1+(j%2)*.55,-6+j*1.1,F-.1+random.uniform(-.012,.012),1.07,1.07,.2,floor)
for x in(-4.9,-1.62,1.62,4.9):
    cyl(x,4,F,F+.3,.5,pillar,12);cyl(x,4,F+.3,3.2,.3,pillar,12,r2=.25);cyl(x,4,3.2,3.5,.5,pillar,8)
box(0,4,3.75,12,.9,.5,pillar)
# far islands
rock=mat("r",(.2,.13,.22),.9)
for x,z,s in((-2.35,-.9,.3),(4.3,-.5,.22),(-1.1,-.1,.16),(1.1,-1.25,.18)):
    bpy.ops.mesh.primitive_cone_add(vertices=7,radius1=.05,radius2=s*1.3,depth=s*2,location=(x,14,z));bpy.context.object.data.materials.append(rock)
    bpy.ops.mesh.primitive_cone_add(vertices=7,radius1=s*1.3,radius2=s*1.1,depth=s*.3,location=(x,14,z+s*1.1));bpy.context.object.data.materials.append(mat("gr",(.16,.2,.1),.9))
w=bpy.data.worlds.new("w");sc.world=w;w.use_nodes=True;t=w.node_tree;bg=t.nodes["Background"]
# This camera sees one colour of the world, so the sky is a sheet.
bg.inputs[0].default_value=(.22,.15,.27,1);bg.inputs[1].default_value=.35
bpy.ops.mesh.primitive_plane_add(size=1,location=(0,20,-3.2),rotation=(math.pi/2,0,0));sky=bpy.context.object;sky.scale=(14,8,1);m=bpy.data.materials.new("sky");m.use_nodes=True;t=m.node_tree;t.nodes.clear()
tc=t.nodes.new("ShaderNodeTexCoord");se=t.nodes.new("ShaderNodeSeparateXYZ");ra=t.nodes.new("ShaderNodeValToRGB");em=t.nodes.new("ShaderNodeEmission");ou=t.nodes.new("ShaderNodeOutputMaterial");no=t.nodes.new("ShaderNodeTexNoise");ma=t.nodes.new("ShaderNodeMapping");ma.inputs["Scale"].default_value=(5,22,1);no.inputs["Detail"].default_value=6;ad=t.nodes.new("ShaderNodeMath");ad.operation="MULTIPLY_ADD";ad.inputs[1].default_value=.16
t.links.new(tc.outputs["Generated"],ma.inputs[0]);t.links.new(ma.outputs[0],no.inputs["Vector"]);t.links.new(tc.outputs["Generated"],se.inputs[0]);t.links.new(no.outputs[0],ad.inputs[0]);t.links.new(se.outputs[1],ad.inputs[2]);t.links.new(ad.outputs[0],ra.inputs[0]);t.links.new(ra.outputs[0],em.inputs[0]);t.links.new(em.outputs[0],ou.inputs[0])
e=ra.color_ramp.elements;e[0].position=.36;e[0].color=(.95,.42,.13,1);e[1].position=.74;e[1].color=(.05,.025,.12,1);q=e.new(.5);q.color=(.62,.2,.22,1);q=e.new(.6);q.color=(.22,.08,.25,1)
sky.data.materials.append(m)
def light(kind,loc,rot,en,c,size=3):
    bpy.ops.object.light_add(type=kind,location=loc,rotation=rot);l=bpy.context.object.data;l.energy=en;l.color=c
    if kind=="AREA":l.size=size
    else:l.angle=.05
light("SUN",(0,0,0),(math.radians(42),math.radians(-38),0),1.7,(1,.74,.5));light("AREA",(0,9,4),(math.radians(-100),0,0),900,(1,.4,.2),8);light("AREA",(4,-6,5),(math.radians(50),0,math.radians(30)),70,(.6,.55,1),5)
bpy.ops.object.camera_add(location=(0,-20,3.15),rotation=(math.radians(81),0,0));c=bpy.context.object;c.data.type="ORTHO";c.data.ortho_scale=10.16;sc.camera=c
sc.render.engine="CYCLES";sc.cycles.samples=40;sc.cycles.use_denoising=True;sc.render.resolution_x=1016;sc.render.resolution_y=660;sc.view_settings.view_transform="AgX";sc.view_settings.look="AgX - Medium High Contrast";
for name,tops in(("temple",(-.62,-.26,.10)),("temple-level",(-.26,)*3)):
    made=steps(tops);sc.render.filepath=str(pathlib.Path(__file__).with_name(name+".png"));bpy.ops.render.render(write_still=True)
    for o in made:bpy.data.objects.remove(o)
