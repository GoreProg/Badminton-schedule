import * as T from "three";
import {batchParts} from "./batch.js";
import {v,group,athlete} from "./model.js";
import {makeRacket,makeShuttle,yellow} from "./gear.js";
import {buildCourt} from "./court.js";

const compactScreen=matchMedia("(max-width: 730px), (pointer: coarse)").matches;
const stage=document.getElementById("stage");
const canvas=stage.querySelector("canvas");
const pause=document.getElementById("pause");
const detail=document.getElementById("detail");
const pi=Math.PI;
const ease=T.MathUtils.smoothstep;

function lighting(scene,wide){
    const sky=new T.HemisphereLight(0xfffcf4,0xc0d8f4,1.77);
    const sun=new T.DirectionalLight(0xffe6bd,2.14);
    sun.position.set(-4.2,6,-3.6);
    if(wide){
        sun.castShadow=true;
        const size=compactScreen?1024:2048;
        sun.shadow.mapSize.set(size,size/2);
        Object.assign(sun.shadow.camera,{left:-7,right:7,top:5,bottom:-5,near:.1,far:22});
        sun.shadow.normalBias=.009;
        sun.shadow.bias=-.0002;
        sun.shadow.radius=3;
    }
    const front=new T.DirectionalLight(0xfaf5f1,.62);
    front.position.set(1,4,5);
    scene.add(sky,sun,front);
}

function match(){
    const scene=new T.Scene();
    lighting(scene,true);
    buildCourt(scene);
    const people=[athlete(scene,1,makeRacket(yellow)),athlete(scene,-1,makeRacket("#007aaa"))];
    const shuttle=makeShuttle(scene,true);
    batchParts(scene);
    const bench=scene.getObjectByName("bench");
    const hedge=scene.getObjectByName("hedge");
    shuttle.scale.setScalar(1.47);
    const beats=[
        {x:-3.24,high:.35,arc:.89},
        {x:-3.56,high:1,arc:.39},
        {x:-2.7,high:-.54,arc:1.04},
        {x:-3.28,high:.39,arc:.82},
        {x:-3.65,high:1,arc:.47},
        {x:-2.73,high:-.45,arc:.93}
    ];
    function pose(beat,offset){
        const {x,high}=beats[(beat+beats.length)%beats.length];
        const press=1-ease(Math.abs(offset),.025,.77);
        const reach=high*press;
        const step=1-ease(Math.abs(offset),.085,.64);
        const swing=Math.sin(9*offset)*Math.exp(-14*offset*offset);
        const bounce=Math.sin(pi*offset*2);
        const hop=Math.max(0,.122*(1-(offset/.18)**2))*Math.max(0,high-.35);
        const position=-3.12+(x+3.12)*step;
        // Transfer weight in two steps, each shoe fixed to the floor while planted.
        const feet=[1,-1].map(side=>{
            const first=(x+3.12)*side>0;
            const start=first?.33:.11;
            const move=1-ease(Math.abs(offset),start,start+.32);
            const rest=-3.12+side*.27;
            const landing=x+side*(.307-.108*high);
            return {at:rest+(landing-rest)*move,raised:Math.sin(pi*move)*.104};
        });
        const frontLimit=Math.sqrt(.88**2-Math.min(.67,Math.abs(feet[0].at-position))**2)+.09+feet[0].raised;
        const rearLimit=Math.sqrt(.88**2-Math.min(.67,Math.abs(feet[1].at-position))**2)+.117+feet[1].raised;
        const height=Math.min(frontLimit,rearLimit,.888-.016*Math.cos(4*pi*offset)+.071*reach-.02*press);
        return people[beat&1].pose({
            x:position,height,feet,hop,bounce,
            lean:.21-.22*reach+.052*bounce,
            angle:.66+.62*reach-.83*swing,
            windup:.02+1.23*reach-.28*swing,
            look:.075+.21*reach+.18*Math.sin(pi*offset)**2
        });
    }
    const contacts=beats.map((_,i)=>pose(i,0));
    const camera=new T.OrthographicCamera(-6,6,3,-1,.01,55);
    return function draw(seconds,aspect,renderer){
        const mobile=aspect<2.1;
        bench.visible=aspect>2.65;
        hedge.visible=aspect>2.55 && !compactScreen;
        if(hedge.visible && !hedge.children.length)hedge.userData.populate();
        shuttle.scale.setScalar(mobile?2.35:1.63);
        const t=(seconds/1.26+.26)%beats.length;
        const index=Math.floor(t),u=t-index;
        pose(index,u);
        pose((index+1)%beats.length,u-1);
        const a=contacts[index],b=contacts[(index+1)%beats.length];
        // Drag slows the shuttle. The centre of the string bed defines both endpoints.
        const s=u+.235*u*(1-u);
        const arc=beats[index].arc;
        shuttle.position.lerpVectors(a,b,s);
        shuttle.position.y+=4*arc*u*(1-u);
        const direction=b.clone().sub(a).multiplyScalar(1+.235*(1-2*u));
        direction.y+=4*arc*(1-2*u);
        shuttle.quaternion.setFromUnitVectors(v(0,1,0),direction.normalize().negate());
        shuttle.rotateY(11*u);
        const height=Math.max(3.83,8.85/aspect);
        const width=height*aspect;
        const drift=.08*Math.sin(2*pi*t/beats.length);
        const center=1.10+Math.max(0,height-3.83)*.225;
        Object.assign(camera,{top:height/2,bottom:-height/2,left:-width/2,right:width/2});
        camera.position.set(drift,center+3.12,16);
        camera.lookAt(0,center,0);
        camera.updateProjectionMatrix();
        renderer.render(scene,camera);
    };
}
function macro(){
    const scene=new T.Scene();
    lighting(scene,false);
    const equipment=group(scene);
    const bat=makeRacket(yellow,true);
    equipment.add(bat);
    bat.position.x=-.542;
    const cork=makeShuttle(equipment);
    batchParts(scene);
    const camera=new T.PerspectiveCamera(26,2,.02,10);
    return function draw(seconds,aspect,renderer){
        const t=((seconds+.9)%3.8)/3.8;
        const distance=Math.abs(t-.45);
        const press=1-ease(distance,0,.101);
        const rebound=ease(t,.54,.82);
        const depart=ease(distance,.1,.46);
        bat.userData.flex(press,rebound);
        cork.position.set(.13*depart,.014*depart,-.041*press+depart*.315+.003);
        const flip=ease(t,.555,.79);
        cork.rotation.set(pi/2-pi*flip,18*t,.15*depart,"ZXY");
        const lag=.13*(flip-ease(t,.59,.825));
        for(const plume of cork.children){
            if(plume.name==="vane")plume.rotation.x=lag*Math.cos(plume.rotation.y);
        }
        equipment.rotation.set(.21,.56+.42*Math.sin(2*pi*(t-.21)),.41+.09*Math.sin(t*2*pi),"YXZ");
        camera.aspect=aspect;
        const compact=1-ease(aspect,1.65,2.7);
        camera.position.set(-.04,0,Math.max(.94+.255*compact,1.77/aspect));
        camera.lookAt(-.12,-.055+.045*compact,.02);
        camera.updateProjectionMatrix();
        renderer.render(scene,camera);
    };
}

function launch(){
    const gl=canvas.getContext("webgl2",{alpha:true,antialias:true});
    if(!gl){ stage.classList.add("fallback"); return; }
    const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
    const ratio=Math.min(compactScreen?1.65:2,Math.max(1.5,window.devicePixelRatio));
    renderer.setPixelRatio(ratio);
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    const wide=match();
    let close;
    let zoom=false;
    let paused=matchMedia("(prefers-reduced-motion: reduce)").matches;
    let visible=false;
    let time=0;
    let last=0;
    let frame=0;
    let next=0;
    let interval=1000/60;
    let elapsed=0, samples=0;
    function draw(){
        const width=stage.clientWidth,height=stage.clientHeight;
        if(!width||!height)return;
        if(zoom)close ??= macro();
        (zoom?close:wide)(time,width/height,renderer);
    }
    function tick(now){
        frame=0;
        if(!visible||paused||document.hidden)return;
        const delta=now-last;
        if(now>=next-3){
            // Keep the rally in real time. On slow devices prefer a regular 30 Hz
            // and reduce fill rate once instead of oscillating between qualities.
            if(interval<30 && compactScreen){
                elapsed+=delta;
                if(++samples===45){
                    if(elapsed/samples>23){
                        interval=1000/30;
                        renderer.setPixelRatio(1.25);
                    }
                    samples=elapsed=0;
                }
            }
            time+=Math.min(.1,delta/1000);
            // Accumulate deadlines so rounded timestamps do not drop a full frame.
            next+=interval;
            if(next-now<5)next=now+interval;
            last=now;
            draw();
        }
        frame=requestAnimationFrame(tick);
    }
    function refresh(){
        cancelAnimationFrame(frame);
        pause.setAttribute("aria-label",paused?"Продолжить анимацию":"Пауза");
        pause.classList.toggle("stopped",paused);
        if(visible&&!document.hidden && stage.clientWidth){
            samples=elapsed=0;
            draw();
            last=performance.now();
            next=last+interval;
            if(!paused)frame=requestAnimationFrame(tick);
        }
    }
    pause.onclick=()=>{paused=!paused;refresh()};
    detail.onclick=()=>{
        zoom=!zoom;
        time=zoom?.81:0;
        stage.classList.toggle("closeup",zoom);
        detail.setAttribute("aria-pressed",String(zoom));
        detail.querySelector("span").textContent=zoom?"Весь корт":"Удар крупно";
        refresh();
    };
    new ResizeObserver(()=>{
        if(!stage.clientWidth||!stage.clientHeight)return;
        renderer.setSize(stage.clientWidth,stage.clientHeight,false);
        refresh();
    }).observe(stage);
    new IntersectionObserver(entries=>{
        visible=entries[0].isIntersecting;
        refresh();
    }).observe(stage);
    document.addEventListener("visibilitychange",refresh);
    canvas.addEventListener("webglcontextlost",()=>{paused=true;stage.classList.replace("ready","fallback")});
    stage.classList.replace("fallback","ready");
    renderer.setSize(stage.clientWidth,stage.clientHeight,false);
    refresh();
}
launch();
