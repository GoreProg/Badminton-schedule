import * as T from "three";

export const v = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const pi=Math.PI;
const mats=new Map();
export function mat(color) {
    if(typeof color !== "string") return color;
    if(!mats.has(color)) mats.set(color,new T.MeshStandardMaterial({color,roughness:.79}));
    return mats.get(color);
}
export function group(parent,x=0,y=0,z=0){
    const g=new T.Group();
    parent.add(g);
    g.position.set(x,y,z);
    return g;
}
export function mesh(parent,geo,color,x=0,y=0,z=0) {
    const m=new T.Mesh(geo,mat(color));
    m.position.set(x,y,z);
    m.castShadow=true;
    m.receiveShadow=true;
    parent.add(m);
    return m;
}
const sphere = new T.SphereGeometry(1,24,16);
export function oval(parent,c,x,y,z,w,h,d){
    const m=mesh(parent,sphere,c,x,y,z);
    m.scale.set(w,h,d);
    return m;
}
const cube=new T.BoxGeometry();
export function box(parent,c,x,y,z,w,h,d){
    const m=mesh(parent,cube,c,x,y,z);
    m.scale.set(w,h,d);
    return m;
}
export function pipe(parent,points,r,c){
    const curve=new T.CatmullRomCurve3(points.map(p=>v(...p)));
    return mesh(parent,new T.TubeGeometry(curve,Math.max(8,points.length*2),r,8,false),c);
}
export function surface(parent,color,rings,steps=32) {
    const points=[],indices=[];
    rings.forEach(([y,xr,zr,x=0,z=0],j)=>{
        for(let i=0;i<steps;i++){
            const t=i*pi*2/steps;
            points.push(x+xr*Math.cos(t),y,z+zr*Math.sin(t));
            if(!j)continue;
            const a=(j-1)*steps+i,b=(j-1)*steps+(i+1)%steps;
            indices.push(a,a+steps,b,b,a+steps,b+steps);
        }
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return mesh(parent,geo,color);
}
const up=v(0,1,0);
function bone(g,a,b){
    const span=b.clone().sub(a);
    g.position.copy(a);
    g.scale.y=span.length();
    g.quaternion.setFromUnitVectors(up,span.normalize());
}
function joint(a,b,bend,first,second){
    const axis=b.clone().sub(a);
    const length=axis.length();
    axis.normalize();
    const along=(length*length+first*first-second*second)/(2*length);
    const height=Math.sqrt(Math.max(.00002,first*first-along*along));
    const offset=bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    return a.clone().addScaledVector(axis,along).addScaledVector(offset,height);
}
const cream="#fffaf0", navy="#162944", rubber="#283643";
function blondCut(root,face) {
    // Layer the swept forelock above the band. The darker roots follow the temples.
    const locks=[
        [-.032,.094,-.028,.088,.048,.067,-.12,"#e7b755"],
        [ .017,.113, .008,.092,.047,.067, .14,"#ffda79"],
        [ .049,.119, .048,.067,.034,.042, .42,"#ffe293"],
        [ .008,.099, .063,.088,.026,.032, .21,"#efbf5e"],
        [-.036,.084, .073,.069,.021,.022, .14,"#d69d42"]
    ];
    for(const [x,y,z,w,h,d,angle,color] of locks){
        oval(root,color,x,y,z,w,h,d).rotation.z=angle;
    }
    const beard="#a46934";
    // A fitted jaw and chin, with the beard line rising from cheek to ear.
    surface(face,beard,[
        [-.145,.016,.027,.059],[-.139,.034,.045,.056],[-.123,.050,.060,.048],
        [-.100,.066,.071,.036],[-.077,.073,.075,.028],[-.064,.061,.071,.032]
    ]);
    oval(face,"#733d28",.100,-.070,0,.005,.003,.020);
    for(const side of [-1,1]){
        oval(face,beard,.010,-.041,side*.075,.014,.056,.010).rotation.z=.22;
        oval(face,beard,.047,-.069,side*.055,.052,.022,.021).rotation.z=-.42;
        oval(face,"#965f2e",.094,-.054,side*.024,.011,.010,.032).rotation.x=.29*side;
        oval(root,"#cb9342",-.024,.002,side*.079,.026,.023,.010);
    }
}
function head(parent,skin,female,accent){
    const root=group(parent,.026,.701,0);
    const hair=female?"#35211e":"#dbab53";
    const brow=female?hair:"#805332";
    const face=group(root);
    surface(face,skin,[
        [-.115,.018,.036,.059],[-.103,.052,.054,.04],[-.079,.077,.068,.017],
        [-.04,.094,.078,.002],[0,.092,.081,.002],[.042,.089,.078,.001],
        [.086,.071,.061,-.008],[.106,.02,.025,-.008]
    ]);
    surface(face,skin,[[-.048,.007,.012,.09],[-.037,.015,.016,.093],[-.026,.018,.012,.095],[.013,.003,.008,.089]],16);
    oval(face,"#ac5b4b",.094,-.067,0,.005,.005,.025);
    for(const sign of [-1,1]){
        oval(face,skin,-.015,-.026,sign*.08,.017,.028,.012);
        oval(face,female?hair:"#253441",.082,-.007,sign*.036,.005,.005,.012);
        pipe(face,[[.088,.009,sign*.02],[.081,.014,sign*.042],[.069,.01,sign*.059]],.0033,brow);
    }
    oval(root,hair,-.047,.028,0,.073,.098,.088);
    oval(root,hair,-.001,.071,0,.104,.065,.09);
    if(female){
        const tail=group(root,-.099,.075,0);
        oval(tail,accent,0,0,0,.034,.033,.036);
        surface(tail,hair,[[-.255,.002,.003,-.17],[-.194,.031,.033,-.131],[-.09,.043,.039,-.102],[-.025,.053,.041,-.078],[.018,.049,.036,-.052],[.023,.008,.007,-.028]]);
        root.userData.tail=tail;
        for(let j=0;j<4;j++)oval(root,hair,-.032,.094,j*.024-.033,.075,.039,.027).rotation.z=-.29;
    }else{
        blondCut(root,face);
    }
    surface(root,female?accent:navy,[[.013,.104,.089,-.004],[.016,.107,.092,-.004],[.039,.106,.091,-.004],[.043,.101,.087,-.004]]);
    return root;
}
function leg(root,skin,accent,shorts,female){
    const thigh=group(root), calf=group(root), shoe=group(root);
    const s=female?.92:1;
    surface(thigh,skin,[[.16,.093*s,.089*s],[.44,.093*s,.081*s],[.73,.075*s,.065*s],[.91,.055,.05],[1.04,.046,.048]]);
    oval(thigh,skin,0,1,0,.055,.123,.051);
    if(!female){
        surface(thigh,shorts,[[-.04,.075,.08],[.14,.122,.103],[.37,.124,.111],[.57,.108,.103],[.58,.089,.088]]);
        surface(thigh,cream,[[.51,.115,.107],[.533,.114,.106]]);
    }
    surface(calf,skin,[[0,.049,.05],[.16,.059*s,.056*s],[.33,.066*s,.056*s,-.013],[.49,.056*s,.046*s,-.011],[.76,.035,.032],[1,.033,.031]]);
    surface(calf,cream,[[.62,.052,.044],[.68,.049,.043],[.85,.039,.035],[1.06,.042,.034]]);
    for(const t of [.65,.7])surface(calf,accent,[[t,.052,.046],[t+.026,.051,.045]]);
    surface(shoe,cream,[[-.084,.13,.048,.056],[-.068,.14,.054,.058],[-.043,.133,.05,.058],[-.032,.122,.051,.048],[-.012,.094,.047,.021],[.011,.062,.045,-.012],[.018,.044,.035,-.007]]);
    surface(shoe,rubber,[[-.092,.107,.049,.05],[-.085,.134,.055,.057],[-.077,.137,.055,.058]]);
    for(const z of [-.05,.05]){
        pipe(shoe,[[-.063,-.034,z*.78],[.002,-.057,z],[.092,-.038,z]],.008,accent);
        pipe(shoe,[[.018,-.012,z*.8],[.052,-.057,z]],.006,accent);
    }
    return (hip,ankle,sign,angle)=>{
        const knee=joint(hip,ankle,v(1,0,.27*sign),.452,.444);
        bone(thigh,hip,knee);
        bone(calf,knee,ankle);
        shoe.rotation.set(0,-sign*.33,angle);
        shoe.position.copy(ankle);
    };
}
function arm(root,skin,shirt,accent,female){
    const upper=group(root), lower=group(root), hand=group(root);
    const w=female?.84:1;
    surface(upper,skin,[[-.04,.043,.041],[.09,.066*w,.065*w],[.31,.062*w,.062*w],[.56,.055*w,.052*w],[.9,.038,.038],[1.06,.034,.032]]);
    if(!female){
        surface(upper,shirt,[[-.2,.005,.005],[-.11,.062,.065],[.05,.085,.081],[.45,.079,.075],[.58,.077,.073],[.59,.05,.05]]);
        surface(upper,cream,[[.475,.08,.076],[.53,.08,.076]]);
    }
    oval(upper,skin,0,1,0,.038,.124,.04);
    surface(lower,skin,[[-.03,.032,.031],[.13,.046*w,.043*w],[.34,.046*w,.043*w],[.7,.033,.031],[.98,.026,.024]]);
    surface(lower,accent,[[.74,.036,.034],[.9,.034,.032]]);
    oval(hand,skin,0,0,0,.047,.039,.036);
    oval(hand,skin,.013,.024,.016,.034,.019,.016);
    for(let i=0;i<4;i++)oval(hand,skin,.032,.025-i*.016,.007,.017,.012,.029);
    return (shoulder,wrist,bend,angle)=>{
        const elbow=joint(shoulder,wrist,bend,.318,.305);
        bone(upper,shoulder,elbow);
        bone(lower,elbow,wrist);
        hand.position.copy(wrist);
        hand.rotation.z=angle;
    };
}
export function athlete(parent,sign,racket){
    const female=sign===-1;
    const skin=female?"#e1a079":"#ffcfad", shirt=female?"#ea5739":"#175cc1", shorts=female?"#fff7e6":navy;
    const body=group(parent);
    body.scale.x=sign;
    const torso=group(body);
    const neck=group(torso,.002,.534,0);
    oval(neck,skin,0,0,0,.064,.149,.061);
    const face=head(torso,skin,female,shirt);
    const scale=female?.88:1;
    const top=group(torso);
    top.scale.set(scale,1,scale);
    surface(top,shirt,[
        [.042,.108,.147],[.059,.138,.176],[.14,.124,.163],[.21,.119,.149],[.33,.132,.178,.009],
        [.4,.142,.197,.012],[.46,.119,.206,.006],[.493,.091,.194],[.526,.064,.093],[.533,.05,.065]
    ]);
    surface(top,cream,[[.498,.094,.163],[.519,.084,.111],[.53,.073,.083]]);
    for(const side of [-1,1]){
        pipe(top,[[.01,.07,side*.174],[.018,.21,side*.15],[.026,.32,side*.173],[.021,.39,side*.195]],.008,cream);
    }
    surface(torso,shorts,[[-.112,.105,.15],[-.072,.141,.174],[.012,.14,.175],[.085,.124,.151]]);
    if(female){
        surface(torso,shorts,[[-.2,.195,.235],[-.16,.188,.226],[-.049,.155,.187],[.08,.129,.153]]);
        surface(torso,shirt,[[-.184,.195,.235],[-.17,.193,.232]]);
    }
    const legs=[leg(body,skin,shirt,shorts,female),leg(body,skin,shirt,shorts,female)];
    const swing=arm(body,skin,shirt,cream,female);
    const balance=arm(body,skin,shirt,cream,female);
    body.add(racket);
    const target=group(racket,.542,0,0);
    const feetShadows=[];
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=96;
    const ctx=canvas.getContext("2d");
    const gradient=ctx.createRadialGradient(48,48,1,48,48,48);
    gradient.addColorStop(0,"#0a1c24bd");
    gradient.addColorStop(1,"#12293800");
    ctx.fillStyle=gradient;
    ctx.fillRect(0,0,96,96);
    const shadowTex=new T.CanvasTexture(canvas);
    for(let i=0;i<2;i++){
        const shadow=mesh(parent,new T.PlaneGeometry(.54,.23),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));
        shadow.rotation.x=-pi/2;
        shadow.castShadow=false;
        feetShadows.push(shadow);
    }
    function pose(p){
        const {x,height,lean,feet,bounce,angle,windup,look,hop}=p;
        body.position.set(sign*x,hop,sign*.14);
        const hip=v(0,height,0);
        torso.position.copy(hip);
        torso.rotation.set(.03,-.31+.24*windup,-lean,"ZXY");
        face.rotation.z=lean+look;
        if(face.userData.tail)face.userData.tail.rotation.z=-.08+bounce*.42+hop*.9;
        for(let i=0;i<2;i++){
            const side=i===0?1:-1;
            const {at,raised}=feet[i];
            const foot=v(at-x,(i===0?.092:.119)+raised,side*.216);
            legs[i](v(0,height,side*.102),foot,side,(i===1?-.30:0)+raised);
            const shadow=feetShadows[i];
            shadow.position.set(sign*(at+.065),.007,side*.216+sign*.14);
            shadow.material.opacity=.85*Math.exp(-10*(hop+raised));
        }
        const shoulder=point=>point.applyQuaternion(torso.quaternion).add(hip);
        const pivot=shoulder(v(0,.448,.181*scale));
        const active=windup*.73;
        const hand=pivot.clone().add(v(.52*Math.cos(active)-.065*windup,.52*Math.sin(active)-.015,.082+.23*Math.abs(windup)));
        swing(pivot,hand,v(-.75,-1,.52),angle-.85);
        const other=shoulder(v(0,.448,-.181*scale));
        const back=other.clone().add(v(.26-.55*windup,-.13-.19*windup,-.21));
        balance(other,back,v(-.63,-1,-.4),-.32);
        racket.position.copy(hand);
        racket.rotation.set(.06,.68+.13*windup,angle,"ZYX");
        return target.getWorldPosition(v());
    }
    return {pose,body};
}
