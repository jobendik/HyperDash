class AudioService {
    ctx: AudioContext | null = null;

    init() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
            this.ctx = new AudioContext();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    playTone(freq: number, type: OscillatorType, duration: number, vol = 0.1, slide = 0, pan = 0) {
        if (!this.ctx) return;
        
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const panner = this.ctx.createStereoPanner();
        
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        if(slide !== 0) osc.frequency.exponentialRampToValueAtTime(freq + slide, this.ctx.currentTime + duration);
        
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        
        panner.pan.value = pan;

        osc.connect(gain);
        gain.connect(panner);
        panner.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    playJump() { this.playTone(300, 'sine', 0.2, 0.1, 200); }
    playDoubleJump() { this.playTone(500, 'square', 0.2, 0.05, 300); }
    playSlam() { 
        this.playTone(100, 'sawtooth', 0.4, 0.3, -80); 
        this.playTone(50, 'sine', 0.5, 0.5, -20); 
    }
    playCoin() { 
        this.playTone(1200, 'sine', 0.1, 0.05); 
        setTimeout(() => this.playTone(1800, 'sine', 0.2, 0.05), 60); 
    }
    playPowerUp() { 
        this.playTone(300, 'square', 0.1, 0.1, 100); 
        setTimeout(() => this.playTone(500, 'square', 0.1, 0.1, 100), 100);
        setTimeout(() => this.playTone(800, 'square', 0.3, 0.1, 200), 200);
    }
    playExplosion() {
        this.playTone(80, 'square', 0.3, 0.2, -50);
    }
    playCrash() { 
        if(!this.ctx) return;
        this.playTone(150, 'sawtooth', 0.5, 0.3, -100);
        // Noise buffer for crash
        const b = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.5, this.ctx.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const n = this.ctx.createBufferSource(); n.buffer = b;
        const g = this.ctx.createGain(); g.gain.value = 0.3;
        g.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.5);
        n.connect(g); g.connect(this.ctx.destination); n.start();
    }
}

export const audioSys = new AudioService();