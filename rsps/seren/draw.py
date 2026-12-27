"""Draws Seren, the picture of the Discord bot: a goddess of dark crystal, floating. All our own work, made of flat pieces.
python3 draw.py > seren.svg   (needs numpy and scipy); seren.png is that at 1024 dots.
"""
import numpy as np, math, random, colorsys
from scipy.spatial import Delaunay
L=np.array([-.45,-.6,.66]); L/=np.linalg.norm(L)
def mix(a,b,t): return tuple(a[i]+(b[i]-a[i])*t for i in range(3))
def ramp(stops,t):
    t=max(0,min(1,t))
    for (p,a),(q,b) in zip(stops,stops[1:]):
        if t<=q: return mix(a,b,(t-p)/(q-p))
    return stops[-1][1]
hx=lambda c:'#%02x%02x%02x'%tuple(int(max(0,min(255,v))) for v in c)
rgb=lambda s:tuple(int(s[i:i+2],16) for i in(0,2,4))
SKIN=[(0,rgb('1d6f86')),(.35,rgb('4fb3c4')),(.62,rgb('a5e3e8')),(.85,rgb('e6fbfb')),(1,rgb('ffffff'))]
HAIR=[(0,rgb('2b5f8f')),(.4,rgb('7db4dc')),(.7,rgb('d3ebfa')),(1,rgb('ffffff'))]
GEM=[(0,rgb('0b4a63')),(.4,rgb('1f9fb0')),(.7,rgb('7fe6df')),(1,rgb('f2ffff'))]
VIOLET=[(0,rgb('2c1f66')),(.4,rgb('6a55c4')),(.7,rgb('b9a6f5')),(1,rgb('fbf6ff'))]
def poly(p,c,o=1,extra=''):
    q=' '.join(f'{x:.1f},{y:.1f}' for x,y in p); return f'<polygon points="{q}" fill="{c}" stroke="{c}" stroke-width=".8" stroke-linejoin="round" opacity="{o}" {extra}/>'
def shade(a,b,c,st,r,j=.05,face=False):
    n=np.cross(b-a,c-a); n=n/(np.linalg.norm(n)+1e-9); n=n if n[2]>0 else -n
    if face:
        m=(a+b+c)/3; e=np.array([m[0]/165,(m[1]+20)/260,0]); e[2]=math.sqrt(max(.08,1-e[0]**2-e[1]**2)); n=.42*n+.58*e/np.linalg.norm(e); n/=np.linalg.norm(n)
    return hx(ramp(st,.5*max(0,n@L)+.5*max(0,n@L)**2+.08+r.uniform(-j,j)))
def mesh(half,st,r,keep=lambda c:True,j=.04,face=False):
    P=[]
    for x,y,z in half:
        P.append((x,y,z)); 
        if x>0: P.append((-x,y,z))
    P=np.array(P,float); o=[]
    for t in Delaunay(P[:,:2]).simplices:
        a,b,c=P[t]; m=(a+b+c)/3
        if keep(m): o.append(poly([a[:2],b[:2],c[:2]],shade(a,b,c,st,r,j,face)))
    return ''.join(o)
def shard(x,y,ang,ln,w,st,r,o=1):
    d=np.array([math.sin(ang),-math.cos(ang)]); s=np.array([d[1],-d[0]]); p=np.array([x,y],float)
    tip=p+d*ln; sh=p+d*ln*.72; k=r.uniform(-.15,.25)
    A,B,M=sh-s*w,sh+s*w,sh+s*w*k; a,b,m=p-s*w*.55,p+s*w*.55,p+s*w*k*.6
    base=.5+.28*(-s@np.array([-.6,-.6]))
    f=lambda v:hx(ramp(st,v+r.uniform(-.05,.05)))
    return ''.join([poly([a,A,M,m],f(base+.12),o),poly([m,M,B,b],f(base-.2),o),poly([A,tip,M],f(base+.36),o),poly([M,tip,B],f(base+.02),o)])
def lock(pts,w,st,r,o=1):
    # a strand along a curve, folded down its middle
    P=[np.array(p,float) for p in pts]; B=[]
    for i in range(15):
        t=i/14; q=(1-t)**3*P[0]+3*(1-t)**2*t*P[1]+3*(1-t)*t*t*P[2]+t**3*P[3]; B.append(q)
    s=''
    B=B[::2]
    n=len(B)
    W=[w*math.sin(math.pi*(.16+.84*i/(n-1)))**.8 if i<n-1 else 0 for i in range(n)]
    side=[]
    for i in range(n):
        d=B[min(i+1,n-1)]-B[max(i-1,0)]; d/=np.linalg.norm(d); side.append(np.array([-d[1],d[0]]))
    for i in range(n-1):
        for e in (-1,1):
            q=side[i]*e; v=.5+.38*(q@np.array([-.55,-.6]))+r.uniform(-.09,.09)
            s+=poly([B[i],B[i]+side[i]*e*W[i],B[i+1]+side[i+1]*e*W[i+1],B[i+1]],hx(ramp(st,v)),o)
    return s
FACE=[(0,-215,20),(88,-196,2),(140,-120,-40),(150,-40,-50),(142,30,-52),(112,112,-50),(48,182,-8),(0,196,8),
 (0,-140,56),(60,-135,42),(0,-62,62),(26,-58,60),(72,-78,50),(122,-62,6),(30,-30,34),(72,-26,30),(112,-34,-2),
 (0,-28,72),(15,20,60),(0,42,98),(0,56,72),(24,48,50),(76,24,46),(112,10,14),(44,96,42),(0,78,70),(0,122,60),(26,120,52),(80,84,16),(0,146,46),(30,152,34)]
NECK=[(0,170,-10),(56,130,-60),(52,240,-50),(0,262,0),(70,296,-40),(0,330,6),(140,352,-50),(225,400,-90),(300,520,-120),(0,400,10),(90,410,20),(180,440,-10),(0,560,20),(120,560,10),(230,560,-40)]
def eye(e,closed,glow):
    if closed:
        return f'<path d="M{e*28},-30 Q{e*70},-8 {e*114},-38" fill="none" stroke="#0d4f69" stroke-width="7" stroke-linecap="round"/>'+''.join(f'<path d="M{e*x},{y} l{e*8},{12}" stroke="#0d4f69" stroke-width="4" stroke-linecap="round"/>' for x,y in((62,-19),(82,-20),(101,-29)))
    return f'''<path d="M{e*26},-26 Q{e*62},-62 {e*116},-44 Q{e*76},-8 {e*26},-26Z" fill="#073a4e"/><path d="M{e*34},-28 Q{e*64},-54 {e*106},-42 Q{e*74},-14 {e*34},-28Z" fill="{glow}" filter="url(#g1)"/><path d="M{e*34},-28 Q{e*64},-54 {e*106},-42 Q{e*74},-14 {e*34},-28Z" fill="{glow}"/><ellipse cx="{e*70}" cy="-35" rx="9" ry="13" fill="#fff"/>
<path d="M{e*22},-24 Q{e*62},-66 {e*122},-48" fill="none" stroke="#0b4459" stroke-width="7" stroke-linecap="round"/>'''
def head(r,closed,glow,gem):
    s=mesh(NECK,SKIN,r,j=.05)
    s+='<path d="M-60,150 L-58,215 L0,262 L58,215 L60,150Z" fill="#0c4f6b" opacity=".38"/>'
    s+=mesh(FACE,SKIN,r,j=.02,face=True)
    s+=eye(1,closed,glow)+eye(-1,closed,glow)
    s+=''.join(f'<path d="M{e*24},-72 Q{e*70},-100 {e*126},-74 Q{e*72},-88 {e*24},-72Z" fill="#dff6fb" stroke="#4aa5ba" stroke-width="2"/>' for e in(1,-1))
    s+='<path d="M-40,97 Q-14,80 0,87 Q14,80 40,97 Q0,102 -40,97Z" fill="#2e8ea6"/><path d="M-40,97 Q0,102 40,97 Q18,122 0,122 Q-18,122 -40,97Z" fill="#5cc3cf"/><path d="M-14,108 L14,108 L0,114Z" fill="#d9fbfa"/>'
    s+=f'<polygon points="0,-178 18,-140 0,-98 -18,-140" fill="{gem}" filter="url(#g1)"/><polygon points="0,-178 18,-140 0,-140" fill="#ffffff"/><polygon points="0,-178 -18,-140 0,-140" fill="#c9fbff"/><polygon points="0,-98 18,-140 0,-140" fill="{gem}"/><polygon points="0,-98 -18,-140 0,-140" fill="#e6ffff"/>'
    return s
def hair(r,st,back):
    s=''
    if back:
        for e in(1,-1):
            for i in range(9): s+=lock([(e*(30+i*9),-215+i*8),(e*(165+i*9),-225+i*18),(e*(165+i*13),110),(e*(130+i*22),400+((i*53)%110))],34,st,r)
    else:
        for e in(1,-1):
            for i in range(6): s+=lock([(e*2,-238+i*5),(e*(105+i*8),-250+i*6),(e*(180+i*5),-60+i*10),(e*(158+i*13),200+i*46)],21-i,st,r)
            s+=lock([(e*4,-226),(e*70,-214),(e*150,-150),(e*158,40)],17,st,r)
    return s
def page(bg,body,size=1024,vb="-420 -470 840 840"):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="{vb}"><defs><filter id="g1" x="-2" y="-2" width="5" height="5"><feGaussianBlur stdDeviation="13"/></filter><filter id="g2" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="34"/></filter>
<radialGradient id="bg" cx=".5" cy=".42" r=".72">{bg}</radialGradient></defs><rect x="-600" y="-600" width="1200" height="1200" fill="url(#bg)"/>{body}</svg>'''
st=lambda *a:''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o,c in a)
def halo(r,n,cy,a,b,w,pal,spread=math.pi*2,start=0,x0=70):
    s=[]
    for i in range(n):
        t=start+spread*(i+.5)/n-spread/2; ln=a+(b-a)*(.5+.5*math.cos(i*2.4))
        s.append((ln,shard(x0*math.sin(t),cy-x0*math.cos(t),t+r.uniform(-.04,.04),ln,w*r.uniform(.8,1.2),pal,r)))
    return ''.join(x for _,x in sorted(s,key=lambda v:-v[0]))
def dust(r,n,c='#dffcff'):
    return ''.join(f'<polygon points="0,-{q} {q*.5},0 0,{q} -{q*.5},0" transform="translate({r.uniform(-410,410):.0f},{r.uniform(-460,360):.0f}) rotate({r.uniform(-30,30):.0f})" fill="{c}" opacity="{r.uniform(.25,.9):.2f}"/>' for q in [r.uniform(3,10) for _ in range(n)])
DARK=[(0,rgb('031521')),(.45,rgb('0a3347')),(.72,rgb('1f7489')),(.9,rgb('7fd8df')),(1,rgb('d8fdff'))]
MID=[(0,rgb('07283a')),(.45,rgb('145a70')),(.75,rgb('37a9b6')),(1,rgb('d8fdff'))]
SKIN=DARK
def limb(pts,ws,st,r):
    P=[np.array(p,float) for p in pts]; n=len(P); S=[]; s=''
    for i in range(n):
        d=P[min(i+1,n-1)]-P[max(i-1,0)]; d/=np.linalg.norm(d); S.append(np.array([-d[1],d[0]]))
    for i in range(n-1):
        for e in(-1,1):
            q=S[i]*e; a,b=P[i],P[i+1]; A,B=a+S[i]*e*ws[i],b+S[i+1]*e*ws[i+1]; v=.5+.42*(q@np.array([-.6,-.62]))
            s+=poly([a,A,B],hx(ramp(st,v+r.uniform(-.06,.06))))+poly([a,B,b],hx(ramp(st,v+r.uniform(-.1,.04))))
    return s
def hand(x,y,e,r):
    # open, the palm up and the fingers spread
    s=''; at=lambda a,b:(x+e*a,y+b)
    for a,l,b in ((-.62,30,-5),(-.36,36,-2),(-.1,37,1),(.2,31,4)):
        d=(math.cos(a),math.sin(a)); s+=lock([at(13,b),at(13+d[0]*l*.35,b+d[1]*l*.35),at(13+d[0]*l*.7,b+d[1]*l*.75),at(13+d[0]*l,b+d[1]*l-3)],3.6,DARK,r)
    s+=lock([at(4,-3),at(9,-12),at(13,-20),at(20,-29)],3.8,DARK,r)
    q=[at(-3,-5),at(8,-9),at(20,-8),at(22,2),at(16,9),at(2,6)]; m=at(10,-1)
    return s+''.join(poly([q[n],q[(n+1)%6],m],hx(ramp(MID,.35+.1*((n*2)%5)))) for n in range(6))
TORSO=[(0,-232,0),(20,-232,-14),(19,-196,-10),(0,-190,6),(44,-178,-16),(78,-166,-40),(90,-146,-58),(0,-146,22),(36,-150,14),(72,-128,-22),(50,-112,34),(18,-112,26),(0,-100,16),(66,-88,-26),(42,-66,20),(0,-56,20),(48,-42,-22),(24,-26,16),(0,-14,18),(41,0,-24),(44,22,-22),(24,16,16),(0,30,22),(58,58,-26),(30,54,18),(70,100,-30),(0,110,20),(36,104,14)]
EDGE=[(-232,20),(-196,19),(-178,46),(-146,92),(-128,74),(-88,67),(-42,49),(0,42),(22,45),(58,59),(100,72)]
# Tall: the body is pulled long and slim.
SLIM, LONG, SHOULDERS, TOP = .7, .77, -178, -262
tall=lambda x,y:(x*SLIM,TOP+(y-SHOULDERS)*LONG)
TORSO=[(*tall(x,y),z*SLIM) for x,y,z in TORSO]; EDGE=[(tall(0,y)[1],w*SLIM) for y,w in EDGE]
def body(r):
    return mesh(TORSO,DARK,r,lambda m:abs(m[0])<np.interp(m[1],[a for a,_ in EDGE],[b for _,b in EDGE]),j=.05)
def leg(e,r):
    P=[(e*25,-62),(e*25,-20),(e*22,40),(e*16,100),(e*13,135),(e*14,180),(e*10,235),(e*7,285),(e*7,312),(e*6,340),(e*3,384)]
    return limb(P,[24,27,24,18,14,15.5,11,6.5,8,8,1],DARK,r)+''.join(lock([(e*(25+o),a),(e*(25+o+w),a+l*.3),(e*(20+o+w),a+l*.6),(e*(17+o*.6),a+l)],k,GEM,r) for o,w,a,l,k in((4,6,-52,170,7),(-9,0,-20,150,5),(2,3,128,120,4)))
def drop(x,y,k,r):
    # a crystal with a short roof and a long point below, in a paler shell
    P=lambda a,b,m=1:(x+a*k*m,y+(b-10)*k*m+10*k)
    s=poly([P(0,-46,1.24),P(26,-22,1.24),P(23,18,1.24),P(0,62,1.24),P(-23,18,1.24),P(-26,-22,1.24)],'#5ff5ea',.55)
    for q,c in ((((0,-46),(-26,-22),(4,-18)),'#8ffbff'),(((0,-46),(4,-18),(26,-22)),'#43dfe6'),(((-26,-22),(4,-18),(2,20),(-23,18)),'#22c3cf'),(((4,-18),(26,-22),(23,18),(2,20)),'#1697a8'),(((-23,18),(2,20),(0,62)),'#1aa9b8'),(((2,20),(23,18),(0,62)),'#0e7488')): s+=poly([P(*v) for v in q],c)
    return s
def floatc(r,items):
    return ''.join(shard(x,y,a,l,w,p,r) for x,y,a,l,w,p in items)
def make(seed,bgs,crown,light='#8ff7ff'):
    r=random.Random(seed); s=''
    back=halo(r,15,-335,120,215,20,crown,math.pi*1.35,x0=50)
    back+=f'<ellipse cx="0" cy="396" rx="130" ry="14" fill="{light}" opacity=".6" filter="url(#g3)"/>'
    # crystals in a ring around her
    ring=[(q,drop(x,y,k,r)) for q,x,y,k in ((0,-262,-70,.62),(0,262,-54,.62),(1,-318,60,.8),(1,322,78,.8),(1,-262,196,.95),(1,268,214,.95),(1,-150,296,1.05),(1,158,306,1.05))]
    # hair, lifted by the same wind as the cloth
    for e in(1,-1):
        for i in range(8):
            s+=lock([(e*(2+i*1.5),-392+i*3),(e*(52+i*7),-420+i*12),(e*(58+i*9),-310+i*14),(e*(158-i*8+((i*37)%30)),-268+i*32)],12,DARK,r)
    # cloth from her hips, behind the legs
    for e in(1,-1):
        for i in range(6): s+=lock([(e*(20+i*4),-66),(e*(52+i*9),0),(e*(26+i*12),150),(e*(30+i*20),318-i*30-((i*47)%26))],15,(MID,DARK)[i%2],r)
    for e in(1,-1):
        s+=limb([(e*56,-250),(e*74,-222),(e*100,-190),(e*112,-179),(e*146,-184),(e*184,-196),(e*196,-200)],[11.5,11.5,9,8.5,8.5,6,5],DARK,r)
        s+=hand(e*194,-199,e,r)
        for i in range(3): s+=lock([(e*(80+i*11),-206+i*14),(e*(92+i*11),-150+i*12),(e*(92+i*15),-96),(e*(104+i*24),-34+((i*41)%40))],7,(MID,DARK)[i%2],r)
    s+=leg(-1,r)+leg(1,r)+body(r)
    # belt, collar and heart
    y=tall(0,2)[1]
    for e in(1,-1): s+=lock([(e*34,y),(e*14,y+18),(-e*14,y+18),(-e*34,y)],5.5,GEM,r)+lock([(e*47,-226),(e*36,-186),(e*14,-180),(0,-166)],6,GEM,r)
    s+=shard(0,y+34,math.pi,46,9,GEM,r)
    for e in(1,-1):
        for i in range(3): s+=shard(e*(46+i*8),-256+i*5,e*(.5+i*.42),46-i*7,7.5,GEM,r)
    s+=f'<g transform="translate(0,-346) scale(.24)">{head2(r,light).replace(chr(34)+'.8'+chr(34),chr(34)+'4'+chr(34))}</g>'
    for e in(1,-1):
        for i in range(4): s+=lock([(e*1,-404+i*2),(e*(28+i*3),-407+i*2),(e*(46+i*3),-362),(e*(50+i*9),-268+i*20)],6.4-i*.8,DARK,r)
    for t,l in((-.62,30),(-.32,40),(0,52),(.32,40),(.62,30)): s+=shard(42*math.sin(t),-358-42*math.cos(t),t,l,5.5,GEM,r)
    behind=''.join(x for a,x in ring if a==0); front=''.join(x for a,x in ring if a)
    return page(bgs,back+behind+f'<g filter="url(#edge)">{s}</g>'+front+dust(r,24,'#ffffff'),vb="-450 -472 900 900")
def head2(r,light):
    s=mesh(FACE,DARK,r,j=.02,face=True)
    for e in(1,-1):
        d=f'M{e*26},-26 Q{e*62},-66 {e*122},-46 Q{e*78},-4 {e*26},-26Z'
        s+=f'<path d="{d}" fill="{light}" filter="url(#g1)"/><path d="{d}" fill="{light}" filter="url(#g1)"/><path d="{d}" fill="#f4ffff"/>'
    s+='<path d="M-40,97 Q-14,80 0,87 Q14,80 40,97 Q0,102 -40,97Z" fill="#2e8ea6"/><path d="M-40,97 Q0,102 40,97 Q18,122 0,122 Q-18,122 -40,97Z" fill="#7fe0e6"/>'
    s+=f'<polygon points="0,-190 24,-140 0,-88 -24,-140" fill="{light}" filter="url(#g1)"/><polygon points="0,-190 24,-140 0,-88 -24,-140" fill="#f4ffff"/>'
    return s

NIGHT = st((0, '#2fb9c6'), (.4, '#0f5a70'), (.8, '#062638'), (1, '#02101a'))
MORE = ('<filter id="g3" x="-1" y="-6" width="3" height="13"><feGaussianBlur stdDeviation="22"/></filter>'
        # a bright line all around her
        '<filter id="edge" x="-.1" y="-.1" width="1.2" height="1.2"><feMorphology in="SourceAlpha" operator="dilate" radius="3.2" result="wide"/><feFlood flood-color="#4ff0e6"/><feComposite in2="wide" operator="in" result="line"/><feGaussianBlur in="line" stdDeviation="9" result="glow"/><feMerge><feMergeNode in="glow"/><feMergeNode in="line"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>')
print(make(3, NIGHT, GEM).replace('</defs>', MORE, 1))
