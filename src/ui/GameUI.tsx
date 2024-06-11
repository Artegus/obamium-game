import { FC, memo } from 'react'
import { useWeaponsStore } from '../stores/weaponsStore'
import { getWeaponDefinition } from '../components/Guns/weapons';

type GameUIProps = {

}

const Aim: FC = memo(() => {
    return <div id='aim'></div>
})

const AmmoInfo: FC = () => {
    const isReloading = useWeaponsStore(state => state.isReloading);
    const weapon = useWeaponsStore(state => state.getWeapon());
    const weaponId = useWeaponsStore(state => state.weaponSelected);
    const weaponDef = getWeaponDefinition(weaponId);

    return (
        <div id='ammo-info'>
            <div>
                <span className='ammo-text audiowide-regular' >{weapon.ammo}</span><span className='ammo-text audiowide-regular'>/</span><span className='ammo-text audiowide-regular'>{weaponDef.capacity}</span>
            </div>
            {weapon.ammo === 0 && <p className='audiowide-regular' >Reload!!</p>}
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
