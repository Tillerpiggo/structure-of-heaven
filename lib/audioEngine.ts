import * as Tone from 'tone';
import { CompiledEvent } from './types';

class AudioEngine {
  private synth: Tone.PolySynth | null = null;
  private drumSynth: Tone.MembraneSynth | null = null;
  private isInitialized = false;
  private scheduledEvents: number[] = [];
  private currentBeatCallback: ((beat: number) => void) | null = null;
  private beatUpdateInterval: number | null = null;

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

    // Create a membrane synth for drum hits
    this.drumSynth = new Tone.MembraneSynth({
      pitchDecay: 0.05,
      octaves: 4,
      oscillator: {
        type: 'sine',
      },
      envelope: {
        attack: 0.001,
        decay: 0.4,
        sustain: 0,
        release: 0.4,
      },
    }).toDestination();

    this.isInitialized = true;
  }

  setBpm(bpm: number) {
    Tone.getTransport().bpm.value = bpm;
  }

  setCurrentBeatCallback(callback: (beat: number) => void) {
    this.currentBeatCallback = callback;
  }

  private startBeatTracking() {
    if (this.beatUpdateInterval !== null) {
      clearInterval(this.beatUpdateInterval);
    }

    this.beatUpdateInterval = window.setInterval(() => {
      if (Tone.getTransport().state === 'started' && this.currentBeatCallback) {
        const currentTime = Tone.getTransport().seconds;
        const bpm = Tone.getTransport().bpm.value;
        const currentBeat = (currentTime / 60) * bpm;
        this.currentBeatCallback(currentBeat);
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

    if (loopEnabled && loopLength && loopLength > 0) {
      transport.loop = true;
      transport.loopStart = 0;
      transport.loopEnd = `0:0:${loopLength * 4}`; // Convert beats to Tone.js time
    } else {
      transport.loop = false;
    }

    for (const event of events) {
      // Convert beat position to Tone.js time format
      const timeInBars = `0:0:${event.time * 4}`; // Assuming 4 subdivisions per beat

      if (event.type === 'note' && event.data.pitch !== undefined) {
        const eventId = transport.schedule((time) => {
          if (this.synth) {
            const frequency = Tone.Frequency(event.data.pitch!, 'midi').toFrequency();
            this.synth.triggerAttackRelease(
              frequency,
              event.data.duration,
              time,
              event.data.velocity
            );
          }
        }, timeInBars);
        this.scheduledEvents.push(eventId);
      } else if (event.type === 'hit') {
        const eventId = transport.schedule((time) => {
          if (this.drumSynth) {
            this.drumSynth.triggerAttackRelease('C2', event.data.duration, time, event.data.velocity);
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

  dispose() {
    this.stop();
    this.clearScheduledEvents();
    this.synth?.dispose();
    this.drumSynth?.dispose();
    this.synth = null;
    this.drumSynth = null;
    this.isInitialized = false;
    this.stopBeatTracking();
  }

  // Export arrangement to audio file
  async exportToAudio(
    events: CompiledEvent[],
    durationInBeats: number,
    bpm: number
  ): Promise<Blob> {
    const durationInSeconds = (durationInBeats / bpm) * 60 + 2; // Add 2 seconds for tail

    // Create offline context
    const offlineSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sawtooth' },
      envelope: {
        attack: 0.01,
        decay: 0.1,
        sustain: 0.3,
        release: 0.3,
      },
    });

    const offlineDrum = new Tone.MembraneSynth({
      pitchDecay: 0.05,
      octaves: 4,
      oscillator: { type: 'sine' },
      envelope: {
        attack: 0.001,
        decay: 0.4,
        sustain: 0,
        release: 0.4,
      },
    });

    return Tone.Offline(({ transport }) => {
      offlineSynth.toDestination();
      offlineDrum.toDestination();

      transport.bpm.value = bpm;

      // Schedule all events
      for (const event of events) {
        const timeInSeconds = (event.time / bpm) * 60;

        if (event.type === 'note' && event.data.pitch !== undefined) {
          const frequency = Tone.Frequency(event.data.pitch, 'midi').toFrequency();
          offlineSynth.triggerAttackRelease(
            frequency,
            event.data.duration,
            timeInSeconds,
            event.data.velocity
          );
        } else if (event.type === 'hit') {
          offlineDrum.triggerAttackRelease('C2', event.data.duration, timeInSeconds, event.data.velocity);
        }
      }

      transport.start();
    }, durationInSeconds).then((buffer) => {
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
