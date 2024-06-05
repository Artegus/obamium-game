import { GroupProps } from '@react-three/fiber';
import { FC } from 'react'
import { AkModel } from './Ak47Model';

type Ak47WeaponProps = {

} & GroupProps;

export const Weapon: FC<Ak47WeaponProps> = (props) => {
    return (
        <group {...props} >
            <AkModel />
        </group>
    )
}
