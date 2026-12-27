import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Database,
  Headphones,
  Search,
  Upload,
  X,
  ArrowLeft,
  Bluetooth,
} from 'lucide-react';
import { ParametricEqConfig } from '../types/audio';
import {
  AUTO_EQ_BRANDS,
  AUTO_EQ_DATABASE,
  AUTO_EQ_TYPES,
  AutoEqDatabaseEntry,
  HeadphoneFormFactor,
} from '../audio/autoEqDatabase';

interface QuickAutoEqSheetProps {
  isOpen: boolean;
  onClose: () => void;
  parametricEqConfig: ParametricEqConfig;
  activeDeviceLabel: string;
  onToggleEnabled: () => void;
  onSelectDatabaseProfile: (entry: AutoEqDatabaseEntry) => void;
  onSelectFlat: () => void;
  onImportTxt: (text: string) => boolean;
}

const TYPE_BADGE_LABELS: Record<HeadphoneFormFactor, string> = {
  tws: 'TWS',
  over_ear: 'Kulak Üstü',
  iem: 'IEM',
};

export const QuickAutoEqSheet: React.FC<QuickAutoEqSheetProps> = ({
  isOpen,
  onClose,
  parametricEqConfig,
  activeDeviceLabel,
  onToggleEnabled,
  onSelectDatabaseProfile,
  onSelectFlat,
  onImportTxt,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<'quick' | 'database'>('quick');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBrand, setSelectedBrand] = useState<string>('Tümü');
  const [selectedType, setSelectedType] = useState<'all' | HeadphoneFormFactor>('all');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const filteredDatabase = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return AUTO_EQ_DATABASE.filter((item) => {
      if (selectedBrand !== 'Tümü' && item.brand !== selectedBrand) return false;
      if (selectedType !== 'all' && item.type !== selectedType) return false;
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          item.brand.toLowerCase().includes(q) ||
          TYPE_BADGE_LABELS[item.type].toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [searchQuery, selectedBrand, selectedType]);

  if (!isOpen) return null;

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(null), 2200);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const ok = onImportTxt(text);
      flashStatus(ok ? 'AutoEQ .txt profili uygulandı ve cihaza eşlendi' : 'Geçerli AutoEQ .txt formatı bulunamadı');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const activeProfile = AUTO_EQ_DATABASE.find((p) => p.id === parametricEqConfig.selectedProfileId);

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[86dvh] rounded-t-3xl sm:rounded-3xl border border-amber-500/30 shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: '#0e0e11',
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px)',
          backgroundSize: '12px 12px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,text/plain"
          className="hidden"
          onChange={handleFileChange}
        />

        {/* Drag Handle */}
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5 shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-3.5 pb-3 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {view === 'database' ? (
              <button
                type="button"
                onClick={() => setView('quick')}
                className="min-w-[38px] min-h-[38px] rounded-xl bg-neutral-900 border border-white/10 flex items-center justify-center text-amber-400 hover:border-amber-400/40 cursor-pointer shrink-0"
                aria-label="Geri"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-400 shrink-0">
                <Headphones className="w-4 h-4" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white truncate">
                {view === 'database' ? 'Kulaklık Veritabanı (AutoEQ)' : 'Hızlı Kulaklık Profili (AutoEQ)'}
              </h2>
              <p className="text-[11px] text-white/55 flex items-center gap-1 truncate">
                <Bluetooth className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="truncate">{activeDeviceLabel}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-xl bg-neutral-900/90 border border-white/10 text-neutral-400 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Kapat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Transient status toast */}
        {statusMessage && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs font-medium text-emerald-300 flex items-center gap-2 shrink-0">
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 flex flex-col gap-3.5">
          {view === 'quick' ? (
            <>
              {/* A/B Toggle Card */}
              <div className="bg-[#17171a] border border-amber-500/25 rounded-2xl p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">AutoEQ A/B Karşılaştırma</div>
                  <div className="text-[11px] text-neutral-400 truncate mt-0.5">
                    {activeProfile
                      ? `${activeProfile.name} · Preamp ${activeProfile.preAmp.toFixed(1)} dB`
                      : parametricEqConfig.selectedProfileId === 'custom_autoeq'
                        ? `Özel AutoEQ .txt · Preamp ${parametricEqConfig.preAmpDb.toFixed(1)} dB`
                        : 'Düz / Varsayılan (Flat)'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleEnabled}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                    parametricEqConfig.enabled
                      ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-neutral-950 shadow-md shadow-amber-500/20'
                      : 'bg-neutral-900 text-neutral-300 border border-neutral-700'
                  }`}
                >
                  {parametricEqConfig.enabled ? 'Açık' : 'Baypas'}
                </button>
              </div>

              {/* Action Buttons: Database + Import .txt */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setView('database')}
                  className="min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-neutral-950 font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-amber-500/15 cursor-pointer"
                >
                  <Database className="w-4 h-4 shrink-0" />
                  <span>Veritabanından Seç ({AUTO_EQ_DATABASE.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-[#17171a] border border-amber-500/35 text-amber-300 hover:bg-amber-500/10 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4 shrink-0" />
                  <span>AutoEQ .txt İçe Aktar</span>
                </button>
              </div>

              {/* Quick Saved / Popular List */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-neutral-400 font-bold">
                    Hızlı Profiller
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectFlat();
                      flashStatus('Varsayılan düz (Flat) profile dönüldü');
                    }}
                    className="text-[11px] font-mono text-amber-400 hover:underline cursor-pointer"
                  >
                    Düz (Flat) Sıfırla
                  </button>
                </div>

                <div className="flex flex-col gap-1.5">
                  {AUTO_EQ_DATABASE.slice(0, 7).map((item) => {
                    const isActive =
                      parametricEqConfig.enabled && parametricEqConfig.selectedProfileId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectDatabaseProfile(item);
                          flashStatus(`${item.name} uygulandı ve cihaza eşlendi`);
                        }}
                        className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                          isActive
                            ? 'bg-amber-500/15 border-amber-400/55 text-amber-100'
                            : 'bg-[#17171a] border-white/10 text-neutral-200 hover:border-amber-500/35'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{item.name}</div>
                          <div className="text-[10px] font-mono text-neutral-400 tabular-nums mt-0.5">
                            {TYPE_BADGE_LABELS[item.type]} · Preamp {item.preAmp.toFixed(1)} dB · {item.bands.length} Bant
                          </div>
                        </div>
                        {isActive ? (
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg bg-amber-400 text-neutral-950 shrink-0">
                            Aktif
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono text-neutral-500 shrink-0">
                            Uygula
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Search Bar */}
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-500 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Model veya marka ara (QCY, Buds, XM5, KZ...)"
                  className="w-full min-h-[44px] bg-[#17171a] border border-white/15 rounded-2xl pl-10 pr-9 py-2 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-amber-400/60"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Type Filter Chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {AUTO_EQ_TYPES.map((tp) => {
                  const active = selectedType === tp.id;
                  return (
                    <button
                      key={tp.id}
                      type="button"
                      onClick={() => setSelectedType(tp.id)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-neutral-950 border-amber-300'
                          : 'bg-[#17171a] border-white/10 text-neutral-300 hover:border-amber-500/35'
                      }`}
                    >
                      {tp.label}
                    </button>
                  );
                })}
              </div>

              {/* Brand Filter Chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {AUTO_EQ_BRANDS.map((brand) => {
                  const active = selectedBrand === brand;
                  return (
                    <button
                      key={brand}
                      type="button"
                      onClick={() => setSelectedBrand(brand)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[10px] font-mono font-bold whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                          : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-neutral-200'
                      }`}
                    >
                      {brand}
                    </button>
                  );
                })}
              </div>

              {/* Database Results */}
              <div className="flex flex-col gap-1.5">
                {filteredDatabase.length === 0 ? (
                  <div className="text-center text-xs text-neutral-400 py-8 border border-white/10 rounded-2xl bg-[#17171a]">
                    Aramanızla eşleşen kulaklık modeli bulunamadı.
                  </div>
                ) : (
                  filteredDatabase.map((item) => {
                    const isActive =
                      parametricEqConfig.enabled && parametricEqConfig.selectedProfileId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectDatabaseProfile(item);
                          flashStatus(`${item.name} uygulandı ve ${activeDeviceLabel} ile eşlendi`);
                          setView('quick');
                        }}
                        className={`w-full min-h-[54px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                          isActive
                            ? 'bg-amber-500/15 border-amber-400/55 text-amber-100'
                            : 'bg-[#17171a] border-white/10 text-neutral-200 hover:border-amber-500/40'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold truncate">{item.name}</span>
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/50 text-amber-300 border border-amber-500/25 shrink-0">
                              {TYPE_BADGE_LABELS[item.type]}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-neutral-400 tabular-nums mt-0.5">
                            {item.brand} · {item.targetCurve} · Preamp {item.preAmp.toFixed(1)} dB · {item.bands.length} Bant PEQ
                          </div>
                        </div>
                        {isActive && (
                          <Check className="w-4 h-4 text-amber-400 shrink-0" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
