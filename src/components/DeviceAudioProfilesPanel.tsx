import React from 'react';
import { Headphones, Save, Trash2 } from 'lucide-react';
import type {
  DeviceAudioProfileState,
  SavedDeviceAudioProfile,
} from '../audio/deviceAudioProfileManager';

interface DeviceAudioProfilesPanelProps {
  state: DeviceAudioProfileState;
  onSave: () => void;
  onAutoSwitchChange: (enabled: boolean) => void;
  onDelete: (deviceId: string) => void;
}

export const DeviceAudioProfilesPanel: React.FC<DeviceAudioProfilesPanelProps> = ({
  state,
  onSave,
  onAutoSwitchChange,
  onDelete,
}) => {
  const profiles = Object.entries(state.profiles).sort(
    ([, left], [, right]) => right.updatedAt - left.updatedAt
  );

  return (
    <section className="bg-neutral-900 border border-emerald-500/20 rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
          <Headphones className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-neutral-100">Auto Device Profiles</h3>
          <p className="text-xs text-neutral-400">Cihaza göre DSP profilleri</p>
        </div>
      </div>

      <div className="rounded-xl bg-neutral-950/70 border border-neutral-800 px-3 py-2.5">
        <span className="text-[11px] uppercase tracking-wider text-neutral-500">
          Active output / Aktif çıkış
        </span>
        <p className="text-sm font-semibold text-emerald-300 mt-0.5 break-words">
          {state.currentDeviceLabel}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-neutral-200">Auto-Switch on Connect</p>
          <p className="text-[11px] text-neutral-500">
            Bağlı cihaza ait kayıtlı DSP ayarlarını uygula
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={state.autoSwitchEnabled}
          onClick={() => onAutoSwitchChange(!state.autoSwitchEnabled)}
          className={`relative w-12 h-7 rounded-full transition-colors ${
            state.autoSwitchEnabled ? 'bg-emerald-500' : 'bg-neutral-700'
          }`}
        >
          <span
            className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-transform ${
              state.autoSwitchEnabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      <button
        type="button"
        onClick={onSave}
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-xs px-4 py-3 transition-colors"
      >
        <Save className="w-4 h-4" />
        Save Current DSP for This Device
      </button>

      <div className="flex flex-col gap-2">
        <h4 className="text-xs font-bold text-neutral-300">
          Saved device profiles ({profiles.length})
        </h4>
        {profiles.length === 0 ? (
          <p className="text-xs text-neutral-500 rounded-xl border border-neutral-800 bg-neutral-950/50 px-3 py-3">
            Henüz cihaz profili kaydedilmedi.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {profiles.map(([deviceId, profile]: [string, SavedDeviceAudioProfile]) => (
              <li
                key={deviceId}
                className="flex items-center justify-between gap-3 rounded-xl bg-neutral-950/70 border border-neutral-800 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-neutral-200 truncate">
                    {profile.deviceLabel}
                    {deviceId === state.currentDeviceId && (
                      <span className="text-emerald-400 ml-2">Current</span>
                    )}
                  </p>
                  <p className="text-[10px] text-neutral-500 mt-0.5">
                    Updated {new Date(profile.updatedAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(deviceId)}
                  aria-label={`Delete profile for ${profile.deviceLabel}`}
                  title="Delete profile"
                  className="shrink-0 rounded-lg p-2 text-neutral-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
