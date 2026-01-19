import * as Tone from 'tone';
import { CompiledEvent } from './types';

// Instrument definitions for different tracks
type InstrumentType = 'kick' | 'snare' | 'hihat' | 'tom' | 'clap' | 'rim' | 'cowbell' | 'cymbal';

interface InstrumentConfig {
  type: InstrumentType;
  note: string;
  synth: () => Tone.MembraneSynth | Tone.MetalSynth | Tone.NoiseSynth;
}

// Map track indices to instrument types (cycles through for many tracks)
const TRACK_INSTRUMENTS: InstrumentType[] = ['kick', 'snare', 'hihat', 'tom', 'clap', 'rim', 'cowbell', 'cymbal'];

// Instrument configurations
const INSTRUMENT_CONFIGS: Record<InstrumentType, { note: string; create: () => Tone.MembraneSynth | Tone.MetalSynth | Tone.NoiseSynth }> = {
  kick: {
    note: 'C2',
    create: () => new Tone.MembraneSynth({
      pitchDecay: 0.05,
      octaves: 4,
      oscillator: { type: 'sine' },
      envelope: {
        attack: 0.001,
        decay: 0.4,
        sustain: 0,
        release: 0.4,
      },
    }),
  },
  snare: {
    note: 'D2',
    create: () => new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: {
        attack: 0.001,
        decay: 0.2,
        sustain: 0,
        release: 0.1,
      },
    }) as unknown as Tone.NoiseSynth,
  },
  hihat: {
    note: 'F#5',
    create: () => new Tone.MetalSynth({
      envelope: {
        attack: 0.001,
        decay: 0.1,
        release: 0.01,
      },
      harmonicity: 5.1,
      modulationIndex: 32,
      resonance: 4000,
      octaves: 1.5,
    }),
  },
  tom: {
    note: 'G2',
    create: () => new Tone.MembraneSynth({
      pitchDecay: 0.08,
      octaves: 3,
      oscillator: { type: 'sine' },
      envelope: {
        attack: 0.001,
        decay: 0.3,
        sustain: 0,
        release: 0.3,
      },
    }),
  },
  clap: {
    note: 'E2',
    create: () => new Tone.NoiseSynth({
      noise: { type: 'pink' },
      envelope: {
        attack: 0.005,
        decay: 0.15,
        sustain: 0,
        release: 0.1,
      },
    }) as unknown as Tone.NoiseSynth,
  },
  rim: {
    note: 'C#5',
    create: () => new Tone.MetalSynth({
      envelope: {
        attack: 0.001,
        decay: 0.05,
        release: 0.01,
      },
      harmonicity: 3.1,
      modulationIndex: 16,
      resonance: 5000,
      octaves: 1,
    }),
  },
  cowbell: {
    note: 'G#4',
    create: () => new Tone.MetalSynth({
      envelope: {
        attack: 0.001,
        decay: 0.4,
        release: 0.1,
      },
      harmonicity: 2,
      modulationIndex: 8,
      resonance: 2000,
      octaves: 0.5,
    }),
  },
  cymbal: {
    note: 'A#4',
    create: () => new Tone.MetalSynth({
      envelope: {
        attack: 0.001,
        decay: 1.0,
        release: 0.5,
      },
      harmonicity: 5.1,
      modulationIndex: 40,
      resonance: 6000,
      octaves: 2,
    }),
  },
};

class AudioEngine {
  private synth: Tone.PolySynth | null = null;
  private trackSynths: Map<number, { synth: Tone.MembraneSynth | Tone.MetalSynth | Tone.NoiseSynth; type: InstrumentType }> = new Map();
  private trackGains: Map<number, Tone.Gain> = new Map();
  private isInitialized = false;
  private scheduledEvents: number[] = [];
  private currentBeatCallback: ((beat: number) => void) | null = null;
  private beatUpdateInterval: number | null = null;

  // Loop iteration tracking for everyOther gating
  private loopIteration = 0;
  private lastBeatPosition = 0;
  private loopLength = 0;
  private loopIterationCallback: ((iteration: number) => void) | null = null;

  async initialize() {
    if (this.isInitialized) return;

    await Tone.start();

    // Create a polyphonic synth for notes (saw wave)
    this.synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: {
        type: 'sawtooth',
      },
      envelope: {
        attack: 0.01,
        decay: 0.1,
        sustain: 0.3,
        release: 0.3,
      },
    }).toDestination();

    this.isInitialized = true;
  }

  // Get or create a gain node for a specific track
  private getTrackGain(trackIndex: number): Tone.Gain {
    if (this.trackGains.has(trackIndex)) {
      return this.trackGains.get(trackIndex)!;
    }

    const gain = new Tone.Gain(1).toDestination();
    this.trackGains.set(trackIndex, gain);
    return gain;
  }

  // Get or create a synth for a specific track
  private getTrackSynth(trackIndex: number): { synth: Tone.MembraneSynth | Tone.MetalSynth | Tone.NoiseSynth; type: InstrumentType } {
    if (this.trackSynths.has(trackIndex)) {
      return this.trackSynths.get(trackIndex)!;
    }

    // Determine instrument type based on track index (cycles through available instruments)
    const instrumentType = TRACK_INSTRUMENTS[trackIndex % TRACK_INSTRUMENTS.length];
    const config = INSTRUMENT_CONFIGS[instrumentType];

    const synth = config.create();
    // Connect to track gain node instead of destination
    synth.connect(this.getTrackGain(trackIndex));

    const entry = { synth, type: instrumentType };
    this.trackSynths.set(trackIndex, entry);

    return entry;
  }

  // Update track states (mute/volume)
  setTrackStates(states: { muted: boolean; volume: number }[]) {
    states.forEach((state, index) => {
      const gain = this.trackGains.get(index);
      if (gain) {
        const targetValue = state.muted ? 0 : state.volume;
        gain.gain.rampTo(targetValue, 0.01);
      }
    });
  }

  setBpm(bpm: number) {
    Tone.getTransport().bpm.value = bpm;
  }

  setCurrentBeatCallback(callback: (beat: number) => void) {
    this.currentBeatCallback = callback;
  }

  setLoopIterationCallback(callback: (iteration: number) => void) {
    this.loopIterationCallback = callback;
  }

  getCurrentLoopIteration(): number {
    return this.loopIteration;
  }

  private startBeatTracking() {
    if (this.beatUpdateInterval !== null) {
      clearInterval(this.beatUpdateInterval);
    }

    this.beatUpdateInterval = window.setInterval(() => {
      if (Tone.getTransport().state === 'started') {
        // Use ticks for accurate beat position that matches event scheduling
        const transport = Tone.getTransport();
        const ticks = transport.ticks;
        const ppq = transport.PPQ; // Pulses per quarter note (default 192)
        const currentBeat = ticks / ppq;

        // Detect loop wrap-around (currentBeat suddenly less than lastBeat by a significant amount)
        if (this.loopLength > 0 && this.lastBeatPosition > currentBeat && (this.lastBeatPosition - currentBeat) > this.loopLength * 0.5) {
          this.loopIteration = (this.loopIteration + 1) % 4;
          if (this.loopIterationCallback) {
            this.loopIterationCallback(this.loopIteration);
          }
        }
        this.lastBeatPosition = currentBeat;

        if (this.currentBeatCallback) {
          this.currentBeatCallback(currentBeat);
        }
      }
    }, 50); // Update every 50ms for smooth animation
  }

  private stopBeatTracking() {
    if (this.beatUpdateInterval !== null) {
      clearInterval(this.beatUpdateInterval);
      this.beatUpdateInterval = null;
    }
  }

  scheduleEvents(events: CompiledEvent[], loopLength?: number, loopEnabled = false) {
    this.clearScheduledEvents();

    const transport = Tone.getTransport();

    // Store loop length for iteration tracking
    this.loopLength = loopLength ?? 0;

    if (loopEnabled && loopLength && loopLength > 0) {
      transport.loop = true;
      transport.loopStart = 0;
      transport.loopEnd = `0:0:${loopLength * 4}`; // Convert beats to Tone.js time
    } else {
      transport.loop = false;
    }

    // Group events by track and time to handle simultaneous events
    const eventsByTrackAndTime = new Map<string, CompiledEvent[]>();

    for (const event of events) {
      const key = `${event.track}-${event.time}`;
      if (!eventsByTrackAndTime.has(key)) {
        eventsByTrackAndTime.set(key, []);
      }
      eventsByTrackAndTime.get(key)!.push(event);
    }

    // Schedule events - each track has its own synth, so same-time events on different tracks are fine
    for (const event of events) {
      // Convert beat position to Tone.js time format
      const timeInBars = `0:0:${event.time * 4}`; // Assuming 4 subdivisions per beat
      const trackIndex = event.track ?? 0;

      if (event.type === 'beat') {
        const { synth, type } = this.getTrackSynth(trackIndex);
        const config = INSTRUMENT_CONFIGS[type];

        // Capture gateCondition for closure
        const gateCondition = event.gateCondition;

        const eventId = transport.schedule((time) => {
          // Check gateCondition - only play if current loop iteration is allowed
          if (gateCondition && !gateCondition.includes(this.loopIteration)) {
            return; // Skip this event for this loop iteration
          }

          // Handle different synth types
          if (synth instanceof Tone.NoiseSynth) {
            synth.triggerAttackRelease(event.data.duration, time);
          } else if (synth instanceof Tone.MetalSynth) {
            synth.triggerAttackRelease(config.note, event.data.duration, time, event.data.velocity);
          } else {
            // MembraneSynth
            synth.triggerAttackRelease(config.note, event.data.duration, time, event.data.velocity);
          }
        }, timeInBars);
        this.scheduledEvents.push(eventId);
      }
    }
  }

  play() {
    if (!this.isInitialized) {
      console.warn('Audio engine not initialized');
      return;
    }

    this.startBeatTracking();
    Tone.getTransport().start();
  }

  pause() {
    Tone.getTransport().pause();
    this.stopBeatTracking();
  }

  stop() {
    Tone.getTransport().stop();
    Tone.getTransport().position = 0;
    this.stopBeatTracking();

    // Reset loop iteration
    this.loopIteration = 0;
    this.lastBeatPosition = 0;
    if (this.loopIterationCallback) {
      this.loopIterationCallback(0);
    }

    if (this.currentBeatCallback) {
      this.currentBeatCallback(0);
    }
  }

  private clearScheduledEvents() {
    const transport = Tone.getTransport();
    for (const eventId of this.scheduledEvents) {
      transport.clear(eventId);
    }
    this.scheduledEvents = [];
  }

  private disposeTrackSynths() {
    for (const [_, { synth }] of this.trackSynths) {
      synth.dispose();
    }
    this.trackSynths.clear();
  }

  private disposeTrackGains() {
    for (const [_, gain] of this.trackGains) {
      gain.dispose();
    }
    this.trackGains.clear();
  }

  dispose() {
    this.stop();
    this.clearScheduledEvents();
    this.synth?.dispose();
    this.disposeTrackSynths();
    this.disposeTrackGains();
    this.synth = null;
    this.isInitialized = false;
    this.stopBeatTracking();
  }

  // Export arrangement to audio file
  async exportToAudio(
    events: CompiledEvent[],
    durationInBeats: number,
    bpm: number,
    trackStates?: { muted: boolean; volume: number }[]
  ): Promise<Blob> {
    const durationInSeconds = (durationInBeats / bpm) * 60 + 2; // Add 2 seconds for tail

    // Create offline synths and gains for each track
    const offlineTrackSynths = new Map<number, { synth: Tone.MembraneSynth | Tone.MetalSynth | Tone.NoiseSynth; type: InstrumentType; gain: Tone.Gain }>();

    const getOfflineTrackSynth = (trackIndex: number) => {
      if (offlineTrackSynths.has(trackIndex)) {
        return offlineTrackSynths.get(trackIndex)!;
      }

      const instrumentType = TRACK_INSTRUMENTS[trackIndex % TRACK_INSTRUMENTS.length];
      const config = INSTRUMENT_CONFIGS[instrumentType];
      const synth = config.create();

      // Get track state and apply mute/volume
      const state = trackStates?.[trackIndex];
      const gainValue = state ? (state.muted ? 0 : state.volume) : 1;
      const gain = new Tone.Gain(gainValue);

      const entry = { synth, type: instrumentType, gain };
      offlineTrackSynths.set(trackIndex, entry);

      return entry;
    };

    // Pre-create synths for all tracks in the events
    const trackIndices = new Set(events.map(e => e.track ?? 0));
    for (const trackIndex of trackIndices) {
      getOfflineTrackSynth(trackIndex);
    }

    return Tone.Offline(({ transport }) => {
      // Connect all synths through their gain nodes to destination
      for (const [_, { synth, gain }] of offlineTrackSynths) {
        synth.connect(gain);
        gain.toDestination();
      }

      transport.bpm.value = bpm;

      // Schedule all events
      for (const event of events) {
        const timeInSeconds = (event.time / bpm) * 60;
        const trackIndex = event.track ?? 0;

        if (event.type === 'beat') {
          const { synth, type } = getOfflineTrackSynth(trackIndex);
          const config = INSTRUMENT_CONFIGS[type];

          if (synth instanceof Tone.NoiseSynth) {
            synth.triggerAttackRelease(event.data.duration, timeInSeconds);
          } else if (synth instanceof Tone.MetalSynth) {
            synth.triggerAttackRelease(config.note, event.data.duration, timeInSeconds, event.data.velocity);
          } else {
            synth.triggerAttackRelease(config.note, event.data.duration, timeInSeconds, event.data.velocity);
          }
        }
      }

      transport.start();
    }, durationInSeconds).then((buffer) => {
      // Dispose offline synths and gains
      for (const [_, { synth, gain }] of offlineTrackSynths) {
        synth.dispose();
        gain.dispose();
      }

      // Convert buffer to WAV blob
      const wav = bufferToWave(buffer);
      return new Blob([wav], { type: 'audio/wav' });
    });
  }
}

// Helper function to convert Tone.js buffer to WAV format
function bufferToWave(buffer: Tone.ToneAudioBuffer): ArrayBuffer {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;

  // Get the channel data
  const channels: Float32Array[] = [];
  for (let i = 0; i < numChannels; i++) {
    channels.push(buffer.getChannelData(i));
  }

  // Create WAV file
  const dataLength = length * numChannels * 2; // 16-bit samples
  const bufferLength = 44 + dataLength;
  const arrayBuffer = new ArrayBuffer(bufferLength);
  const view = new DataView(arrayBuffer);

  // RIFF header
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeString(view, 8, 'WAVE');

  // fmt chunk
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true); // byte rate
  view.setUint16(32, numChannels * 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample

  // data chunk
  writeString(view, 36, 'data');
  view.setUint32(40, dataLength, true);

  // Write interleaved samples
  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(offset, int16, true);
      offset += 2;
    }
  }

  return arrayBuffer;
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

// Singleton instance
export const audioEngine = new AudioEngine();
