import { WalletMultiButton } from '@solana/wallet-adapter-react-ui'
import { FC } from 'react'

import './sidebar.css'

type SidebarProps = {

}

export const Sidebar: FC<SidebarProps> = ({ }) => {
    return (
        <div id='sidebar' >
            <div className='sidebar-wallet-connect' >
                <WalletMultiButton />
            </div>
            <div className='sidebar-account-score'>
                
            </div>
        </div>
    )
}
