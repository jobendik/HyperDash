import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from '../game/Engine';
import { GameMode, PlayerEntity } from '../types';

interface GameCanvasProps {
    mode: GameMode;
    onGameOver: (scores: {p1: number, p2: number}) => void;
}

const GameCanvas: React.FC<GameCanvasProps> = ({ mode, onGameOver }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const engineRef = useRef<GameEngine | null>(null);
    const requestRef = useRef<number>();
    const [p1Score, setP1Score] = useState(0);
    const [p2Score, setP2Score] = useState(0);
    const [p1Combo, setP1Combo] = useState(1);
    const [p2Combo, setP2Combo] = useState(1);

    // Setup Engine
    useEffect(() => {
        engineRef.current = new GameEngine(mode);
        const engine = engineRef.current;
        
        const handleResize = () => {
            if (canvasRef.current) {
                canvasRef.current.width = window.innerWidth;
                canvasRef.current.height = window.innerHeight;
                engine.resize(window.innerWidth, window.innerHeight);
            }
        };
        
        window.addEventListener('resize', handleResize);
        handleResize();
        engine.start();

        const loop = () => {
            if (!engine.active) {
                // Check scores once ended
                const p1 = engine.players.find(p => p.id === 1);
                const p2 = engine.players.find(p => p.id === 2);
                onGameOver({
                    p1: p1 ? Math.floor(p1.score) : 0,
                    p2: p2 ? Math.floor(p2.score) : 0
                });
                return;
            }

            engine.update();
            
            // Update React UI State (Throttled naturally by React batching, but ideally simpler)
            // We update local state for score display
            const p1 = engine.players.find(p => p.id === 1);
            const p2 = engine.players.find(p => p.id === 2);
            if(p1) { setP1Score(Math.floor(p1.score)); setP1Combo(p1.combo); }
            if(p2) { setP2Score(Math.floor(p2.score)); setP2Combo(p2.combo); }

            draw(engine);
            requestRef.current = requestAnimationFrame(loop);
        };
        
        requestRef.current = requestAnimationFrame(loop);

        return () => {
            window.removeEventListener('resize', handleResize);
            if (requestRef.current) cancelAnimationFrame(requestRef.current);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode, onGameOver]);

    // Input Handlers
    useEffect(() => {
        const handleDown = (e: KeyboardEvent) => {
            const eng = engineRef.current;
            if(!eng) return;
            
            // Player 1
            if (e.code === 'Space' || e.code === 'KeyW') eng.input(1, 'jump');
            if (e.code === 'KeyS') eng.input(1, 'slam');

            // Player 2 (Only in Multi)
            if (mode === 'MULTI_LOCAL') {
                if (e.code === 'ArrowUp') eng.input(2, 'jump');
                if (e.code === 'ArrowDown') eng.input(2, 'slam');
            }
        };
        
        const handleTouch = (e: TouchEvent) => {
             // Simple touch fallback for P1 (Multi requires keyboard currently)
             // Split screen touch controls are complex to implement robustly in one go
             // So we default touch to P1
             const eng = engineRef.current;
             if(eng) eng.input(1, 'jump');
        };

        window.addEventListener('keydown', handleDown);
        window.addEventListener('touchstart', handleTouch);
        
        return () => {
            window.removeEventListener('keydown', handleDown);
            window.removeEventListener('touchstart', handleTouch);
        };
    }, [mode]);

    const draw = (engine: GameEngine) => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;

        const { width, height } = canvas;

        // Clear
        ctx.fillStyle = '#050505';
        ctx.fillRect(0, 0, width, height);

        if (mode === 'SINGLE') {
            drawViewport(ctx, engine, engine.players[0], 0, 0, width, height);
        } else {
            // Split Screen
            // Top Half (Player 1)
            drawViewport(ctx, engine, engine.players[0], 0, 0, width, height / 2);
            // Bottom Half (Player 2)
            drawViewport(ctx, engine, engine.players[1], 0, height / 2, width, height / 2);
            
            // Separator Line
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(0, height / 2);
            ctx.lineTo(width, height / 2);
            ctx.stroke();
        }
    };

    const drawViewport = (
        ctx: CanvasRenderingContext2D, 
        engine: GameEngine, 
        targetPlayer: PlayerEntity | undefined,
        vx: number, vy: number, vw: number, vh: number
    ) => {
        if(!targetPlayer) return;

        ctx.save();
        
        // Clip to viewport
        ctx.beginPath();
        ctx.rect(vx, vy, vw, vh);
        ctx.clip();

        // Background Gradient
        const grad = ctx.createLinearGradient(0, vy, 0, vy + vh);
        grad.addColorStop(0, '#110011');
        grad.addColorStop(1, '#050005');
        ctx.fillStyle = grad;
        ctx.fillRect(vx, vy, vw, vh);

        // Camera Transform
        let camX = (Math.random() - 0.5) * engine.cameraShake;
        let camY = (Math.random() - 0.5) * engine.cameraShake;
        
        // Translate to center of viewport
        ctx.translate(vx + vw/2, vy + vh/2);
        // Apply shake
        ctx.translate(camX, camY);
        
        // World translation (centered on X, fixed ground on Y)
        // In this game, player stays mostly fixed X, world moves left.
        // But for visuals, we center the scene around the player's x-ish?
        // Actually, the engine moves obstacles left. Player stays at 0.2 width.
        // We need to adjust Y so the ground is near the bottom of this viewport.
        
        // Calculate scale to fit viewport height if needed, but we use engine scale
        const groundOffset = vy + vh - (engine.height - 120 * engine.scale); // Offset to align global coordinates to local viewport bottom
        
        // Wait, our engine coordinates are global (0 to windowHeight).
        // In split screen, we want to map the global view to the smaller viewport.
        // Easiest way: Translate UP so the ground is at the bottom of the viewport.
        // Global Ground Y = engine.height - 120*scale.
        // Local Viewport Bottom = vh/2.
        // We want Global Ground Y to appear at vh - 20px?
        
        // Let's just Translate -vy to normalize 0,0 to top-left, then render normally? 
        // No, because we are rendering the same world twice.
        // If we render normally, the player is at Y = 800. In the top viewport (h=450), they are offscreen.
        
        // Fix: Translate Y so the player is centered vertically in the viewport relative to the ground.
        const playerBaseY = engine.height - 120 * engine.scale; // Where the ground is
        const viewBaseY = vh - 60 * engine.scale; // Where we want the ground in the viewport
        
        const yOffset = viewBaseY - playerBaseY;
        
        ctx.translate(-engine.width/2, -engine.height/2 - yOffset/2); // Center Camera
        
        // We also need to offset Y by the viewport position inverted, plus the alignment adjustment
        ctx.translate(0, -yOffset); // This is getting tricky math-wise.
        
        // Simplified Approach:
        // Reset Transform to top-left of viewport
        ctx.setTransform(1, 0, 0, 1, 0, 0); 
        ctx.translate(vx, vy);
        
        // Draw Background shapes
        engine.bgShapes.forEach(s => {
            ctx.save();
            // Parallax X is handled in engine
            // Remap Y to fit viewport
            const relativeY = (s.y / engine.height) * vh;
            ctx.translate(s.x, relativeY);
            ctx.rotate(s.rotation);
            ctx.strokeStyle = `rgba(255,255,255,${0.05/s.z})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            if(s.type === 'square') ctx.strokeRect(-s.size/2, -s.size/2, s.size, s.size);
            else {
                ctx.moveTo(0, -s.size/2); ctx.lineTo(s.size/2, s.size/2); ctx.lineTo(-s.size/2, s.size/2); ctx.closePath(); ctx.stroke();
            }
            ctx.restore();
        });
        
        // Camera Shake (Manual application here)
        ctx.translate(camX, camY);

        // The Ground
        const localGroundY = vh - 40 * engine.scale;
        
        // Grid Effect
        ctx.strokeStyle = '#440044';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const bgOffset = (engine.frame * engine.speed * 0.5) % (100 * engine.scale);
        
        // Vertical Lines
        for(let x = -bgOffset; x < vw; x += 100 * engine.scale) {
            ctx.moveTo(x, localGroundY);
            ctx.lineTo((x - vw/2)*3 + vw/2, vh);
        }
        // Horizontal Lines (Perspective)
        for(let i=0; i<8; i++) {
            let y = localGroundY + (Math.pow(i, 1.5) * 10 * engine.scale);
            ctx.moveTo(0, y); ctx.lineTo(vw, y);
        }
        ctx.stroke();
        
        // Draw Ground Surface
        ctx.fillStyle = '#050005';
        ctx.fillRect(0, localGroundY, vw, vh - localGroundY);
        ctx.strokeStyle = targetPlayer.color;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(0, localGroundY); ctx.lineTo(vw, localGroundY); ctx.stroke();
        
        // We need a function to map Global Y to Local Y
        const mapY = (globalY: number) => {
            const distFromGround = (engine.height - 120 * engine.scale) - globalY;
            return localGroundY - distFromGround;
        };

        // Draw Player
        if (!targetPlayer.isDead) {
            ctx.save();
            const py = mapY(targetPlayer.y + targetPlayer.h) - targetPlayer.h; // Align bottom
            ctx.translate(targetPlayer.x + targetPlayer.w/2, py + targetPlayer.h/2);
            ctx.rotate(targetPlayer.angle);
            ctx.scale(targetPlayer.squashX, targetPlayer.squashY);
            
            // Shadow / Glow
            ctx.shadowBlur = targetPlayer.hyperModeTimer > 0 ? 40 : 20;
            ctx.shadowColor = targetPlayer.hyperModeTimer > 0 ? '#fff' : targetPlayer.color;
            
            ctx.fillStyle = targetPlayer.hyperModeTimer > 0 ? `hsl(${Date.now()/2%360},100%,60%)` : targetPlayer.color;
            ctx.fillRect(-targetPlayer.w/2, -targetPlayer.h/2, targetPlayer.w, targetPlayer.h);
            
            // Eye
            ctx.fillStyle = '#000';
            ctx.fillRect(5 * engine.scale, -5 * engine.scale, 10 * engine.scale, 10 * engine.scale);
            ctx.restore();

            // Trail
            targetPlayer.trail.forEach(t => {
                 const ty = mapY(t.y + targetPlayer.h) - targetPlayer.h;
                 ctx.save();
                 ctx.translate(t.x + targetPlayer.w/2, ty + targetPlayer.h/2);
                 ctx.rotate(t.angle);
                 ctx.scale(t.sx, t.sy);
                 ctx.globalAlpha = t.life * 0.5;
                 ctx.fillStyle = targetPlayer.isSlamming ? '#fff' : targetPlayer.color;
                 ctx.fillRect(-targetPlayer.w/2, -targetPlayer.h/2, targetPlayer.w, targetPlayer.h);
                 ctx.restore();
            });
        } else {
            // Draw Dead Marker
             ctx.fillStyle = '#333';
             ctx.font = '20px Arial';
             ctx.fillText("ELIMINATED", targetPlayer.x, localGroundY - 50);
        }
        
        // Draw Obstacles
        engine.obstacles.forEach(o => {
            const oy = mapY(o.y + o.h) - o.h;
            ctx.fillStyle = o.color;
            ctx.shadowBlur = 15;
            ctx.shadowColor = o.color;
            
            if(o.type === 1) { // Floating
                ctx.save();
                ctx.translate(o.x + o.w/2, oy + o.h/2);
                ctx.rotate(o.pulse * 0.1);
                ctx.fillRect(-o.w/2, -o.h/2, o.w, o.h);
                ctx.restore();
            } else {
                ctx.beginPath();
                ctx.moveTo(o.x, oy + o.h);
                ctx.lineTo(o.x + o.w/2, oy);
                ctx.lineTo(o.x + o.w, oy + o.h);
                ctx.fill();
            }
            ctx.shadowBlur = 0;
        });
        
        // Draw Collectibles
        engine.collectibles.forEach(c => {
             const cy = mapY(c.y + c.h) - c.h;
             const cx = c.x + c.w/2;
             const cyCenter = cy + c.h/2;
             
             ctx.shadowBlur = 20;
             ctx.shadowColor = c.type === 'coin' ? '#ffe600' : '#fff';
             ctx.fillStyle = c.type === 'coin' ? '#ffe600' : '#fff';
        
            if(c.type === 'coin') {
                ctx.beginPath(); ctx.arc(cx, cyCenter, c.w/2, 0, Math.PI*2); ctx.fill();
            } else {
                ctx.save(); ctx.translate(cx, cyCenter); ctx.rotate(c.t);
                ctx.fillRect(-c.w/2, -c.h/2, c.w, c.h);
                ctx.restore();
            }
            ctx.shadowBlur = 0;
        });
        
        // Particles
        engine.particles.forEach(p => {
             const py = mapY(p.y);
             ctx.globalAlpha = Math.max(0, p.life);
             ctx.fillStyle = p.color;
             ctx.beginPath();
             ctx.arc(p.x, py, Math.max(0, p.size * p.life), 0, Math.PI*2);
             ctx.fill();
             ctx.globalAlpha = 1;
        });

        // Texts
        engine.texts.forEach(t => {
            const ty = mapY(t.y);
            ctx.save();
            ctx.globalAlpha = Math.max(0, t.life);
            ctx.fillStyle = t.color;
            ctx.font = `italic 900 ${t.size}px "Black Ops One"`;
            ctx.textAlign = "center";
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 5;
            ctx.strokeText(t.text, t.x, ty);
            ctx.fillText(t.text, t.x, ty);
            ctx.restore();
        });

        ctx.restore();
    };

    return (
        <>
            <canvas ref={canvasRef} className="block w-full h-full absolute top-0 left-0 z-0" />
            
            {/* HUD */}
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none z-10">
                {/* P1 HUD */}
                <div className={`absolute top-4 left-4 font-display transition-all ${mode === 'MULTI_LOCAL' ? 'scale-75 origin-top-left' : ''}`}>
                    <div className="text-6xl text-transparent bg-clip-text bg-gradient-to-b from-white to-gray-400 drop-shadow-[0_0_10px_rgba(255,255,255,0.5)] tracking-tighter">
                        {p1Score}
                    </div>
                    {p1Combo > 1 && (
                        <div className="text-3xl text-yellow-400 italic -rotate-6 drop-shadow-md">x{p1Combo}</div>
                    )}
                </div>

                {/* P2 HUD (Only Multi) */}
                {mode === 'MULTI_LOCAL' && (
                    <div className="absolute bottom-4 right-4 font-display text-right scale-75 origin-bottom-right">
                        <div className="text-6xl text-transparent bg-clip-text bg-gradient-to-b from-cyan-200 to-cyan-600 drop-shadow-[0_0_10px_rgba(0,255,255,0.5)] tracking-tighter">
                            {p2Score}
                        </div>
                        {p2Combo > 1 && (
                            <div className="text-3xl text-cyan-400 italic rotate-6 drop-shadow-md">x{p2Combo}</div>
                        )}
                        <div className="text-cyan-400 text-xl font-ui mt-2">PLAYER 2</div>
                    </div>
                )}
                
                {mode === 'MULTI_LOCAL' && (
                     <div className="absolute top-4 left-4 mt-24 text-fuchsia-500 text-xl font-ui font-bold">PLAYER 1</div>
                )}
            </div>
        </>
    );
};

export default GameCanvas;