export type SoundName = 'click' | 'plant' | 'grow' | 'complete' | 'break';

const SOUND_STORAGE_KEY = 'pixel-pomodoro-garden:sound-enabled';
const SOUND_DEFINITIONS: Array<{ name: SoundName; file: string; volume: number }> = [
  { name: 'click', file: './sounds/click.wav', volume: 0.34 },
  { name: 'plant', file: './sounds/plant.wav', volume: 0.34 },
  { name: 'grow', file: './sounds/grow.wav', volume: 0.34 },
  { name: 'complete', file: './sounds/complete.wav', volume: 0.42 },
  { name: 'break', file: './sounds/break.wav', volume: 0.34 },
];

export class SoundPlayer {
  private enabled = loadSoundPreference();
  private sounds: Partial<Record<SoundName, HTMLAudioElement>> = {};

  constructor() {
    if (typeof Audio === 'undefined') return;

    for (const definition of SOUND_DEFINITIONS) {
      const audio = new Audio(definition.file);
      audio.preload = 'auto';
      audio.volume = definition.volume;
      this.sounds[definition.name] = audio;
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
  }

  toggle(): boolean {
    this.setEnabled(!this.enabled);
    if (this.enabled) this.play('click');
    return this.enabled;
  }

  play(name: SoundName): void {
    if (!this.enabled) return;

    const source = this.sounds[name];
    if (!source) return;

    const audio = source.cloneNode(true) as HTMLAudioElement;
    audio.volume = source.volume;
    audio.play().catch(() => {
      // Browser autoplay policies may block sounds until the first user gesture.
      // The app stays silent instead of surfacing noisy console errors.
    });
  }
}

function loadSoundPreference(): boolean {
  const raw = localStorage.getItem(SOUND_STORAGE_KEY);
  return raw === null ? true : raw === 'true';
}
