import { FC } from 'react'
import { useGLTF } from '@react-three/drei'
import { Material } from 'three';
import { ModelGLTF, ObjectData } from '../../lib/threejs/types';


interface Nodes {
    Cube015: ObjectData;
    Cube015_1: ObjectData;
    Cube015_2: ObjectData;
    SciFi_gun_smg003: ObjectData;
}

interface Materials {
    Gun_metal: Material;
    Material: Material;
    'Material.001': Material;
    'Material.002': Material;
}

interface RifleModelGLTF extends ModelGLTF<Nodes, Materials> {}

export const RifleModel: FC = () => {
    const { nodes, materials } = useGLTF('/assets/guns/rifle_poly_gltf_v2/rifle_poly_v2.gltf') as unknown as RifleModelGLTF;
    return (
        <group position={[0.4, -0.2, 0.3]} dispose={null}>
            <mesh
                castShadow
                receiveShadow
                geometry={nodes.SciFi_gun_smg003.geometry}
                material={materials.Gun_metal}
                position={[0, -0.107, -0.081]}
                rotation={[Math.PI, -0.004, Math.PI]}
                scale={1.3 * 3.2}
            />
            <group position={[0, 0.004, 0.027]} rotation={[Math.PI, -0.004, Math.PI]} scale={1.3 * 3.2}>
                <mesh
                    castShadow
                    receiveShadow
                    geometry={nodes.Cube015.geometry}
                    material={materials.Gun_metal}
                />
                <mesh
                    castShadow
                    receiveShadow
                    geometry={nodes.Cube015_1.geometry}
                    material={materials['Material.001']}
                />
                <mesh
                    castShadow
                    receiveShadow
                    geometry={nodes.Cube015_2.geometry}
                    material={materials['Material.002']}
                />
            </group>
        </group>
    )
}

useGLTF.preload('/assets/guns/rifle_poly_gltf_v2/rifle_poly_v2.gltf')