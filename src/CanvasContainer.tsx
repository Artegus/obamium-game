import { Canvas } from '@react-three/fiber'
import { ComponentProps, FC, PropsWithChildren } from 'react'

type CameraType = ComponentProps<typeof Canvas>['camera'];

type CanvasContainerProps = {
    camera: CameraType
} & PropsWithChildren

export const CanvasContainer: FC<CanvasContainerProps> = ({
    children,
    camera
}) => {
    return (
        <Canvas camera={camera} dpr={window.devicePixelRatio} style={{ borderRadius: '10px', zIndex: 2}} shadows >
            {children}
        </Canvas>
    )
}
