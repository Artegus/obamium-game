import { FC } from 'react'
import { Sidebar } from './components/sidebar/Sidebar';
import { SolWalletContext } from './contexts/SolWalletContext';
import { GameContainer } from './components/GameContainer/GameContainer';

export const App: FC = () => {

	return (
		<div id='main-container'>
			<SolWalletContext>
					<div id='wrapper-game'>
						<Sidebar />
						<GameContainer />
					</div>
			</SolWalletContext>
		</div>
	)
}
