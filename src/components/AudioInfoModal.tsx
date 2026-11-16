import React from 'react';
import { X, Disc, Cpu, Waves, ShieldCheck, Bluetooth, Activity } from 'lucide-react';

interface AudioInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AudioInfoModal: React.FC<AudioInfoModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto flex flex-col gap-5">
        <button
          onClick={onClose}
          className="absolute right-5 top-5 p-2 rounded-lg text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Disc className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-neutral-100">
              AURA Hi RES Müzik Çalar — Odyofil Ses Mimarisi
            </h2>
            <p className="text-xs text-neutral-400">
              Bluetooth Codecleri, Donanım Bypass, Dinamik Bas ve 16-32 Bit DAC Standartları
            </p>
          </div>
        </div>

        {/* Section 1: Bluetooth Codec & Hardware Bypass */}
        <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800/80 flex flex-col gap-2.5">
          <div className="flex items-center gap-2 text-blue-400 text-xs font-bold uppercase tracking-wider">
            <Bluetooth className="w-4 h-4" />
            <span>1. Bluetooth Codecleri & Donanım Çıkış Bypass (Direct DAC)</span>
          </div>
          <p className="text-xs text-neutral-300 leading-relaxed">
            Android işletim sistemi ve standart tarayıcılar, tüm sesleri dahili <strong>AudioFlinger</strong> mikseri üzerinden <strong>48 kHz / 16-bit</strong> seviyesine zorunlu olarak yeniden örnekler (downsampling). 
            AURA Hi RES Müzik Çalar <strong>Donanım Bypass (Direct DAC)</strong> modu sayesinde bu mikseri atlar; <strong>Sony LDAC (96 kHz / 990 kbps)</strong>, <strong>LHDC v5 (192 kHz / 1000 kbps)</strong> ve <strong>aptX Lossless (Bit-Perfect CD/Hi-Res)</strong> codecleri üzerinden kulaklığınıza ve DAC ünitenize 96 kHz veya 192 kHz 32-bit kayıpsız iletim sunar.
          </p>
        </div>

        {/* Section 2: Subwoofer & Dynamic Bass Analysis */}
        <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800/80 flex flex-col gap-2.5">
          <div className="flex items-center gap-2 text-purple-400 text-xs font-bold uppercase tracking-wider">
            <Activity className="w-4 h-4" />
            <span>2. Dinamik Bas Analizi & Seviye Yönetimi (0 to +18 dB)</span>
          </div>
          <p className="text-xs text-neutral-300 leading-relaxed">
            20 - 250 Hz aralığını gerçek zamanlı analiz eden spektrum motoru, alt-bas (20-60 Hz titreşim), orta-bas (60-120 Hz kick vuruşu) ve gövde basını (120-250 Hz) ayrı ayrı ölçer. <strong>Crest Factor</strong> ölçümü sesin dinamik tavan payını gösterirken, <strong>Dinamik Bas Seviyesi (+18 dB)</strong> ve 4 farklı mod (Subtle, Punch, Club, Seismic) hoparlörünüze göre bas doygunluğunu şekillendirir.
          </p>
        </div>

        {/* Section 3: Subwoofer & Crossover */}
        <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800/80 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider">
            <Waves className="w-4 h-4" />
            <span>3. Linkwitz-Riley 24 dB/Oktav Aktif Crossover</span>
          </div>
          <p className="text-xs text-neutral-300 leading-relaxed">
            20 Hz ile 160 Hz arasında ayarlanabilir çift kaskat 2. derece alçak geçiren filtreleme ile ana hoparlörler ile subwoofer sürücüsü arasında sıfır faz çakışması sağlar.
          </p>
        </div>

        {/* Section 4: USB DAC & Bit Depths */}
        <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800/80 flex flex-col gap-2.5">
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase tracking-wider">
            <Cpu className="w-4 h-4" />
            <span>4. USB DAC Çıkışı, 16/24/32-Bit & 44.1 kHz - 384 kHz DSP</span>
          </div>
          <p className="text-xs text-neutral-300 leading-relaxed">
            Telefonunuza veya bilgisayarınıza bağladığınız harici USB-C DAC üniteleri (ESS Sabre, AKM, Cirrus Logic, XMOS vb.) için 
            <strong> 44.1 kHz, 48.0 kHz, 88.2 kHz, 96.0 kHz, 192.0 kHz ve 384.0 kHz (DXD)</strong> örnekleme frekanslarında doğrudan çıkış sağlanır. 
            <strong> 16-Bit</strong>, <strong> 24-Bit</strong> ve <strong> 32-Bit Kayan Nokta (Float)</strong> kuantalama ile ses dijital kırpılmaya uğramadan tam bit doğruluğunda (Bit-Perfect) aktarılır.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] font-mono-numbers mt-1">
            <div className="p-2.5 rounded-lg bg-neutral-900 border border-neutral-800">
              <span className="text-neutral-100 font-bold block">16-Bit (CD PCM)</span>
              <span className="text-neutral-400 block mt-1">96.3 dB dinamik aralık, TPDF dither koruması.</span>
            </div>
            <div className="p-2.5 rounded-lg bg-neutral-900 border border-neutral-800">
              <span className="text-amber-400 font-bold block">24-Bit (Stüdyo HD)</span>
              <span className="text-neutral-400 block mt-1">144.1 dB aralık, mikroskobik stüdyo detayları.</span>
            </div>
            <div className="p-2.5 rounded-lg bg-neutral-900 border border-neutral-800">
              <span className="text-cyan-400 font-bold block">32-Bit Float</span>
              <span className="text-neutral-400 block mt-1">Kayıpsız stüdyo kayan nokta, sonsuz tavan payı (Bit-Perfect).</span>
            </div>
          </div>
        </div>

        {/* Section 5: Supported Formats */}
        <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800/80 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            <span>5. Desteklenen Müzik & Video Formatları</span>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-mono-numbers">
            {['FLAC (.flac)', 'ALAC (.m4a/.caf)', 'MP3 (.mp3)', 'MP4 (.mp4 Video/Audio)', 'WAV (.wav)', 'AAC (.aac)', 'OGG (.ogg)'].map((fmt) => (
              <span key={fmt} className="px-2.5 py-1 bg-neutral-900 border border-neutral-800 text-neutral-200 rounded-md">
                {fmt}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-neutral-500 mt-1">
            Telefonunuzdaki müzik klasörlerini "Müzikleri Tara" butonuyla otomatik tarayabilir, internet olmadan çevrimdışı dinleyebilirsiniz.
          </p>
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-bold transition-colors"
        >
          Anladım, Oynatmaya Başla
        </button>
      </div>
    </div>
  );
};
