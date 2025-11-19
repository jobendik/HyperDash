import { Collectible, FloatingText, GameMode, Obstacle, Particle, PlayerEntity, BackgroundShape } from '../types';
import { audioSys } from '../services/audioService';

export class GameEngine {
    width: number = 0;
    height: number = 0;
    scale: number = 1;
    
    players: PlayerEntity[] = [];
    obstacles: Obstacle[] = [];
    collectibles: Collectible[] = [];
    particles: Particle[] = [];
    texts: FloatingText[] = [];
    bgShapes: BackgroundShape[] = [];
    
    speed: number = 0;
    frame: number = 0;
    gravity: number = 0;
    cameraShake: number = 0;
    
    mode: GameMode = 'SINGLE';
    active: boolean = false;

    constructor(mode: GameMode) {
        this.mode = mode;
    }

    resize(w: number, h: number) {
        this.width = w;
        this.height = h;
        this.scale = Math.min(w / 400, h / 800);
        this.gravity = 1.0 * this.scale;
        
        // Update ground Y for existing players
        this.players.forEach(p => {
             // In split screen, the ground is relative to the viewport height, but we calculate physics globally then render with offset
             // To simplify, we simulate the world as full height, but for split screen we might need logic adjustments.
             // For this implementation, we will simulate 2 parallel full worlds logic-wise
        });
    }

    start() {
        this.active = true;
        this.frame = 0;
        this.speed = 8 * this.scale;
        this.cameraShake = 0;
        this.obstacles = [];
        this.collectibles = [];
        this.particles = [];
        this.texts = [];
        this.bgShapes = [];

        // Initialize Players
        this.players = [];
        this.addPlayer(1, '#ff00de');
        if (this.mode === 'MULTI_LOCAL') {
            this.addPlayer(2, '#00ffea');
        }
    }

    addPlayer(id: number, color: string) {
        const p: PlayerEntity = {
            id,
            x: this.width * 0.2,
            y: 0, // Set in update
            w: 40 * this.scale,
            h: 40 * this.scale,
            vx: 0,
            vy: 0,
            color,
            isGrounded: true,
            jumps: 0,
            isSlamming: false,
            isDead: false,
            angle: 0,
            squashX: 1,
            squashY: 1,
            trail: [],
            score: 0,
            combo: 1,
            comboTimer: 0,
            hyperModeTimer: 0
        };
        // Initial position
        p.y = (this.height - 120 * this.scale) - p.h;
        this.players.push(p);
    }

    input(playerId: number, action: 'jump' | 'slam') {
        if (!this.active) return;
        
        const p = this.players.find(pl => pl.id === playerId);
        if (!p || p.isDead) return;

        if (action === 'jump') {
            if (p.jumps < 2) {
                p.vy = p.jumps === 0 ? -18 * this.scale : -15 * this.scale;
                p.jumps++;
                p.isGrounded = false;
                p.isSlamming = false;
                p.squashX = 0.7; p.squashY = 1.3;
                
                if(p.jumps === 1) audioSys.playJump();
                else {
                    audioSys.playDoubleJump();
                    p.angle = 0;
                    this.spawnParticles(p.x, p.y + p.h, '#fff', 10, 5);
                }
            }
        } else if (action === 'slam') {
             if (!p.isGrounded) {
                p.vy = 35 * this.scale;
                p.isSlamming = true;
                p.squashX = 0.5; p.squashY = 1.5;
                audioSys.playSlam();
            }
        }
    }

    update() {
        if (!this.active) return;

        this.frame++;
        this.speed += 0.002 * this.scale;

        // Spawn Logic (Shared World)
        this.spawnEntities();

        // Update Players
        let activePlayers = 0;
        this.players.forEach(p => {
            if (!p.isDead) {
                this.updatePlayer(p);
                activePlayers++;
            }
        });

        if (activePlayers === 0) {
            this.active = false;
        }

        // Update Background
        this.bgShapes.forEach(s => {
            s.x -= this.speed * (1/s.z);
            s.rotation += s.rotSpeed;
        });
        this.bgShapes = this.bgShapes.filter(s => s.x > -200);

        // Update Entities
        this.obstacles.forEach(o => {
            o.x -= this.speed;
            o.pulse += 0.2;
        });
        this.obstacles = this.obstacles.filter(o => !o.markedForDeletion && o.x > -200);

        this.collectibles.forEach(c => {
            c.x -= this.speed;
            c.t += 0.1;
            c.y += Math.sin(c.t) * 1 * this.scale;
        });
        this.collectibles = this.collectibles.filter(c => !c.markedForDeletion && c.x > -200);

        // Particles
        this.particles.forEach(part => {
            part.x += part.vx;
            part.y += part.vy;
            if (part.type === 'gravity') part.vy += 0.2 * this.scale;
            part.vx *= 0.95; part.vy *= 0.95;
            part.life -= part.decay;
        });
        this.particles = this.particles.filter(p => p.life > 0);

        // Text
        this.texts.forEach(t => {
            t.y += t.vy;
            t.life -= 0.02;
            t.vy *= 0.9;
        });
        this.texts = this.texts.filter(t => t.life > 0);

        // Shake Decay
        this.cameraShake *= 0.9;
        if(this.cameraShake < 1) this.cameraShake = 0;
    }

    updatePlayer(p: PlayerEntity) {
        const groundY = this.height - 120 * this.scale;

        p.vy += this.gravity;
        if(p.isSlamming) p.vy += 1 * this.scale;
        p.y += p.vy;
        p.score += 0.1;

        // HyperMode
        if (p.hyperModeTimer > 0) {
            p.hyperModeTimer--;
        }
        if (p.combo > 1) {
            p.comboTimer--;
            if(p.comboTimer <= 0) p.combo = 1;
        }

        // Ground Collision
        if (p.y + p.h >= groundY) {
            p.y = groundY - p.h;
            if (!p.isGrounded) {
                p.squashX = 1.4; p.squashY = 0.6;
                p.jumps = 0;
                if (p.isSlamming) {
                    this.cameraShake = 10;
                    this.spawnParticles(p.x + p.w/2, p.y + p.h, p.color, 20, 10, 'gravity');
                    audioSys.playExplosion();
                    this.checkSlamDamage(p);
                }
            }
            p.isGrounded = true;
            p.isSlamming = false;
            p.vy = 0;
            p.angle = Math.round(p.angle / (Math.PI*2)) * Math.PI*2;
        }

        // Rotation
        if(!p.isGrounded) {
            if(p.jumps === 2) p.angle += 0.25;
            else if(p.isSlamming) p.angle = Math.PI;
            else p.angle += 0.05;
        } else {
            p.angle += (0 - p.angle) * 0.2;
        }

        p.squashX += (1 - p.squashX) * 0.15;
        p.squashY += (1 - p.squashY) * 0.15;

        // Trail
        if (this.frame % 3 === 0 || p.isSlamming) {
            p.trail.push({x: p.x, y: p.y, angle: p.angle, sx: p.squashX, sy: p.squashY, life: 1.0});
        }
        p.trail.forEach(t => t.life -= 0.1);
        p.trail = p.trail.filter(t => t.life > 0);

        this.checkCollisions(p);
    }

    checkSlamDamage(p: PlayerEntity) {
        // Destroy nearby obstacles on slam
        this.obstacles.forEach(o => {
            if(Math.abs(o.x - p.x) < 250 * this.scale) {
                o.markedForDeletion = true;
                this.spawnParticles(o.x + o.w/2, o.y + o.h/2, '#ff0055', 30, 15);
                p.score += 200;
                this.addText("CRUSH!", o.x, o.y - 50, '#ff00de', 40 * this.scale);
            }
        });
    }

    checkCollisions(p: PlayerEntity) {
        const px = p.x + 5 * this.scale;
        const py = p.y + 5 * this.scale;
        const pw = p.w - 10 * this.scale;
        const ph = p.h - 10 * this.scale;

        this.obstacles.forEach(o => {
            if (!o.markedForDeletion && px < o.x + o.w && px + pw > o.x && py < o.y + o.h && py + ph > o.y) {
                if (p.hyperModeTimer > 0 || p.isSlamming) {
                    o.markedForDeletion = true;
                    this.spawnParticles(o.x, o.y, '#ff0055', 20, 10);
                    this.cameraShake = 15;
                    p.score += 100;
                    this.addText("SMASH!", o.x, o.y - 50, '#fff', 30 * this.scale);
                    audioSys.playExplosion();
                } else {
                    this.killPlayer(p);
                }
            }
        });

        this.collectibles.forEach(c => {
             if (!c.markedForDeletion && px < c.x + c.w && px + pw > c.x && py < c.y + c.h && py + ph > c.y) {
                c.markedForDeletion = true;
                if (c.type === 'coin') {
                    p.combo++;
                    p.comboTimer = 180;
                    p.score += 50 * p.combo;
                    audioSys.playCoin();
                    this.addText(`+${50*p.combo}`, c.x, c.y, '#ffe600', 25 * this.scale);
                    this.spawnParticles(c.x, c.y, '#ffe600', 10, 5, 'glitter');
                } else {
                    p.hyperModeTimer = 400;
                    p.score += 1000;
                    audioSys.playPowerUp();
                    this.addText("HYPER!!!", this.width/2, this.height/2, '#fff', 60 * this.scale);
                    this.cameraShake = 30;
                    this.spawnParticles(this.width/2, this.height/2, '#fff', 50, 20);
                }
             }
        });
    }

    killPlayer(p: PlayerEntity) {
        p.isDead = true;
        this.spawnParticles(p.x, p.y, p.color, 50, 10);
        audioSys.playCrash();
        this.cameraShake = 30;
    }

    spawnEntities() {
        const spawnRate = Math.max(40, Math.floor(500 / this.speed));
        const groundY = this.height - 120 * this.scale;

        // Obstacles
        if (this.frame % spawnRate === 0 && Math.random() > 0.2) {
            const type = Math.random() > 0.7 ? 1 : 0;
            const h = (type === 1 ? 40 : 40 + Math.random() * 50) * this.scale;
            const y = type === 1 ? groundY - h - (60 + Math.random() * 50) * this.scale : groundY - h;
            
            this.obstacles.push({
                x: this.width + 100,
                y: y,
                w: 40 * this.scale,
                h: h,
                vx: 0, vy: 0,
                color: '#ff0055',
                markedForDeletion: false,
                type: type,
                pulse: 0
            });
        }

        // Collectibles
        if (this.frame % 30 === 0 && Math.random() > 0.6) {
             this.collectibles.push({
                 x: this.width + 100,
                 y: (groundY) - (60 + Math.random() * 100) * this.scale,
                 w: 30 * this.scale,
                 h: 30 * this.scale,
                 vx: 0, vy: 0,
                 color: '#fff',
                 type: Math.random() > 0.92 ? 'powerup' : 'coin',
                 markedForDeletion: false,
                 t: Math.random() * 10
             });
        }

        // BG
        if(this.frame % 100 === 0) {
            this.bgShapes.push({
                x: this.width + 50,
                y: Math.random() * this.height,
                z: Math.random() * 2 + 1,
                size: (50 + Math.random() * 100) * this.scale,
                rotation: 0,
                rotSpeed: (Math.random() - 0.5) * 0.05,
                type: Math.random() > 0.5 ? 'square' : 'triangle'
            });
        }
    }

    spawnParticles(x: number, y: number, color: string, count: number, speed: number, type: Particle['type'] = 'normal') {
        for(let i=0; i<count; i++) {
            const angle = Math.random() * Math.PI * 2;
            this.particles.push({
                x, y, color,
                vx: Math.cos(angle) * speed * this.scale,
                vy: Math.sin(angle) * speed * this.scale,
                life: 1.0,
                decay: 0.02 + Math.random() * 0.02,
                size: (2 + Math.random() * 4) * this.scale,
                type
            });
        }
    }

    addText(text: string, x: number, y: number, color: string, size: number) {
        this.texts.push({
            id: Math.random().toString(),
            text, x, y, color, size,
            life: 1.0,
            vy: -4 * this.scale
        });
    }
}