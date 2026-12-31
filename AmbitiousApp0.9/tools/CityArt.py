"""Draw the original 128 x 128 tile city and storefront sprites. Run with Pillow."""
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw

out = Path(__file__).resolve().parents[1] / 'assets/resources'
out.mkdir(exist_ok=True)
rng = Random(208)
pick, rand = rng.choice, rng.randint
city = Image.new('RGB', (2048,2048), '#93c779')
d = ImageDraw.Draw(city)
ink, stone, white = '524453','c6b7a5','fff3ce'
def box(x,y,w,h,c):
    if w>0 and h>0: d.rectangle((x,y,x+w-1,y+h-1),'#'+c)
def frame(x,y,w,h,c,b=2,edge=ink):
    box(x,y,w,h,edge)
    box(x+b,y+b,w-2*b,h-2*b,c)
def oval(x,y,w,h,c):
    d.ellipse((x,y,x+w-1,y+h-1),'#'+c)
def tree(x,y,k=1):
    oval(x-11*k,y-5,26*k,9,'628f61')
    box(x-3,y-12,6,13,'61494a'); box(x-1,y-10,2,10,'af7047')
    a,b,c=pick([('43825a','65aa59','a4d55f'),('30745b','449c65','7ac65e'),('4f8c51','8db94c','c4db62')])
    for dx,dy,w in [(0,-21,21),(-5,-15,15),(5,-16,15)]:
        u=x+(dx-w//2)*k; v=y+(dy-w//2)*k
        oval(u-k,v-k,(w+2)*k,(w+2)*k,'305e4d')
        oval(u,v,w*k,w*k,a)
        oval(u+1,v,w*k-3,w*k-5,b)
        box(u+4,v+2,6,3,c);box(u+2,v+5,3,3,c)
def flowers(x,y,n):
    frame(x,y,n,9,'528960',1,'37675c')
    for u in range(x+2,x+n-3,5):
        box(u,y+2,3,5,'adc747')
        box(u,y+rand(0,3),4,3,pick(['ff7f5c','ffce51','fff3ce','fd929a']))
def lawn(x,y,w,h):
    box(x,y,w,h,'98ca70')
    for _ in range(w*h//88):
        u,v=x+rand(0,w-5),y+rand(0,h-4)
        box(u,v,3,2,pick(['84b566','acda75','b9dc75']))
        box(u+3,v-2,2,2,'87b65e')
def window(x,y,w,h):
    frame(x,y,w,h,'5388a0')
    box(x+2,y+4,w-4,h-7,'91d2d0')
    for z in range(0,min(w-7,h-7),3):box(x+3+z,y+h-7-z,4,3,'d4f1db')
    box(x+w//2,y+1,2,h-2,ink)
    box(x-1,y+h,w+2,2,'be835b')
def home(x,y,w,h,old=False):
    roof,shade,light=pick([('ce6444','943e3c','f39a58'),('577fa0','43577a','86abc3'),('48928b','30626e','8fccc0'),('a05962','783f53','e99278')])
    if old:
        roof,shade,light=pick([('ce6444','943e3c','f39a58'),('a05962','783f53','e99278')])
    wall=pick(['ffe6b6','f3b379','eed3b8','ffd097'])
    box(x+6,y+7,w,h,'779764')
    frame(x,y+20,w,h-20,wall);box(x+w-7,y+22,5,h-24,'cf926f')
    box(x+2,y+h-6,w-4,4,'ba8060')
    for j in range(y+35,y+h-20,24):
        for i in range(x+6,x+w-17,23):window(i,j,15,13)
    frame(x+w//2-8,y+h-22,16,22,'8f584b'); box(x+w//2-4,y+h-19,8,9,'81babc')
    box(x+w//2-12,y+h,24,4,'c6b5a0')
    box(x,y+27,w,4,'ad6754')
    for i in range(8):
        u=x+10-i*2;v=y+i*3
        box(u-2,v,w+4-2*(10-i*2),5,ink)
        box(u,v+2,w-2*(10-i*2),3,light if not i else roof)
        for j in range(u+5,x+w-(10-i*2),10):box(j,v+2,2,3,shade)
    frame(x-6,y+24,w+12,5,shade,1)
    frame(x+10,y-4,11,15,'dd996e');frame(x+8,y-5,15,6,white,1)
    if w>73:window(x+w-30,y+8,18,13)
def car(x,y,vertical=False):
    c=pick(['d56249','f5c45a','e6ebdc','67a2be','75a687'])
    def r(u,v,w,h,col):
        if vertical:box(x+v,y+u,h,w,col)
        else:box(x+u,y+v,w,h,col)
    r(2,3,25,13,'536075');r(0,1,25,11,ink);r(3,0,18,13,ink)
    r(1,2,23,9,c);r(5,2,15,9,'37536a');r(7,2,9,9,c)
    r(8,2,8,2,white);r(17,3,2,5,'82c2d2');r(23,3,2,3,white)
    r(23,8,2,2,white);r(1,3,2,2,'af4140')
def lamp(x,y):
    box(x-3,y,7,3,'66575a');box(x-1,y-18,3,19,'424353')
    frame(x-4,y-23,9,9,'ffe99b');box(x-2,y-25,5,2,'434254')
def park(x,y):
    box(x-12,y-75,24,151,'f1d89f');box(x-97,y-10,194,20,'f1d89f')
    for r,c in [(42,'628861'),(39,'af8567'),(37,'ffe8ba'),(31,'468baf'),(28,'78cdda')]:
        oval(x-r,y-r,2*r,2*r,c)
    for i in range(9):box(x+rand(-19,16),y+rand(-16,16),6,2,'c3eeee')
    oval(x-10,y-7,20,17,'547a97');frame(x-5,y-19,10,19,'f1c991')
    oval(x-15,y-25,30,12,'966a59');oval(x-15,y-28,30,11,'ffeabb')
    box(x-3,y-41,6,20,'83d6ed');box(x-6,y-43,12,4,'d4ffff')
    for i in [-1,1]:
        for j in [-1,1]:
            tree(x+75*i,y+52*j)
            flowers(x+48*i-12,y+45*j,28)
def garden(x,y):
    for i in [-1,1]:
        tree(x+i*62,y+35)
        tree(x+i*54,y-15)
        flowers(x+i*50-14,y+46,30)
    for dx,dy in [(-15,8),(14,-10)]:
        for r,c in [(36,'76a857'),(33,'d9cd86'),(30,'368f9b'),(26,'5dc6c4')]:
            oval(x+dx-r,y+dy-r,2*r,2*r,c)
    for j in range(17):
        u=x+rand(-29,30)
        v=y-(u-x)//2+rand(-14,14)
        box(u,v,7,2,'b9f2d5')
    for u,v in [(x-21,y+10),(x+14,y-17),(x+25,y-12)]:
        oval(u-5,v-1,11,6,'389367');box(u-1,v-3,4,4,'ffae99')
    box(x-7,y+25,15,38,'915647')
    for j in range(6):box(x-9,y+25+j*6,19,4,'e3a767')

def tenements(x,y):
    # Small, closely spaced homes, patched roofs and a washing line.
    box(x-83,y-62,166,124,'cba476')
    for _ in range(70):
        box(x+rand(-81,78),y+rand(-60,60),4,2,'b08765')
    yard = pick([-1,0,1])
    for dy in [-38,17]:
        for j in [-1,0,1]:
            if dy==17 and j==yard:
                if rand(0,1):
                    tree(x+j*52,y+38)
                    flowers(x+j*52-19,y+45,36)
                else:
                    for n in range(3):frame(x+j*52-19+12*n,y+30,11,12,'c28554')
                    car(x+j*52-9,y+44)
                continue
            a=x+52*j-22; b=y+dy+rand(-4,3)
            frame(a,b,44,37,pick(['e9c089','cc916c','deb684']))
            frame(a+5,b+17,11,20,'83574c')
            window(a+24,b+16,14,11)
            roof=pick(['917472','758592','b86a50','858771'])
            frame(a-2,b-8,48,21,roof)
            for u in range(a+1,a+44,5):box(u,b-6,2,17,'d9b493')
            box(a+rand(2,29),b-5,9,6,'6a6564')
    box(x-51,y+2,99,2,'725356')
    for j in range(6):box(x-46+j*14,y+3,9,8,pick([white,'7ba9ab','c95645']))
    tree(x-78,y+46)

def apartments(x,y):
    # Courtyard housing with flower boxes and flat tiled roofs.
    for i in [-1,1]:
        a=x+i*40-32
        h=pick([76,91,103])
        b=y+40-h
        frame(a,b,64,h,pick(['f8e1ae','f5c496','e8d9bd']))
        box(a+55,b+3,7,h-6,'ba987e')
        roof=pick(['5c8798','668b75','547487'])
        frame(a-3,b-5,70,16,roof)
        frame(a+9,b-10,22,9,'dcc6aa')
        for j in range(b+14,y+16,21):
            for k in range(3):window(a+5+k*18,j,14,12)
            box(a+2,j+14,59,3,roof)
            if rand(0,1):flowers(a+22,j+10,17)
        frame(a+22,y+19,19,21,roof)
        box(a+30,y+22,2,14,white)
        tree(x+i*64,y+52)
    box(x-39,y+41,78,8,'f2d299')
    flowers(x-18,y+48,36)

def villa(x,y):
    for side in [-1,1]:
        frame(x+side*79-3,y-56,7,116,'528455',1)
        tree(x+side*67,y-13)
        flowers(x+side*49-24,y+55,50)
    box(x-10,y+4,20,59,'fbe8c6')
    home(x-51,y-59,102,71)
    for u in [-32,-14,14,32]:
        frame(x+u-4,y-21,8,37,white,1)
        box(x+u-6,y-21,12,4,'d5aa72')
    frame(x-39,y-27,78,9,white)
    frame(x-24,y+14,48,6,'f6d4ac',1)
    frame(x+21,y+22,44,26,'5bbdd0',3,white)
    for j in [3,14]:box(x+25+j,y+27+j//2,12,2,'acf1ec')
    tree(x-52,y+42)
    oval(x-34,y+28,18,14,'c36156')
    box(x-27,y+28,3,14,white)

def office(x,y):
    box(x-82,y-64,164,128,'b6bcc3')
    for i in [-1,1]:
        a=x+i*35-31
        h=rand(76,106)
        b=y+39-h
        shade=pick(['486386','4e6682','53587b','39717a'])
        frame(a,b,62,h,shade)
        for col in range(5):
            for row in range(b+13,y+15,13):
                box(a+5+col*11,row,8,9,pick(['89becd','87d5d7','aeddda','f4d986']))
                box(a+5+col*11,row,8,2,'d1eeeb')
        frame(a-3,b,68,10,'d7d4bc')
        frame(a+19,b-6,24,8,shade)
        frame(a+17,y+19,27,20,'97cfdf')
        box(a+29,y+21,3,16,shade)
        frame(a+5,y+12,52,10,pick(['c9634c','c48535','437f88']))
        for u in range(a+11,a+51,7):box(u,y+15,4,4,white)
        lamp(x+i*77,y+50)
    flowers(x-25,y+48,50)

def factory(x,y):
    box(x-83,y-63,166,126,'8b9095')
    for u in range(x-79,x+78,18):box(u,y+38,2,18,'f5d990')
    for i in range(rand(1,3)):
        u=x+10+i*21
        frame(u,y-62,15,54,'b65143')
        for j in range(2):box(u+2,y-55+j*17,11,7,'ead4ba')
        frame(u-2,y-64,19,7,'695460')
    frame(x-71,y-23,142,57,pick(['c68a6d','b97156','c3a286']))
    for i in range(4):
        u=x-71+i*35
        for j in range(8):
            box(u+j*4,y-26-j*2,6,9+j*2,ink)
            box(u+j*4+1,y-24-j*2,4,6+j*2,'709aa4')
        frame(u+5,y-11,27,14,'a9d0cb')
        for t in range(3):box(u+10+t*7,y-10,2,12,ink)
        frame(u+5,y+8,27,25,'666b72')
        for t in range(4):box(u+7,y+11+t*5,23,2,'a2a5a4')
    for i in range(3):
        frame(x-64+i*17,y+35,16,17,'d79758')
    car(x+27,y+40)

def depot(x,y,tanks):
    box(x-82,y-63,164,126,'879096')
    for dy in [-48,41]:
        box(x-73,y+dy,143,2,'ebc578')
    if tanks:
        for u,v in [(-41,-25),(15,-25),(43,16),(-14,16)]:
            a,b=x+u,y+v
            oval(a-22,b+3,52,27,'5c6b79')
            oval(a-23,b-3,46,24,ink)
            frame(a-23,b-23,46,34,'afb6b6')
            box(a-21,b+5,42,6,'afb6b6')
            box(a+10,b-17,7,29,'859398')
            box(a-14,b-13,4,25,white)
            oval(a-23,b-35,46,23,ink)
            oval(a-21,b-33,42,19,'ebe3ce')
            oval(a-8,b-27,16,7,'b6845a')
    else:
        roof=pick(['567689','a95c4a','617676'])
        frame(x-67,y-49,134,74,'d5ba92')
        for i in range(5):
            frame(x-60+i*25,y-9,20,32,'65717a')
            for j in range(4):box(x-58+i*25,y-4+j*5,16,2,'97aaad')
        frame(x-71,y-55,142,43,roof)
        for i in range(17):box(x-67+i*8,y-52,3,36,'abb0a6')
        for j in range(3):frame(x-61+j*33,y-45,24,11,'94ced6')
    for j in range(2):
        u=x-60+j*77
        frame(u,y+32,39,20,'e4dbb3')
        frame(u+38,y+34,14,16,'bc5343')
        box(u+44,y+36,4,10,'a6dfe3')
        for i in [6,32,43]:box(u+i,y+51,6,3,ink)

def port(x,y):
    box(x-85,y-65,170,130,'518892')
    box(x-83,y-63,166,126,'55b8c2')
    for _ in range(42):box(x+rand(-80,69),y+rand(-61,60),9,2,'89d6d2')
    frame(x-86,y-65,84,130,'a2a5a3')
    for j in range(5):
        for i in range(2):
            a=x-80+i*37; b=y-56+j*22
            frame(a,b,34,19,pick(['d16a46','e3ac40','467897','57796e']))
            for k in range(6):box(a+4+k*5,b+3,2,13,'723f4d')
            box(a+1,b+1,32,2,'ffdd99')
    oval(x+18,y-48,52,112,'398f9c')
    oval(x+15,y-53,49,112,ink)
    oval(x+18,y-50,43,105,'dde6d7')
    frame(x+21,y-29,38,62,'5e6e83')
    for j in range(3):
        for i in range(2):frame(x+23+i*17,y-27+j*19,16,20,pick(['ba5d4a','dc9846','698ea6']),1)
    frame(x+25,y+32,30,14,'f2d5af')
    box(x+28,y+36,24,5,'496e87')
    frame(x-17,y-34,16,86,'e2a83f')
    frame(x-24,y-36,77,11,'f9c74f')
    frame(x-21,y-43,23,17,'fac855')
    box(x-17,y-39,14,7,'457488')
    box(x+8,y-26,2,36,ink)
    box(x+6,y+8,7,4,ink)

def street(x,y):
    # Sidewalks and marked crossings around a four-way junction.
    for j in [-1,1]:
        for i in range(-16,17,7):
            box(x+i,y+j*29-5,4,10,'f6eac9')
            box(x+j*29-5,y+i,10,4,'f6eac9')

xs=[1024+240*i for i in range(-5,6)]
ys=sorted(1024+j*(84+i*202) for j in [-1,1] for i in range(6))
for y in ys:
    box(0,y-25,2048,50,'555a6b');box(0,y-21,2048,42,'788193')
    for x in range(6,2048,24):box(x,y-1,12,2,'f7dda0')
for x in xs:
    box(x-25,0,50,2048,'555a6b');box(x-21,0,42,2048,'788193')
    for y in range(0,2048,24):box(x-1,y,2,12,'f7dda0')
    for y in ys:
        box(x-21,y-25,42,50,'788193');box(x-25,y-21,50,42,'788193')
        street(x,y)
        if rand(0,1):car(x+rand(52,165),y+5)
        if rand(0,1):car(x-18,y+rand(42,113),True)
for x in xs[:-1]:
    for a,b in zip(ys,ys[1:]):
        if b-a!=202:continue
        u,v=x+120,a+101
        frame(u-96,v-77,192,154,'eddcbc',2,'997f79')
        for i in range(16):box(u-94+i*12,v-74,1,148,'d7c6ae')
        for i in range(13):box(u-93,v-74+i*12,185,1,'d7c6ae')
        lawn(u-82,v-63,164,126)
        if abs(u-1024)==120 and abs(v-1024)==185:
            box(u-80,v-53,160,116,'dcc5a1')
            for i in [-1,1]:
                tree(u+78*i,v+22)
                tree(u+78*i,v-28)
                flowers(u+i*54-19,v+55,40)
                lamp(u+85*i,v+67)
        # District borders follow the canal and the avenues at x = 544, 1024, 1504.
        elif v<1024 and u<544:
            tenements(u,v)
        elif v<1024 and u>1504:
            if rand(0,5)==0:garden(u,v)
            else:villa(u,v)
        elif v<1024 and u>1024:
            if rand(0,6)==0:park(u,v)
            else:apartments(u,v)
        elif v>1024 and u<544:
            if ((u-184)//240+(v-1209)//202)%2:factory(u,v)
            else:depot(u,v,rand(0,1))
        elif v>1024 and u>1504:
            if u==1864:port(u,v)
            elif v<1320:factory(u,v)
            else:depot(u,v,False)
        elif (u,v)==(904,637):park(u,v)
        elif (u,v)==(1144,1411):garden(u,v)
        elif rand(0,7)==0:pick([garden,park])(u,v)
        elif v>1024:office(u,v)
        else:
            box(u-10,v-61,20,124,'e6cea5')
            for i in [-1,1]:
                h=rand(66,110)
                home(u+i*42-32,v+28-h,64,h,old=True)
                tree(u+i*72,v+40)
                flowers(u+i*42-16,v+47,32)
            if rand(0,1):tree(u,v-12)
            lamp(u-86,v+65)
        for i in range(2):box(u+21*i-28,v+58,14,2,'bc9a78')
# Canal, quays, boats and bridges
for y in [966,1070]:box(0,y,2048,12,'e6cea2')
box(0,978,2048,92,'357d97');box(0,988,2048,80,'55b9c5')
for x in range(0,2048,14):
    box(x,977,12,5,'9b7870');box(x,1066,12,5,'ae8e7e')
for i in range(2200):
    x,y=rand(0,2047),rand(990,1064)
    box(x,y,rand(3,15),2,pick(['459fab','6ccfd0','72d3d4','88d9ce']))
for x in range(0,2048,48):
    for y in [975,1081]:
        if abs((x-1024+120)%240-120)>35:flowers(x-10,y-5,20)
# The southeastern waterfront opens directly onto the canal. End the roads at
# the quay, with alternating moorings and open docks along one continuous inlet.
box(1945,1024,103,1024,'55b8c2')
for y in range(1108,2048,202):
    box(1862,y-42,83,84,'55b8c2')
    box(1858,y-39,4,78,'674f52')
    box(1846,y-20,12,40,'c8aa84')
    for j in range(4):box(1847,y-17+j*10,9,4,'534450')
    for yy in [y-46,y+42]:
        frame(1861,yy,127,5,'ad7d53',1)
        for i in range(6):frame(1863+i*22,yy-1,7,7,'e3ba77',1)
    if y%4:
        oval(1900,y-10,56,23,'357d97')
        oval(1898,y-12,56,22,ink)
        oval(1900,y-10,52,18,white)
        frame(1916,y-9,19,13,'6284a0')
        box(1915,y-13,21,7,'df6447')
for i in range(215):
    box(rand(1953,2040),rand(1065,2047),rand(3,12),2,pick(['459fab','6ccfd0','88d9ce']))
for x in xs:
    if x>1900: continue
    box(x-23,981,65,85,'377a92');box(x-27,961,54,126,'654f54')
    box(x-20,961,40,126,'b9815d')
    for y in range(962,1087,6):box(x-20,y,40,4,'edbd80')
    for i in [-1,1]:
        box(x+i*23-2,961,4,126,'f8d597')
        for y in range(961,1088,24):frame(x+i*23-5,y,10,8,'f5d0a0')
    u=x+rand(76,148);v=rand(1006,1044)
    oval(u-23,v-9,48,22,'398e9e');oval(u-21,v-10,43,20,'875552')
    oval(u-20,v-10,40,16,white); frame(u-9,v-10,18,13,'548797')
    box(u-8,v-13,16,6,'e06847'); box(u+28,v,12,2,white)
# Paint raised, tree-lined dividers along the district boundaries.
for x in [544,1024,1504]:
    for y in ys:
        if x==1024 and y>=1024:continue
        if y==940:continue
        frame(x-4,y+41,8,120,'8ab55a',1,'ece09d')
        for yy in range(y+51,y+161,24):
            oval(x-5,yy,11,13,'35664e')
            oval(x-4,yy,9,9,'72ac58')
            box(x-3,yy+1,4,3,'b6d868')
city.save(out/'SmallCity.png')

def storefront(i):
    global d
    sprite=Image.new('RGBA',(160,128))
    d=ImageDraw.Draw(sprite)
    c,dark,lit=[('db5534','903934','ff9760'),('cd5076','8d3763','ff9bb3'),
                ('367fb0','2f497c','72cee4'),('3c9165','225c4d','8fd767')][i]
    w=[112,118,128,144][i]
    l=80-w//2
    box(l+6,39,w+2,78,'816a61')
    frame(l,31,w,81,'ffdc99' if i==0 else 'fce6c4',3)
    box(l+3,57,w-6,12,'c48866')
    box(l+3,105,w-6,4,dark)
    for x in [l+6,98]:
        window(x,70,w//2-24,30)
        for j in range(3):
            u=x+4+j*(w//2-31)//3
            if i==2:frame(u,84,8,11,'7dcbea',1)
            else:box(u,87,6,8,[lit,'e99e45','499785'][j])
        if i!=2:flowers(x,99,w//2-24)
    frame(65,67,30,45,dark)
    for x in [68,81]:
        box(x,70,11,36,'78baba');box(x+2,72,2,21,'d7ffef')
    box(76,90,8,3,'ffcf74');frame(59,111,42,6,'ffebcb',1)
    # Different rooflines, awnings and silhouettes for each catalog.
    if i==0:
        for t in range(7):box(l+8-t*2,15+t*4,w-16+4*t,6,ink)
        for t in range(6):box(l+10-t*2,18+t*4,w-20+4*t,4,dark if t%2 else c)
        frame(l+10,4,14,17,'b06849')
    elif i==1:
        frame(l+3,11,w-6,35,'f3af9d')
        for j in range(4):window(l+10+j*26,17,18,18)
        frame(l,8,w,8,dark)
    elif i==2:
        frame(l,13,w,37,'63899c')
        for j in range(6):frame(l+6+20*j,18,18,18,'95e1df')
        frame(l+8,2,32,12,'baaeb2')
        for j in range(4):box(l+12+j*6,6,4,4,'716e83')
    else:
        for j in range(3):
            x=l+2+j*47
            for t in range(10):
                box(x+20-t*2,10+t*3,7+t*4,4,ink)
                box(x+22-t*2,12+t*3,3+t*4,3,lit if t%2 else c)
    frame(l-4,37,w+8,12,dark);box(l-2,39,w+4,3,lit)
    frame(l-5,47,w+10,17,dark)
    for j in range(12):
        a=l-3+j*(w+6)//12
        b=l-3+(j+1)*(w+6)//12
        box(a,49,b-a,10,c if j%2==0 else white)
        box(a,49,b-a,3,lit if j%2==0 else 'fffcee')
        box(a+1,59,b-a-2,5,dark if j%2==0 else 'e4be8e')
    frame(59,17,42,34,dark,2);frame(62,20,36,28,c,2,white)
    if i==0:
        box(70,31,20,9,white);box(77,25,6,7,white);box(74,40,4,3,white);box(83,40,4,3,white)
    if i==1:
        box(69,27,22,7,white);box(74,27,12,15,white);box(77,27,6,3,c)
    if i==2:
        frame(69,26,22,14,dark,2,white);box(77,40,6,3,white);box(73,42,14,2,white)
    if i==3:
        oval(71,29,18,14,white);box(80,24,6,4,white)
    sprite.save(out/f'CityShop{i}.png')

for i in range(4):storefront(i)
# A vacant city block becomes a new shop lot when a branch is opened.
plaza=Image.new('RGBA',(186,148))
d=ImageDraw.Draw(plaza)
box(0,0,186,148,'eddcbc')
lawn(9,11,168,126)
box(15,19,156,111,'dcc5a1')
for i in [12,174]:
    tree(i,56)
    tree(i,106)
    lamp(i,138)
flowers(25,129,44)
flowers(112,129,44)
plaza.save(out/'CityLot.png')

