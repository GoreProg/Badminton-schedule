import * as T from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

// Batch only rigid, opaque parts sharing a parent. The joint transforms, net,
// contact shadows, instanced plants and deformable strings stay independent.
export function batchParts(root) {
    const material = new T.MeshStandardMaterial({roughness:.79,vertexColors:true});
    const groups = [];
    root.traverse(node => {
        if(node.isGroup || node.isScene) groups.push(node);
    });
    for(const parent of groups){
        const buckets = new Map();
        for(const node of parent.children){
            if(!node.isMesh || node.isInstancedMesh || !node.geometry.index) continue;
            const m=node.material;
            if(!m.isMeshStandardMaterial || m.map || m.transparent || m.roughness!==.79) continue;
            const key = node.castShadow;
            if(!buckets.has(key)) buckets.set(key,[]);
            buckets.get(key).push(node);
        }
        for(const [casts,parts] of buckets){
            if(parts.length<2)continue;
            const pieces = parts.map(part=>{
                part.updateMatrix();
                const geo=part.geometry.clone().applyMatrix4(part.matrix);
                geo.deleteAttribute("uv");
                const rgb=new Float32Array(geo.attributes.position.count*3);
                for(let i=0;i<rgb.length;i+=3)part.material.color.toArray(rgb,i);
                geo.setAttribute("color",new T.BufferAttribute(rgb,3));
                return geo;
            });
            const combined=new T.Mesh(mergeGeometries(pieces),material);
            combined.castShadow=casts;
            combined.receiveShadow=true;
            parent.remove(...parts);
            parent.add(combined);
        }
    }
}
