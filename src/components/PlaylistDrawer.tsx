import React, { useRef, useState } from 'react';
import {
  Check,
  Disc,
  FolderOpen,
  Music,
  Play,
  Plus,
  Search,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { AudioTrack } from '../types/audio';

interface PlaylistDrawerProps {
  tracks: AudioTrack[];
  currentTrack: AudioTrack | null;
  isPlaying: boolean;
  onSelectTrack: (track: AudioTrack) => void;
  onRemoveTrack: (trackId: string) => void;
  onAddFiles: (files: FileList) => void;
  onOpenScanner: () => void;
}

export const PlaylistDrawer: React.FC<PlaylistDrawerProps> = ({
  tracks,
  currentTrack,
  isPlaying,
  onSelectTrack,
  onRemoveTrack,
  onAddFiles,
  onOpenScanner,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  const filteredTracks = tracks.filter((t) => {
    const q = searchQuery.toLowerCase();
    return (
      t.title.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.format.toLowerCase().includes(q)
    );
  });

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${mins}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 shadow-xl flex flex-col gap-5">
      {/* Header & Search */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-neutral-800">
        <div>
          <h2 className="text-sm font-bold text-neutral-100 uppercase tracking-wider">
            Çalma Listesi & Dosya Yöneticisi
          </h2>
          <p className="text-xs text-neutral-400">
            FLAC, ALAC, MP3, MP4, WAV, AAC, OGG formatları tam desteklenir
          </p>
        </div>

        {/* Search & Add */}
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
            <input
              type="text"
              placeholder="Parça veya format ara..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-neutral-950 border border-neutral-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-neutral-200 placeholder:text-neutral-500 focus:outline-none focus:border-amber-500/50"
            />
          </div>

          <button
            onClick={onOpenScanner}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 rounded-lg border border-amber-500/30 transition-colors shadow-sm"
            title="Telefonunuzdaki klasörden müzikleri otomatik tarayın"
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>Müzik Klasörünü Tara</span>
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-neutral-800 hover:bg-neutral-700 text-neutral-200 rounded-lg border border-neutral-700 transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-amber-400" />
            <span>Dosya Seç</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".flac,.alac,.mp3,.mp4,.wav,.m4a,.aac,.ogg,.dsf,.dff,audio/*,video/mp4"
            multiple
            onChange={(e) => {
              if (e.target.files) onAddFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
        </div>
      </div>

      {/* Drag & Drop Area */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-xl p-5 text-center transition-colors cursor-pointer flex flex-col items-center justify-center gap-2 ${
          isDragging
            ? 'border-amber-400 bg-amber-500/10'
            : 'border-neutral-800 hover:border-neutral-700 bg-neutral-950/40'
        }`}
        onClick={() => fileInputRef.current?.click()}
      >
        <UploadCloud className="w-6 h-6 text-amber-400" />
        <div className="text-xs font-medium text-neutral-300">
          Ses veya Video Dosyalarını Buraya Sürükleyin
        </div>
        <div className="text-[11px] text-neutral-500">
          FLAC · ALAC (.m4a) · MP3 · MP4 (Ses Çıkarma) · WAV · AAC · OGG
        </div>
      </div>

      {/* Track List */}
      <div className="flex flex-col gap-1.5 max-h-[380px] overflow-y-auto pr-1">
        {filteredTracks.length === 0 ? (
          <div className="py-8 text-center text-xs text-neutral-500">
            Parça bulunamadı. Yukarıdan ses dosyası ekleyebilirsiniz.
          </div>
        ) : (
          filteredTracks.map((track, idx) => {
            const isCurrent = currentTrack?.id === track.id;

            return (
              <div
                key={track.id}
                onClick={() => onSelectTrack(track)}
                className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer group ${
                  isCurrent
                    ? 'bg-neutral-950 border-amber-500/50 shadow-md ring-1 ring-amber-500/20'
                    : 'bg-neutral-950/50 border-neutral-800/80 hover:bg-neutral-950 hover:border-neutral-700'
                }`}
              >
                {/* Track Left: Number / Play Icon & Metadata */}
                <div className="flex items-center gap-3 min-w-0">
                  {/* Album Cover Art Thumbnail */}
                  <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 shadow-sm border border-neutral-800 relative bg-neutral-900 flex items-center justify-center">
                    {track.coverUrl && !track.coverUrl.startsWith('content://media/external/audio/albumart') ? (
                      <img
                        src={track.coverUrl}
                        alt=""
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center text-[10px] font-bold"
                        style={{ backgroundColor: track.coverColor || '#f59e0b', color: '#171717' }}
                      >
                        {track.format}
                      </div>
                    )}
                    {isCurrent && isPlaying && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center backdrop-blur-[1px]">
                        <Disc className="w-4 h-4 text-amber-400 animate-spin [animation-duration:3s]" />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col min-w-0">
                    <span
                      className={`text-xs font-semibold truncate ${
                        isCurrent ? 'text-amber-400' : 'text-neutral-200'
                      }`}
                    >
                      {track.title}
                    </span>
                    <div className="flex items-center gap-2 text-[11px] text-neutral-400 truncate">
                      <span>{track.artist}</span>
                      <span>·</span>
                      <span className="text-neutral-500">{track.album}</span>
                    </div>
                  </div>
                </div>

                {/* Track Right: Format Badges & Duration */}
                <div className="flex items-center gap-3 shrink-0 font-mono-numbers text-xs">
                  {/* Format Badge */}
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      track.format === 'FLAC' || track.format === 'ALAC' || track.format === 'WAV'
                        ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                    }`}
                  >
                    {track.format}
                  </span>

                  {/* Resolution info */}
                  <span className="text-neutral-500 hidden sm:inline text-[11px]">
                    {track.bitDepth}-bit / {Math.round(track.sampleRate / 1000)}kHz
                  </span>

                  {/* Duration */}
                  <span className="text-neutral-400 min-w-[36px] text-right">
                    {formatSeconds(track.duration)}
                  </span>

                  {/* Remove Button (for user files) */}
                  {track.sourceType !== 'demo' && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveTrack(track.id);
                      }}
                      className="p-1 text-neutral-500 hover:text-rose-400 hover:bg-neutral-900 rounded transition-colors"
                      title="Listeden Kaldır"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
