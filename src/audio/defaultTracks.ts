import { AudioFormat, AudioTrack } from '../types/audio';
import { extractMetadataFromFile, generateProceduralCoverArt, parseLrcLyrics } from '../utils/lyricsParser';

export const DEFAULT_DEMO_TRACKS: AudioTrack[] = [
  {
    id: 'hande-yener-iki-deli',
    title: 'İki Deli',
    artist: 'Hande Yener - İki Deli',
    album: 'İki Deli (Master Edition)',
    duration: 250, // 4:10
    format: 'FLAC',
    sampleRate: 44100,
    bitDepth: '24',
    bitrateKbps: 1045,
    sourceType: 'demo',
    coverColor: '#7e22ce',
    coverUrl: '/assets/aistudio/Screenshot_20261110_135015_Poweramp_7b4e9fe9.jpg',
    lyrics: `[00:00.00] Hande Yener & Serdar Ortaç - İki Deli
[00:05.00] 44.1 kHz / 1045 kbps FLAC · 24-Bit RGB TrueColor
[00:10.00] İki deli bir araya gelmemeliydik
[00:15.00] Belki de bu kadar sevmemeliydik
[00:20.00] İkimiz de fırtına ikimiz de deli
[00:26.00] Aşk bizi vuracak en baştan belli
[00:32.00] 🔊 AuraSub Dynamic Bass & Subwoofer Aktif
[00:40.00] Kalbimiz atıyor aynı ritimde
[00:48.00] Bir yangın başladı bu şehirde
[00:55.00] İki deli bir araya gelmemeliydik`,
    syncedLyrics: parseLrcLyrics(`[00:00.00] Hande Yener & Serdar Ortaç - İki Deli
[00:05.00] 44.1 kHz / 1045 kbps FLAC · 24-Bit RGB TrueColor
[00:10.00] İki deli bir araya gelmemeliydik
[00:15.00] Belki de bu kadar sevmemeliydik
[00:20.00] İkimiz de fırtına ikimiz de deli
[00:26.00] Aşk bizi vuracak en baştan belli
[00:32.00] 🔊 AuraSub Dynamic Bass & Subwoofer Aktif
[00:40.00] Kalbimiz atıyor aynı ritimde
[00:48.00] Bir yangın başladı bu şehirde
[00:55.00] İki deli bir araya gelmemeliydik`),
  },
  {
    id: 'demo-sub',
    title: 'Seismic Subwoofer Sweep (30Hz - 80Hz)',
    artist: 'AuraSub Master Lab',
    album: 'Audiophile Low-End Benchmark',
    duration: 28,
    format: 'FLAC',
    sampleRate: 96000,
    bitDepth: '24',
    bitrateKbps: 4608,
    sourceType: 'demo',
    coverColor: '#f59e0b',
    coverUrl: generateProceduralCoverArt('Seismic Subwoofer Sweep', 'AuraSub Master Lab', '#f59e0b'),
    lyrics: `[00:00.00] 🔊 AuraSub Hi-Res Audio Engine Başlatıldı
[00:02.00] ⚡ Donanım mikseri baypas edildi (Direct DAC 24-Bit / 96 kHz)
[00:05.00] 🌊 30 Hz Ultra Düşük Alt Frekans Tarama Sinyali
[00:08.50] 🎛️ Linkwitz-Riley 24 dB/Oktav Aktif Crossover Devrede
[00:12.00] 💥 50 Hz Dinamik Vuruş & Harmonik Doygunluk (Punch %65)
[00:16.00] 🚀 Subwoofer Konisi Tam Salınımda (Xmax 14.5 mm)
[00:20.00] 🎶 65 Hz - 80 Hz Akustik Gövde ve Rezonans Geçişi
[00:24.00] 💎 Bit-Perfect Kayıpsız Çıkış Başarıyla Doğrulandı`,
    syncedLyrics: parseLrcLyrics(`[00:00.00] 🔊 AuraSub Hi-Res Audio Engine Başlatıldı
[00:02.00] ⚡ Donanım mikseri baypas edildi (Direct DAC 24-Bit / 96 kHz)
[00:05.00] 🌊 30 Hz Ultra Düşük Alt Frekans Tarama Sinyali
[00:08.50] 🎛️ Linkwitz-Riley 24 dB/Oktav Aktif Crossover Devrede
[00:12.00] 💥 50 Hz Dinamik Vuruş & Harmonik Doygunluk (Punch %65)
[00:16.00] 🚀 Subwoofer Konisi Tam Salınımda (Xmax 14.5 mm)
[00:20.00] 🎶 65 Hz - 80 Hz Akustik Gövde ve Rezonans Geçişi
[00:24.00] 💎 Bit-Perfect Kayıpsız Çıkış Başarıyla Doğrulandı`),
  },
  {
    id: 'demo-cyber',
    title: 'Cybernetic Sub-Bass Pulse (192kHz HD)',
    artist: 'Neuromancer Dynamics',
    album: 'Synthetic Low Frequencies',
    duration: 24,
    format: 'WAV',
    sampleRate: 192000,
    bitDepth: '32',
    bitrateKbps: 9216,
    sourceType: 'demo',
    coverColor: '#06b6d4',
    coverUrl: generateProceduralCoverArt('Cybernetic Sub-Bass Pulse', 'Neuromancer Dynamics', '#06b6d4'),
    lyrics: `[00:00.00] ⚡ 192 kHz / 32-Bit Float DXD Stüdyo Yayını
[00:03.00] 🌐 USB DAC Asenkron Saat Kilitlendi (Jitter < 0.5 ps)
[00:06.50] 🔊 Sentetik Sub-Bass Darbesi (40 Hz Doygun Kare Dalga)
[00:10.00] 🌌 Dijital Kırpılma Korumalı Sonsuz Tavan (32-Bit Float)
[00:14.00] 🎧 Sony LDAC & LHDC 192 kHz Kablosuz Veri İletimi
[00:18.00] 🔋 Maksimum Güç Rezervi ve Geniş Dinamik Aralık
[00:21.50] 💠 Saf Analog Rekonstrüksiyon Filtresi Aktif`,
    syncedLyrics: parseLrcLyrics(`[00:00.00] ⚡ 192 kHz / 32-Bit Float DXD Stüdyo Yayını
[00:03.00] 🌐 USB DAC Asenkron Saat Kilitlendi (Jitter < 0.5 ps)
[00:06.50] 🔊 Sentetik Sub-Bass Darbesi (40 Hz Doygun Kare Dalga)
[00:10.00] 🌌 Dijital Kırpılma Korumalı Sonsuz Tavan (32-Bit Float)
[00:14.00] 🎧 Sony LDAC & LHDC 192 kHz Kablosuz Veri İletimi
[00:18.00] 🔋 Maksimum Güç Rezervi ve Geniş Dinamik Aralık
[00:21.50] 💠 Saf Analog Rekonstrüksiyon Filtresi Aktif`),
  },
  {
    id: 'demo-acoustic',
    title: 'Acoustic Double Bass & Studio Jazz',
    artist: 'The Velvet Resonance Trio',
    album: 'Lossless Upright Sessions',
    duration: 24,
    format: 'ALAC',
    sampleRate: 48000,
    bitDepth: '24',
    bitrateKbps: 2304,
    sourceType: 'demo',
    coverColor: '#10b981',
    coverUrl: generateProceduralCoverArt('Acoustic Double Bass', 'The Velvet Resonance Trio', '#10b981'),
    lyrics: `[00:00.00] 🎻 Doğal Ahşap Gövde Rezonansı (Akustik Kontrbas)
[00:03.50] 🎙️ Stüdyo Şerit Mikrofonu Doğrudan 24-Bit Kayıt
[00:07.00] 🎵 Sıcak 41 Hz Açık E Teli Titreşimi
[00:11.00] 🎷 Caz Kulübü Derin Akustik Sahnesi ve Ayrışım
[00:15.00] 🎼 Parmak Vuruşları ve Tel Dokusu Detayları
[00:19.00] 🌟 Doğal Faz Uyumlu Subwoofer Doldurması
[00:22.00] 🍷 Odyofil Caz Seansı Tamamlandı`,
    syncedLyrics: parseLrcLyrics(`[00:00.00] 🎻 Doğal Ahşap Gövde Rezonansı (Akustik Kontrbas)
[00:03.50] 🎙️ Stüdyo Şerit Mikrofonu Doğrudan 24-Bit Kayıt
[00:07.00] 🎵 Sıcak 41 Hz Açık E Teli Titreşimi
[00:11.00] 🎷 Caz Kulübü Derin Akustik Sahnesi ve Ayrışım
[00:15.00] 🎼 Parmak Vuruşları ve Tel Dokusu Detayları
[00:19.00] 🌟 Doğal Faz Uyumlu Subwoofer Doldurması
[00:22.00] 🍷 Odyofil Caz Seansı Tamamlandı`),
  },
];

export function detectAudioFormat(fileName: string, mimeType: string): AudioFormat {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  if (ext === 'flac' || mimeType.includes('flac')) return 'FLAC';
  if (ext === 'alac') return 'ALAC';
  if (ext === 'm4a') {
    return 'ALAC';
  }
  if (ext === 'mp4' || mimeType.includes('mp4')) return 'MP4';
  if (ext === 'wav' || mimeType.includes('wav')) return 'WAV';
  if (ext === 'mp3' || mimeType.includes('mpeg')) return 'MP3';
  if (ext === 'ogg' || mimeType.includes('ogg')) return 'OGG';
  if (ext === 'aac' || mimeType.includes('aac')) return 'AAC';

  return 'MP3';
}

export async function createTrackFromFile(file: File): Promise<AudioTrack> {
  const format = detectAudioFormat(file.name, file.type);
  const objectUrl = URL.createObjectURL(file);

  // Default high-res profile based on format
  let defaultSampleRate = 48000;
  let defaultBitDepth: '16' | '24' | '32' = '16';
  let defaultBitrate = 320;

  if (format === 'FLAC') {
    defaultSampleRate = 96000;
    defaultBitDepth = '24';
    defaultBitrate = 3100;
  } else if (format === 'WAV') {
    defaultSampleRate = 96000;
    defaultBitDepth = '24';
    defaultBitrate = 4608;
  } else if (format === 'ALAC') {
    defaultSampleRate = 96000;
    defaultBitDepth = '24';
    defaultBitrate = 2800;
  } else if (format === 'MP4') {
    defaultSampleRate = 48000;
    defaultBitDepth = '24';
    defaultBitrate = 512;
  }

  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const parts = baseName.split(' - ');
  const artist = parts.length > 1 ? parts[0].trim() : 'Yerel Müzik Kitaplığı';
  const title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : baseName;

  // Extract embedded ID3 Cover Art & Lyrics
  const { coverUrl: embeddedCover, lyrics: embeddedLyrics } = await extractMetadataFromFile(file);

  const coverUrl =
    embeddedCover ||
    generateProceduralCoverArt(
      title,
      artist,
      format === 'FLAC' ? '#06b6d4' : format === 'WAV' ? '#f59e0b' : '#a855f7'
    );

  const syncedLyrics = embeddedLyrics ? parseLrcLyrics(embeddedLyrics) : undefined;

  const safeFileSlug = `${file.name}-${file.size}-${file.lastModified}`
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');

  return new Promise((resolve) => {
    const tempAudio = new Audio();
    let settled = false;

    const buildTrack = (dur: number): AudioTrack => ({
      id: `file-${safeFileSlug}`,
      title,
      artist,
      album: `${format} Dosya Kaynağı`,
      duration: Number.isFinite(dur) && dur > 0 ? dur : 180,
      format,
      sampleRate: defaultSampleRate,
      bitDepth: defaultBitDepth,
      bitrateKbps: defaultBitrate,
      sourceType: 'file',
      file,
      objectUrl,
      coverColor: '#d97706',
      coverUrl,
      lyrics: embeddedLyrics,
      syncedLyrics,
    });

    const cleanupAudio = () => {
      tempAudio.removeEventListener('loadedmetadata', onLoaded);
      tempAudio.removeEventListener('error', onError);
      try {
        tempAudio.pause();
        tempAudio.removeAttribute('src');
        tempAudio.load();
      } catch {}
    };

    const finish = (dur: number) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      cleanupAudio();
      resolve(buildTrack(dur));
    };

    const onLoaded = () => finish(tempAudio.duration || 180);
    const onError = () => finish(180);

    const timeoutId = window.setTimeout(() => finish(180), 2500);

    tempAudio.preload = 'metadata';
    tempAudio.addEventListener('loadedmetadata', onLoaded);
    tempAudio.addEventListener('error', onError);
    tempAudio.src = objectUrl;
  });
}
