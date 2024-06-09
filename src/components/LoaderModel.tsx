import { Html, useProgress } from "@react-three/drei"

export function Loader() {
    const progress = useProgress(state => state.progress);
    
    console.log(progress);
    return <Html center color="white" style={{ color: 'white' }}>{progress} % loaded</Html>
}