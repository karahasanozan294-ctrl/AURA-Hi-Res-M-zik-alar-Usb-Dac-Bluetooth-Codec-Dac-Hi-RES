import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  CheckSquare,
  ChevronRight,
  Cloud,
  FileAudio,
  FileText,
  Folder,
  Loader2,
  LogOut,
  Music,
  Play,
  Plus,
  RefreshCw,
  Search,
  Square,
  X,
} from 'lucide-react';
import { AudioTrack } from '../types/audio';
import { detectAudioFormat } from '../audio/defaultTracks';
import {
  createTrackFromDriveItem,
  DriveAuthError,
  DriveItem,
  fetchDriveTextFile,
  formatDriveFileSize,
  getCurrentDriveUser,
  getDriveAccessTokenSync,
  googleDriveSignIn,
  initDriveAuth,
  listDriveFolderContents,
  logoutGoogleDrive,
  subscribeDriveAuthInvalidated,
} from '../utils/googleDrive';
import { useLanguage } from '../i18n/LanguageContext';

interface GoogleDriveModalProps {
  isOpen: boolean;
  onClose: () => void;
  authPromptReason?: 'missing' | 'expired' | null;
  onImportTracks: (tracks: AudioTrack[], playFirst?: boolean) => Promise<void> | void;
  onAuthRestored?: () => void;
}

interface BreadcrumbNode {
  id: string;
  name: string;
}

export const GoogleDriveModal: React.FC<GoogleDriveModalProps> = ({
  isOpen,
  onClose,
  authPromptReason,
  onImportTracks,
  onAuthRestored,
}) => {
  const { t } = useLanguage();
  const [user, setUser] = useState<User | null>(() => getCurrentDriveUser());
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getDriveAccessTokenSync());
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbNode[]>([
    { id: 'root', name: t.driveMyDrive },
  ]);
  const [items, setItems] = useState<DriveItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const currentFolder = breadcrumbs[breadcrumbs.length - 1] || {
    id: 'root',
    name: t.driveMyDrive,
  };
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Keep root breadcrumb localized when language changes
  useEffect(() => {
    setBreadcrumbs((prev) =>
      prev.length > 0 && prev[0].id === 'root'
        ? [{ id: 'root', name: t.driveMyDrive }, ...prev.slice(1)]
        : prev
    );
  }, [t.driveMyDrive]);

  useEffect(() => {
    const unsubAuth = initDriveAuth(
      (authedUser) => {
        if (!mountedRef.current) return;
        setUser(authedUser);
        setNeedsAuth(false);
        setAuthError(null);
      },
      (maybeUser) => {
        if (!mountedRef.current) return;
        setUser(maybeUser);
        setNeedsAuth(true);
      }
    );

    const unsubInvalid = subscribeDriveAuthInvalidated((reason) => {
      if (!mountedRef.current) return;
      setNeedsAuth(true);
      if (reason === 'expired') {
        setAuthError(t.driveTokenExpired);
      }
    });

    return () => {
      unsubAuth();
      unsubInvalid();
    };
  }, [t.driveTokenExpired]);

  useEffect(() => {
    if (authPromptReason === 'expired') {
      setNeedsAuth(true);
      setAuthError(t.driveTokenExpired);
    } else if (authPromptReason === 'missing' && !getDriveAccessTokenSync()) {
      setNeedsAuth(true);
    }
  }, [authPromptReason, isOpen, t.driveTokenExpired]);

  const loadFolder = useCallback(
    async (folderId: string, query: string, appendPageToken?: string) => {
      if (!getDriveAccessTokenSync()) {
        setNeedsAuth(true);
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);
      try {
        const res = await listDriveFolderContents(folderId, query, appendPageToken);
        if (!mountedRef.current) return;
        setItems((prev) => (appendPageToken ? [...prev, ...res.items] : res.items));
        setNextPageToken(res.nextPageToken);
        if (!appendPageToken) {
          setSelectedIds(new Set());
        }
      } catch (err) {
        if (!mountedRef.current) return;
        if (err instanceof DriveAuthError) {
          setNeedsAuth(true);
          setAuthError(
            err.code === 'TOKEN_EXPIRED' ? t.driveTokenExpired : t.driveAuthRequired
          );
        } else {
          setErrorMessage(err instanceof Error ? err.message : t.driveLoadError);
        }
      } finally {
        if (mountedRef.current) {
          setIsLoading(false);
        }
      }
    },
    [t.driveAuthRequired, t.driveLoadError, t.driveTokenExpired]
  );

  useEffect(() => {
    if (!isOpen || needsAuth || !getDriveAccessTokenSync()) return;
    void loadFolder(currentFolder.id, activeSearchQuery);
  }, [isOpen, needsAuth, currentFolder.id, activeSearchQuery, loadFolder]);

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    setStatusMessage(null);
    try {
      const result = await googleDriveSignIn();
      if (!mountedRef.current) return;
      setUser(result.user);
      setNeedsAuth(false);
      onAuthRestored?.();
      await loadFolder(currentFolder.id, activeSearchQuery);
    } catch (err: unknown) {
      if (!mountedRef.current) return;
      const msg =
        err instanceof Error ? err.message : t.driveAuthRequired;
      setAuthError(msg);
      setNeedsAuth(true);
    } finally {
      if (mountedRef.current) {
        setIsLoggingIn(false);
      }
    }
  };

  const handleSignOut = async () => {
    await logoutGoogleDrive();
    setUser(null);
    setNeedsAuth(true);
    setItems([]);
    setSelectedIds(new Set());
    setNextPageToken(undefined);
    setStatusMessage(null);
  };

  const folders = useMemo(() => items.filter((i) => i.isFolder), [items]);
  const audioFiles = useMemo(() => items.filter((i) => i.isAudio), [items]);
  const lyricFilesByBaseName = useMemo(() => {
    const map = new Map<string, DriveItem>();
    for (const item of items) {
      if (item.isLyric) {
        const base = item.name.replace(/\.[^/.]+$/, '').trim().toLowerCase();
        map.set(base, item);
      }
    }
    return map;
  }, [items]);

  const allAudioSelected =
    audioFiles.length > 0 && audioFiles.every((f) => selectedIds.has(f.id));

  const toggleSelectItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllAudio = () => {
    if (allAudioSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(audioFiles.map((f) => f.id)));
    }
  };

  const buildTracksFromDriveItems = async (
    targetItems: DriveItem[]
  ): Promise<AudioTrack[]> => {
    const folderLabel =
      activeSearchQuery.trim().length > 0 ? t.driveMyDrive : currentFolder.name;
    const built: AudioTrack[] = [];

    for (const item of targetItems) {
      const base = item.name.replace(/\.[^/.]+$/, '').trim().toLowerCase();
      const matchedLrc = lyricFilesByBaseName.get(base);
      let lrcText: string | undefined;
      if (matchedLrc) {
        try {
          lrcText = await fetchDriveTextFile(matchedLrc.id);
        } catch {
          // Optional lyric fetch shouldn't block audio import
        }
      }
      built.push(
        createTrackFromDriveItem(item, {
          folderName: folderLabel,
          lrcText,
          lrcFileName: matchedLrc?.name,
        })
      );
    }

    return built;
  };

  const handleImportItems = async (targetItems: DriveItem[], playFirst: boolean) => {
    if (targetItems.length === 0) return;
    setIsImporting(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const builtTracks = await buildTracksFromDriveItems(targetItems);
      await onImportTracks(builtTracks, playFirst);
      if (!mountedRef.current) return;
      if (playFirst) {
        onClose();
      } else {
        setStatusMessage(`${builtTracks.length} ${t.driveImportedCountMsg}`);
        setSelectedIds(new Set());
      }
    } catch (err) {
      if (!mountedRef.current) return;
      if (err instanceof DriveAuthError) {
        setNeedsAuth(true);
        setAuthError(t.driveTokenExpired);
      } else {
        setErrorMessage(err instanceof Error ? err.message : t.driveLoadError);
      }
    } finally {
      if (mountedRef.current) {
        setIsImporting(false);
      }
    }
  };

  const handleOpenFolder = (folder: DriveItem) => {
    setActiveSearchQuery('');
    setSearchInput('');
    setStatusMessage(null);
    setBreadcrumbs((prev) => [...prev, { id: folder.id, name: folder.name }]);
  };

  const handleGoBack = () => {
    if (activeSearchQuery) {
      setActiveSearchQuery('');
      setSearchInput('');
      return;
    }
    if (breadcrumbs.length > 1) {
      setBreadcrumbs((prev) => prev.slice(0, -1));
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#17171a] border border-neutral-800 rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl relative flex flex-col gap-4 max-h-[92vh] text-[#f2efeb]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 pr-1">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/35 flex items-center justify-center text-sky-400 shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-neutral-100 truncate">
                {t.googleDriveTitle}
              </h2>
              <p className="text-xs text-neutral-400 truncate">
                {t.googleDriveSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user && !needsAuth && (
              <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-neutral-900 border border-neutral-800">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Google'}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-5 h-5 rounded-full bg-sky-500/25 text-sky-300 text-[10px] font-bold flex items-center justify-center">
                    {(user.displayName || user.email || 'G')[0].toUpperCase()}
                  </div>
                )}
                <span className="text-[11px] font-medium text-neutral-200 max-w-[140px] truncate">
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title={t.googleSignOutBtn}
                  className="p-1 text-neutral-400 hover:text-rose-400 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800 transition-colors cursor-pointer"
              aria-label={t.close}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Auth Screen (Official Sign in with Google button) */}
        {needsAuth ? (
          <div className="flex flex-col items-center justify-center text-center gap-4 py-8 px-4 rounded-2xl bg-neutral-900/70 border border-neutral-800">
            <div className="w-16 h-16 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
              <Cloud className="w-8 h-8" />
            </div>

            <div className="max-w-md flex flex-col gap-1.5">
              <h3 className="text-base font-bold text-neutral-100">
                {t.driveAuthRequired}
              </h3>
              <p className="text-xs text-neutral-400 leading-relaxed">
                {t.driveReadOnlyNotice}
              </p>
            </div>

            {authError && (
              <div className="max-w-md w-full px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-300">
                {authError}
              </div>
            )}

            {/* Official Google Sign-In Material Button */}
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isLoggingIn}
              className="gsi-material-button inline-flex items-center justify-center bg-white hover:bg-neutral-100 active:bg-neutral-200 text-[#1f1f1f] border border-[#747775]/40 rounded-full h-11 px-5 shadow-md transition-all cursor-pointer disabled:opacity-60"
            >
              <div className="gsi-material-button-state" />
              <div className="gsi-material-button-content-wrapper flex items-center gap-3">
                <div className="gsi-material-button-icon w-5 h-5 shrink-0">
                  {isLoggingIn ? (
                    <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
                  ) : (
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  )}
                </div>
                <span className="gsi-material-button-contents text-sm font-semibold tracking-tight">
                  {t.googleSignInBtn}
                </span>
              </div>
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Signed-in Chip */}
            {user && (
              <div className="flex sm:hidden items-center justify-between gap-2 px-3 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-xs">
                <span className="text-neutral-300 truncate">
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="text-rose-400 font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t.googleSignOutBtn}</span>
                </button>
              </div>
            )}

            {/* Search & Navigation Toolbar */}
            <div className="flex flex-col gap-2.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setActiveSearchQuery(searchInput.trim());
                }}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 pointer-events-none" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder={t.driveSearchPlaceholder}
                    className="w-full min-h-[40px] bg-neutral-900 border border-neutral-800 rounded-xl pl-9 pr-9 py-1.5 text-xs sm:text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-sky-400/60"
                  />
                  {(searchInput || activeSearchQuery) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput('');
                        setActiveSearchQuery('');
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void loadFolder(currentFolder.id, activeSearchQuery)}
                  disabled={isLoading}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 flex items-center justify-center text-neutral-300 transition-colors cursor-pointer disabled:opacity-50"
                  title="Refresh"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-sky-400' : ''}`} />
                </button>
              </form>

              {/* Breadcrumbs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
                {(breadcrumbs.length > 1 || activeSearchQuery) && (
                  <button
                    type="button"
                    onClick={handleGoBack}
                    className="min-w-[32px] min-h-[32px] rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 flex items-center justify-center text-neutral-200 shrink-0 cursor-pointer"
                    title={t.back}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                )}

                {activeSearchQuery ? (
                  <span className="px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 font-semibold truncate">
                    {t.searchResults}: “{activeSearchQuery}”
                  </span>
                ) : (
                  breadcrumbs.map((node, idx) => {
                    const isLast = idx === breadcrumbs.length - 1;
                    return (
                      <React.Fragment key={node.id}>
                        {idx > 0 && (
                          <ChevronRight className="w-3.5 h-3.5 text-neutral-600 shrink-0" />
                        )}
                        <button
                          type="button"
                          onClick={() => setBreadcrumbs((prev) => prev.slice(0, idx + 1))}
                          className={`px-2.5 py-1 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                            isLast
                              ? 'bg-sky-500/15 border border-sky-500/35 text-sky-300 font-semibold'
                              : 'text-neutral-400 hover:text-neutral-100 hover:bg-neutral-900'
                          }`}
                        >
                          {node.name}
                        </button>
                      </React.Fragment>
                    );
                  })
                )}
              </div>
            </div>

            {/* Banners */}
            {errorMessage && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-300">
                {errorMessage}
              </div>
            )}
            {statusMessage && (
              <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-300 flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{statusMessage}</span>
              </div>
            )}

            {/* File & Folder List */}
            <div className="flex-1 min-h-[240px] max-h-[48vh] overflow-y-auto pr-1 flex flex-col gap-2">
              {isLoading && items.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-2.5 py-12 text-neutral-400">
                  <Loader2 className="w-7 h-7 animate-spin text-sky-400" />
                  <span className="text-xs font-medium">{t.driveLoadingFiles}</span>
                </div>
              ) : folders.length === 0 && audioFiles.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-2 py-12 text-center text-neutral-400">
                  <Music className="w-8 h-8 text-neutral-600" />
                  <span className="text-xs">{t.driveEmptyFolder}</span>
                </div>
              ) : (
                <>
                  {/* Select All Strip if audio files exist */}
                  {audioFiles.length > 0 && (
                    <div className="flex items-center justify-between gap-2 px-1 py-1 text-xs text-neutral-400">
                      <button
                        type="button"
                        onClick={toggleSelectAllAudio}
                        className="flex items-center gap-1.5 hover:text-neutral-100 transition-colors cursor-pointer"
                      >
                        {allAudioSelected ? (
                          <CheckSquare className="w-4 h-4 text-sky-400" />
                        ) : (
                          <Square className="w-4 h-4 text-neutral-500" />
                        )}
                        <span>
                          {audioFiles.length} {t.tracksUnit}
                        </span>
                      </button>
                      {selectedIds.size > 0 && (
                        <span className="text-sky-400 font-semibold">
                          {selectedIds.size} {t.folderSelectedBtn}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Folders */}
                  {folders.map((folder) => (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => handleOpenFolder(folder)}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-neutral-900/75 hover:bg-neutral-900 border border-neutral-800/90 hover:border-sky-400/40 text-left transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-400 shrink-0">
                          <Folder className="w-4 h-4" />
                        </div>
                        <span className="text-sm font-semibold text-neutral-100 truncate">
                          {folder.name}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
                    </button>
                  ))}

                  {/* Audio Files */}
                  {audioFiles.map((file) => {
                    const isChecked = selectedIds.has(file.id);
                    const format = detectAudioFormat(file.name, file.mimeType);
                    const base = file.name.replace(/\.[^/.]+$/, '').trim().toLowerCase();
                    const hasLrc = lyricFilesByBaseName.has(base);

                    return (
                      <div
                        key={file.id}
                        onClick={() => toggleSelectItem(file.id)}
                        className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl border transition-all cursor-pointer ${
                          isChecked
                            ? 'bg-sky-500/10 border-sky-400/50'
                            : 'bg-neutral-900/60 border-neutral-800/80 hover:bg-neutral-900'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSelectItem(file.id);
                            }}
                            className="p-1 text-neutral-400 hover:text-sky-400 shrink-0 cursor-pointer"
                            aria-label={file.name}
                          >
                            {isChecked ? (
                              <CheckSquare className="w-4 h-4 text-sky-400" />
                            ) : (
                              <Square className="w-4 h-4 text-neutral-500" />
                            )}
                          </button>

                          <div className="w-9 h-9 rounded-xl bg-sky-500/15 flex items-center justify-center text-sky-400 shrink-0">
                            <FileAudio className="w-4 h-4" />
                          </div>

                          <div className="flex flex-col min-w-0 flex-1">
                            <span className="text-xs sm:text-sm font-semibold text-neutral-100 truncate">
                              {file.name}
                            </span>
                            <div className="flex items-center gap-2 text-[11px] text-neutral-400 font-mono-numbers mt-0.5">
                              <span
                                className={
                                  format === 'FLAC' || format === 'WAV' || format === 'ALAC'
                                    ? 'text-cyan-400 font-bold'
                                    : 'text-amber-400 font-bold'
                                }
                              >
                                {format}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{formatDriveFileSize(file.sizeBytes)}</span>
                              {hasLrc && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-0.5 text-emerald-400">
                                    <FileText className="w-3 h-3" />
                                    LRC
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isImporting}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleImportItems([file], true);
                          }}
                          className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-bold flex items-center gap-1 shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                          title={t.drivePlayTrack}
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span className="hidden sm:inline">{t.drivePlayTrack}</span>
                        </button>
                      </div>
                    );
                  })}

                  {nextPageToken && (
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() =>
                        void loadFolder(currentFolder.id, activeSearchQuery, nextPageToken)
                      }
                      className="mt-1 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs font-semibold text-neutral-200 cursor-pointer disabled:opacity-50"
                    >
                      {isLoading ? t.driveLoadingFiles : t.seeAll}
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Bottom Import Action Bar */}
            {audioFiles.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-800/80">
                <button
                  type="button"
                  disabled={isImporting || audioFiles.length === 0}
                  onClick={() => void handleImportItems(audioFiles, false)}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-4 h-4 text-sky-400" />
                  <span>{t.driveImportAllFolder} ({audioFiles.length})</span>
                </button>

                <button
                  type="button"
                  disabled={isImporting || selectedIds.size === 0}
                  onClick={() =>
                    void handleImportItems(
                      audioFiles.filter((f) => selectedIds.has(f.id)),
                      false
                    )
                  }
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-neutral-950 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
                >
                  {isImporting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  <span>
                    {t.driveImportSelected} ({selectedIds.size})
                  </span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
