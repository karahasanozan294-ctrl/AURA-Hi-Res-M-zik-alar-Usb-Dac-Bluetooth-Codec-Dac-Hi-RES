import { audioEngine } from './audioEngine';
import { NativeBridge } from '../utils/nativeBridge';
import type { DeviceAudioProfileSettings } from '../types/audio';

export interface ActiveAudioOutput {
  id: string;
  label: string;
}

export interface SavedDeviceAudioProfile {
  deviceLabel: string;
  updatedAt: number;
  settings: DeviceAudioProfileSettings;
}

export interface DeviceAudioProfileState {
  currentDeviceId: string;
  currentDeviceLabel: string;
  autoSwitchEnabled: boolean;
  profiles: Record<string, SavedDeviceAudioProfile>;
}

const PROFILES_STORAGE_KEY = 'aurasub_device_profiles_v1';
const AUTO_SWITCH_STORAGE_KEY = 'aurasub_device_profiles_auto_switch_v1';

function readAutoSwitchEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(AUTO_SWITCH_STORAGE_KEY) !== 'false';
  } catch (error) {
    console.warn('Could not read the device profile auto-switch setting:', error);
    return true;
  }
}

function normalizeDeviceKey(type: string, value: string): string {
  const key = value.trim().toLocaleLowerCase();
  return `${type}:${encodeURIComponent(key || 'unknown')}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isProfileSettings(value: unknown): value is DeviceAudioProfileSettings {
  if (!isRecord(value)) return false;
  return (
    Array.isArray(value.eqBands) &&
    isRecord(value.parametricEqConfig) &&
    isRecord(value.subConfig) &&
    isRecord(value.dolbyConfig) &&
    isRecord(value.viperConfig) &&
    isRecord(value.binauralConfig) &&
    typeof value.preAmpGainDb === 'number' &&
    typeof value.limiterEnabled === 'boolean'
  );
}

function readProfiles(): Record<string, SavedDeviceAudioProfile> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PROFILES_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return {};

    const profiles: Record<string, SavedDeviceAudioProfile> = {};
    for (const [deviceId, candidate] of Object.entries(parsed)) {
      if (
        !isRecord(candidate) ||
        typeof candidate.deviceLabel !== 'string' ||
        typeof candidate.updatedAt !== 'number' ||
        !isProfileSettings(candidate.settings)
      ) {
        console.warn(`Skipping invalid saved audio profile for device "${deviceId}".`);
        continue;
      }
      profiles[deviceId] = {
        deviceLabel: candidate.deviceLabel,
        updatedAt: candidate.updatedAt,
        settings: candidate.settings,
      };
    }
    return profiles;
  } catch (error) {
    console.warn('Could not read saved device audio profiles:', error);
    return {};
  }
}

export async function detectActiveAudioOutput(): Promise<ActiveAudioOutput> {
  const nativePlayback = audioEngine.getNativeDirectStatus();
  if (nativePlayback?.active && nativePlayback.activeDeviceName) {
    return {
      id: normalizeDeviceKey(
        nativePlayback.activeRouteKind || 'native',
        nativePlayback.activeDeviceName
      ),
      label: nativePlayback.activeDeviceName,
    };
  }

  const hardware = await NativeBridge.getAudioHardwareInfo(audioEngine.getHardwareSampleRate());
  if (hardware.activeWinDefaultName) {
    return {
      id: normalizeDeviceKey('windows', hardware.activeWinDefaultId || hardware.activeWinDefaultName),
      label: hardware.activeWinDefaultName,
    };
  }
  if (hardware.activeUsbDac?.connected && hardware.activeUsbDac.deviceName) {
    return {
      id: normalizeDeviceKey('usb', hardware.activeUsbDac.deviceName),
      label: hardware.activeUsbDac.deviceName,
    };
  }
  if (hardware.activeBluetooth?.connected && hardware.activeBluetooth.deviceName) {
    return {
      id: normalizeDeviceKey('bluetooth', hardware.activeBluetooth.deviceName),
      label: hardware.activeBluetooth.deviceName,
    };
  }

  const nativeActiveOutput = hardware.outputDevices.find((device) => device.isActive);
  if (nativeActiveOutput?.name) {
    return {
      id: normalizeDeviceKey(nativeActiveOutput.type || 'native', nativeActiveOutput.name),
      label: nativeActiveOutput.name,
    };
  }

  try {
    const outputs = (await navigator.mediaDevices?.enumerateDevices?.())?.filter(
      (device) => device.kind === 'audiooutput'
    ) ?? [];
    const selected = outputs.find((device) => device.deviceId === audioEngine.selectedSinkId);
    const defaultOutput = outputs.find((device) => device.deviceId === 'default');
    const activeOutput = selected || defaultOutput || outputs[0];
    if (activeOutput) {
      const label = activeOutput.label || 'Phone Speaker / Wired';
      const id =
        activeOutput.deviceId && activeOutput.deviceId !== 'default'
          ? `web:${activeOutput.deviceId}`
          : normalizeDeviceKey('default', label);
      return { id, label };
    }
  } catch (error) {
    console.warn('Could not detect the active audio output:', error);
  }

  return { id: 'default_speaker', label: 'Phone Speaker / Wired' };
}

export class DeviceAudioProfileManager {
  private profiles = readProfiles();
  private listeners: Array<(state: DeviceAudioProfileState) => void> = [];
  private started = false;
  private autoSwitchEnabled = readAutoSwitchEnabled();
  private currentDeviceId = 'default_speaker';
  private currentDeviceLabel = 'Phone Speaker / Wired';
  private detectSequence = 0;

  constructor(
    private readonly onApplyProfile: (
      settings: DeviceAudioProfileSettings,
      deviceLabel: string
    ) => void
  ) {}

  private readonly handleDeviceChange = () => {
    void this.detectActiveOutputDevice();
  };

  public getState(): DeviceAudioProfileState {
    return {
      currentDeviceId: this.currentDeviceId,
      currentDeviceLabel: this.currentDeviceLabel,
      autoSwitchEnabled: this.autoSwitchEnabled,
      profiles: { ...this.profiles },
    };
  }

  public subscribe(listener: (state: DeviceAudioProfileState) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((existing) => existing !== listener);
    };
  }

  private notify() {
    const state = this.getState();
    this.listeners.forEach((listener) => listener(state));
  }

  public async initDeviceListener() {
    if (this.started) return;
    this.started = true;
    if (typeof window !== 'undefined') {
      window.addEventListener('aurasub-hw-changed', this.handleDeviceChange);
    }
    if (typeof navigator !== 'undefined') {
      navigator.mediaDevices?.addEventListener?.('devicechange', this.handleDeviceChange);
    }
    await this.detectActiveOutputDevice();
  }

  public destroy() {
    if (!this.started) return;
    this.started = false;
    if (typeof window !== 'undefined') {
      window.removeEventListener('aurasub-hw-changed', this.handleDeviceChange);
    }
    this.detectSequence++;
    if (typeof navigator !== 'undefined') {
      navigator.mediaDevices?.removeEventListener?.('devicechange', this.handleDeviceChange);
    }
  }

  public async detectActiveOutputDevice(): Promise<ActiveAudioOutput> {
    const sequence = ++this.detectSequence;
    try {
      const activeDevice = await detectActiveAudioOutput();
      if (sequence !== this.detectSequence) {
        return { id: this.currentDeviceId, label: this.currentDeviceLabel };
      }

      const changed = activeDevice.id !== this.currentDeviceId;
      const labelChanged = activeDevice.label !== this.currentDeviceLabel;
      this.currentDeviceId = activeDevice.id;
      this.currentDeviceLabel = activeDevice.label;

      if (changed && this.autoSwitchEnabled) {
        this.applyCurrentDeviceProfile();
      }
      if (changed || labelChanged) this.notify();
      return activeDevice;
    } catch (error) {
      console.warn('Audio output profile detection failed:', error);
      return { id: this.currentDeviceId, label: this.currentDeviceLabel };
    }
  }

  public saveProfileForCurrentDevice(settings: DeviceAudioProfileSettings) {
    this.profiles = {
      ...this.profiles,
      [this.currentDeviceId]: {
        deviceLabel: this.currentDeviceLabel,
        updatedAt: Date.now(),
        settings: JSON.parse(JSON.stringify(settings)) as DeviceAudioProfileSettings,
      },
    };
    this.persistProfiles();
    this.notify();
  }

  public deleteProfile(deviceId: string) {
    if (!this.profiles[deviceId]) return;
    const { [deviceId]: _deleted, ...remaining } = this.profiles;
    this.profiles = remaining;
    this.persistProfiles();
    this.notify();
  }

  public setAutoSwitchEnabled(enabled: boolean) {
    this.autoSwitchEnabled = enabled;
    try {
      window.localStorage.setItem(AUTO_SWITCH_STORAGE_KEY, String(enabled));
    } catch (error) {
      console.warn('Could not save the device profile auto-switch setting:', error);
    }
    if (enabled) this.applyCurrentDeviceProfile();
    this.notify();
  }

  private applyCurrentDeviceProfile() {
    const profile = this.profiles[this.currentDeviceId];
    if (!profile) return;
    try {
      this.onApplyProfile(profile.settings, profile.deviceLabel);
    } catch (error) {
      console.error(`Could not apply audio profile for "${profile.deviceLabel}":`, error);
    }
  }

  private persistProfiles() {
    try {
      window.localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(this.profiles));
    } catch (error) {
      console.error('Could not save device audio profiles:', error);
      throw error;
    }
  }
}
