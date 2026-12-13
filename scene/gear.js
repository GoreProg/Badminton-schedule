import * as T from "three";
import {v,group,mesh,oval,pipe} from "./model.js";
const pi=Math.PI;
const ivory="#fff8e6";
function label(text) {
    const canvas=document.createElement("canvas");
    canvas.width=1024;
    canvas.height=128;
    const ctx=canvas.getContext("2d");
    ctx.clearRect(0,0,1024,128);
    ctx.font="italic 900 126px Arial";
    ctx.fillStyle="#fbfff6";
    ctx.textAlign="center";
    ctx.fillText(text,512,110);
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=4;
    return new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false});
}
const graphite=new T.MeshStandardMaterial({color:"#162c47",roughness:.27,metalness:.22});
export const yellow="#ffcf00";
const logo=label("HUENEX");
export function makeRacket(color,macro=false) {
    const gold=color===yellow;
    const g=new T.Group();
    function shaft(x1,x2,rad,c){
        const m=mesh(g,new T.CylinderGeometry(rad,rad,x2-x1,16),c,(x1+x2)/2,0,0);
        m.rotation.z=-pi/2;
    }
    shaft(-.096,.088,.019,graphite);
    for(let i=0;i<17;i++)shaft(-.09+i*.01,-.081+i*.01,.0198,ivory);
    shaft(-.1,-.087,.022,color);
    shaft(.08,.414,.008,graphite);
    shaft(.08,.114,.015,color);
    shaft(gold?.295:.318,gold?.409:.365,gold?.010:.009,color);
    if(gold)shaft(.304,.312,.0102,"#152c49");
    const sticker=mesh(g,new T.PlaneGeometry(.14,.013),logo,.216,0,.0082);
    sticker.material.side=T.DoubleSide;
    const hoop=group(g,.542,0,0);
    const rx=.159,ry=.112;
    // Keep a full yellow silhouette even when the frame is only a few pixels wide.
    const thickness=gold && !macro?.013:.009;
    const border=mesh(hoop,new T.TorusGeometry(ry,thickness,12,80),gold?color:graphite);
    border.scale.x=rx/ry;
    const accents=gold?[[1.92,.26],[4.10,.26],[3.02,.24]]:[[-.56,1.12],[1.98,.72],[3.54,.72]];
    for(const [start,span] of accents){
        const curve=mesh(hoop,new T.TorusGeometry(ry,thickness+.0006,12,24,span),gold?"#152c49":color);
        curve.scale.x=rx/ry;
        curve.geometry.rotateZ(start);
    }
    const coords=[],tones=[];
    for(const swap of [false,true]){
        const limit=swap?13:9;
        const step=.0117;
        for(let i=-limit;i<=limit;i++){
            const along=swap?ry:rx,across=swap?rx:ry;
            const y=i*step;
            const half=along*Math.sqrt(1-(y/across)**2);
            const to=Math.floor(half/step);
            for(let j=-to-1;j<=to;j++){
                for(const k of [j,j+1]){
                    const x=T.MathUtils.clamp(k*step,-half,half);
                    const z=((i+k)%2===0?1:-1)*.00057*(swap?1:-1);
                    coords.push(swap?y:x,swap?x:y,z);
                    const radius=Math.hypot(x,y);
                    const hue=macro && (radius<.032 || Math.abs(radius-.067)<.006)?color:"#f8faf2";
                    tones.push(...new T.Color(hue).toArray());
                }
            }
        }
    }
    const geo=new T.BufferGeometry();
    const pos=new T.Float32BufferAttribute(coords,3);
    geo.setAttribute("position",pos);
    geo.setAttribute("color",new T.Float32BufferAttribute(tones,3));
    const wires=new T.LineSegments(geo,new T.LineBasicMaterial({vertexColors:true,transparent:!macro,opacity:macro?1:.36}));
    hoop.add(wires);
    // 76b, Sweet Spot: both sets of strings follow one bowed surface.
    // Keep the crossing offset along its normal and the colours at rest coordinates.
    function depth(x,y,pressure,release){
        const radius=Math.hypot(x/rx,y/ry);
        const f=Math.max(0,1-(Math.sqrt(.004+radius*radius)-.063)/1.018);
        const ring=release>0?.003*Math.sin(release*29-12*radius)*Math.sin(Math.PI*release)*(1-release):0;
        return (-.041*pressure*(.67*f*f+.33*f)+ring)*T.MathUtils.smoothstep(1-radius,0,.12);
    }
    let previousPressure,previousRelease;
    g.userData.flex=(pressure,release=0)=>{
        if(pressure===previousPressure && release===previousRelease)return;
        previousPressure=pressure;
        previousRelease=release;
        for(let i=0;i<pos.count;i++){
            const [x,y,crimp]=[coords[3*i],coords[3*i+1],coords[3*i+2]];
            const z=depth(x,y,pressure,release);
            const normal=v(depth(x-.001,y,pressure,release)-depth(x+.001,y,pressure,release),
                depth(x,y-.001,pressure,release)-depth(x,y+.001,pressure,release),.002);
            normal.normalize().multiplyScalar(crimp);
            pos.setXYZ(i,x+normal.x,y+normal.y,z+normal.z);
        }
        pos.needsUpdate=true;
    };
    return g;
}

export function makeShuttle(parent,wide=false){
    const g=group(parent);
    const cork=oval(g,wide?"#ffbb3c":ivory,0,.016,0,.019,.019,.019);
    cork.castShadow=false;
    mesh(g,new T.CylinderGeometry(.019,.019,.018,32),ivory,0,.025,0);
    mesh(g,new T.CylinderGeometry(.020,.020,wide?.015:.009,32),wide?"#103b64":"#ed4e29",0,.032,0);
    const feather=new T.MeshStandardMaterial({color:"#fffcf0",side:T.DoubleSide,roughness:.94});
    for(let i=0;i<16;i++){
        const axis=group(g);
        axis.name="vane";
        axis.rotation.y=i*pi/8;
        pipe(axis,[[.014,.028,0],[.024,.061,0],[.043,.113,0]],.0012,wide?"#5d7682":"#eee0c2");
        const blade=group(axis,.034,.088,0);
        blade.rotation.z=-.348;
        const shape=new T.Shape();
        shape.moveTo(0,-.025);
        shape.quadraticCurveTo(-.01,-.017,-.008,.022);
        shape.quadraticCurveTo(-.006,.027,-.003,.028);
        shape.quadraticCurveTo(.006,.029,.008,.023);
        shape.quadraticCurveTo(.011,-.01,0,-.025);
        mesh(blade,new T.ShapeGeometry(shape,6),feather).rotation.y=pi/2+.24;
    }
    for(const height of [.055,.068]){
        const ring=mesh(g,new T.TorusGeometry(.015+(height-.031)*.35,.0016,6,40),ivory,0,height,0);
        ring.rotation.x=pi/2;
    }
    return g;
}
