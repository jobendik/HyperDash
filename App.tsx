import React, { useState } from 'react';
import { GameMode } from './types';
import GameCanvas from './components/GameCanvas';
import { Gamepad2, Users, Trophy, Play } from 'lucide-react';
import { audioSys } from './services/audioService';

enum AppState {
    MENU,
    PLAYING,
    GAMEOVER
}

const App: React.FC = () => {
    const [state, setState] = useState<AppState>(AppState.MENU);
    const [mode, setMode] = useState<GameMode>('SINGLE');
    const [scores, setScores] = useState({ p1: 0, p2: 0 });
    const [highScore, setHighScore] = useState(() => parseInt(localStorage.getItem('hd_highscore') || '0'));

    const startGame = (selectedMode: GameMode) => {
        audioSys.init();
        audioSys.playCoin(); // Affirmation sound
        setMode(selectedMode);
        setState(AppState.PLAYING);
    };

    const handleGameOver = (finalScores: { p1: number, p2: number }) => {
        setScores(finalScores);
        setState(AppState.GAMEOVER);
        const max = Math.max(finalScores.p1, finalScores.p2);
        if (max > highScore) {
            setHighScore(max);
            localStorage.setItem('hd_highscore', max.toString());
        }
    };

    return (
        <div className="relative w-full h-full bg-black overflow-hidden font-ui text-white select-none">
            <div className="scanlines absolute inset-0 pointer-events-none z-50 opacity-30"></div>
            <div className="vignette absolute inset-0 pointer-events-none z-40"></div>
            
            {state === AppState.PLAYING && (
                <GameCanvas mode={mode} onGameOver={handleGameOver} />
            )}

            {state === AppState.MENU && (
                <div className="absolute inset-0 flex items-center justify-center z-50 bg-black/60 backdrop-blur-sm">
                    <div className="max-w-2xl w-full p-8 border-4 border-white/10 rounded-3xl bg-black/80 shadow-[0_0_50px_rgba(255,0,222,0.3)] text-center transform hover:scale-105 transition-transform duration-500">
                        <h1 className="font-display text-7xl md:text-8xl italic text-transparent bg-clip-text bg-gradient-to-br from-fuchsia-500 to-cyan-400 drop-shadow-[5px_5px_0_rgba(255,0,222,0.5)] mb-8 animate-pulse">
                            HYPER DASH <span className="block text-4xl text-white mt-2 not-italic tracking-widest opacity-80">RIVALS</span>
                        </h1>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                            <button 
                                onClick={() => startGame('SINGLE')}
                                className="group relative overflow-hidden bg-gradient-to-r from-fuchsia-900 to-fuchsia-700 p-6 rounded-xl hover:from-fuchsia-600 hover:to-fuchsia-500 transition-all border border-fuchsia-500/50"
                            >
                                <div className="relative z-10 flex flex-col items-center">
                                    <Gamepad2 size={48} className="mb-4 text-fuchsia-200 group-hover:scale-110 transition-transform" />
                                    <span className="text-2xl font-bold mb-2">SOLO RUN</span>
                                    <span className="text-sm text-fuchsia-200 opacity-70">Chase the High Score</span>
                                </div>
                                <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
                            </button>

                            <button 
                                onClick={() => startGame('MULTI_LOCAL')}
                                className="group relative overflow-hidden bg-gradient-to-r from-cyan-900 to-cyan-700 p-6 rounded-xl hover:from-cyan-600 hover:to-cyan-500 transition-all border border-cyan-500/50"
                            >
                                <div className="relative z-10 flex flex-col items-center">
                                    <Users size={48} className="mb-4 text-cyan-200 group-hover:scale-110 transition-transform" />
                                    <span className="text-2xl font-bold mb-2">VS BATTLE</span>
                                    <span className="text-sm text-cyan-200 opacity-70">Local Split Screen</span>
                                </div>
                                <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
                            </button>
                        </div>

                        <div className="text-white/50 text-sm space-y-2 bg-white/5 p-4 rounded-lg">
                            <p><span className="text-fuchsia-400 font-bold">P1:</span> SPACE to Jump, S to Slam</p>
                            <p><span className="text-cyan-400 font-bold">P2:</span> UP Arrow to Jump, DOWN to Slam</p>
                        </div>
                    </div>
                </div>
            )}

            {state === AppState.GAMEOVER && (
                <div className="absolute inset-0 flex items-center justify-center z-50 bg-black/80 backdrop-blur-md">
                    <div className="max-w-lg w-full p-8 rounded-3xl border-2 border-red-500/50 bg-black shadow-[0_0_100px_rgba(255,0,0,0.4)] text-center">
                        <h2 className="font-display text-6xl text-red-500 italic mb-2 drop-shadow-[3px_3px_0_#fff]">CRASHED</h2>
                        
                        {mode === 'SINGLE' ? (
                            <div className="mb-8">
                                <div className="text-gray-400 text-xl uppercase tracking-widest mb-1">Final Score</div>
                                <div className="text-7xl font-bold text-white mb-4">{scores.p1}</div>
                                <div className="inline-flex items-center gap-2 text-yellow-400 bg-yellow-400/10 px-4 py-2 rounded-full border border-yellow-400/30">
                                    <Trophy size={20} />
                                    <span className="font-bold">BEST: {highScore}</span>
                                </div>
                            </div>
                        ) : (
                            <div className="mb-8 space-y-6">
                                <div className="flex justify-around items-end">
                                    <div className="text-center">
                                        <div className="text-fuchsia-500 font-bold mb-2">PLAYER 1</div>
                                        <div className={`text-5xl font-display ${scores.p1 > scores.p2 ? 'text-yellow-400 scale-110' : 'text-white'}`}>
                                            {scores.p1}
                                        </div>
                                    </div>
                                    <div className="text-2xl font-bold text-gray-600">VS</div>
                                    <div className="text-center">
                                        <div className="text-cyan-500 font-bold mb-2">PLAYER 2</div>
                                        <div className={`text-5xl font-display ${scores.p2 > scores.p1 ? 'text-yellow-400 scale-110' : 'text-white'}`}>
                                            {scores.p2}
                                        </div>
                                    </div>
                                </div>
                                <div className="text-2xl font-display text-white uppercase">
                                    {scores.p1 > scores.p2 ? <span className="text-fuchsia-500">Player 1 WINS!</span> : 
                                     scores.p2 > scores.p1 ? <span className="text-cyan-500">Player 2 WINS!</span> : 
                                     "DRAW GAME"}
                                </div>
                            </div>
                        )}

                        <button 
                            onClick={() => startGame(mode)}
                            className="w-full bg-white text-black font-black text-2xl py-4 rounded-full hover:scale-105 transition-transform flex items-center justify-center gap-2 shadow-lg hover:shadow-white/50"
                        >
                            <Play fill="black" /> RETRY
                        </button>
                        
                        <button 
                            onClick={() => setState(AppState.MENU)}
                            className="mt-4 text-gray-500 hover:text-white text-sm uppercase tracking-widest hover:underline"
                        >
                            Back to Menu
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default App;