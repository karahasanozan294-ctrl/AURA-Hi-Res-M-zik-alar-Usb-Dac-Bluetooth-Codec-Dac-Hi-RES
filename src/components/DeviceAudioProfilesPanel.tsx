import React, { useState } from 'react';
import {
  Bluetooth,
  Car,
  Check,
  Headphones,
  RefreshCw,
  Save,
  Speaker,
  Trash2,
  Usb,
} from 'lucide-react';
import type {
  AudioOutputCategory,
  DeviceAudioProfileState,
  SavedDeviceAudioProfile,
} from '../audio/deviceAudioProfileManager';
import type { DeviceAudioProfileSettings } from '../types/audio';

interface DeviceAudioProfilesPanelProps {
  state: DeviceAudioProfileState;
  onSave: () => void;
  onAutoSwitchChange: (enabled: boolean) => void;
  onDelete: (deviceId: string) => void;
  onApplyProfile?: (deviceId: string) => void;
  onRefreshDevices?: () => void;
}

const CATEGORY_LABELS: Record<AudioOutputCategory, string> = {
  bluetooth: 'Bluetooth Kulaklık',
  car: 'Araç Kiti / Car Audio',
  usb: 'USB DAC',
  wired: 'Kablolu Kulaklık',
  speaker: 'Hoparlör / Varsayılan',
};

const ROOM_LABELS: Record<string, string> = {
  off: '',
  studio: 'Oda: Stüdyo',
  car: 'Oda: Araç',
  hall: 'Oda: Salon',
};

function renderDeviceIcon(category: AudioOutputCategory, className = 'w-4 h-4') {
  switch (category) {
    case 'bluetooth':
      return <Bluetooth className={className} />;
    case 'car':
      return <Car className={className} />;
    case 'usb':
      return <Usb className={className} />;
    case 'wired':
      return <Headphones className={className} />;
    default:
      return <Speaker className={className} />;
  }
}

function summarizeDspModules(settings: DeviceAudioProfileSettings): string[] {
  const active: string[] = [];
  if (settings.parametricEqConfig?.enabled) {
    const profileId = settings.parametricEqConfig.selectedProfileId;
    active.push(
      profileId && profileId !== 'flat' ? 'AutoEQ + PEQ' : 'PEQ'
    );
  }
  const hasEqOffset =
    Array.isArray(settings.eqBands) &&
    settings.eqBands.some((b) => Math.abs(b.gain) >= 0.1);
  if (hasEqOffset) active.push('10-Band EQ');
  if (settings.subConfig?.enabled) {
    active.push(
      `Sub +${settings.subConfig.gainDb}dB`
    );
  }
  if (settings.viperConfig?.enabled) active.push('ViPER FX');
  if (settings.dolbyConfig?.enabled) active.push('Dolby');
  const roomLabel = ROOM_LABELS[settings.binauralConfig?.roomPreset || 'off'];
  if (roomLabel) active.push(roomLabel);
  if (settings.binauralConfig?.crossfeedEnabled) active.push('Crossfeed');
  if (settings.midSideConfig?.enabled) active.push('Mid/Side');
  return active;
}

export const DeviceAudioProfilesPanel: React.FC<DeviceAudioProfilesPanelProps> = ({
  state,
  onSave,
  onAutoSwitchChange,
  onDelete,
  onApplyProfile,
  onRefreshDevices,
}) => {
  const [justSaved, setJustSaved] = useState(false);

  const profiles = Object.entries(state.profiles).sort(
    ([, left], [, right]) => right.updatedAt - left.updatedAt
  );

  const handleSaveClick = () => {
    onSave();
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1800);
  };

  return (
    <section
      aria-label="Cihaza Özel Ses Profilleri"
      className="bg-gradient-to-br from-[#0b1914] via-[#0e1512] to-[#09120e] border border-emerald-500/30 rounded-2xl p-4 sm:p-5 flex flex-col gap-4 shadow-lg shadow-emerald-950/30"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            {renderDeviceIcon(state.currentDeviceCategory, 'w-5 h-5')}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-emerald-50 truncate">
              Cihaza Özel Ses Profilleri
            </h3>
            <p className="text-[11px] text-emerald-300/75 mt-0.5 leading-snug">
              Bluetooth, araç kiti ve kablolu ses çıkışları otomatik algılanır
            </p>
          </div>
        </div>

        {onRefreshDevices && (
          <button
            type="button"
            onClick={onRefreshDevices}
            disabled={state.isDetecting}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-950/70 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-500/25 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-60"
            title="Ses cihazlarını yeniden tara"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${state.isDetecting ? 'animate-spin' : ''}`}
            />
            <span>Tara</span>
          </button>
        )}
      </div>

      {/* Active Connected Audio Output Card */}
      <div className="rounded-xl bg-[#07110d]/90 border border-emerald-500/25 px-3.5 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400/80 font-bold">
              Aktif Ses Çıkışı
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 font-semibold">
              {CATEGORY_LABELS[state.currentDeviceCategory]}
            </span>
          </div>
          <p className="text-sm font-bold text-emerald-100 mt-1 break-words">
            {state.currentDeviceLabel}
          </p>
        </div>

        {state.profiles[state.currentDeviceId] && (
          <span className="shrink-0 text-[10px] font-mono px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 font-bold">
            Kayıtlı Profil
          </span>
        )}
      </div>

      {/* Auto-Switch Toggle Row */}
      <div className="flex items-center justify-between gap-3 rounded-xl bg-[#08130f]/80 border border-emerald-500/15 px-3.5 py-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-emerald-50">
            Bağlandığında Otomatik Geç
          </p>
          <p className="text-[11px] text-emerald-200/65 mt-0.5 leading-relaxed">
            Kayıtlı cihaz bağlandığında PEQ, AutoEQ, Subwoofer, ViPER/Dolby ve Oda Akustiği otomatik yüklenir
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={state.autoSwitchEnabled}
          aria-label="Bağlandığında Otomatik Geç"
          onClick={() => onAutoSwitchChange(!state.autoSwitchEnabled)}
          className={`relative shrink-0 w-12 h-7 rounded-full transition-colors cursor-pointer ${
            state.autoSwitchEnabled
              ? 'bg-emerald-500'
              : 'bg-neutral-700 border border-neutral-600'
          }`}
        >
          <span
            className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
              state.autoSwitchEnabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* Save Current DSP Settings Button */}
      <button
        type="button"
        onClick={handleSaveClick}
        className={`min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl font-bold text-xs px-4 py-3 transition-all cursor-pointer ${
          justSaved
            ? 'bg-emerald-400 text-neutral-950 shadow-md shadow-emerald-500/25'
            : 'bg-emerald-500 hover:bg-emerald-400 text-neutral-950 shadow-sm shadow-emerald-500/20'
        }`}
      >
        {justSaved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
        <span>
          {justSaved
            ? 'Bu Cihaz İçin Ayarlar Kaydedildi'
            : 'Bu Cihaz İçin Mevcut Ses Ayarlarını Kaydet'}
        </span>
      </button>

      {/* Saved Profiles List */}
      <div className="flex flex-col gap-2.5 pt-1">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-emerald-100">
            Kayıtlı Cihaz Profilleri ({profiles.length})
          </h4>
          <span className="text-[10px] font-mono text-emerald-400/70 tabular-nums">
            {profiles.length} profil
          </span>
        </div>

        {profiles.length === 0 ? (
          <p className="text-xs text-emerald-200/60 rounded-xl border border-emerald-500/15 bg-[#07110d]/70 px-3.5 py-3 leading-relaxed">
            Henüz kayıtlı cihaz profili yok. Kulaklığınız veya araç kitiniz bağlıyken yukarıdaki butondan mevcut ses ayarlarını kaydedebilirsiniz.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {profiles.map(([deviceId, profile]: [string, SavedDeviceAudioProfile]) => {
              const isCurrent = deviceId === state.currentDeviceId;
              const category: AudioOutputCategory = profile.deviceCategory || 'speaker';
              const summary = summarizeDspModules(profile.settings);

              return (
                <li
                  key={deviceId}
                  className={`flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 border transition-colors ${
                    isCurrent
                      ? 'bg-emerald-950/50 border-emerald-400/45'
                      : 'bg-[#07110d]/80 border-emerald-500/15 hover:border-emerald-500/30'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div
                      className={`mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isCurrent
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                          : 'bg-neutral-900 text-emerald-400/80 border border-emerald-500/15'
                      }`}
                    >
                      {renderDeviceIcon(category, 'w-4 h-4')}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-xs font-bold text-emerald-50 truncate">
                          {profile.deviceLabel}
                        </p>
                        {isCurrent && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 font-bold">
                            Bağlı
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-emerald-300/75 mt-0.5 truncate">
                        {summary.length > 0
                          ? summary.join(' · ')
                          : 'Varsayılan Düz (Flat) DSP'}
                      </p>

                      <p className="text-[10px] font-mono text-emerald-400/50 mt-0.5 tabular-nums">
                        {new Date(profile.updatedAt).toLocaleString('tr-TR')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {onApplyProfile && (
                      <button
                        type="button"
                        onClick={() => onApplyProfile(deviceId)}
                        className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold transition-colors cursor-pointer"
                        title={`${profile.deviceLabel} profilini şimdi uygula`}
                      >
                        Uygula
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDelete(deviceId)}
                      aria-label={`${profile.deviceLabel} profilini sil`}
                      title="Profili Sil"
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
};
