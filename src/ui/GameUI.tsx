import { FC, memo } from 'react'
import { useWeaponsStore } from '../stores/weaponsStore'
import { getWeaponDefinition } from '../components/Guns/weapons';

type GameUIProps = {

}

const Aim: FC = memo(() => {
    return <div id='aim'></div>
})

const AmmoInfo: FC = () => {
    
    const weapon = useWeaponsStore(state => state.getWeapon());

    return (
        <div id='ammo-info'>
            <div>
                <span className={`ammo-text audiowide-regular ${weapon.ammo === 0 && 'reload-warning'}`} >{weapon.ammo}</span><span className='ammo-text audiowide-regular'>/</span><span className='ammo-text audiowide-regular'>{weapon.capacity}</span>
            </div>
        </div>
    )
}

export const GameUI: FC<GameUIProps> = ({

}) => {
    return (
        <>
            <AmmoInfo />
            <Aim />
        </>
    )
}
