import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  ChevronRight,
  Cloud,
  Disc,
  Disc3,
  FileAudio,
  Folder,
  FolderOpen,
  FolderSearch,
  FolderTree,
  Heart,
  Layers,
  Mic2,
  Music,
  Play,
  Plus,
  Search,
  Shuffle,
  Trash2,
  UploadCloud,
  UserCheck,
  X,
} from 'lucide-react';
import { AudioTrack } from '../types/audio';
import { useLanguage } from '../i18n/LanguageContext';

export type LibraryCategoryId =
  | 'home'
  | 'all'
  | 'folders'
  | 'hierarchy'
  | 'albums'
  | 'artists'
  | 'album_artists'
  | 'formats'
  | 'favorites';

type SortOption = 'default' | 'title' | 'artist' | 'format' | 'duration';
type SmartFilterId = 'all' | 'hires' | 'bpm120';

const matchesSmartFilter = (track: AudioTrack, filter: SmartFilterId): boolean => {
  if (filter === 'all') return true;
  if (filter === 'hires') {
    return (
      ['FLAC', 'ALAC', 'WAV', 'DSF', 'DFF'].includes(track.format) ||
      Number(track.bitDepth) >= 24 ||
      track.sampleRate > 48000
    );
  }
  if (filter === 'bpm120') {
    return (track.bpm || 0) >= 120;
  }
  return true;
};

interface MusicLibraryProps {
  tracks: AudioTrack[];
  currentTrack: AudioTrack | null;
  isPlaying: boolean;
  likedTrackIds: string[];
  onToggleLike: (trackId: string) => void;
  onSelectTrack: (track: AudioTrack) => void;
  onRemoveTrack: (trackId: string) => void;
  onAddFiles: (files: FileList) => void;
  onOpenScanner: () => void;
  onOpenFolderPicker?: () => void;
  onOpenGoogleDrive?: () => void;
  selectedFolders?: string[];
  onShufflePlayAll: (subset?: AudioTrack[]) => void;
}

interface FolderGroup {
  path: string;
  name: string;
  tracks: AudioTrack[];
}

interface AlbumGroup {
  name: string;
  artist: string;
  coverUrl?: string;
  coverColor?: string;
  tracks: AudioTrack[];
}

interface ArtistGroup {
  name: string;
  coverUrl?: string;
  coverColor?: string;
  albumsCount: number;
  tracks: AudioTrack[];
}

const getTrackFolderPath = (
  track: AudioTrack,
  studioFolder = '/Studio Samples',
  localFolder = '/Local Files'
): string => {
  if (track.nativePath) {
    const normalized = track.nativePath.replace(/\\/g, '/');
    const idx = normalized.lastIndexOf('/');
    if (idx > 0) {
      return normalized.slice(0, idx);
    }
  }
  if (track.sourceType === 'demo') {
    return `/${studioFolder}`;
  }
  if (track.sourceType === 'gdrive') {
    return track.driveFolderName
      ? `/Google Drive/${track.driveFolderName}`
      : '/Google Drive';
  }
  return `/${localFolder}`;
};

const getFolderDisplayName = (folderPath: string): string => {
  const parts = folderPath.split('/').filter(Boolean);
  return parts[parts.length - 1] || folderPath;
};

export const MusicLibrary: React.FC<MusicLibraryProps> = React.memo(({
  tracks,
  currentTrack,
  isPlaying,
  likedTrackIds,
  onToggleLike,
  onSelectTrack,
  onRemoveTrack,
  onAddFiles,
  onOpenScanner,
  onOpenFolderPicker,
  onOpenGoogleDrive,
  selectedFolders = [],
  onShufflePlayAll,
}) => {
  const { t } = useLanguage();
  const [activeCategory, setActiveCategory] = useState<LibraryCategoryId>('home');
  const [selectedFolderPath, setSelectedFolderPath] = useState<string | null>(null);
  const [hierarchyPath, setHierarchyPath] = useState<string>('');
  const [selectedAlbumName, setSelectedAlbumName] = useState<string | null>(null);
  const [selectedArtistName, setSelectedArtistName] = useState<string | null>(null);
  const [selectedFormatFilter, setSelectedFormatFilter] = useState<string | null>(null);
  const [smartFilter, setSmartFilter] = useState<SmartFilterId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const likedSet = useMemo(() => new Set(likedTrackIds), [likedTrackIds]);

  const favoriteTracks = useMemo(
    () => tracks.filter((t) => likedSet.has(t.id)),
    [tracks, likedSet]
  );

  // Build folder groups
  const folderGroups = useMemo<FolderGroup[]>(() => {
    const map = new Map<string, AudioTrack[]>();
    for (const track of tracks) {
      const path = getTrackFolderPath(track, t.studioSamplesFolder, t.localFilesFolder);
      const list = map.get(path) || [];
      list.push(track);
      map.set(path, list);
    }
    return Array.from(map.entries())
      .map(([path, items]) => ({
        path,
        name: getFolderDisplayName(path),
        tracks: items,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks, t.studioSamplesFolder, t.localFilesFolder]);

  // Build album groups
  const albumGroups = useMemo<AlbumGroup[]>(() => {
    const map = new Map<string, AlbumGroup>();
    for (const track of tracks) {
      const albumName = (track.album || t.unknownAlbum).trim();
      const existing = map.get(albumName);
      const usableCover =
        track.coverUrl &&
        !track.coverUrl.startsWith('content://media/external/audio/albumart')
          ? track.coverUrl
          : undefined;
      if (!existing) {
        map.set(albumName, {
          name: albumName,
          artist: track.artist || t.unknownArtist,
          coverUrl: usableCover,
          coverColor: track.coverColor,
          tracks: [track],
        });
      } else {
        existing.tracks.push(track);
        if (!existing.coverUrl && usableCover) existing.coverUrl = usableCover;
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks, t.unknownAlbum, t.unknownArtist]);

  // Build artist groups
  const artistGroups = useMemo<ArtistGroup[]>(() => {
    const map = new Map<string, { albums: Set<string>; tracks: AudioTrack[]; coverUrl?: string; coverColor?: string }>();
    for (const track of tracks) {
      const artistName = (track.artist || t.unknownArtist).trim();
      const usableCover =
        track.coverUrl &&
        !track.coverUrl.startsWith('content://media/external/audio/albumart')
          ? track.coverUrl
          : undefined;
      const entry = map.get(artistName) || {
        albums: new Set<string>(),
        tracks: [],
        coverUrl: usableCover,
        coverColor: track.coverColor,
      };
      entry.albums.add(track.album || t.unknownAlbum);
      entry.tracks.push(track);
      if (!entry.coverUrl && usableCover) entry.coverUrl = usableCover;
      map.set(artistName, entry);
    }
    return Array.from(map.entries())
      .map(([name, val]) => ({
        name,
        coverUrl: val.coverUrl,
        coverColor: val.coverColor,
        albumsCount: val.albums.size,
        tracks: val.tracks,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks, t.unknownAlbum, t.unknownArtist]);

  // Build format groups
  const formatGroups = useMemo(() => {
    const map = new Map<string, AudioTrack[]>();
    for (const track of tracks) {
      const fmt = track.format || 'FLAC';
      const list = map.get(fmt) || [];
      list.push(track);
      map.set(fmt, list);
    }
    return Array.from(map.entries())
      .map(([format, items]) => ({ format, tracks: items }))
      .sort((a, b) => b.tracks.length - a.tracks.length);
  }, [tracks]);

  // Hierarchy browser state derived from folder paths
  const hierarchyNodes = useMemo(() => {
    const currentSegments = hierarchyPath.split('/').filter(Boolean);
    const childFoldersMap = new Map<string, number>();
    const directTracks: AudioTrack[] = [];

    for (const track of tracks) {
      const folderPath = getTrackFolderPath(track, t.studioSamplesFolder, t.localFilesFolder);
      const segs = folderPath.split('/').filter(Boolean);

      const matchesPrefix = currentSegments.every((seg, idx) => segs[idx] === seg);
      if (!matchesPrefix) continue;

      if (segs.length === currentSegments.length) {
        directTracks.push(track);
      } else if (segs.length > currentSegments.length) {
        const nextSeg = segs[currentSegments.length];
        childFoldersMap.set(nextSeg, (childFoldersMap.get(nextSeg) || 0) + 1);
      }
    }

    const childFolders = Array.from(childFoldersMap.entries())
      .map(([name, count]) => ({
        name,
        fullPath: `/${[...currentSegments, name].join('/')}`,
        count,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return { currentSegments, childFolders, directTracks };
  }, [tracks, hierarchyPath, t.studioSamplesFolder, t.localFilesFolder]);

  const sortTracks = (list: AudioTrack[]): AudioTrack[] => {
    if (sortBy === 'default') return list;
    return [...list].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'artist') return a.artist.localeCompare(b.artist);
      if (sortBy === 'format') return a.format.localeCompare(b.format);
      if (sortBy === 'duration') return b.duration - a.duration;
      return 0;
    });
  };

  const hiResCount = useMemo(
    () => tracks.filter((tr) => matchesSmartFilter(tr, 'hires')).length,
    [tracks]
  );
  const bpm120Count = useMemo(
    () => tracks.filter((tr) => matchesSmartFilter(tr, 'bpm120')).length,
    [tracks]
  );

  const applySearchFilter = (list: AudioTrack[]): AudioTrack[] => {
    const q = searchQuery.trim().toLowerCase();
    const bySmart =
      smartFilter === 'all'
        ? list
        : list.filter((tr) => matchesSmartFilter(tr, smartFilter));
    if (!q) return sortTracks(bySmart);
    return sortTracks(
      bySmart.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q) ||
          t.format.toLowerCase().includes(q)
      )
    );
  };

  const formatSeconds = (sec: number) => {
    if (!sec || isNaN(sec)) return '0:00';
    const mins = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${mins}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleOpenCategory = (cat: LibraryCategoryId) => {
    setActiveCategory(cat);
    setSelectedFolderPath(null);
    setSelectedAlbumName(null);
    setSelectedArtistName(null);
    setSelectedFormatFilter(null);
    setHierarchyPath('');
  };

  const handleBackNavigation = () => {
    if (selectedFolderPath) {
      setSelectedFolderPath(null);
      return;
    }
    if (selectedAlbumName) {
      setSelectedAlbumName(null);
      return;
    }
    if (selectedArtistName) {
      setSelectedArtistName(null);
      return;
    }
    if (selectedFormatFilter) {
      setSelectedFormatFilter(null);
      return;
    }
    if (activeCategory === 'hierarchy' && hierarchyPath) {
      const segs = hierarchyPath.split('/').filter(Boolean);
      segs.pop();
      setHierarchyPath(segs.length > 0 ? `/${segs.join('/')}` : '');
      return;
    }
    setActiveCategory('home');
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  const renderTrackRow = (track: AudioTrack) => {
    const isCurrent = currentTrack?.id === track.id;
    const isLiked = likedSet.has(track.id);
    const hasCover =
      !!track.coverUrl &&
      !track.coverUrl.startsWith('content://media/external/audio/albumart');

    return (
      <div
        key={track.id}
        onClick={() => onSelectTrack(track)}
        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border transition-all cursor-pointer group min-h-[64px] ${
          isCurrent
            ? 'bg-neutral-900 border-amber-400/50 shadow-md'
            : 'bg-neutral-900/60 border-neutral-800/80 hover:bg-neutral-900 hover:border-neutral-700'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {/* Square Thumbnail */}
          <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0 border border-neutral-800 relative bg-neutral-950 flex items-center justify-center">
            {hasCover ? (
              <img
                src={track.coverUrl}
                alt={track.title}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="w-full h-full object-cover"
              />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center text-[10px] font-bold font-mono"
                style={{
                  background: `radial-gradient(circle at 30% 30%, ${
                    track.coverColor || '#f59e0b'
                  }cc 0%, #17171a 85%)`,
                  color: '#ffffff',
                }}
              >
                {track.format}
              </div>
            )}
            {isCurrent && (
              <div className="absolute inset-0 bg-black/45 flex items-center justify-center backdrop-blur-[1px]">
                <Disc
                  className={`w-4 h-4 text-amber-400 ${
                    isPlaying ? 'animate-spin [animation-duration:3s]' : ''
                  }`}
                />
              </div>
            )}
          </div>

          {/* Unboxed Title & Metadata */}
          <div className="flex flex-col min-w-0 flex-1">
            <span
              className={`text-sm font-semibold truncate ${
                isCurrent ? 'text-amber-400' : 'text-neutral-100'
              }`}
            >
              {track.title}
            </span>
            <div className="flex items-center gap-1.5 text-xs text-neutral-400 truncate mt-0.5">
              <span className="truncate">{track.artist}</span>
              <span aria-hidden="true">·</span>
              <span className="text-neutral-500 truncate">{track.album}</span>
            </div>
          </div>
        </div>

        {/* Right Specs & Actions (Clean Unboxed Tabular Text) */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 font-mono-numbers text-xs">
          {track.sourceType === 'gdrive' && (
            <span title="Google Drive" className="text-sky-400 flex items-center">
              <Cloud className="w-3.5 h-3.5" />
            </span>
          )}
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-neutral-400">
            <span
              className={
                track.format === 'FLAC' ||
                track.format === 'ALAC' ||
                track.format === 'WAV'
                  ? 'text-cyan-400 font-semibold'
                  : 'text-amber-400 font-semibold'
              }
            >
              {track.format}
            </span>
            <span aria-hidden="true">·</span>
            <span>{Math.round(track.sampleRate / 1000)}kHz</span>
          </div>

          <span className="text-neutral-400 min-w-[38px] text-right tabular-nums text-[11px]">
            {formatSeconds(track.duration)}
          </span>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleLike(track.id);
            }}
            className={`min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              isLiked
                ? 'text-rose-400 hover:bg-rose-500/10'
                : 'text-neutral-500 hover:text-neutral-200 hover:bg-white/10'
            }`}
            title={isLiked ? t.favoriteRemove : t.favoriteAdd}
            aria-label={isLiked ? t.favoriteRemove : t.favoriteAdd}
          >
            <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
          </button>

          {track.sourceType !== 'demo' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemoveTrack(track.id);
              }}
              className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-neutral-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
              title={t.removeFromLibrary}
              aria-label={t.removeFromLibrary}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  };

  // Determine current view title & drill-down subtitle
  const getHeaderContext = () => {
    if (selectedFolderPath) return getFolderDisplayName(selectedFolderPath);
    if (selectedAlbumName) return selectedAlbumName;
    if (selectedArtistName) return selectedArtistName;
    if (selectedFormatFilter) return selectedFormatFilter;
    switch (activeCategory) {
      case 'all':
        return t.allSongs;
      case 'folders':
        return t.folders;
      case 'hierarchy':
        return hierarchyPath || t.hierarchy;
      case 'albums':
        return t.albums;
      case 'artists':
        return t.artists;
      case 'album_artists':
        return t.albumArtists;
      case 'formats':
        return t.formats;
      case 'favorites':
        return t.favorites;
      default:
        return t.libraryTitle;
    }
  };

  // Library Category Items (Original clean AuraSub cards inspired by the user's reference)
  const categories = [
    {
      id: 'all' as LibraryCategoryId,
      title: t.allSongs,
      subtitle: `${tracks.length} ${t.tracksUnit}`,
      icon: Music,
      tintBg: 'bg-sky-500/15',
      tintText: 'text-sky-400',
    },
    {
      id: 'folders' as LibraryCategoryId,
      title: t.folders,
      subtitle: `${folderGroups.length} ${t.foldersUnit}`,
      icon: Folder,
      tintBg: 'bg-blue-500/15',
      tintText: 'text-blue-400',
    },
    {
      id: 'hierarchy' as LibraryCategoryId,
      title: t.hierarchy,
      subtitle: `${folderGroups.length} ${t.foldersUnit}`,
      icon: FolderTree,
      tintBg: 'bg-indigo-500/15',
      tintText: 'text-indigo-400',
    },
    {
      id: 'albums' as LibraryCategoryId,
      title: t.albums,
      subtitle: `${albumGroups.length} ${t.albumsUnit}`,
      icon: Disc3,
      tintBg: 'bg-violet-500/15',
      tintText: 'text-violet-400',
    },
    {
      id: 'artists' as LibraryCategoryId,
      title: t.artists,
      subtitle: `${artistGroups.length}`,
      icon: Mic2,
      tintBg: 'bg-purple-500/15',
      tintText: 'text-purple-400',
    },
    {
      id: 'album_artists' as LibraryCategoryId,
      title: t.albumArtists,
      subtitle: `${artistGroups.length}`,
      icon: UserCheck,
      tintBg: 'bg-fuchsia-500/15',
      tintText: 'text-fuchsia-400',
    },
    {
      id: 'formats' as LibraryCategoryId,
      title: t.formats,
      subtitle: `${formatGroups.map((f) => f.format).slice(0, 3).join(' · ') || 'FLAC · MP3'}`,
      icon: Layers,
      tintBg: 'bg-teal-500/15',
      tintText: 'text-teal-400',
    },
    {
      id: 'favorites' as LibraryCategoryId,
      title: t.favorites,
      subtitle: `${favoriteTracks.length} ${t.tracksUnit}`,
      icon: Heart,
      tintBg: 'bg-rose-500/15',
      tintText: 'text-rose-400',
    },
  ];

  // Determine tracklist when drilled down into a concrete list
  let activeTrackList: AudioTrack[] | null = null;
  if (activeCategory === 'all') {
    activeTrackList = tracks;
  } else if (activeCategory === 'favorites') {
    activeTrackList = favoriteTracks;
  } else if (activeCategory === 'folders' && selectedFolderPath) {
    activeTrackList = tracks.filter(
      (tr) => getTrackFolderPath(tr, t.studioSamplesFolder, t.localFilesFolder) === selectedFolderPath
    );
  } else if (activeCategory === 'albums' && selectedAlbumName) {
    activeTrackList = tracks.filter(
      (tr) => (tr.album || t.unknownAlbum).trim() === selectedAlbumName
    );
  } else if (
    (activeCategory === 'artists' || activeCategory === 'album_artists') &&
    selectedArtistName
  ) {
    activeTrackList = tracks.filter(
      (tr) => (tr.artist || t.unknownArtist).trim() === selectedArtistName
    );
  } else if (activeCategory === 'formats' && selectedFormatFilter) {
    activeTrackList = tracks.filter((tr) => tr.format === selectedFormatFilter);
  }

  // Global search or smart filter override when user filters inside Kitaplık Home
  const isSearchingHome =
    activeCategory === 'home' && (searchQuery.trim().length > 0 || smartFilter !== 'all');
  const displayedHomeSearchTracks = useMemo(
    () => (isSearchingHome ? applySearchFilter(tracks) : []),
    [isSearchingHome, tracks, searchQuery, sortBy, smartFilter]
  );

  return (
    <section
      id="library"
      onDragOver={handleDragOver}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`w-full max-w-5xl mx-auto flex flex-col gap-5 pb-36 transition-colors ${
        isDragging ? 'ring-2 ring-amber-400/60 rounded-3xl p-2' : ''
      }`}
    >
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".flac,.alac,.mp3,.mp4,.wav,.m4a,.aac,.ogg,.dsf,.dff,audio/*,video/mp4"
        multiple
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onAddFiles(e.target.files);
            e.target.value = '';
          }
        }}
        className="hidden"
      />

      {/* Top Kitaplık Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-3 min-w-0">
          {activeCategory !== 'home' && (
            <button
              type="button"
              onClick={handleBackNavigation}
              className="min-w-[44px] min-h-[44px] rounded-2xl bg-neutral-900 border border-neutral-800 hover:border-amber-400/50 flex items-center justify-center text-neutral-200 transition-colors cursor-pointer shrink-0"
              aria-label={t.back}
              title={t.back}
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="flex flex-col min-w-0">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-100 truncate">
              {getHeaderContext()}
            </h2>
            <p className="text-xs text-neutral-400 font-mono-numbers mt-0.5">
              {tracks.length} {t.tracksUnit} · {albumGroups.length} {t.albumsUnit} · {folderGroups.length} {t.foldersUnit}
            </p>
          </div>
        </div>

        {/* Right Primary Actions */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenFolderPicker || onOpenScanner}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-sm shadow-amber-500/20"
            title={t.pickFolderBtn}
          >
            <FolderOpen className="w-4 h-4" />
            <span>{t.pickFolderBtn}</span>
          </button>
          <button
            type="button"
            onClick={onOpenScanner}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            title={t.scanFolder}
          >
            <FolderSearch className="w-4 h-4 text-amber-400" />
            <span>{t.scanFolder}</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            title={t.addFileBtn}
          >
            <Plus className="w-4 h-4 text-amber-400" />
            <span>{t.addFileBtn}</span>
          </button>
          {onOpenGoogleDrive && (
            <button
              type="button"
              onClick={onOpenGoogleDrive}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              title={t.googleDriveBtn}
            >
              <Cloud className="w-4 h-4 text-sky-400" />
              <span>{t.googleDriveBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Active Selective Folder Filter Notice */}
      {selectedFolders.length > 0 && (
        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <FolderOpen className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-neutral-300 truncate">
              <strong className="text-amber-300">{t.selectedFolderActiveLabel}:</strong>{' '}
              {selectedFolders.map((p) => p.split('/').pop() || p).join(', ')}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenFolderPicker || onOpenScanner}
            className="text-[11px] font-bold text-amber-400 hover:underline shrink-0 cursor-pointer"
          >
            {t.pickFolderBtn}
          </button>
        </div>
      )}

      {/* Inline Search + Play Actions Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-500 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full min-h-[44px] bg-neutral-900/90 border border-neutral-800 rounded-2xl pl-10 pr-10 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-amber-400/60 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-neutral-400 hover:text-neutral-200 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const target = activeTrackList && activeTrackList.length > 0 ? activeTrackList : tracks;
              if (target.length > 0) onSelectTrack(target[0]);
            }}
            className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-2xl bg-[#f2efeb] text-[#111113] hover:bg-amber-400 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{t.playAll}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onShufflePlayAll(
                activeTrackList && activeTrackList.length > 0 ? activeTrackList : tracks
              )
            }
            className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-2xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5 text-amber-400" />
            <span>{t.shuffleBtn}</span>
          </button>
        </div>
      </div>

      {/* BPM ve Format Akıllı Filtre Çipleri */}
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]">
        {(
          [
            { id: 'all' as SmartFilterId, label: 'Tümü', count: tracks.length },
            { id: 'hires' as SmartFilterId, label: 'FLAC / Hi-Res', count: hiResCount },
            { id: 'bpm120' as SmartFilterId, label: '120+ BPM', count: bpm120Count },
          ] as const
        ).map((chip) => {
          const active = smartFilter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => setSmartFilter(chip.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-amber-400 border-amber-300 text-neutral-950 shadow-sm shadow-amber-500/20'
                  : 'bg-neutral-900/85 border-neutral-800 text-neutral-300 hover:border-amber-400/45 hover:text-neutral-100'
              }`}
            >
              <span>{chip.label}</span>
              <span
                className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-full ${
                  active ? 'bg-black/15 text-neutral-950' : 'bg-white/5 text-neutral-400'
                }`}
              >
                {chip.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* VIEW 1: SEARCH / SMART FILTER RESULTS OVERRIDE ON KITAPILIK HOME  */}
      {/* ================================================================= */}
      {isSearchingHome && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-neutral-400">
              {searchQuery.trim()
                ? `${t.searchResults} (${displayedHomeSearchTracks.length})`
                : `${smartFilter === 'hires' ? 'FLAC / Hi-Res' : '120+ BPM'} (${displayedHomeSearchTracks.length})`}
            </span>
            {smartFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSmartFilter('all')}
                className="text-[11px] font-semibold text-amber-400 hover:underline cursor-pointer"
              >
                Filtreyi Temizle
              </button>
            )}
          </div>
          {displayedHomeSearchTracks.length === 0 ? (
            <div className="p-8 rounded-2xl bg-neutral-900/60 border border-neutral-800 text-center text-sm text-neutral-400">
              {searchQuery.trim()
                ? `“${searchQuery}” — 0`
                : smartFilter === 'bpm120'
                  ? 'Henüz 120+ BPM olarak analiz edilmiş parça bulunamadı.'
                  : 'FLAC / Hi-Res formatında parça bulunamadı.'}
            </div>
          ) : (
            displayedHomeSearchTracks.map(renderTrackRow)
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 2: KİTAPLIK HOME (CLEAN ORGANIZED CATEGORY HUB)              */}
      {/* ================================================================= */}
      {activeCategory === 'home' && !isSearchingHome && (
        <div className="flex flex-col gap-6">
          {/* Categories Bento Grid (2 cols desktop/tablet, sleek cards on mobile) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {categories.map((cat) => {
              const IconComp = cat.icon;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleOpenCategory(cat.id)}
                  className="group flex items-center justify-between gap-3.5 p-4 rounded-2xl bg-neutral-900/80 hover:bg-neutral-900 border border-neutral-800/90 hover:border-amber-400/40 text-left transition-all active:scale-[0.98] cursor-pointer min-h-[72px]"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl ${cat.tintBg} flex items-center justify-center shrink-0 transition-transform group-hover:scale-105`}
                    >
                      <IconComp className={`w-5 h-5 ${cat.tintText}`} />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm sm:text-[15px] font-bold text-neutral-100 truncate">
                        {cat.title}
                      </span>
                      <span className="text-xs text-neutral-400 truncate mt-0.5">
                        {cat.subtitle}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-500 group-hover:text-amber-400 shrink-0 transition-colors" />
                </button>
              );
            })}
          </div>

          {/* Quick Album Shelf (Horizontal Preview Cards) */}
          {albumGroups.length > 0 && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-sm font-bold text-neutral-200 tracking-tight">
                  {t.featuredAlbums}
                </h3>
                <button
                  type="button"
                  onClick={() => handleOpenCategory('albums')}
                  className="text-xs font-semibold text-amber-400 hover:underline cursor-pointer"
                >
                  {t.seeAll}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
                {albumGroups.slice(0, 5).map((album) => (
                  <button
                    key={album.name}
                    type="button"
                    onClick={() => {
                      setActiveCategory('albums');
                      setSelectedAlbumName(album.name);
                    }}
                    className="group flex flex-col gap-2 p-2.5 rounded-2xl bg-neutral-900/70 hover:bg-neutral-900 border border-neutral-800/80 hover:border-amber-400/40 text-left transition-all cursor-pointer"
                  >
                    <div className="w-full aspect-square rounded-xl overflow-hidden bg-neutral-950 border border-neutral-800 relative">
                      {album.coverUrl ? (
                        <img
                          src={album.coverUrl}
                          alt={album.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex items-center justify-center"
                          style={{
                            background: `radial-gradient(circle at 30% 30%, ${
                              album.coverColor || '#f59e0b'
                            }99 0%, #141418 85%)`,
                          }}
                        >
                          <Disc3 className="w-9 h-9 text-white/70" />
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col min-w-0 px-0.5">
                      <span className="text-xs font-bold text-neutral-100 truncate">
                        {album.name}
                      </span>
                      <span className="text-[11px] text-neutral-400 truncate">
                        {album.artist} · {album.tracks.length} {t.tracksUnit}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quick Track List Preview + Drag & Drop Box */}
          {tracks.length > 0 && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-sm font-bold text-neutral-200 tracking-tight">
                  {t.allSongs} ({tracks.length})
                </h3>
                <button
                  type="button"
                  onClick={() => handleOpenCategory('all')}
                  className="text-xs font-semibold text-amber-400 hover:underline cursor-pointer"
                >
                  {t.seeAll}
                </button>
              </div>
              <div className="flex flex-col gap-2">
                {tracks.slice(0, 6).map(renderTrackRow)}
              </div>
            </div>
          )}

          {/* Drag & Drop Quick Add Card */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-neutral-800 hover:border-amber-400/50 rounded-2xl p-5 text-center transition-colors cursor-pointer flex flex-col items-center justify-center gap-1.5 bg-neutral-900/40"
          >
            <UploadCloud className="w-6 h-6 text-amber-400" />
            <span className="text-xs font-semibold text-neutral-200">
              {t.dragDropTitle}
            </span>
            <span className="text-[11px] text-neutral-400">
              {t.dragDropSubtitle}
            </span>
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 3: DIRECT TRACKLIST VIEWS (ALL / FAVORITES / DRILLED-DOWN)   */}
      {/* ================================================================= */}
      {activeTrackList !== null && (
        <div className="flex flex-col gap-3">
          {/* Sort Control Strip */}
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs text-neutral-400 font-mono-numbers">
              {applySearchFilter(activeTrackList).length} {t.tracksListed}
            </span>
            <div className="flex items-center gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-neutral-500" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="bg-neutral-900 border border-neutral-800 rounded-xl px-2.5 py-1 text-xs text-neutral-200 focus:outline-none focus:border-amber-400/50 cursor-pointer"
                aria-label={t.sortLabel}
              >
                <option value="default">{t.sortDefault}</option>
                <option value="title">{t.sortTitleAsc}</option>
                <option value="artist">{t.sortArtist}</option>
                <option value="format">{t.sortFormat}</option>
                <option value="duration">{t.sortDuration}</option>
              </select>
            </div>
          </div>

          {applySearchFilter(activeTrackList).length === 0 ? (
            <div className="p-10 rounded-2xl bg-neutral-900/60 border border-neutral-800 text-center flex flex-col items-center gap-3">
              <Music className="w-10 h-10 text-neutral-500" />
              <div className="flex flex-col gap-1">
                <span className="text-sm font-bold text-neutral-200">
                  {activeCategory === 'favorites'
                    ? t.emptyFavoritesTitle
                    : t.emptyNoMatches}
                </span>
                <span className="text-xs text-neutral-400">
                  {activeCategory === 'favorites'
                    ? t.emptyFavoritesHint
                    : t.emptyNoMatchesHint}
                </span>
              </div>
              {activeCategory === 'favorites' && (
                <button
                  type="button"
                  onClick={() => handleOpenCategory('all')}
                  className="px-4 py-2 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-300 text-xs font-semibold cursor-pointer"
                >
                  {t.browseAllSongs}
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {applySearchFilter(activeTrackList).map(renderTrackRow)}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 4: FOLDERS GRID                                              */}
      {/* ================================================================= */}
      {activeCategory === 'folders' && !selectedFolderPath && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {folderGroups.map((folder) => (
            <button
              key={folder.path}
              type="button"
              onClick={() => setSelectedFolderPath(folder.path)}
              className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-neutral-900/80 hover:bg-neutral-900 border border-neutral-800 hover:border-amber-400/40 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-blue-500/15 flex items-center justify-center shrink-0">
                  <FolderOpen className="w-5 h-5 text-blue-400" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-bold text-neutral-100 truncate">
                    {folder.name}
                  </span>
                  <span className="text-[11px] text-neutral-500 font-mono truncate">
                    {folder.path}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-mono-numbers text-neutral-400">
                  {folder.tracks.length}
                </span>
                <ChevronRight className="w-4 h-4 text-neutral-500" />
              </div>
            </button>
          ))}
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 5: FOLDER HIERARCHY BROWSER                                  */}
      {/* ================================================================= */}
      {activeCategory === 'hierarchy' && (
        <div className="flex flex-col gap-4">
          {/* Interactive Breadcrumb */}
          <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 rounded-2xl bg-neutral-900/70 border border-neutral-800 text-xs font-mono">
            <button
              type="button"
              onClick={() => setHierarchyPath('')}
              className={`px-2 py-1 rounded-lg cursor-pointer transition-colors ${
                !hierarchyPath
                  ? 'bg-amber-400/20 text-amber-300 font-bold'
                  : 'text-neutral-400 hover:text-neutral-100'
              }`}
            >
              {t.rootFolder}
            </button>
            {hierarchyNodes.currentSegments.map((seg, idx) => {
              const target = `/${hierarchyNodes.currentSegments.slice(0, idx + 1).join('/')}`;
              const isLast = idx === hierarchyNodes.currentSegments.length - 1;
              return (
                <React.Fragment key={target}>
                  <span className="text-neutral-600">/</span>
                  <button
                    type="button"
                    onClick={() => setHierarchyPath(target)}
                    className={`px-2 py-1 rounded-lg cursor-pointer transition-colors ${
                      isLast
                        ? 'bg-amber-400/20 text-amber-300 font-bold'
                        : 'text-neutral-400 hover:text-neutral-100'
                    }`}
                  >
                    {seg}
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          {hierarchyNodes.childFolders.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {hierarchyNodes.childFolders.map((sub) => (
                <button
                  key={sub.fullPath}
                  type="button"
                  onClick={() => setHierarchyPath(sub.fullPath)}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-neutral-900/80 hover:bg-neutral-900 border border-neutral-800 hover:border-amber-400/40 text-left transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-indigo-500/15 flex items-center justify-center shrink-0">
                      <Folder className="w-5 h-5 text-indigo-400" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-bold text-neutral-100 truncate">
                        {sub.name}
                      </span>
                      <span className="text-[11px] text-neutral-400">
                        {sub.count} {t.containsFiles}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {hierarchyNodes.directTracks.length > 0 && (
            <div className="flex flex-col gap-2">
              {applySearchFilter(hierarchyNodes.directTracks).map(renderTrackRow)}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 6: ALBUMS VISUAL GRID                                        */}
      {/* ================================================================= */}
      {activeCategory === 'albums' && !selectedAlbumName && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {albumGroups.map((album) => (
            <button
              key={album.name}
              type="button"
              onClick={() => setSelectedAlbumName(album.name)}
              className="group flex flex-col gap-2.5 p-3 rounded-2xl bg-neutral-900/80 hover:bg-neutral-900 border border-neutral-800 hover:border-amber-400/40 text-left transition-all cursor-pointer"
            >
              <div className="w-full aspect-square rounded-xl overflow-hidden bg-neutral-950 border border-neutral-800 relative">
                {album.coverUrl ? (
                  <img
                    src={album.coverUrl}
                    alt={album.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div
                    className="w-full h-full flex items-center justify-center"
                    style={{
                      background: `radial-gradient(circle at 30% 30%, ${
                        album.coverColor || '#7e22ce'
                      }cc 0%, #141418 85%)`,
                    }}
                  >
                    <Disc3 className="w-12 h-12 text-white/75" />
                  </div>
                )}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold text-neutral-100 truncate">
                  {album.name}
                </span>
                <span className="text-xs text-neutral-400 truncate mt-0.5">
                  {album.artist} · {album.tracks.length} {t.tracksUnit}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW 7: ARTISTS & ALBUM ARTISTS                                   */}
      {/* ================================================================= */}
      {(activeCategory === 'artists' || activeCategory === 'album_artists') &&
        !selectedArtistName && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {artistGroups.map((artist) => (
              <button
                key={artist.name}
                type="button"
                onClick={() => setSelectedArtistName(artist.name)}
                className="flex items-center justify-between gap-3.5 p-3.5 rounded-2xl bg-neutral-900/80 hover:bg-neutral-900 border border-neutral-800 hover:border-amber-400/40 text-left transition-all cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-full overflow-hidden border border-neutral-800 bg-neutral-950 flex items-center justify-center shrink-0">
                    {artist.coverUrl ? (
                      <img
                        src={artist.coverUrl}
                        alt={artist.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Mic2 className="w-5 h-5 text-purple-400" />
                    )}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-bold text-neutral-100 truncate">
                      {artist.name}
                    </span>
                    <span className="text-xs text-neutral-400 mt-0.5">
                      {artist.albumsCount} {t.albumsUnit} · {artist.tracks.length} {t.tracksUnit}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
              </button>
            ))}
          </div>
        )}

      {/* ================================================================= */}
      {/* VIEW 8: AUDIO FORMATS & HI-RES FILTER                             */}
      {/* ================================================================= */}
      {activeCategory === 'formats' && !selectedFormatFilter && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {formatGroups.map((grp) => (
            <button
              key={grp.format}
              type="button"
              onClick={() => setSelectedFormatFilter(grp.format)}
              className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-neutral-900/80 hover:bg-neutral-900 border border-neutral-800 hover:border-amber-400/40 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-teal-500/15 flex items-center justify-center shrink-0">
                  <FileAudio className="w-5 h-5 text-teal-400" />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-neutral-100 font-mono">
                    {grp.format}
                  </span>
                  <span className="text-xs text-neutral-400">
                    {grp.format === 'FLAC' || grp.format === 'ALAC' || grp.format === 'WAV'
                      ? t.hiResLossless
                      : t.compressedAudio}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono-numbers text-neutral-300 font-semibold">
                  {grp.tracks.length} {t.tracksUnit}
                </span>
                <ChevronRight className="w-4 h-4 text-neutral-500" />
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
});
