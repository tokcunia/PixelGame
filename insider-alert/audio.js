class SoundFX {
  constructor() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.context = AudioContextClass ? new AudioContextClass() : null;
    this.stepTimer = 0;
    this.muted = false;
  }

  unlock() {
    if (this.context && this.context.state === "suspended") {
      this.context.resume().catch(error => console.warn("Audio could not be started.", error));
    }
  }

  play(kind) {
    if (!this.context || this.muted) return;
    this.unlock();
    const settings = {
      interact: [640, 0.07, "sine"],
      correct: [880, 0.14, "triangle"],
      incorrect: [190, 0.16, "square"],
      mission: [740, 0.2, "triangle"],
      step: [115, 0.025, "square"],
      complete: [1040, 0.28, "sine"]
    }[kind];
    if (!settings) return;
    const [frequency, duration, waveform] = settings;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const now = this.context.currentTime;
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (kind === "mission" || kind === "complete") {
      oscillator.frequency.setValueAtTime(frequency * 1.25, now + duration * 0.45);
    }
    gain.gain.setValueAtTime(kind === "step" ? 0.018 : 0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  toggleMuted() {
    this.muted = !this.muted;
    return this.muted;
  }

  updateFootsteps(moving, deltaSeconds) {
    if (!moving) {
      this.stepTimer = 0;
      return;
    }
    this.stepTimer += deltaSeconds;
    if (this.stepTimer >= 0.42) {
      this.stepTimer = 0;
      this.play("step");
    }
  }
}
