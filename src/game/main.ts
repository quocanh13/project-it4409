import { AUTO, Game, Scale } from 'phaser';
import { GameScene } from './scenes/GameScene';

//  Find out more information about the Game Config at:
//  https://docs.phaser.io/api-documentation/typedef/types-core#gameconfig
const config: Phaser.Types.Core.GameConfig = {
    type: AUTO,
    width: 1500,
    height: 1000,
    scale: { mode: Scale.RESIZE },
    pixelArt: true,
    physics: {
        default: 'arcade',
        arcade: {
            gravity : {x: 0, y: 0},
            debug: false,
        },
    },
    backgroundColor: '#314832',
    scene: [GameScene]
};

const StartGame = (parent: string) => {

    return new Game({ ...config, parent });

}

export default StartGame;
