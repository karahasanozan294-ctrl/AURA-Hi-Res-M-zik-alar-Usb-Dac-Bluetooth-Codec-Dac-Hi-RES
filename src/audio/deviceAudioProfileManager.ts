import { audioEngine } from './audioEngine';
import { NativeBridge } from '../utils/nativeBridge';
import type { DeviceAudioProfileSettings } from '../types/audio';

export type AudioOutputCategory = 'bluetooth' | 'car' | 'usb' | 'wired' | 'speaker';

export interface ActiveAudioOutput {
  id: string;
  label: string;
  category: AudioOutputCategory;
}

export interface SavedDeviceAudioProfile {
  deviceLabel: string;
  deviceCategory?: AudioOutputCategory;
  updatedAt: number;
  settings: DeviceAudioProfileSettings;
}

export interface DeviceAudioProfileState {
  currentDeviceId: string;
  currentDeviceLabel: string;
  currentDeviceCategory: AudioOutputCategory;
  isDetecting: boolean;
  autoSwitchEnabled: boolean;
  profiles: Record<string, SavedDeviceAudioProfile>;
}

const PROFILES_STORAGE_KEY = 'aurasub_device_profiles_v1';
const AUTO_SWITCH_STORAGE_KEY = 'aurasub_device_profiles_auto_switch_v1';

const CAR_KIT_PATTERN =
  /\b(car|auto|carplay|android\s*auto|hands[- ]?free|vehicle|sync|mbux|idrive|uconnect|tesla|toyota|bmw|audi|mercedes|honda|ford|vw|volkswagen|hyundai|kia|renault|fiat|peugeot|dacia|skoda|opel|nissan|mazda|volvo)\b/i;
const BLUETOOTH_PATTERN =
  /\b(bluetooth|bt|a2dp|buds|airpods|freebuds|melobuds|wf-|wh-|jbl|bose|sennheiser|beats|anker|soundcore|marshall|edifier|sony|tws|headset)\b/i;
const USB_DAC_PATTERN =
  /\b(usb|dac|fiio|moondrop|dongle|type-c|usb-c|if[iı]|topping|shanling|hiby|hidizs|dragonfly|qudelix|khadas|chord|xmos|sabre|ess)\b/i;
const WIRED_PATTERN =
  /\b(wired|headphone|earphone|aux|jack|3\.5|kulaklık|kablolu|line\s*out|analog)\b/i;

export function classifyAudioOutput(
  label: string,
  hint?: string
): AudioOutputCategory {
  const combined = `${label} ${hint || ''}`.trim();
  if (CAR_KIT_PATTERN.test(combined)) return 'car';
  if (
    hint === 'usb' ||
    hint === 'usb_dac' ||
    hint === 'USB DAC' ||
    USB_DAC_PATTERN.test(combined)
  ) {
    return 'usb';
  }
  if (
    hint === 'bluetooth' ||
    hint === 'bt' ||
    hint === 'Bluetooth' ||
    BLUETOOTH_PATTERN.test(combined)
  ) {
    return 'bluetooth';
  }
  if (
    hint === 'wired' ||
    hint === 'headset' ||
    hint === 'wired_headset' ||
    WIRED_PATTERN.test(combined)
  ) {
    return 'wired';
  }
  return 'speaker';
}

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

function isValidCategory(value: unknown): value is AudioOutputCategory {
  return (
    value === 'bluetooth' ||
    value === 'car' ||
    value === 'usb' ||
    value === 'wired' ||
    value === 'speaker'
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
        deviceCategory: isValidCategory(candidate.deviceCategory)
          ? candidate.deviceCategory
          : classifyAudioOutput(candidate.deviceLabel, deviceId),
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
  // 1. Live Native Android AudioTrack Direct Bypass route
  const nativePlayback = audioEngine.getNativeDirectStatus();
  if (nativePlayback?.active && nativePlayback.activeDeviceName) {
    const category = classifyAudioOutput(
      nativePlayback.activeDeviceName,
      nativePlayback.activeRouteKind
    );
    return {
      id: normalizeDeviceKey(
        nativePlayback.activeRouteKind || category,
        nativePlayback.activeDeviceName
      ),
      label: nativePlayback.activeDeviceName,
      category,
    };
  }

  // 2. Native Android / Windows Bridge Hardware Inspection
  const hardware = await NativeBridge.getAudioHardwareInfo(audioEngine.getHardwareSampleRate());
  if (hardware.activeWinDefaultName) {
    const category = classifyAudioOutput(hardware.activeWinDefaultName, 'windows');
    return {
      id: normalizeDeviceKey(
        'windows',
        hardware.activeWinDefaultId || hardware.activeWinDefaultName
      ),
      label: hardware.activeWinDefaultName,
      category,
    };
  }
  if (hardware.activeUsbDac?.connected && hardware.activeUsbDac.deviceName) {
    return {
      id: normalizeDeviceKey('usb', hardware.activeUsbDac.deviceName),
      label: hardware.activeUsbDac.deviceName,
      category: 'usb',
    };
  }
  if (hardware.activeBluetooth?.connected && hardware.activeBluetooth.deviceName) {
    const label = hardware.activeBluetooth.deviceName;
    const category = classifyAudioOutput(label, 'bluetooth');
    return {
      id: normalizeDeviceKey('bluetooth', label),
      label,
      category,
    };
  }

  const nativeActiveOutput = hardware.outputDevices.find((device) => device.isActive);
  if (nativeActiveOutput?.name) {
    const category = classifyAudioOutput(nativeActiveOutput.name, nativeActiveOutput.type);
    return {
      id: normalizeDeviceKey(nativeActiveOutput.type || category, nativeActiveOutput.name),
      label: nativeActiveOutput.name,
      category,
    };
  }

  // 3. Standard Web Audio / Browser navigator.mediaDevices.enumerateDevices()
  try {
    const devices = (await navigator.mediaDevices?.enumerateDevices?.()) ?? [];
    const outputs = devices.filter((device) => device.kind === 'audiooutput');
    if (outputs.length > 0) {
      const selected = audioEngine.selectedSinkId
        ? outputs.find((device) => device.deviceId === audioEngine.selectedSinkId)
        : undefined;
      const specificExternal = outputs.find(
        (device) =>
          device.deviceId !== 'default' &&
          device.deviceId !== 'communications' &&
          Boolean(device.label?.trim())
      );
      const defaultOutput = outputs.find((device) => device.deviceId === 'default');
      const activeOutput = selected || defaultOutput || specificExternal || outputs[0];

      if (activeOutput) {
        let label = activeOutput.label?.trim() || '';
        // Strip Chrome/Edge "Default - " / "Varsayılan - " prefix for cleaner device profile names
        const cleanedDefaultMatch = label.match(/^(?:Default|Varsayılan)\s*[-–:]\s*(.+)$/i);
        if (cleanedDefaultMatch && cleanedDefaultMatch[1]) {
          label = cleanedDefaultMatch[1].trim();
        }
        if (!label) {
          label = 'Telefon Hoparlörü / Kablolu Çıkış';
        }
        const category = classifyAudioOutput(label, activeOutput.deviceId);
        const id =
          activeOutput.deviceId &&
          activeOutput.deviceId !== 'default' &&
          activeOutput.deviceId !== 'communications'
            ? `web:${activeOutput.deviceId}`
            : normalizeDeviceKey(category, label);
        return { id, label, category };
      }
    }
  } catch (error) {
    console.warn('Could not detect the active audio output:', error);
  }

  return {
    id: 'default_speaker',
    label: 'Telefon Hoparlörü / Kablolu Çıkış',
    category: 'speaker',
  };
}

export class DeviceAudioProfileManager {
  private profiles = readProfiles();
  private listeners: Array<(state: DeviceAudioProfileState) => void> = [];
  private started = false;
  private autoSwitchEnabled = readAutoSwitchEnabled();
  private currentDeviceId = '';
  private currentDeviceLabel = 'Cihaz taranıyor...';
  private currentDeviceCategory: AudioOutputCategory = 'speaker';
  private isDetecting = false;
  private detectSequence = 0;
  private autoSaveTimer: number | null = null;
  private suppressAutoSaveUntil = 0;

  constructor(
    private readonly onApplyProfile: (
      settings: DeviceAudioProfileSettings,
      deviceLabel: string,
      reason: 'auto' | 'manual'
    ) => void,
    private readonly onFallbackToDefault?: (deviceLabel: string) => void
  ) {}

  private readonly handleDeviceChange = () => {
    void this.detectActiveOutputDevice();
  };

  public getState(): DeviceAudioProfileState {
    return {
      currentDeviceId: this.currentDeviceId || 'default_speaker',
      currentDeviceLabel: this.currentDeviceLabel,
      currentDeviceCategory: this.currentDeviceCategory,
      isDetecting: this.isDetecting,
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
    if (this.autoSaveTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
    if (typeof navigator !== 'undefined') {
      navigator.mediaDevices?.removeEventListener?.('devicechange', this.handleDeviceChange);
    }
  }

  public async detectActiveOutputDevice(): Promise<ActiveAudioOutput> {
    const sequence = ++this.detectSequence;
    this.isDetecting = true;
    this.notify();

    try {
      const activeDevice = await detectActiveAudioOutput();
      if (sequence !== this.detectSequence) {
        return {
          id: this.currentDeviceId || 'default_speaker',
          label: this.currentDeviceLabel,
          category: this.currentDeviceCategory,
        };
      }

      const changed = activeDevice.id !== this.currentDeviceId;
      this.currentDeviceId = activeDevice.id;
      this.currentDeviceLabel = activeDevice.label;
      this.currentDeviceCategory = activeDevice.category;
      this.isDetecting = false;

      if (changed && this.autoSwitchEnabled) {
        this.applyCurrentDeviceProfile('auto');
      }
      this.notify();
      return activeDevice;
    } catch (error) {
      console.warn('Audio output profile detection failed:', error);
      this.isDetecting = false;
      this.notify();
      return {
        id: this.currentDeviceId || 'default_speaker',
        label: this.currentDeviceLabel,
        category: this.currentDeviceCategory,
      };
    }
  }

  public saveProfileForCurrentDevice(settings: DeviceAudioProfileSettings) {
    const targetId = this.currentDeviceId || 'default_speaker';
    this.profiles = {
      ...this.profiles,
      [targetId]: {
        deviceLabel: this.currentDeviceLabel,
        deviceCategory: this.currentDeviceCategory,
        updatedAt: Date.now(),
        settings: JSON.parse(JSON.stringify(settings)) as DeviceAudioProfileSettings,
      },
    };
    this.persistProfiles();
    this.notify();
  }

  public applyProfileById(deviceId: string): boolean {
    const profile = this.profiles[deviceId];
    if (!profile) return false;
    try {
      this.onApplyProfile(profile.settings, profile.deviceLabel, 'manual');
      return true;
    } catch (error) {
      console.error(`Could not apply audio profile for "${profile.deviceLabel}":`, error);
      return false;
    }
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
    if (enabled) this.applyCurrentDeviceProfile('auto');
    this.notify();
  }

  public scheduleAutoSaveForCurrentDevice(settings: DeviceAudioProfileSettings, delayMs = 900) {
    if (!this.started || !this.autoSwitchEnabled || !this.currentDeviceId) return;
    if (Date.now() < this.suppressAutoSaveUntil) return;
    if (this.autoSaveTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.autoSaveTimer);
    }
    if (typeof window === 'undefined') return;
    this.autoSaveTimer = window.setTimeout(() => {
      this.autoSaveTimer = null;
      if (!this.currentDeviceId || Date.now() < this.suppressAutoSaveUntil) return;
      try {
        this.saveProfileForCurrentDevice(settings);
      } catch (err) {
        console.warn('Auto-save device profile skipped:', err);
      }
    }, delayMs);
  }

  private applyCurrentDeviceProfile(reason: 'auto' | 'manual') {
    const targetId = this.currentDeviceId || 'default_speaker';
    const profile = this.profiles[targetId];
    if (!profile) {
      if (reason === 'auto' && this.onFallbackToDefault) {
        this.suppressAutoSaveUntil = Date.now() + 1800;
        this.onFallbackToDefault(this.currentDeviceLabel);
      }
      return;
    }
    try {
      this.suppressAutoSaveUntil = Date.now() + 1800;
      this.onApplyProfile(profile.settings, profile.deviceLabel, reason);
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
