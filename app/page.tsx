'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSelector, useDispatch } from 'react-redux';
import { RootState, AppDispatch } from '@/lib/store';
import { 
  setPlaylistResult, 
  setCurrentResult, 
  cleanExpiredCache,
  clearCache
} from '@/lib/store/playlistSlice';
import { 
  extractPlaylistId, 
  parseDurationToSeconds, 
  formatSecondsToHumanReadable 
} from '@/lib/parser';
import { ExtractResponse, ResultItem } from '@/type';
import SoftAurora from '@/components/SoftAurora';
import TextType from '@/components/TextType';
import ScrambledText from '@/components/ScrambledText';
import ShutterGlyphFooter from '@/app/components/Footer';
import { FlowButton } from '@/components/button';
import ParticleButton from '@/components/kokonutui/particle-button';
import { 
  Download, 
  Copy, 
  Check, 
  Search, 
  ExternalLink, 
  ArrowRight, 
  Clock, 
  ListVideo, 
  Activity, 
  Link as LinkIcon, 
  X, 
  ShieldCheck, 
  FileText, 
  AlertCircle, 
  FileJson, 
  Zap, 
  Loader2,
  History,
  Gauge,
  RotateCcw,
  ListChecks,
  TrendingUp,
  TrendingDown,
  BarChart3
} from 'lucide-react';

const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;
const PLAYBACK_SPEEDS = [1, 1.25, 1.5, 1.75, 2] as const;
const SAMPLE_PLAYLIST_URL = 'https://www.youtube.com/playlist?list=PL4cUxeGkcC9gZD-Tvwfod2gaISzfRiP9d';

export default function Home() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Redux state & dispatch
  const dispatch = useDispatch<AppDispatch>();
  const cache = useSelector((state: RootState) => state.playlist?.cache || {});
  const result = useSelector((state: RootState) => state.playlist?.currentResult || null);

  // UI State
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedType, setCopiedType] = useState<'json' | 'txt' | 'md' | null>(null);
  const [activeModal, setActiveModal] = useState<'privacy' | 'terms' | null>(null);
  const [highlightedId, setHighlightedId] = useState<number | null>(null);

  // Feature State: Playback Speed & Range/Subset Selection
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [excludedIds, setExcludedIds] = useState<Set<number>>(new Set());
  const [rangeStart, setRangeStart] = useState<string>('');
  const [rangeEnd, setRangeEnd] = useState<string>('');

  // Clean expired caches on mount
  useEffect(() => {
    dispatch(cleanExpiredCache());
  }, [dispatch]);

  // Reset selection & range whenever a new playlist result is loaded
  useEffect(() => {
    setExcludedIds(new Set());
    setRangeStart('');
    setRangeEnd('');
    setSearchQuery('');
  }, [result]);

  const extractFromUrl = async (targetUrl: string) => {
    if (!targetUrl.trim()) return;

    setError(null);

    const normalizedKey = extractPlaylistId(targetUrl) || targetUrl.trim();

    // Check Redux Persisted Cache with 12 hour TTL
    const cachedEntry = cache[normalizedKey];
    if (cachedEntry && Date.now() - cachedEntry.timestamp < TWELVE_HOURS_MS) {
      dispatch(setCurrentResult(cachedEntry.data));
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
      });

      const data: ExtractResponse = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to extract playlist data.');
      }

      dispatch(setPlaylistResult({ key: normalizedKey, result: data }));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'An error occurred during extraction.');
    } finally {
      setLoading(false);
    }
  };

  const handleExtract = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await extractFromUrl(url);
  };

  const handleTrySample = async () => {
    setUrl(SAMPLE_PLAYLIST_URL);
    await extractFromUrl(SAMPLE_PLAYLIST_URL);
  };

  const handleClearResult = () => {
    dispatch(setCurrentResult(null));
    setUrl('');
    setError(null);
  };

  // Recent cached playlists (non-expired, newest first, max 5)
  const recentPlaylists = useMemo(() => {
    const now = Date.now();
    return Object.entries(cache)
      .filter(([, entry]) => now - entry.timestamp < TWELVE_HOURS_MS && entry.data?.success)
      .sort((a, b) => b[1].timestamp - a[1].timestamp)
      .slice(0, 5);
  }, [cache]);

  const filteredItems = useMemo(() => {
    return result?.items.filter(item => 
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.duration.toLowerCase().includes(searchQuery.toLowerCase())
    ) || [];
  }, [result, searchQuery]);

  const selectedItems = useMemo(() => {
    if (!result) return [];
    return result.items.filter(item => !excludedIds.has(item.id));
  }, [result, excludedIds]);

  // Derived duration, playback speed & playlist insights
  const insights = useMemo(() => {
    if (!selectedItems.length) {
      return {
        rawSeconds: 0,
        adjustedSeconds: 0,
        adjustedFormatted: '0 secs',
        averageFormatted: '0 secs',
        shortest: null as { item: ResultItem; seconds: number } | null,
        longest: null as { item: ResultItem; seconds: number } | null,
      };
    }

    let rawSeconds = 0;
    let shortest: { item: ResultItem; seconds: number } | null = null;
    let longest: { item: ResultItem; seconds: number } | null = null;

    for (const item of selectedItems) {
      const sec = parseDurationToSeconds(item.duration);
      rawSeconds += sec;

      if (sec > 0) {
        if (!shortest || sec < shortest.seconds) {
          shortest = { item, seconds: sec };
        }
        if (!longest || sec > longest.seconds) {
          longest = { item, seconds: sec };
        }
      }
    }

    const adjustedSeconds = Math.round(rawSeconds / playbackSpeed);
    const avgSeconds = Math.round(rawSeconds / selectedItems.length);

    return {
      rawSeconds,
      adjustedSeconds,
      adjustedFormatted: formatSecondsToHumanReadable(adjustedSeconds),
      averageFormatted: formatSecondsToHumanReadable(avgSeconds),
      shortest,
      longest,
    };
  }, [selectedItems, playbackSpeed]);

  // Selection helpers
  const toggleItemSelection = (id: number) => {
    setExcludedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const allFilteredSelected = filteredItems.length > 0 && filteredItems.every(item => !excludedIds.has(item.id));

  const toggleSelectAllFiltered = () => {
    setExcludedIds(prev => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filteredItems.forEach(item => next.add(item.id));
      } else {
        filteredItems.forEach(item => next.delete(item.id));
      }
      return next;
    });
  };

  const applyRangeSelection = () => {
    if (!result) return;
    const start = Math.max(1, parseInt(rangeStart, 10) || 1);
    const end = Math.min(result.items.length, parseInt(rangeEnd, 10) || result.items.length);
    const next = new Set<number>();
    for (const item of result.items) {
      if (item.id < start || item.id > end) {
        next.add(item.id);
      }
    }
    setExcludedIds(next);
  };

  const resetSelection = () => {
    setExcludedIds(new Set());
    setRangeStart('');
    setRangeEnd('');
  };

  const scrollToVideo = (id: number) => {
    if (searchQuery) setSearchQuery('');
    setHighlightedId(id);
    setTimeout(() => {
      const row = document.getElementById(`video-row-${id}`);
      row?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
    setTimeout(() => {
      setHighlightedId((prev) => (prev === id ? null : prev));
    }, 1800);
  };

  // Export helpers (respecting active selection & playback speed)
  const triggerDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(blobUrl);
  };

  const downloadJSON = async () => {
    if (!result) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
    const jsonToExport = selectedItems.map(({ id, title, duration, videoId }) => ({
      id,
      title,
      duration,
      ...(videoId ? { url: `https://www.youtube.com/watch?v=${videoId}` } : {}),
    }));
    triggerDownload(JSON.stringify(jsonToExport, null, 2), 'playlist_data.json', 'application/json');
  };

  const downloadTXT = async () => {
    if (!result) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
    const speedNote = playbackSpeed !== 1 ? ` (${playbackSpeed}x speed)` : '';
    const content = `Total Duration${speedNote}: ${insights.adjustedFormatted}\nSelected Videos: ${selectedItems.length} / ${result.totalVideos}\n\n` +
      selectedItems.map(item => `${item.id}. ${item.title} (${item.duration})`).join('\n');
    triggerDownload(content, 'playlist_duration.txt', 'text/plain');
  };

  const buildMarkdownChecklist = () => {
    if (!result) return '';
    const speedNote = playbackSpeed !== 1 ? ` at ${playbackSpeed}x` : '';
    const header = `# ${result.title || 'YouTube Playlist'}\n\n- **Videos**: ${selectedItems.length} / ${result.totalVideos}\n- **Total Runtime${speedNote}**: ${insights.adjustedFormatted}\n\n`;
    const list = selectedItems
      .map(item => {
        const label = item.videoId
          ? `[${item.title}](https://www.youtube.com/watch?v=${item.videoId})`
          : item.title;
        return `- [ ] ${item.id}. ${label} \`(${item.duration || '--:--'})\``;
      })
      .join('\n');
    return header + list;
  };

  const downloadMarkdown = async () => {
    if (!result) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
    triggerDownload(buildMarkdownChecklist(), 'playlist_checklist.md', 'text/markdown;charset=utf-8;');
  };

  const copyToClipboard = async (type: 'json' | 'txt' | 'md') => {
    if (!result) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
    let text = '';
    if (type === 'json') {
      const jsonToExport = selectedItems.map(({ id, title, duration }) => ({ id, title, duration }));
      text = JSON.stringify(jsonToExport, null, 2);
    } else if (type === 'md') {
      text = buildMarkdownChecklist();
    } else {
      text = `Total Duration: ${insights.adjustedFormatted}\nSelected Videos: ${selectedItems.length}\n`;
    }

    navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  return (
    <div className="relative flex flex-col min-h-screen bg-black text-white selection:bg-white selection:text-black">
      
      {/* ─── SOFT AURORA BACKGROUND ─── */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <SoftAurora
          speed={0.75}
          scale={1.8}
          brightness={1.1}
          color1="#f7f7f7"
          color2="#e100ff"
          bandHeight={0.5}
          bandSpread={0.75}
          enableMouseInteraction
          mouseInfluence={0.3}
          spectrum={0.85}
          colorSpeed={1.9}
          noiseFrequency={2.5}
          noiseAmplitude={1}
          tilt={0}
          octaveDecay={0.12}
          layerOffset={0}
          clickPulse
          intro
          lightMode={false}
        />
      </div>

      {/* ─── FOREGROUND LAYER ─── */}
      <div className="relative z-10 flex flex-col min-h-screen">

        {/* ─── HEADER ─── */}
        <motion.header 
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="border-b border-white/10 bg-black/60 backdrop-blur-xl sticky top-0 z-50"
        >
          <div className="w-full max-w-[1120px] mx-auto px-6 h-[70px] flex items-center justify-between">
            {/* Brand Logo & Name */}
            <div className="flex items-center gap-3">
              <div className="w-[38px] h-[38px] rounded-[10px] bg-black text-white border border-white/80 flex items-center justify-center font-extrabold text-lg">
                <Zap size={20} className="fill-white" />
              </div>
              <div>
                <div className="text-[1.1rem] font-extrabold tracking-tight text-white">
                  TrackPulse
                </div>
                <div className="text-xs font-medium text-neutral-400">
                  YouTube Playlist Engine
                </div>
              </div>
            </div>

            {/* Header Format Badge + Reset */}
            <div className="flex items-center gap-2.5">
              {result && (
                <FlowButton
                  type="button"
                  size="sm"
                  text="New Search"
                  onClick={handleClearResult}
                />
              )}
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/15 bg-white/5 text-neutral-300 text-xs font-semibold">
                <FileJson size={12} /> JSON · MD · TXT
              </span>
            </div>
          </div>
        </motion.header>

        {/* ─── MAIN CONTENT ─── */}
        <main className={`w-full max-w-[1120px] mx-auto flex-1 px-6 flex flex-col ${!loading && !result ? 'justify-center pb-24 pt-6' : 'py-14'}`}>
          
          {/* Hero Section */}
          <motion.section 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-center mb-7"
          >
            <div className="flex justify-center mb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/15 bg-black/50 backdrop-blur-md text-neutral-300 text-xs font-semibold">
                <Activity size={13} /> High-Speed YouTube Metadata Extraction
              </span>
            </div>
            <TextType
              as="h1"
              text="Extract Video Titles & Durations in Seconds"
              typingSpeed={42}
              loop={false}
              showCursor={true}
              cursorCharacter="_"
              className="block w-full text-4xl sm:text-[2.85rem] font-extrabold tracking-tight mb-4 leading-tight text-white"
            />
            <ScrambledText
              radius={90}
              duration={1.0}
              speed={0.5}
              scrambleChars=".:"
              color="#d4d4d4"
              className="!m-0 !max-w-[640px] !mx-auto !font-sans !text-base sm:!text-[1.1rem] leading-relaxed text-center"
            >
              Paste any YouTube playlist link or video watch link to parse video titles, exact timestamps, and calculate total runtime.
            </ScrambledText>
          </motion.section>

          {/* Input Form Card (Aligned with the SoftAurora light band) */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="border border-white/15 bg-neutral-950/65 backdrop-blur-xl rounded-[14px] p-7 mb-10 shadow-[0_0_60px_-15px_rgba(255,255,255,0.12)]"
          >
            <form onSubmit={handleExtract}>
              <div className="flex flex-col gap-3.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <label className="text-[0.9rem] font-semibold flex items-center gap-2 text-neutral-200">
                    <LinkIcon size={16} className="text-neutral-400" /> YouTube Playlist / Watch Link:
                  </label>
                  <button
                    type="button"
                    onClick={handleTrySample}
                    disabled={loading}
                    className="text-xs font-medium text-neutral-400 hover:text-white underline underline-offset-4 cursor-pointer disabled:opacity-40 transition-colors bg-transparent border-none"
                  >
                    Try sample playlist
                  </button>
                </div>

                <div className="flex gap-3 flex-wrap">
                  <input
                    type="text"
                    className="flex-1 min-w-[280px] border border-white/15 bg-black/75 text-white placeholder:text-neutral-500 rounded-[10px] px-4 py-3 text-[0.925rem] outline-none transition-colors focus:border-white/50 focus:ring-2 focus:ring-white/10"
                    placeholder="https://www.youtube.com/watch?v=...&list=... or https://www.youtube.com/playlist?list=..."
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                  />
                  <FlowButton
                    type="submit"
                    disabled={loading || !url.trim()}
                    text={loading ? 'Extracting...' : 'Extract Metadata'}
                    className="min-w-[180px]"
                  />
                </div>

                {/* Recent Cached Playlists */}
                {recentPlaylists.length > 0 && (
                  <div className="flex items-center gap-2 flex-wrap pt-1">
                    <span className="inline-flex items-center gap-1 text-xs text-neutral-500 font-medium">
                      <History size={12} /> Recent:
                    </span>
                    {recentPlaylists.map(([key, entry]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => dispatch(setCurrentResult(entry.data))}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-white/10 bg-white/[0.04] hover:bg-white/10 text-neutral-300 hover:text-white transition-colors text-xs cursor-pointer max-w-[220px]"
                        title={entry.data.title || key}
                      >
                        <span className="truncate">{entry.data.title || key}</span>
                        <span className="text-neutral-500 shrink-0">({entry.data.totalVideos})</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => dispatch(clearCache())}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-neutral-500 hover:text-white transition-colors text-xs cursor-pointer bg-transparent border-none"
                      title="Clear recent searches"
                    >
                      <X size={12} /> Clear
                    </button>
                  </div>
                )}
              </div>
            </form>

            <AnimatePresence>
              {error && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-5 px-5 py-3.5 border border-white/20 bg-neutral-900/90 text-neutral-200 rounded-[10px] flex items-center gap-3 text-[0.9rem]"
                >
                  <AlertCircle size={18} className="text-neutral-300 shrink-0" />
                  <span>{error}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* ─── SKELETON LOADING SCREEN ─── */}
          {loading && (
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
              className="mb-8"
            >
              {/* Top Metric Cards Skeleton */}
              <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4 mb-6">
                <div className="border border-white/10 bg-neutral-950/75 backdrop-blur-xl rounded-[14px] px-6 py-5 flex items-center gap-4">
                  <div className="animate-pulse bg-neutral-800 rounded-[10px] w-12 h-12" />
                  <div className="flex-1 flex flex-col gap-2">
                    <div className="animate-pulse bg-neutral-800 rounded w-[70px] h-3.5" />
                    <div className="animate-pulse bg-neutral-800 rounded w-[45px] h-6" />
                  </div>
                </div>

                <div className="border border-white/10 bg-neutral-950/75 backdrop-blur-xl rounded-[14px] px-6 py-5 flex items-center gap-4">
                  <div className="animate-pulse bg-neutral-800 rounded-[10px] w-12 h-12" />
                  <div className="flex-1 flex flex-col gap-2">
                    <div className="animate-pulse bg-neutral-800 rounded w-[85px] h-3.5" />
                    <div className="animate-pulse bg-neutral-800 rounded w-[110px] h-6" />
                  </div>
                </div>

                <div className="border border-white/10 bg-neutral-950/75 backdrop-blur-xl rounded-[14px] px-6 py-5 flex items-center justify-end gap-3">
                  <div className="animate-pulse bg-neutral-800 rounded-[10px] w-[100px] h-9" />
                  <div className="animate-pulse bg-neutral-800 rounded-[10px] w-[100px] h-9" />
                </div>
              </div>

              {/* Video List Table Skeleton */}
              <div className="border border-white/10 bg-neutral-950/75 backdrop-blur-xl rounded-[14px] p-6">
                <div className="flex justify-between items-center mb-6">
                  <div className="animate-pulse bg-neutral-800 rounded w-[220px] h-6" />
                  <div className="animate-pulse bg-neutral-800 rounded-[10px] w-[200px] h-9" />
                </div>

                <div className="flex flex-col gap-3">
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                    <div 
                      key={n} 
                      className="flex items-center justify-between px-3.5 py-3 border-b border-white/5 gap-4"
                    >
                      <div className="animate-pulse bg-neutral-800 rounded w-6 h-4" />
                      <div className="animate-pulse bg-neutral-800 rounded flex-1 h-4" style={{ maxWidth: `${75 - (n % 4) * 10}%` }} />
                      <div className="animate-pulse bg-neutral-800 rounded-full w-[60px] h-[22px]" />
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* Results Area */}
          <AnimatePresence>
            {!loading && result && (
              <motion.section 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.5 }}
              >
                
                {/* Metric Overview Cards */}
                <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4 mb-4">
                  {/* Total Videos */}
                  <motion.div 
                    whileHover={{ y: -2 }}
                    transition={{ duration: 0.2 }}
                    className="border border-white/10 bg-neutral-950/75 backdrop-blur-xl rounded-[14px] px-6 py-5 flex items-center gap-4"
                  >
                    <div className="border border-white/10 bg-white/5 text-neutral-300 p-3 rounded-[10px]">
                      <ListVideo size={24} />
                    </div>
                    <div>
                      <p className="text-[0.8rem] font-medium text-neutral-400">
                        {excludedIds.size > 0 ? 'Selected Videos' : 'Total Videos'}
                      </p>
                      <h3 className="text-2xl font-bold text-white">
                        {selectedItems.length}
                        {excludedIds.size > 0 && (
                          <span className="text-sm font-medium text-neutral-500 ml-1.5">/ {result.totalVideos}</span>
                        )}
                      </h3>
                    </div>
                  </motion.div>

                  {/* Total Runtime + Playback Speed Calculator */}
                  <motion.div 
                    whileHover={{ y: -2 }}
                    transition={{ duration: 0.2 }}
                    className="border border-white/10 bg-neutral-950/75 backdrop-blur-xl rounded-[14px] px-6 py-5 flex flex-col justify-center gap-3"
                  >
                    <div className="flex items-center gap-4">
                      <div className="border border-white/10 bg-white/5 text-neutral-300 p-3 rounded-[10px]">
                        <Clock size={24} />
                      </div>
                      <div>
                        <p className="text-[0.8rem] font-medium text-neutral-400">
                          Total Runtime {playbackSpeed !== 1 ? `(${playbackSpeed}x)` : ''}
                        </p>
                        <h3 className="text-[1.35rem] font-bold text-white">{insights.adjustedFormatted}</h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Gauge size={13} className="text-neutral-500 mr-0.5" />
                      {PLAYBACK_SPEEDS.map(speed => (
                        <button
                          key={speed}
                          type="button"
                          onClick={() => setPlaybackSpeed(speed)}
                          className={`px-2 py-0.5 rounded-md text-xs font-semibold cursor-pointer transition-colors border ${
                            playbackSpeed === speed
                              ? 'bg-white text-black border-white'
                              : 'bg-white/5 text-neutral-400 border-white/10 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          {speed}x
                        </button>
                      ))}
                    </div>
                  </motion.div>

                  {/* Export & Copy Actions */}
                  <div className="border border-white/10 bg-neutral-950/75 backdrop-blur-xl rounded-[14px] px-5 py-5 flex flex-col justify-center gap-2.5">
                    <div className="grid grid-cols-3 gap-2.5">
                      <ParticleButton
                        fullWidth
                        onClick={downloadJSON}
                        pendingLabel="Exporting"
                        successLabel="Exported"
                        className="rounded-[10px] border border-white/15 bg-white/5 hover:bg-white/10 text-neutral-200 h-9 px-3 text-xs font-semibold"
                      >
                        <Download size={14} /> JSON
                      </ParticleButton>
                      <ParticleButton
                        fullWidth
                        onClick={downloadTXT}
                        pendingLabel="Exporting"
                        successLabel="Exported"
                        className="rounded-[10px] border border-white/15 bg-white/5 hover:bg-white/10 text-neutral-200 h-9 px-3 text-xs font-semibold"
                      >
                        <FileText size={14} /> TXT
                      </ParticleButton>
                      <ParticleButton
                        fullWidth
                        onClick={downloadMarkdown}
                        pendingLabel="Exporting"
                        successLabel="Exported"
                        className="rounded-[10px] border border-white/15 bg-white/5 hover:bg-white/10 text-neutral-200 h-9 px-3 text-xs font-semibold"
                      >
                        <ListChecks size={14} /> MD
                      </ParticleButton>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <ParticleButton
                        fullWidth
                        onClick={() => copyToClipboard('md')}
                        pendingLabel="Copying"
                        successLabel="Copied"
                        className="rounded-[10px] border border-white/15 bg-white/5 hover:bg-white/10 text-neutral-200 h-9 px-6 text-xs font-semibold"
                      >
                        <Copy size={14} /> Copy MD
                      </ParticleButton>
                      <ParticleButton
                        fullWidth
                        onClick={() => copyToClipboard('json')}
                        pendingLabel="Copying"
                        successLabel="Copied"
                        className="rounded-[10px] bg-white text-black border border-white hover:bg-neutral-200 h-9 px-6 text-xs font-semibold"
                      >
                        <Copy size={14} /> Copy JSON
                      </ParticleButton>
                    </div>
                  </div>
                </div>

                {/* Playlist Insights Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                  <div className="border border-white/10 bg-neutral-950/65 backdrop-blur-xl rounded-[12px] px-5 py-3.5 flex items-center gap-3">
                    <BarChart3 size={16} className="text-neutral-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[0.72rem] uppercase tracking-wider text-neutral-500 font-semibold">Average Length</p>
                      <p className="text-sm font-bold text-white truncate">{insights.averageFormatted}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!insights.shortest}
                    onClick={() => insights.shortest && scrollToVideo(insights.shortest.item.id)}
                    className="border border-white/10 bg-neutral-950/65 hover:border-white/25 hover:bg-neutral-900/75 backdrop-blur-xl rounded-[12px] px-5 py-3.5 flex items-center gap-3 text-left cursor-pointer disabled:cursor-default transition-colors"
                  >
                    <TrendingDown size={16} className="text-neutral-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[0.72rem] uppercase tracking-wider text-neutral-500 font-semibold">Shortest Video</p>
                      <p className="text-sm font-bold text-white truncate" title={insights.shortest?.item.title}>
                        {insights.shortest ? `${insights.shortest.item.duration} · ${insights.shortest.item.title}` : '—'}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={!insights.longest}
                    onClick={() => insights.longest && scrollToVideo(insights.longest.item.id)}
                    className="border border-white/10 bg-neutral-950/65 hover:border-white/25 hover:bg-neutral-900/75 backdrop-blur-xl rounded-[12px] px-5 py-3.5 flex items-center gap-3 text-left cursor-pointer disabled:cursor-default transition-colors"
                  >
                    <TrendingUp size={16} className="text-neutral-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[0.72rem] uppercase tracking-wider text-neutral-500 font-semibold">Longest Video</p>
                      <p className="text-sm font-bold text-white truncate" title={insights.longest?.item.title}>
                        {insights.longest ? `${insights.longest.item.duration} · ${insights.longest.item.title}` : '—'}
                      </p>
                    </div>
                  </button>
                </div>

                {/* Video List Table */}
                <div className="border border-white/10 bg-neutral-950/75 backdrop-blur-xl rounded-[14px] p-6">
                  <div className="flex justify-between items-center flex-wrap gap-4 mb-5">
                    <h3 className="text-[1.1rem] font-bold text-white">
                      Playlist: <span className="text-neutral-400 font-semibold">{result.title}</span>
                    </h3>

                    <div className="flex items-center gap-3 flex-wrap">
                      {/* Range Selector */}
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-neutral-500 font-medium">Range:</span>
                        <input
                          type="number"
                          min={1}
                          max={result.totalVideos}
                          placeholder="1"
                          value={rangeStart}
                          onChange={(e) => setRangeStart(e.target.value)}
                          className="w-14 border border-white/15 bg-black/75 text-white placeholder:text-neutral-600 rounded-[8px] px-2 py-1.5 text-xs outline-none focus:border-white/40 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="text-neutral-600">–</span>
                        <input
                          type="number"
                          min={1}
                          max={result.totalVideos}
                          placeholder={String(result.totalVideos)}
                          value={rangeEnd}
                          onChange={(e) => setRangeEnd(e.target.value)}
                          className="w-14 border border-white/15 bg-black/75 text-white placeholder:text-neutral-600 rounded-[8px] px-2 py-1.5 text-xs outline-none focus:border-white/40 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <button
                          type="button"
                          onClick={applyRangeSelection}
                          className="px-2.5 py-1.5 rounded-[8px] border border-white/15 bg-white/5 hover:bg-white/10 text-neutral-200 font-semibold cursor-pointer transition-colors"
                        >
                          Apply
                        </button>
                        {excludedIds.size > 0 && (
                          <button
                            type="button"
                            onClick={resetSelection}
                            className="px-2 py-1.5 rounded-[8px] text-neutral-400 hover:text-white cursor-pointer transition-colors bg-transparent border-none"
                          >
                            Reset
                          </button>
                        )}
                      </div>

                      {/* Search Filter */}
                      <div className="relative w-[220px]">
                        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
                        <input
                          type="text"
                          className="w-full border border-white/15 bg-black/75 text-white placeholder:text-neutral-500 rounded-[10px] pl-9 pr-3 py-[0.45rem] text-sm outline-none transition-colors focus:border-white/50"
                          placeholder="Filter videos..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  <div 
                    data-lenis-prevent
                    className="overflow-y-auto max-h-[520px] overscroll-contain"
                  >
                    <table className="w-full border-collapse text-left text-[0.925rem]">
                      <thead>
                        <tr className="border-b border-white/10 text-neutral-400">
                          <th className="py-3 px-3 w-[40px]">
                            <input
                              type="checkbox"
                              checked={allFilteredSelected}
                              onChange={toggleSelectAllFiltered}
                              aria-label="Select all visible videos"
                              className="w-4 h-4 accent-white cursor-pointer rounded"
                            />
                          </th>
                          <th className="py-3 px-3 w-[56px]">#</th>
                          <th className="py-3 px-4">Video Title</th>
                          <th className="py-3 px-4 w-[120px] text-right">Duration</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredItems.map((item, idx) => {
                          const isSelected = !excludedIds.has(item.id);
                          return (
                            <motion.tr 
                              key={item.id}
                              id={`video-row-${item.id}`}
                              initial={{ opacity: 0, y: 5 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.2, delay: Math.min(idx * 0.015, 0.3) }}
                              className={`border-b border-white/5 hover:bg-white/[0.03] transition-colors ${!isSelected ? 'opacity-40' : ''} ${highlightedId === item.id ? 'bg-white/10' : ''}`}
                            >
                              <td className="py-3.5 px-3">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleItemSelection(item.id)}
                                  aria-label={`Select ${item.title}`}
                                  className="w-4 h-4 accent-white cursor-pointer rounded"
                                />
                              </td>
                              <td className="py-3.5 px-3 font-semibold text-neutral-500">{item.id}</td>
                              <td className="py-3.5 px-4 font-medium text-neutral-200">
                                {item.videoId ? (
                                  <a 
                                    href={`https://www.youtube.com/watch?v=${item.videoId}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 no-underline hover:text-white transition-colors"
                                  >
                                    <span>{item.title}</span>
                                    <ExternalLink size={13} className="opacity-50" />
                                  </a>
                                ) : (
                                  item.title
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <span className="inline-flex items-center px-2.5 py-1 rounded-full border border-white/10 bg-white/5 text-neutral-300 text-xs font-semibold font-mono">
                                  {item.duration || '--:--'}
                                </span>
                              </td>
                            </motion.tr>
                          );
                        })}
                        {filteredItems.length === 0 && (
                          <tr>
                            <td colSpan={4} className="text-center p-10 text-neutral-500">
                              No videos match your search.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </motion.section>
            )}
          </AnimatePresence>

        </main>

        {/* ─── SHUTTER GLYPH FOOTER ─── */}
        <ShutterGlyphFooter
          brand="TrackPulse"
          wordmark="TRACKPULSE"
          shutterAt={4}
          company="TrackPulse"
          since={new Date().getFullYear()}
          background="transparent"
          ink="#ffffff"
          className="border-t border-white/10"
          creator={{ label: 'Akarshan', href: 'https://www.akarshan.me' }}
          github={{ label: 'GitHub', href: 'https://github.com/Akarshan-real/TrackPulse' }}
          socials={[]}
          legal={[
            { label: 'Privacy Policy', href: '#privacy' },
            { label: 'Terms & Conditions', href: '#terms' },
          ]}
          onLinkClick={(label) => {
            if (label === 'Privacy Policy') setActiveModal('privacy');
            if (label === 'Terms & Conditions') setActiveModal('terms');
          }}
        />

      </div>

      {/* ─── MODALS WITH ANIMATION ─── */}
      <AnimatePresence>
        {activeModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[1000] p-6"
            onClick={() => setActiveModal(null)}
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="border border-white/15 bg-neutral-950 rounded-[14px] w-full max-w-[540px] p-7 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-5">
                <div className="flex items-center gap-2 text-white">
                  {activeModal === 'privacy' ? <ShieldCheck size={20} className="text-neutral-300" /> : <FileText size={20} className="text-neutral-300" />}
                  <h3 className="text-[1.2rem] font-bold">
                    {activeModal === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
                  </h3>
                </div>
                <button 
                  onClick={() => setActiveModal(null)}
                  className="bg-transparent border-none cursor-pointer text-neutral-400 hover:text-white transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <div 
                data-lenis-prevent
                className="text-[0.9rem] text-neutral-400 leading-relaxed max-h-[340px] overflow-y-auto pr-2 overscroll-contain"
              >
                {activeModal === 'privacy' ? (
                  <div>
                    <p className="mb-4">
                      TrackPulse values your privacy. We process playlist URLs on-the-fly and do not retain, store, or track any personal information or query logs.
                    </p>
                    <p>
                      All requests to public video playlist endpoints are handled statelessly in-memory to provide instant JSON and duration metrics.
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="mb-4">
                      1. <strong className="text-neutral-200">Usage</strong>: TrackPulse is an open metadata extraction tool intended for educational, analytical, and productivity workflows.
                    </p>
                    <p className="mb-4">
                      2. <strong className="text-neutral-200">Public Data</strong>: All video titles and duration information are gathered directly from publicly available YouTube playlist endpoints.
                    </p>
                    <p>
                      3. <strong className="text-neutral-200">Disclaimer</strong>: This application is provided on an &quot;as-is&quot; basis without warranties of any kind.
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-6 text-right">
                <button onClick={() => setActiveModal(null)} className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-[10px] bg-white text-black hover:bg-neutral-200 transition-colors text-[0.85rem] font-semibold cursor-pointer">
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
