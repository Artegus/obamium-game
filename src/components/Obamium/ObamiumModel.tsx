import { FC } from 'react'
import { useGLTF } from '@react-three/drei'
import { GroupProps } from '@react-three/fiber';

type ObamiumModelProps = {

} & GroupProps;

export const ObamiumModel: FC<ObamiumModelProps> = (props) => {

    const { nodes, materials } = useGLTF('/assets/obamium/obama/final_obama.gltf') as any;

    return (
        <group {...props} dispose={null}>
            <mesh
                castShadow
                receiveShadow
                geometry={nodes.bottom.geometry}
                material={materials.bottom}
                position={[0, -0.57, 0]}
                rotation={[0, Math.PI / 4, 0]}
                scale={[0.711, 0.775, 0.711]}
            />
            <mesh
                castShadow
                receiveShadow
                geometry={nodes.front.geometry}
                material={materials.front}
                position={[0, -0.57, 0]}
                rotation={[0, Math.PI / 4, 0]}
                scale={[0.711, 0.775, 0.711]}
            />
            <mesh
                castShadow
                receiveShadow
                geometry={nodes.sides.geometry}
                material={materials.Material}
                position={[0, -0.57, 0]}
                rotation={[0, Math.PI / 4, 0]}
                scale={[0.711, 0.775, 0.711]}
            />
            <mesh
                castShadow
                receiveShadow
                geometry={nodes.back.geometry}
                material={materials.back}
                position={[0, -0.57, 0]}
                rotation={[0, Math.PI / 4, 0]}
                scale={[0.711, 0.775, 0.711]}
            />
            <mesh
                castShadow
                receiveShadow
                geometry={nodes.sides001.geometry}
                material={materials.Material}
                position={[0, -0.57, 0]}
                rotation={[0, -Math.PI / 4, 0]}
                scale={[0.711, 0.775, 0.711]}
            />
        </group>
    )
}

useGLTF.preload('/assets/obamium/obama/final_obama.gltf')