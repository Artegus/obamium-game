import { FC } from 'react'
import { useGLTF } from '@react-three/drei'
import { Material } from 'three';
import { ModelGLTF, ObjectData } from '../../lib/threejs/types';

type PistolModelProps = {}

interface Nodes {
    SciFi_gun_smg007: ObjectData;
    Cube029: ObjectData;
    Cube029_1: ObjectData;
    SciFi_gun_smg005: ObjectData;
    Cube027: ObjectData;
    Cube027_1: ObjectData;
    Cube027_2: ObjectData;
}

interface Materials {
    Gun_metal: Material;
    Material: Material;
    'Material.001': Material;
    'Material.002': Material;
}

interface PistolModelGLTF extends ModelGLTF<Nodes, Materials> {}

const SCALE = 3;

export const PistolModel: FC<PistolModelProps> = () => {
    const { nodes, materials } = useGLTF('/assets/guns/pistol_poly_gltf/pistol_poly_v0.gltf') as unknown as PistolModelGLTF;
    return (
        <group position={[0.3, -0.1, 0.2]} dispose={null}>
            <mesh
                castShadow
                receiveShadow
                geometry={nodes.SciFi_gun_smg007.geometry}
                material={materials.Gun_metal}
                position={[0.001, -0.007, 0.035]}
                rotation={[Math.PI, -0.004, Math.PI]}
                scale={SCALE}
            />
            <group position={[0.001, -0.007, 0.035]} rotation={[Math.PI, -0.004, Math.PI]} scale={SCALE}>
                <mesh
                    castShadow
                    receiveShadow
                    geometry={nodes.Cube029.geometry}
                    material={materials.Gun_metal}
                />
                <mesh
                    castShadow
                    receiveShadow
                    geometry={nodes.Cube029_1.geometry}
                    material={materials['Material.002']}
                />
            </group>
            <mesh
                castShadow
                receiveShadow
                geometry={nodes.SciFi_gun_smg005.geometry}
                material={materials.Gun_metal}
                position={[0.001, 0.018, -0.098]}
                rotation={[Math.PI, -0.004, Math.PI]}
                scale={SCALE}
            />
            <group position={[0.001, -0.007, 0.035]} rotation={[Math.PI, -0.004, Math.PI]} scale={SCALE}>
                <mesh
                    castShadow
                    receiveShadow
                    geometry={nodes.Cube027.geometry}
                    material={materials.Gun_metal}
                />
                <mesh
                    castShadow
                    receiveShadow
                    geometry={nodes.Cube027_1.geometry}
                    material={materials['Material.001']}
                />
                <mesh
                    castShadow
                    receiveShadow
                    geometry={nodes.Cube027_2.geometry}
                    material={materials['Material.002']}
                />
            </group>
        </group>
    )
}

useGLTF.preload('/assets/guns/pistol_poly_gltf/pistol_poly_v0.gltf')