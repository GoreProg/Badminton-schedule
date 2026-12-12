import * as T from "three";
import {v,group,mesh,pipe,box,oval} from "./model.js";
function texturedFloor() {
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=512;
    const ctx=canvas.getContext("2d");
    const pixels=ctx.createImageData(512,512);
    for(let i=0;i<pixels.data.length;i+=4){
        const value=220+Math.random()*35;
        pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=value;
        pixels.data[i+3]=255;
    }
    ctx.putImageData(pixels,0,0);
    const texture=new T.CanvasTexture(canvas);
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.repeat.set(6,3);
    texture.anisotropy=8;
    texture.colorSpace=T.SRGBColorSpace;
    return texture;
}
function netTexture(){
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=128;
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#233d4b";
    ctx.fillRect(0,0,128,7);
    ctx.fillRect(0,0,7,128);
    const tex=new T.CanvasTexture(canvas);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.repeat.set(94,16);
    tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=8;
    return tex;
}
function bench(scene,x){
    const g=group(scene,x,.008,-3.18);
    g.name="bench";
    g.rotation.y=.12;
    g.scale.setScalar(.91);
    const teak="#bc7d4d",metal="#3f514f";
    for(const s of [-1,1]){
        for(const z of [-.15,.15])box(g,metal,s*.69,.2,z,.06,.41,.06);
        box(g,metal,.69*s,.58,-.16,.045,.58,.048);
    }
    for(const z of [-.16,0,.16])box(g,teak,0,.424,z,1.86,.058,.146);
    for(const y of [.65,.815])box(g,teak,0,y,-.145,1.86,.145,.05);
    const bag=group(g,.33,.52,.025);
    bag.rotation.z=.14;
    const color=x<0?"#1a4158":"#b74329";
    oval(bag,color,0,.046,0,.34,.15,.166);
    oval(bag,color,-.21,.016,0,.24,.093,.13);
    pipe(bag,[[-.12,.16,0],[.024,.25,0],[.17,.155,0]],.012,"#263747");
    box(bag,"#fff4da",0,.07,.159,.24,.024,.01);
    const bottle=group(g,-.54,.455,.024);
    mesh(bottle,new T.CylinderGeometry(.044,.045,.195,16),"#eeeadd",0,.099,0);
    mesh(bottle,new T.CylinderGeometry(.032,.04,.034,12),"#283f4f",0,.21,0);
}
export function buildCourt(scene){
    const floor=new T.MeshStandardMaterial({map:texturedFloor(),color:"#57a697",roughness:.88});
    const ground=box(scene,floor,0,-.05,1,48,.1,10);
    ground.castShadow=false;
    const paint="#faf3da", frame="#284659";
    const line=(x,z,w,d)=>{box(scene,paint,x,.002,z,w,.005,d).castShadow=false};
    for(const s of [-1,1]){
        for(const z of [2.28,1.92])line(0,s*z,11.44,.038);
        for(const x of [1.71,5.08,5.7])line(s*x,0,.039,4.55);
        line(s*3.705,0,3.98,.034);
        box(scene,"#89b7a4",s*11.83,.001,0,12.2,.001,4.55).castShadow=false;
        if(s<0)bench(scene,-5.27);
    }
    for(const z of [-3.48,4.5])box(scene,"#85b9ac",0,.001,z,42,.001,z<0?2.36:4.39).castShadow=false;
    const hedge=group(scene);
    hedge.name="hedge";
    hedge.userData.populate=()=>populateHedge(hedge);
    for(let x=-15;x<=15;x+=1.75)box(scene,"#759c94",x,.24,-3.85,.042,.52,.04);
    box(scene,"#567f78",0,.495,-3.85,36,.037,.048);
    for(let y=.12;y<.48;y+=.12)box(scene,"#8cb2a7",0,y,-3.85,36,.012,.012);
    const net=group(scene);
    net.rotation.y=.245;
    for(const s of [-1,1]){
        const z=2.49*s;
        mesh(net,new T.CylinderGeometry(.035,.045,1.49,16),frame,0,.746,z);
        box(net,frame,0,.055,z,.215,.11,.21);
        mesh(net,new T.CylinderGeometry(.042,.042,.075,16),"#ffd69b",0,1.464,z);
        box(net,paint,0,1.059,z,.02,.764,.022);
    }
    const fabric=new T.MeshBasicMaterial({map:netTexture(),side:T.DoubleSide,transparent:true,opacity:.9,depthWrite:false});
    const fabricMesh=mesh(net,new T.PlaneGeometry(4.98,.756),fabric,0,1.063,0);
    fabricMesh.rotation.y=Math.PI/2;
    fabricMesh.castShadow=false;
    box(net,paint,0,1.45,0,.027,.049,4.98);
    box(net,frame,0,.685,0,.013,.019,4.98);
}

function populateHedge(hedge){
    let seed=5;
    const random=()=>{
        seed=seed*16807%2147483647;
        return seed/2147483647;
    };
    const shrub=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:1}),9800);
    const temp=new T.Object3D();
    for(let i=0;i<9800;i++){
        const x=4+random()*5;
        const maxH=.12+Math.min(1,(x-4)*.43)*(.65+.16*Math.cos(x*3));
        const flower=i%9===0;
        const size=flower?.021+random()*.019:.031+random()*.042;
        temp.position.set(x,maxH*(random()*.97+(flower?.23:0)),-3.72+random()*.63);
        temp.rotation.set(random(),random()*3,random());
        temp.scale.set(size,size*(flower?.84:.40),size*(flower?.75:1.5));
        temp.updateMatrix();
        shrub.setMatrixAt(i,temp.matrix);
        const hue=new T.Color().setHSL(.20+random()*.08,.31+random()*.15,.10+temp.position.y*.23+random()*.19);
        shrub.setColorAt(i,flower?new T.Color(i%16===0?"#ffeac9":"#f2af9e"):hue);
    }
    shrub.castShadow=true;
    hedge.add(shrub);
}
