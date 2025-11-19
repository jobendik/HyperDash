export type GameMode = 'SINGLE' | 'MULTI_LOCAL';

export interface Point {
    x: number;
    y: number;
}

export interface Entity extends Point {
    w: number;
    h: number;
    vx: number;
    vy: number;
    color: string;
}

export interface Particle extends Point {
    vx: number;
    vy: number;
    life: number;
    decay: number;
    size: number;
    color: string;
    type: 'normal' | 'glitter' | 'gravity';
}

export interface PlayerEntity extends Entity {
    id: number;
    isGrounded: boolean;
    jumps: number;
    isSlamming: boolean;
    isDead: boolean;
    angle: number;
    squashX: number;
    squashY: number;
    trail: { x: number; y: number; angle: number; sx: number; sy: number; life: number }[];
    score: number;
    combo: number;
    comboTimer: number;
    hyperModeTimer: number;
}

export interface Obstacle extends Entity {
    markedForDeletion: boolean;
    type: 0 | 1; // 0 = ground, 1 = floating
    pulse: number;
}

export interface Collectible extends Entity {
    markedForDeletion: boolean;
    type: 'coin' | 'powerup';
    t: number;
}

export interface BackgroundShape {
    x: number;
    y: number;
    z: number; // Depth for parallax
    size: number;
    rotation: number;
    rotSpeed: number;
    type: 'square' | 'triangle';
}

export interface FloatingText {
    id: string;
    text: string;
    x: number;
    y: number;
    life: number;
    color: string;
    size: number;
    vy: number;
}