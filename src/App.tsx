import { lazy, Suspense, useEffect, useRef, useState, type ComponentType } from 'react';
import { Info, X } from 'lucide-react';
import { AccessibleDialog } from './components/AccessibleDialog';
import { BeforeAfterShowcase } from './components/BeforeAfterShowcase';
import { BottomNav } from './components/BottomNav';
import type { NavSectionId } from './components/BottomNav';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExportGuideSection } from './components/ExportGuideSection';
import { FaqSection } from './components/FaqSection';
import { Header } from './components/Header';
import { InputPanel } from './components/InputPanel';
import type { SelectedAudio, SelectedImage } from './components/InputPanel';
import type { LegalDocumentKind } from './components/LegalModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import type { NewTaskDraft, OutputTabId } from './components/OutputDashboard';
import { PrivacyShieldBadge } from './components/PrivacyShieldBadge';
import { ProgrammaticSeoSection } from './components/ProgrammaticSeoSection';
import { SkeletonDashboard } from './components/SkeletonDashboard';
import {
  GOA_MANALI_TRIP_SAMPLE_CHAT,
  SEO_ROUTES,
  type SeoRoutePath,
  resolveSeoRouteFromLocation,
  routePathForContextAndMode,
  syncDocumentHeadMetadata,
} from './seo/routes';
import type {
  AppTheme,
  CommandModeHint,
  DialectPreset,
  ExtractedTask,
  ExtractionResult,
  InputMode,
  OutputLanguage,
  PaymentsAndKhata,
  PaymentTransaction,
  RecentHistoryEntry,
} from './types';
import { blobToBase64, prepareAudioUpload } from './utils/audio';
import { MAX_ATTACHED_IMAGES, MAX_COMBINED_IMAGES_BYTES, prepareImageUpload } from './utils/image';
import {
  appendHistoryEntry,
  clearAllLocalAppData,
  clearRecentHistory,
  commandHintToHistoryMode,
  historyModeToCommandHint,
  loadRecentHistory,
  updateHistoryEntry,
} from './utils/historyStorage';
import {
  collectVerifiedUpiIdsFromText,
  computeKhataSplitLedger,
  extractUpiHandlesFromText,
  SAMPLE_KHATA_EXTRACTION_RESULT,
  SAMPLE_SPLIT_CHAT_TEXT,
} from './utils/khataSplit';
import { formatIstReferenceTimestamp, parseIndianDateString } from './utils/temporal';
import { cleanWhatsAppChatDetailed } from './utils/whatsappCleaner';
import {
  parseWhatsAppExport,
  pickDefaultSlicePreset,
  sliceWhatsAppExport,
} from './utils/chatExportSlicer';
import {
  extractSafeChatTextFromZip,
  tailCapRawChatText,
  validateTextFileSize,
} from './utils/fileGuards';
import { redactSensitiveInfo } from './utils/piiRedactor';
import { captureInitialUtmAttribution } from './utils/attribution';

function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  retries = 2,
) {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        return await factory();
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
        }
      }
    }
    throw lastError;
  });
}

const OutputDashboard = lazyWithRetry(() =>
  import('./components/OutputDashboard').then((m) => ({ default: m.OutputDashboard })),
);
const HistoryDrawer = lazyWithRetry(() =>
  import('./components/HistoryDrawer').then((m) => ({ default: m.HistoryDrawer })),
);
const LegalModal = lazyWithRetry(() =>
  import('./components/LegalModal').then((m) => ({ default: m.LegalModal })),
);

const SESSION_STORAGE_KEY = 'chat2action_session_id';
const TEMP_GEMINI_KEY_SESSION_STORAGE = 'chat2action_temp_gemini_key';
let memoryFallbackSessionId: string | null = null;

function readSessionTempApiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.sessionStorage.getItem(TEMP_GEMINI_KEY_SESSION_STORAGE) || '';
  } catch {
    return '';
  }
}

function writeSessionTempApiKey(val: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = val.trim();
    if (trimmed) {
      window.sessionStorage.setItem(TEMP_GEMINI_KEY_SESSION_STORAGE, trimmed);
    } else {
      window.sessionStorage.removeItem(TEMP_GEMINI_KEY_SESSION_STORAGE);
    }
  } catch {
    // Ignore storage access errors in restricted/private mode
  }
}

function generateSessionUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return 'c2a-ephemeral-session';
}

function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') {
    return generateSessionUuid();
  }
  try {
    const existing = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && existing.trim()) {
      return existing.trim();
    }
    const created = generateSessionUuid();
    window.localStorage.setItem(SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    if (!memoryFallbackSessionId) {
      memoryFallbackSessionId = generateSessionUuid();
    }
    return memoryFallbackSessionId;
  }
}

function getInitialRouteResolution() {
  if (typeof window === 'undefined') {
    return { route: SEO_ROUTES['/'], isUnknown: false, upgradedFromQuery: false, isShareFlow: false };
  }
  const params = new URLSearchParams(window.location.search);
  const isShareFlow =
    params.get('shared') === '1' ||
    Boolean(params.get('title')?.trim() || params.get('text')?.trim() || params.get('url')?.trim());
  if (isShareFlow) {
    return { route: SEO_ROUTES['/'], isUnknown: false, upgradedFromQuery: false, isShareFlow: true };
  }
  return {
    ...resolveSeoRouteFromLocation(window.location.pathname, window.location.search),
    isShareFlow: false,
  };
}

export default function App() {
  useState(() => captureInitialUtmAttribution());
  const [initialResolution] = useState(() => getInitialRouteResolution());

  const [theme, setTheme] = useState<AppTheme>(() => {
    if (typeof window === 'undefined') return 'light';
    try {
      const saved =
        window.localStorage.getItem('chat2action_theme') ||
        window.localStorage.getItem('chat2action-theme');
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return 'light';
  });

  const [activeRoutePath, setActiveRoutePath] = useState<SeoRoutePath>(
    initialResolution.route.path,
  );
  const [mode, setMode] = useState<InputMode>(initialResolution.route.mode);
  const [contextHint, setContextHint] = useState<CommandModeHint>(
    initialResolution.route.contextHint,
  );
  const [dialectPreset, setDialectPreset] = useState<DialectPreset>('auto');
  const [includeNativeScript, setIncludeNativeScript] = useState<boolean>(false);
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>('english');
  const [maskPiiEnabled, setMaskPiiEnabled] = useState<boolean>(true);
  const [chatText, setChatText] = useState<string>(() =>
    initialResolution.route.path === '/whatsapp-khata-split' ? SAMPLE_SPLIT_CHAT_TEXT : '',
  );
  const [selectedAudio, setSelectedAudio] = useState<SelectedAudio | null>(null);
  const [attachedImages, setAttachedImages] = useState<SelectedImage[]>([]);
  const [lastExtractionInput, setLastExtractionInput] = useState<{
    mode: InputMode;
    chatText: string;
    audio: SelectedAudio | null;
    images: SelectedImage[];
  } | null>(null);
  const prevImageUrlsRef = useRef<Set<string>>(new Set());

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorTone, setErrorTone] = useState<'error' | 'warning'>('error');
  const [showApiKeyFallback, setShowApiKeyFallback] = useState<boolean>(false);
  const [tempApiKey, setTempApiKey] = useState<string>(() => readSessionTempApiKey());
  const [result, setResult] = useState<ExtractionResult | null>(() =>
    initialResolution.route.path === '/whatsapp-khata-split'
      ? (JSON.parse(JSON.stringify(SAMPLE_KHATA_EXTRACTION_RESULT)) as ExtractionResult)
      : null,
  );
  const [resultRevision, setResultRevision] = useState<number>(0);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [recentHistory, setRecentHistory] = useState<RecentHistoryEntry[]>(() => loadRecentHistory());
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState<boolean>(false);
  const [legalModalKind, setLegalModalKind] = useState<LegalDocumentKind | null>(() => {
    if (initialResolution.route.path === '/privacy') return 'privacy';
    if (initialResolution.route.path === '/terms') return 'terms';
    return null;
  });
  const [showBackToTop, setShowBackToTop] = useState<boolean>(false);
  const [activeOutputTab, setActiveOutputTab] = useState<OutputTabId>(() =>
    initialResolution.route.path === '/whatsapp-khata-split' ? 'khata' : 'actions',
  );
  const [lastResultHasMedia, setLastResultHasMedia] = useState<boolean>(false);
  const [showGuideOnResults, setShowGuideOnResults] = useState<boolean>(false);
  const [openAddExpenseTrigger, setOpenAddExpenseTrigger] = useState<number>(0);
  const [activeSection, setActiveSection] = useState<NavSectionId>('voice-note');
  const [highlightedSection, setHighlightedSection] = useState<NavSectionId | null>(null);
  const [navToast, setNavToast] = useState<{
    message: string;
    undoLabel?: string;
    onUndo?: () => void;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const shareHandledRef = useRef<boolean>(false);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark', 'rose');
    root.classList.add(theme);
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute(
        'content',
        theme === 'dark' ? '#141413' : '#FAF9F6',
      );
    }
    try {
      window.localStorage.setItem('chat2action_theme', theme);
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 400);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    return () => {
      if (selectedAudio?.url) {
        URL.revokeObjectURL(selectedAudio.url);
      }
    };
  }, [selectedAudio]);

  useEffect(() => {
    const currentUrls = new Set(attachedImages.map((img) => img.url));
    prevImageUrlsRef.current.forEach((oldUrl) => {
      if (!currentUrls.has(oldUrl)) {
        URL.revokeObjectURL(oldUrl);
      }
    });
    prevImageUrlsRef.current = currentUrls;
  }, [attachedImages]);

  useEffect(() => {
    return () => {
      prevImageUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      prevImageUrlsRef.current.clear();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const showNavToast = (
    message: string,
    options?: { undoLabel?: string; onUndo?: () => void; durationMs?: number },
  ) => {
    setNavToast({
      message,
      undoLabel: options?.undoLabel,
      onUndo: options?.onUndo,
    });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    const timeoutMs = options?.durationMs ?? (options?.onUndo ? 6000 : 3500);
    toastTimerRef.current = window.setTimeout(() => {
      setNavToast(null);
      toastTimerRef.current = null;
    }, timeoutMs);
  };

  const triggerSectionHighlight = (sectionId: NavSectionId) => {
    setHighlightedSection(sectionId);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedSection(null);
      highlightTimerRef.current = null;
    }, 1000);
  };

  const handleJumpToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    syncDocumentHeadMetadata(SEO_ROUTES[activeRoutePath]);
  }, [activeRoutePath]);

  useEffect(() => {
    if (
      !initialResolution.isShareFlow &&
      (initialResolution.isUnknown || initialResolution.upgradedFromQuery)
    ) {
      window.history.replaceState(null, '', initialResolution.route.path);
    }
  }, [initialResolution]);

  const navigateToSeoPath = (nextPath: SeoRoutePath, historyMode: 'push' | 'replace' = 'push') => {
    setActiveRoutePath(nextPath);
    if (typeof window !== 'undefined') {
      const currentNormalized = window.location.pathname.replace(/\/+$/, '') || '/';
      if (currentNormalized !== nextPath || window.location.search) {
        if (historyMode === 'push') {
          window.history.pushState(null, '', nextPath);
        } else {
          window.history.replaceState(null, '', nextPath);
        }
      }
    }
  };

  const handleModeChange = (nextMode: InputMode) => {
    setMode(nextMode);
    setLegalModalKind(null);
    const nextPath = routePathForContextAndMode(contextHint, nextMode, activeRoutePath);
    navigateToSeoPath(nextPath, 'push');
  };

  const handleContextHintChange = (nextHint: CommandModeHint) => {
    setContextHint(nextHint);
    setLegalModalKind(null);
    const nextMode = mode === 'audio' && nextHint !== 'auto' ? 'text' : mode;
    if (nextMode !== mode) {
      setMode(nextMode);
    }
    const nextPath = routePathForContextAndMode(nextHint, nextMode, activeRoutePath);
    navigateToSeoPath(nextPath, 'push');
  };

  const openLegalModal = (kind: LegalDocumentKind) => {
    setLegalModalKind(kind);
    navigateToSeoPath(kind === 'privacy' ? '/privacy' : '/terms', 'push');
  };

  const closeLegalModal = () => {
    setLegalModalKind(null);
    if (activeRoutePath === '/privacy' || activeRoutePath === '/terms') {
      navigateToSeoPath('/', 'push');
    }
  };

  const handleSelectRoute = (
    targetPath: SeoRoutePath,
    scrollTarget: 'workspace' | 'modes' = 'workspace',
  ) => {
    const config = SEO_ROUTES[targetPath];
    setLegalModalKind(
      targetPath === '/privacy' ? 'privacy' : targetPath === '/terms' ? 'terms' : null,
    );
    setErrorMessage(null);
    setMode(config.mode);
    setContextHint(config.contextHint);
    navigateToSeoPath(targetPath, 'push');

    if (targetPath === '/whatsapp-khata-split') {
      if (selectedAudio?.url) {
        URL.revokeObjectURL(selectedAudio.url);
      }
      setSelectedAudio(null);
      setAttachedImages([]);
      setChatText(SAMPLE_SPLIT_CHAT_TEXT);
      setActiveHistoryId(null);
      setResult(JSON.parse(JSON.stringify(SAMPLE_KHATA_EXTRACTION_RESULT)) as ExtractionResult);
      setResultRevision((prev) => prev + 1);
      setActiveOutputTab('khata');
    }

    setActiveSection('voice-note');
    showNavToast(config.toastMessage);

    window.requestAnimationFrame(() => {
      if (scrollTarget === 'modes') {
        const modeEl = document.getElementById('mode-pill-selector');
        if (modeEl) {
          modeEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          handleJumpToSection('voice-note');
        }
      } else {
        handleJumpToSection('voice-note');
      }
      triggerSectionHighlight('voice-note');

      if (config.mode === 'audio') {
        const uploadBtn = document.getElementById('upload-voice-note-btn') as HTMLButtonElement | null;
        uploadBtn?.focus({ preventScroll: true });
      } else {
        const textarea = document.getElementById('chat-input-textarea') as HTMLTextAreaElement | null;
        textarea?.focus({ preventScroll: true });
      }
    });
  };

  useEffect(() => {
    const onPopState = () => {
      const resolved = resolveSeoRouteFromLocation(window.location.pathname, window.location.search);
      if (resolved.isUnknown || resolved.upgradedFromQuery) {
        window.history.replaceState(null, '', resolved.route.path);
      }
      setActiveRoutePath(resolved.route.path);
      setMode(resolved.route.mode);
      setContextHint(resolved.route.contextHint);
      setLegalModalKind(
        resolved.route.path === '/privacy'
          ? 'privacy'
          : resolved.route.path === '/terms'
            ? 'terms'
            : null,
      );
      if (resolved.route.path === '/whatsapp-khata-split') {
        setChatText(SAMPLE_SPLIT_CHAT_TEXT);
        setResult(JSON.parse(JSON.stringify(SAMPLE_KHATA_EXTRACTION_RESULT)) as ExtractionResult);
        setResultRevision((prev) => prev + 1);
        setActiveOutputTab('khata');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleTryFeature = () => {
    setActiveSection('voice-note');
    handleJumpToSection('voice-note');
    triggerSectionHighlight('voice-note');
    window.requestAnimationFrame(() => {
      const textarea = document.getElementById('chat-input-textarea') as HTMLTextAreaElement | null;
      textarea?.focus({ preventScroll: true });
    });
  };

  const handleLogoClick = () => {
    setActiveSection('voice-note');
    navigateToSeoPath('/', 'push');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetWorkspace = () => {
    if (selectedAudio?.url) {
      URL.revokeObjectURL(selectedAudio.url);
    }
    setIsResetConfirmOpen(false);
    setResult(null);
    setLastResultHasMedia(false);
    setShowGuideOnResults(false);
    setActiveHistoryId(null);
    setLastExtractionInput(null);
    setResultRevision((prev) => prev + 1);
    setChatText('');
    setSelectedAudio(null);
    setAttachedImages([]);
    setErrorMessage(null);
    setMode('text');
    setContextHint('auto');
    navigateToSeoPath('/', 'push');
    setActiveSection('voice-note');
    setHighlightedSection(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.requestAnimationFrame(() => {
      const textarea = document.getElementById('chat-input-textarea') as HTMLTextAreaElement | null;
      textarea?.focus({ preventScroll: true });
    });
  };

  const handleRequestReset = () => {
    if (result !== null) {
      setIsResetConfirmOpen(true);
      return;
    }
    handleResetWorkspace();
  };

  const handleSelectHistoryEntry = (entry: RecentHistoryEntry) => {
    setErrorMessage(null);
    setContextHint(historyModeToCommandHint(entry.mode));

    if (selectedAudio?.url) {
      URL.revokeObjectURL(selectedAudio.url);
    }
    setSelectedAudio(null);

    setAttachedImages([]);

    setOutputLanguage(entry.extractedData.output_language ?? 'english');
    if (entry.sourceType === 'text') {
      setMode('text');
      setChatText(entry.originalInputText);
      setLastExtractionInput({
        mode: 'text',
        chatText: entry.originalInputText,
        audio: null,
        images: [],
      });
    } else {
      setMode('text');
      setChatText('');
      setLastExtractionInput(null);
    }

    setLastResultHasMedia(entry.sourceType === 'voice' || entry.sourceType === 'image');
    setShowGuideOnResults(false);
    setResult({ ...entry.extractedData });
    setActiveHistoryId(entry.id);
    setResultRevision((prev) => prev + 1);
    setActiveOutputTab('actions');
    setIsHistoryOpen(false);
    setActiveSection('action-board');
    showNavToast('Loaded from local history');

    window.requestAnimationFrame(() => {
      const el = document.getElementById('results-bento');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleClearHistory = () => {
    const cleared = clearRecentHistory();
    setRecentHistory(cleared);
    setActiveHistoryId(null);
  };

  const handleDeleteAllLocalData = async () => {
    await clearAllLocalAppData();
    if (selectedAudio?.url) {
      URL.revokeObjectURL(selectedAudio.url);
    }
    setRecentHistory([]);
    setActiveHistoryId(null);
    setTempApiKey('');
    setResult(null);
    setLastExtractionInput(null);
    setResultRevision((prev) => prev + 1);
    setChatText('');
    setSelectedAudio(null);
    setAttachedImages([]);
    setErrorMessage(null);
    setTheme('light');
    showNavToast('All local browser data deleted.');
  };

  const handleLoadSampleSplit = () => {
    if (selectedAudio?.url) {
      URL.revokeObjectURL(selectedAudio.url);
    }
    setSelectedAudio(null);
    setAttachedImages([]);
    setErrorMessage(null);
    setMode('text');
    setContextHint('khata');
    navigateToSeoPath('/whatsapp-khata-split', 'push');
    setChatText(SAMPLE_SPLIT_CHAT_TEXT);
    setActiveHistoryId(null);

    const clonedSample = JSON.parse(
      JSON.stringify(SAMPLE_KHATA_EXTRACTION_RESULT),
    ) as ExtractionResult;
    setLastResultHasMedia(false);
    setShowGuideOnResults(false);
    setResult(clonedSample);
    setResultRevision((prev) => prev + 1);
    setActiveOutputTab('khata');
    setActiveSection('khata-upi');
    showNavToast('Sample split loaded — tap Pay via UPI App or Show QR to test!');

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const khataEl = document.getElementById('khata-upi') || document.getElementById('results-bento');
        khataEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        triggerSectionHighlight('khata-upi');
      });
    });
  };

  const handleLoadTripSample = () => {
    if (selectedAudio?.url) {
      URL.revokeObjectURL(selectedAudio.url);
    }
    setSelectedAudio(null);
    setAttachedImages([]);
    setErrorMessage(null);
    setMode('text');
    setContextHint('trip');
    navigateToSeoPath('/whatsapp-trip-planner', 'push');
    setChatText(GOA_MANALI_TRIP_SAMPLE_CHAT);
    setResult(null);
    setActiveHistoryId(null);
    setActiveSection('voice-note');
    showNavToast('Goa/Manali trip chat sample loaded — tap Extract Tasks & Draft Reply!');

    window.requestAnimationFrame(() => {
      handleJumpToSection('voice-note');
      triggerSectionHighlight('voice-note');
      const textarea = document.getElementById('chat-input-textarea') as HTMLTextAreaElement | null;
      textarea?.focus({ preventScroll: true });
    });
  };

  const handleLoadBeforeAfterExample = (sampleText: string) => {
    if (selectedAudio?.url) {
      URL.revokeObjectURL(selectedAudio.url);
    }
    setSelectedAudio(null);
    setAttachedImages([]);
    setErrorMessage(null);
    setMode('text');
    setContextHint('trip');
    setChatText(sampleText);
    setActiveSection('voice-note');
    showNavToast('Example loaded — tap Extract Tasks & Draft Reply to run live!');

    window.requestAnimationFrame(() => {
      handleJumpToSection('voice-note');
      triggerSectionHighlight('voice-note');
      const textarea = document.getElementById('chat-input-textarea') as HTMLTextAreaElement | null;
      textarea?.focus({ preventScroll: true });
    });
  };

  const handleQuickJump = (sectionId: NavSectionId) => {
    const SECTION_LABELS: Record<NavSectionId, string> = {
      'voice-note': 'Upload Voice Note',
      'action-board': 'Action Items & Deadlines',
      'khata-upi': 'Khata & ₹ Splits',
      'reply-drafts': 'Ready-to-Send Replies',
    };

    if (sectionId === 'voice-note') {
      handleModeChange('audio');
      setErrorMessage(null);
      setActiveSection('voice-note');
      handleJumpToSection('voice-note');
      triggerSectionHighlight('voice-note');
      window.requestAnimationFrame(() => {
        const uploadBtn = document.getElementById('upload-voice-note-btn') as HTMLButtonElement | null;
        uploadBtn?.focus({ preventScroll: true });
      });
      return;
    }

    if (!result) {
      if (sectionId === 'khata-upi') {
        showNavToast('Extract a chat or load a sample split to view Khata & UPI', {
          undoLabel: 'Test Sample Split',
          onUndo: handleLoadSampleSplit,
        });
      } else {
        showNavToast(`Extract a chat or voice note first to view ${SECTION_LABELS[sectionId]}`);
      }
      setActiveSection('voice-note');
      handleJumpToSection('voice-note');
      triggerSectionHighlight('voice-note');
      return;
    }

    if (sectionId === 'khata-upi') {
      const khataLedger = computeKhataSplitLedger(result.payments_and_khata);
      const hasExpenses =
        khataLedger.totalGroupSpendInr > 0 ||
        khataLedger.hasExpenses ||
        khataLedger.hasSettlements;
      if (!hasExpenses) {
        setActiveOutputTab('actions');
        setActiveSection('action-board');
        setOpenAddExpenseTrigger((prev) => prev + 1);
        showNavToast('No expenses detected — add one with + Add Expense');
        window.requestAnimationFrame(() => {
          const targetEl = document.getElementById('results-bento');
          targetEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        return;
      }
    }

    const tabBySection: Record<Exclude<NavSectionId, 'voice-note'>, OutputTabId> = {
      'action-board': 'actions',
      'khata-upi': 'khata',
      'reply-drafts': 'replies',
    };
    setActiveOutputTab(tabBySection[sectionId]);
    setActiveSection(sectionId);
    window.history.replaceState(null, '', `#${sectionId}`);
    triggerSectionHighlight(sectionId);

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const targetEl = document.getElementById(sectionId) || document.getElementById('results-bento');
        targetEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  };

  const syncResultWithHistory = (updater: (prev: ExtractionResult) => ExtractionResult) => {
    setResult((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      if (activeHistoryId) {
        const updated = updateHistoryEntry(activeHistoryId, next);
        setRecentHistory(updated);
      }
      return next;
    });
  };

  const reconcileKhata = (
    prevKhata: PaymentsAndKhata | undefined,
    action: 'add' | 'edit' | 'delete',
    oldTask?: ExtractedTask,
    newTask?: ExtractedTask,
  ): PaymentsAndKhata => {
    const base: PaymentsAndKhata = prevKhata ?? {
      has_payment_info: false,
      settlement_summary: '',
      transactions: [],
    };
    let nextTransactions: PaymentTransaction[] = [...base.transactions];

    if (action === 'add' && newTask) {
      const newAmt = typeof newTask.amount_inr === 'number' && newTask.amount_inr > 0 ? newTask.amount_inr : 0;
      if (newAmt > 0) {
        nextTransactions.push({
          id: `tx-task-${newTask.id}`,
          payer: newTask.assignee || 'Self',
          payee: 'Task Expense',
          amount: newAmt,
          type: 'direct_bill',
          upi_id: null,
          note: newTask.task_description,
          settled: false,
        });
      }
    } else if (action === 'edit' && oldTask && newTask) {
      const linkedId = `tx-task-${oldTask.id}`;
      const oldAmt = typeof oldTask.amount_inr === 'number' && oldTask.amount_inr > 0 ? oldTask.amount_inr : 0;
      const newAmt = typeof newTask.amount_inr === 'number' && newTask.amount_inr > 0 ? newTask.amount_inr : 0;
      const linkedIdx = nextTransactions.findIndex((tx) => tx.id === linkedId);

      if (linkedIdx !== -1) {
        if (newAmt > 0) {
          nextTransactions[linkedIdx] = {
            ...nextTransactions[linkedIdx],
            payer: newTask.assignee || 'Self',
            amount: newAmt,
            note: newTask.task_description,
          };
        } else {
          nextTransactions = nextTransactions.filter((tx) => tx.id !== linkedId);
        }
      } else if (oldAmt !== newAmt) {
        const matchIdx =
          oldAmt > 0
            ? nextTransactions.findIndex(
                (tx) =>
                  tx.amount === oldAmt &&
                  (tx.payer.toLowerCase() === (oldTask.assignee || '').toLowerCase() ||
                    tx.payee.toLowerCase() === (oldTask.assignee || '').toLowerCase() ||
                    tx.note.toLowerCase().includes(oldTask.task_description.slice(0, 12).toLowerCase())),
              )
            : -1;
        const fallbackIdx =
          matchIdx !== -1
            ? matchIdx
            : oldAmt > 0
              ? nextTransactions.findIndex((tx) => tx.amount === oldAmt)
              : -1;

        if (fallbackIdx !== -1) {
          if (newAmt > 0) {
            nextTransactions[fallbackIdx] = {
              ...nextTransactions[fallbackIdx],
              amount: newAmt,
            };
          } else {
            nextTransactions = nextTransactions.filter((_, idx) => idx !== fallbackIdx);
          }
        } else if (newAmt > 0) {
          nextTransactions.push({
            id: linkedId,
            payer: newTask.assignee || 'Self',
            payee: 'Task Expense',
            amount: newAmt,
            type: 'direct_bill',
            upi_id: null,
            note: newTask.task_description,
            settled: false,
          });
        }
      }
    } else if (action === 'delete' && oldTask) {
      const linkedId = `tx-task-${oldTask.id}`;
      const hasLinked = nextTransactions.some((tx) => tx.id === linkedId);
      if (hasLinked) {
        nextTransactions = nextTransactions.filter((tx) => tx.id !== linkedId);
      } else if (typeof oldTask.amount_inr === 'number' && oldTask.amount_inr > 0) {
        const matchIdx = nextTransactions.findIndex(
          (tx) =>
            tx.amount === oldTask.amount_inr &&
            (tx.payer.toLowerCase() === (oldTask.assignee || '').toLowerCase() ||
              tx.payee.toLowerCase() === (oldTask.assignee || '').toLowerCase() ||
              nextTransactions.length === 1),
        );
        if (matchIdx !== -1) {
          nextTransactions = nextTransactions.filter((_, idx) => idx !== matchIdx);
        }
      }
    }

    return {
      ...base,
      has_payment_info: nextTransactions.length > 0,
      transactions: nextTransactions,
    };
  };

  const handleToggleTask = (taskId: string) => {
    syncResultWithHistory((prev) => ({
      ...prev,
      tasks: prev.tasks.map((task) =>
        task.id === taskId ? { ...task, completed: !task.completed } : task,
      ),
    }));
  };

  const handleEditTask = (updatedTask: ExtractedTask) => {
    syncResultWithHistory((prev) => {
      const oldTask = prev.tasks.find((t) => t.id === updatedTask.id);
      const parsedDeadline = parseIndianDateString(updatedTask.deadline_standardized);
      const enrichedTask: ExtractedTask = {
        ...updatedTask,
        deadline_iso: parsedDeadline?.isoString ?? updatedTask.deadline_iso,
        deadline_relative_label: updatedTask.deadline_standardized,
      };
      return {
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === updatedTask.id ? enrichedTask : t)),
        payments_and_khata: reconcileKhata(prev.payments_and_khata, 'edit', oldTask, enrichedTask),
      };
    });
  };

  const handleAddTask = (draft: NewTaskDraft) => {
    const parsedDeadline = parseIndianDateString(draft.deadline_standardized);
    const createdTask: ExtractedTask = {
      id: `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      task_description: draft.task_description,
      assignee: draft.assignee || 'Self',
      amount_inr: draft.amount_inr,
      deadline_raw: '',
      deadline_standardized: draft.deadline_standardized || 'Not specified',
      deadline_relative_label: draft.deadline_standardized || 'Not specified',
      deadline_iso: parsedDeadline?.isoString,
      priority: draft.priority,
      dependencies: 'None',
      completed: false,
    };

    syncResultWithHistory((prev) => ({
      ...prev,
      tasks: [...prev.tasks, createdTask],
      payments_and_khata: reconcileKhata(prev.payments_and_khata, 'add', undefined, createdTask),
    }));
  };

  const handleDeleteTask = (taskId: string) => {
    syncResultWithHistory((prev) => {
      const oldTask = prev.tasks.find((t) => t.id === taskId);
      return {
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
        payments_and_khata: reconcileKhata(prev.payments_and_khata, 'delete', oldTask),
      };
    });
  };

  const handleToggleTransactionSettled = (txId: string) => {
    syncResultWithHistory((prev) => ({
      ...prev,
      payments_and_khata: {
        ...prev.payments_and_khata,
        transactions: prev.payments_and_khata.transactions.map((tx) =>
          tx.id === txId ? { ...tx, settled: !tx.settled } : tx,
        ),
      },
    }));
  };

  const handleUpdateKhata = (nextKhata: PaymentsAndKhata) => {
    syncResultWithHistory((prev) => ({
      ...prev,
      payments_and_khata: nextKhata,
    }));
  };

  const runExtraction = async (overrides?: {
    mode?: InputMode;
    chatText?: string;
    audio?: SelectedAudio | null;
    images?: SelectedImage[];
    outputLanguage?: OutputLanguage;
    overrideApiKey?: string;
  }) => {
    if (isLoading) return;

    const effectiveMode = overrides?.mode ?? mode;
    const effectiveChatText = overrides?.chatText ?? chatText;
    const effectiveAudio =
      overrides && 'audio' in overrides ? (overrides.audio ?? null) : selectedAudio;
    const effectiveImages =
      overrides && 'images' in overrides ? (overrides.images ?? []) : attachedImages;
    const effectiveOutputLanguage = overrides?.outputLanguage ?? outputLanguage;

    setErrorMessage(null);
    setErrorTone('error');

    if (effectiveMode === 'text' && !effectiveChatText.trim()) {
      setErrorMessage('Please paste a WhatsApp chat message, press Ctrl+V with a screenshot, or upload a file before extracting.');
      return;
    }

    if (effectiveMode === 'text' && effectiveChatText.length > 12000) {
      setErrorMessage('Chat message exceeds the 12,000-character limit. Please shorten it and try again.');
      return;
    }

    if (effectiveMode === 'audio' && !effectiveAudio) {
      setErrorMessage('Please select or drop a WhatsApp voice note (.opus, .m4a, .mp3) before extracting.');
      return;
    }

    if (effectiveMode === 'image' && effectiveImages.length === 0) {
      setErrorMessage('Please paste (Ctrl+V) or upload 1 to 5 screenshots before extracting.');
      return;
    }

    if (effectiveMode === 'image') {
      const combinedBytes = effectiveImages.reduce((sum, img) => sum + img.size, 0);
      if (combinedBytes > MAX_COMBINED_IMAGES_BYTES) {
        setErrorMessage('Combined screenshots exceed the 18 MB limit. Please remove a screenshot and try again.');
        return;
      }
    }

    setIsLoading(true);
    window.requestAnimationFrame(() => {
      const el = document.getElementById('results-bento');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    try {
      const now = new Date();
      const clientDateIso = now.toISOString();
      const istReferenceTimestamp = formatIstReferenceTimestamp(now);

      let payload: Record<string, unknown>;
      const textToSend =
        maskPiiEnabled && effectiveChatText
          ? redactSensitiveInfo(effectiveChatText).maskedText
          : effectiveChatText;

      if (effectiveMode === 'text') {
        payload = {
          mode: 'text',
          text: textToSend,
          contextHint,
          dialectPreset,
          includeNativeScript,
          outputLanguage: effectiveOutputLanguage,
          clientDateIso,
          istReferenceTimestamp,
        };
      } else if (effectiveMode === 'image' && effectiveImages.length > 0) {
        const encodedImages = await Promise.all(
          effectiveImages.slice(0, MAX_ATTACHED_IMAGES).map(async (img) => ({
            imageBase64: await blobToBase64(img.blob),
            mimeType: img.mimeType,
          })),
        );
        payload = {
          mode: 'image',
          images: encodedImages,
          ...(textToSend.trim() ? { text: textToSend.trim() } : {}),
          contextHint,
          dialectPreset,
          includeNativeScript,
          outputLanguage: effectiveOutputLanguage,
          clientDateIso,
          istReferenceTimestamp,
        };
      } else if (effectiveAudio) {
        const audioBase64 = await blobToBase64(effectiveAudio.blob);
        payload = {
          mode: 'audio',
          audioBase64,
          mimeType: effectiveAudio.mimeType,
          contextHint,
          dialectPreset,
          includeNativeScript,
          outputLanguage: effectiveOutputLanguage,
          clientDateIso,
          istReferenceTimestamp,
        };
      } else {
        setErrorMessage('No input available.');
        return;
      }

      const sessionId = getOrCreateSessionId();
      const effectiveTempKey = (overrides?.overrideApiKey ?? tempApiKey ?? readSessionTempApiKey()).trim();
      const requestHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-session-id': sessionId,
      };
      if (import.meta.env.DEV && effectiveTempKey) {
        requestHeaders['x-gemini-api-key'] = effectiveTempKey;
      }

      let response: Response;
      try {
        response = await fetch('/api/extract', {
          method: 'POST',
          headers: requestHeaders,
          body: JSON.stringify(payload),
        });
      } catch {
        setErrorTone('error');
        setErrorMessage('Network error — unable to reach the server. Check your connection and try again.');
        return;
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      const rawResponseText = await response.text();

      if (contentType.includes('text/html') || /^\s*(<!doctype|<html)/i.test(rawResponseText)) {
        setErrorTone('error');
        setErrorMessage('Backend endpoint /api/extract not found (received HTML instead of JSON).');
        return;
      }

      let data: Partial<ExtractionResult> & {
        error?: string;
        message?: string;
      } = {};
      if (rawResponseText.trim()) {
        try {
          data = JSON.parse(rawResponseText) as Partial<ExtractionResult> & {
            error?: string;
            message?: string;
          };
        } catch {
          setErrorTone('error');
          setErrorMessage(
            !response.ok
              ? `Request failed (HTTP ${response.status}): ${rawResponseText.trim().slice(0, 180)}`
              : 'Received malformed JSON from /api/extract. Please try again.',
          );
          return;
        }
      }

      if (!response.ok) {
        if (import.meta.env.DEV && data.error === 'MISSING_API_KEY') {
          setShowApiKeyFallback(true);
        }
        setErrorTone('error');
        const apiError = data.message || data.error;
        setErrorMessage(apiError || `Request failed with HTTP ${response.status}.`);
        return;
      }

      if (!data.summary || !Array.isArray(data.tasks) || !data.draft_replies) {
        setErrorTone('error');
        setErrorMessage('Received an incomplete response from /api/extract. Please try extracting again.');
        return;
      }

      setShowApiKeyFallback(false);

      const rawSummary = data.summary as unknown;
      const resolvedDetectedLang = data.detected_language || 'Hinglish';
      const normalizedSummary =
        rawSummary && typeof rawSummary === 'object' && 'english' in rawSummary
          ? {
              english:
                String((rawSummary as { english?: unknown }).english ?? '').trim() ||
                'No summary generated.',
              original_language:
                typeof (rawSummary as { original_language?: unknown }).original_language === 'string' &&
                String((rawSummary as { original_language?: unknown }).original_language).trim() &&
                String((rawSummary as { original_language?: unknown }).original_language).trim().toLowerCase() !== 'null'
                  ? String((rawSummary as { original_language?: unknown }).original_language).trim()
                  : null,
              detected_language:
                typeof (rawSummary as { detected_language?: unknown }).detected_language === 'string' &&
                String((rawSummary as { detected_language?: unknown }).detected_language).trim()
                  ? String((rawSummary as { detected_language?: unknown }).detected_language).trim()
                  : resolvedDetectedLang,
            }
          : {
              english: typeof rawSummary === 'string' ? rawSummary.trim() : 'No summary generated.',
              original_language: null,
              detected_language: resolvedDetectedLang,
            };

      const rawKhataData: PaymentsAndKhata = data.payments_and_khata ?? {
        has_payment_info: false,
        settlement_summary: '',
        participants_all: [],
        transactions: [],
        expenses: [],
        upi_contacts: [],
      };
      const textToScanForUpi = [effectiveChatText, data.transcript || ''].filter(Boolean).join('\n');
      const verifiedUpiIds = collectVerifiedUpiIdsFromText(textToScanForUpi);
      const fallbackUpiMap = extractUpiHandlesFromText(textToScanForUpi);
      const existingContacts = Array.isArray(rawKhataData.upi_contacts)
        ? [...rawKhataData.upi_contacts]
        : [];
      for (const [lowerName, handle] of Object.entries(fallbackUpiMap)) {
        const alreadyListed = existingContacts.some(
          (c) =>
            c.upi_id?.toLowerCase() === handle.toLowerCase() ||
            c.name.toLowerCase() === lowerName,
        );
        if (!alreadyListed) {
          const prettyName = lowerName
            .split(' ')
            .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
            .join(' ');
          existingContacts.push({ name: prettyName, upi_id: handle, phone: null });
        }
      }

      const extractedPayload: ExtractionResult = {
        detected_category: data.detected_category || 'General Chat',
        detected_language: resolvedDetectedLang,
        output_language:
          (data.output_language as OutputLanguage | undefined) ?? effectiveOutputLanguage,
        language_confidence_signals: Array.isArray(data.language_confidence_signals)
          ? data.language_confidence_signals
          : [],
        summary: normalizedSummary,
        transcript: data.transcript || '',
        tasks: data.tasks,
        key_dates_events: Array.isArray(data.key_dates_events) ? data.key_dates_events : [],
        unresolved_decisions: Array.isArray(data.unresolved_decisions)
          ? data.unresolved_decisions
          : [],
        ...(data.group_vibe_stats ? { group_vibe_stats: data.group_vibe_stats } : {}),
        draft_replies: data.draft_replies,
        payments_and_khata: {
          ...rawKhataData,
          upi_contacts: existingContacts,
          verified_upi_ids: verifiedUpiIds,
        },
        document_highlights: data.document_highlights,
        dukan_data: data.dukan_data,
        society_data: data.society_data,
        office_data: data.office_data,
        student_data: data.student_data,
      };

      setLastExtractionInput({
        mode: effectiveMode,
        chatText: effectiveChatText,
        audio: effectiveAudio,
        images: effectiveImages,
      });
      setLastResultHasMedia(effectiveMode === 'audio' || effectiveMode === 'image');
      setShowGuideOnResults(false);
      setResult(extractedPayload);
      setResultRevision((prev) => prev + 1);
      setActiveOutputTab(
        contextHint === 'khata' &&
          extractedPayload.payments_and_khata?.has_payment_info &&
          extractedPayload.tasks.length === 0
          ? 'khata'
          : 'actions',
      );

      const imageLabel =
        effectiveImages.length > 1
          ? `${effectiveImages.length} Screenshots (${effectiveImages[0]?.name || 'Screenshot'})`
          : effectiveImages[0]?.name;

      const updatedHistory = appendHistoryEntry({
        mode: commandHintToHistoryMode(contextHint),
        sourceType:
          effectiveMode === 'image'
            ? 'image'
            : effectiveMode === 'audio'
              ? 'voice'
              : 'text',
        chatText: effectiveChatText,
        audioFileName:
          effectiveMode === 'image' ? imageLabel : effectiveAudio?.name,
        extractedData: extractedPayload,
      });
      setRecentHistory(updatedHistory);
      setActiveHistoryId(updatedHistory[0]?.id ?? null);

      window.requestAnimationFrame(() => {
        const el = document.getElementById('results-bento');
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (err) {
      setErrorTone('error');
      const msg =
        err instanceof Error
          ? err.message
          : 'Something went wrong while extracting actions. Please try again.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReextractInLanguage = (targetLang: OutputLanguage) => {
    setOutputLanguage(targetLang);
    if (lastExtractionInput) {
      void runExtraction({
        mode: lastExtractionInput.mode,
        chatText: lastExtractionInput.chatText,
        audio: lastExtractionInput.audio,
        images: lastExtractionInput.images,
        outputLanguage: targetLang,
      });
      return;
    }
    if (chatText.trim() || selectedAudio || attachedImages.length > 0) {
      void runExtraction({ outputLanguage: targetLang });
    }
  };

  useEffect(() => {
    if (shareHandledRef.current || typeof window === 'undefined') return;

    const params = new URLSearchParams(window.location.search);
    const hasSharedFlag = params.get('shared') === '1';
    const paramTitle = params.get('title')?.trim() || '';
    const paramText = params.get('text')?.trim() || '';
    const paramUrl = params.get('url')?.trim() || '';
    const hasQueryShare = Boolean(paramTitle || paramText || paramUrl);

    if (!hasSharedFlag && !hasQueryShare) return;

    shareHandledRef.current = true;
    window.history.replaceState({}, '', '/');

    const consumeSharePayload = async () => {
      let metaParts: string[] = [];

      if ('caches' in window) {
        try {
          const cache = await window.caches.open('chat2action-share-target-v1');
          const countRes = await cache.match('/shared-files-count');
          const sharedFilesCount = countRes
            ? Math.min(MAX_ATTACHED_IMAGES, Math.max(0, Number(await countRes.text()) || 0))
            : 0;

          const sharedFiles: File[] = [];
          if (sharedFilesCount > 0) {
            for (let i = 0; i < sharedFilesCount; i++) {
              const fileRes = await cache.match(`/shared-file-${i}`);
              if (fileRes) {
                const blob = await fileRes.blob();
                const rawHeaderName =
                  fileRes.headers.get('X-File-Name') || `shared_file_${i + 1}`;
                let decodedName = rawHeaderName;
                try {
                  decodedName = decodeURIComponent(rawHeaderName);
                } catch {
                  decodedName = rawHeaderName;
                }
                const fileType =
                  fileRes.headers.get('Content-Type') || blob.type || 'application/octet-stream';
                sharedFiles.push(new File([blob], decodedName, { type: fileType }));
              }
              await cache.delete(`/shared-file-${i}`);
            }
            await cache.delete('/shared-files-count');
            await cache.delete('/shared-audio');
          } else {
            const audioRes = await cache.match('/shared-audio');
            if (audioRes) {
              const blob = await audioRes.blob();
              const rawHeaderName =
                audioRes.headers.get('X-File-Name') || 'whatsapp_voice_note.opus';
              let decodedName = rawHeaderName;
              try {
                decodedName = decodeURIComponent(rawHeaderName);
              } catch {
                decodedName = rawHeaderName;
              }
              const fileType = audioRes.headers.get('Content-Type') || blob.type || 'audio/ogg';
              sharedFiles.push(new File([blob], decodedName, { type: fileType }));
              await cache.delete('/shared-audio');
            }
          }

          if (sharedFiles.length > 0) {
            await cache.delete('/shared-meta');

            const sharedImageFiles = sharedFiles.filter(
              (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(f.name),
            );

            if (sharedImageFiles.length > 0) {
              const preparedImages: SelectedImage[] = [];
              let lastImgError: string | null = null;
              for (const imgFile of sharedImageFiles.slice(0, MAX_ATTACHED_IMAGES)) {
                const preparedImg = await prepareImageUpload(imgFile);
                if (preparedImg.error || !preparedImg.image) {
                  lastImgError = preparedImg.error || null;
                  continue;
                }
                preparedImages.push({
                  id: `shared-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
                  blob: preparedImg.image.blob,
                  name: preparedImg.image.name,
                  mimeType: preparedImg.image.mimeType,
                  size: preparedImg.image.size,
                  url: URL.createObjectURL(preparedImg.image.blob),
                  width: preparedImg.image.width,
                  height: preparedImg.image.height,
                  wasCompressed: preparedImg.image.wasCompressed,
                  formatLabel: preparedImg.image.formatLabel,
                  source: 'upload',
                });
              }

              if (preparedImages.length === 0) {
                const msg =
                  lastImgError ||
                  'Unable to process shared screenshot(s). Please upload PNG, JPG, or WebP images.';
                setErrorTone('error');
                setErrorMessage(msg);
                showNavToast(msg);
                return;
              }

              setMode('image');
              setAttachedImages(preparedImages);
              setErrorMessage(null);
              showNavToast(
                preparedImages.length > 1
                  ? `${preparedImages.length} shared screenshots imported!`
                  : 'Shared screenshot imported!',
              );
              void runExtraction({ mode: 'image', images: preparedImages });
              return;
            }

            const firstFile = sharedFiles[0];
            const lowerSharedName = firstFile.name.toLowerCase();
            const lowerSharedType = (firstFile.type || '').toLowerCase();

            if (lowerSharedName.endsWith('.zip') || lowerSharedType.includes('zip')) {
              try {
                const zipExtract = await extractSafeChatTextFromZip(firstFile, async (zipFile) => {
                  const { default: JSZip } = await import('jszip');
                  return JSZip.loadAsync(zipFile);
                });

                if (!zipExtract.ok || !zipExtract.rawText) {
                  const msg = zipExtract.error || 'No chat .txt file found inside this shared zip archive.';
                  setErrorTone('error');
                  setErrorMessage(msg);
                  showNavToast(msg);
                  return;
                }

                const capped = tailCapRawChatText(zipExtract.rawText);
                const parsedZipChat = parseWhatsAppExport(capped.text, {
                  fileName: zipExtract.extractedFileName || firstFile.name,
                  source: 'zip',
                });
                const finalText =
                  parsedZipChat.totalMessages > 0
                    ? sliceWhatsAppExport(
                        parsedZipChat,
                        pickDefaultSlicePreset(parsedZipChat),
                      ).slicedText
                    : '';
                if (!finalText.trim()) {
                  const msg = 'No readable WhatsApp messages found in this shared zip archive.';
                  setErrorTone('error');
                  setErrorMessage(msg);
                  showNavToast(msg);
                  return;
                }

                setMode('text');
                setChatText(finalText);
                setErrorMessage(null);
                showNavToast('Shared WhatsApp archive extracted!');
                void runExtraction({ mode: 'text', chatText: finalText });
                return;
              } catch {
                const msg = 'Unable to open this shared ZIP archive.';
                setErrorTone('error');
                setErrorMessage(msg);
                showNavToast(msg);
                return;
              }
            }

            if (lowerSharedName.endsWith('.txt') || lowerSharedType === 'text/plain') {
              try {
                const textSizeCheck = validateTextFileSize(firstFile);
                if (!textSizeCheck.ok) {
                  const msg = textSizeCheck.error || 'Shared text file exceeds size limit.';
                  setErrorTone('error');
                  setErrorMessage(msg);
                  showNavToast(msg);
                  return;
                }
                const rawText = await firstFile.text();
                const capped = tailCapRawChatText(rawText);
                const parsedTxtChat = parseWhatsAppExport(capped.text, {
                  fileName: firstFile.name,
                  source: 'txt',
                });
                const finalText =
                  parsedTxtChat.totalMessages > 0
                    ? sliceWhatsAppExport(
                        parsedTxtChat,
                        pickDefaultSlicePreset(parsedTxtChat),
                      ).slicedText
                    : '';
                if (!finalText.trim()) {
                  const msg = 'No readable messages found in this shared text file.';
                  setErrorTone('error');
                  setErrorMessage(msg);
                  showNavToast(msg);
                  return;
                }

                setMode('text');
                setChatText(finalText);
                setErrorMessage(null);
                showNavToast('Shared WhatsApp chat imported!');
                void runExtraction({ mode: 'text', chatText: finalText });
                return;
              } catch {
                const msg = 'Unable to read this shared text file.';
                setErrorTone('error');
                setErrorMessage(msg);
                showNavToast(msg);
                return;
              }
            }

            const prepared = await prepareAudioUpload(firstFile);
            if (prepared.error || !prepared.audio) {
              const msg =
                prepared.error ||
                'Unable to process this shared audio file. Please convert it to .mp3, .m4a, or .wav and upload again.';
              setErrorTone(prepared.tone ?? 'error');
              setErrorMessage(msg);
              showNavToast(msg);
              return;
            }

            const audioObj: SelectedAudio = {
              blob: prepared.audio.blob,
              name: prepared.audio.name,
              mimeType: prepared.audio.mimeType,
              size: prepared.audio.size,
              url: URL.createObjectURL(prepared.audio.blob),
              formatLabel: prepared.audio.formatLabel,
              source: 'upload',
            };

            setMode('audio');
            setSelectedAudio(audioObj);
            setErrorMessage(null);
            showNavToast(
              prepared.audio.wasConvertedFrom
                ? `Imported & converted ${prepared.audio.wasConvertedFrom.toUpperCase()} to WAV!`
                : 'WhatsApp voice note imported!',
            );
            void runExtraction({ mode: 'audio', audio: audioObj });
            return;
          }

          const metaRes = await cache.match('/shared-meta');
          if (metaRes) {
            const metaJson = (await metaRes.json().catch(() => ({}))) as {
              title?: string;
              text?: string;
              url?: string;
            };
            await cache.delete('/shared-meta');
            metaParts = [metaJson.title, metaJson.text, metaJson.url]
              .map((part) => (typeof part === 'string' ? part.trim() : ''))
              .filter(Boolean);
          }
        } catch {
          // Fall back to query parameters below if Cache Storage is unavailable
        }
      }

      const combinedParts =
        metaParts.length > 0
          ? metaParts
          : [paramTitle, paramText, paramUrl].filter(Boolean);
      const uniqueParts = Array.from(new Set(combinedParts));
      const rawSharedText = uniqueParts.join('\n').trim();

      if (!rawSharedText) {
        showNavToast('Shared item was empty — paste your WhatsApp text or attach audio.');
        return;
      }

      const cleanedResult = cleanWhatsAppChatDetailed(rawSharedText);
      const finalSharedText = cleanedResult.cleanedText || rawSharedText;

      setMode('text');
      setChatText(finalSharedText);
      setErrorMessage(null);

      if (cleanedResult.didStripClutter) {
        showNavToast('WhatsApp chat imported & timestamps cleaned (saved tokens!)', {
          undoLabel: 'Undo Clean',
          onUndo: () => {
            setMode('text');
            setChatText(rawSharedText);
          },
        });
      } else {
        showNavToast('WhatsApp chat imported!');
      }

      void runExtraction({ mode: 'text', chatText: finalSharedText });
    };

    void consumeSharePayload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      id="top"
      className="relative flex min-h-[100dvh] flex-col overflow-x-clip bg-[#FAF9F6] text-[#18181B] transition-colors duration-200 dark:bg-[#141413] dark:text-[#F4F3EF]"
    >
      <Header
        theme={theme}
        onSelectTheme={setTheme}
        hasResult={Boolean(result)}
        onReset={handleRequestReset}
        onLogoClick={handleLogoClick}
        historyCount={recentHistory.length}
        onOpenHistory={() => setIsHistoryOpen(true)}
      />

      <main className="relative z-10 mx-auto w-full max-w-[780px] flex-1 px-4 pt-6 pb-[env(safe-area-inset-bottom)] sm:px-6 sm:pt-8">
        {/* Asymmetric Left-Aligned Hero Lead-in above centered 780px workspace */}
        <section aria-label="Workspace overview" className="no-print mb-5 text-left sm:mb-6">
          <h1 className="text-[22px] font-bold tracking-tight text-[#18181B] sm:text-2xl dark:text-[#F4F3EF]">
            {SEO_ROUTES[activeRoutePath].h1Lead}
            <span className="relative inline-block text-[#15803D] dark:text-[#22C55E]">
              {SEO_ROUTES[activeRoutePath].h1Highlight}
              <svg
                viewBox="0 0 180 12"
                aria-hidden="true"
                preserveAspectRatio="none"
                className="pointer-events-none absolute -bottom-1.5 left-0 h-2.5 w-full -rotate-1"
              >
                <path
                  d="M3 8.5C38 3.5 92 2.5 177 7.5"
                  stroke="#15803D"
                  strokeWidth="3"
                  strokeLinecap="round"
                  fill="none"
                  className="dark:stroke-[#22C55E]"
                />
              </svg>
            </span>
          </h1>
          <p className="mt-2.5 max-w-2xl text-[15px] leading-[1.6] text-[#57534E] sm:text-base dark:text-[#A8A29E]">
            {SEO_ROUTES[activeRoutePath].subtitle}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <PrivacyShieldBadge align="left" />
            {activeRoutePath !== '/' && (
              <span className="mt-2 font-mono text-[13px] text-[#57534E] dark:text-[#A8A29E]">
                Updated Dec 2026
              </span>
            )}
          </div>
        </section>

        {/* Centered Focused Input Workspace (max-width: 780px) */}
        <section
          id="main-workspace"
          tabIndex={-1}
          aria-label="WhatsApp input workspace"
          className="no-print mx-auto max-w-[780px] scroll-mt-20 outline-none"
        >
          <div
            id="voice-note"
            className="scroll-mt-20 scroll-mb-28"
          >
            <InputPanel
              mode={mode}
              onModeChange={handleModeChange}
              contextHint={contextHint}
              onContextHintChange={handleContextHintChange}
              dialectPreset={dialectPreset}
              onDialectPresetChange={setDialectPreset}
              includeNativeScript={includeNativeScript}
              onIncludeNativeScriptChange={setIncludeNativeScript}
              chatText={chatText}
              onChatTextChange={setChatText}
              selectedAudio={selectedAudio}
              onSelectAudio={setSelectedAudio}
              attachedImages={attachedImages}
              onAttachedImagesChange={setAttachedImages}
              isLoading={isLoading}
              errorMessage={errorMessage}
              errorTone={errorTone}
              onDismissError={() => setErrorMessage(null)}
              onReportError={(msg, tone) => {
                setErrorTone(tone ?? 'error');
                setErrorMessage(msg);
              }}
              onExtract={() => void runExtraction()}
              onNotify={(msg) => showNavToast(msg)}
              onAutoCleaned={(rawBefore, toastMsg) => {
                showNavToast(
                  toastMsg || 'Cleaned WhatsApp timestamps automatically (saved tokens!)',
                  {
                    undoLabel: 'Undo Clean',
                    onUndo: () => {
                      setMode('text');
                      setChatText(rawBefore);
                    },
                  },
                );
              }}
              maskPiiEnabled={maskPiiEnabled}
              onMaskPiiEnabledChange={setMaskPiiEnabled}
              hasExistingResult={Boolean(result)}
              onRequestResetWorkspace={handleRequestReset}
              isHighlighted={highlightedSection === 'voice-note'}
              showApiKeyFallback={showApiKeyFallback}
              tempApiKey={tempApiKey}
              onTempApiKeyChange={(nextVal) => {
                setTempApiKey(nextVal);
                writeSessionTempApiKey(nextVal);
              }}
              onRetryWithTempApiKey={(keyToTest) => {
                const trimmed = keyToTest.trim();
                setTempApiKey(trimmed);
                writeSessionTempApiKey(trimmed);
                void runExtraction({ overrideApiKey: trimmed });
              }}
            />
          </div>
        </section>

        {/* Structured Results Workspace */}
        {(isLoading || result) && (
          <div className="mt-8">
            <ErrorBoundary resetKey={resultRevision} onReset={handleResetWorkspace}>
              <Suspense
                fallback={
                  <div id="results-bento" className="scroll-mt-20">
                    <SkeletonDashboard />
                  </div>
                }
              >
                <OutputDashboard
                  result={result}
                  resultKey={resultRevision}
                  isLoading={isLoading}
                  onToggleTask={handleToggleTask}
                  onEditTask={handleEditTask}
                  onAddTask={handleAddTask}
                  onDeleteTask={handleDeleteTask}
                  onToggleTransactionSettled={handleToggleTransactionSettled}
                  onUpdateKhata={handleUpdateKhata}
                  onLoadSampleSplit={handleLoadSampleSplit}
                  onShowToast={(msg) => showNavToast(msg)}
                  contextHint={contextHint}
                  outputLanguage={outputLanguage}
                  onSwitchOutputLanguageAndReextract={handleReextractInLanguage}
                  highlightedSection={highlightedSection}
                  activeTab={activeOutputTab}
                  onTabChange={setActiveOutputTab}
                  hasUploadedMedia={lastResultHasMedia}
                  openAddExpenseTrigger={openAddExpenseTrigger}
                />
              </Suspense>
            </ErrorBoundary>
          </div>
        )}

        {/* Focused Programmatic SEO Copy for Dedicated Tool Routes */}
        <ProgrammaticSeoSection
          activeRoutePath={activeRoutePath}
          onFocusWorkspace={() => handleSelectRoute('/whatsapp-voice-note-to-text', 'workspace')}
          onLoadTripSample={handleLoadTripSample}
          onLoadKhataSample={handleLoadSampleSplit}
        />

        {/* Marketing Showcase & Export Guide — tucked behind a collapsed toggle when results are active */}
        {result ? (
          <div className="no-print mx-auto mt-8 max-w-[780px]">
            <button
              type="button"
              onClick={() => setShowGuideOnResults((prev) => !prev)}
              aria-expanded={showGuideOnResults}
              className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#57534E] underline decoration-[#D6D3CD] underline-offset-4 transition-colors hover:text-[#15803D] hover:decoration-[#15803D] dark:text-[#A8A29E] dark:decoration-[#3F3F46] dark:hover:text-[#22C55E]"
            >
              <span>{showGuideOnResults ? 'Hide guide' : 'Show guide'}</span>
            </button>
            {showGuideOnResults && (
              <div className="animate-panel-enter">
                <BeforeAfterShowcase onLoadExample={handleLoadBeforeAfterExample} />
                <ExportGuideSection onGoToUpload={handleTryFeature} />
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Compact Before -> After Real Example Showcase */}
            <BeforeAfterShowcase onLoadExample={handleLoadBeforeAfterExample} />

            {/* WhatsApp Group Chat Export Guide */}
            <ExportGuideSection onGoToUpload={handleTryFeature} />
          </>
        )}

        {/* Frequently Asked Questions */}
        <FaqSection />

        {/* Maker's Note */}
        <section
          aria-labelledby="makers-note-heading"
          className="no-print mx-auto mt-10 max-w-[780px] rounded-[12px] border border-[#E8E5DF] bg-[#FFFFFF] p-5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] sm:p-6 dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
        >
          <h2
            id="makers-note-heading"
            className="text-lg font-bold tracking-tight text-[#18181B] dark:text-[#F4F3EF]"
          >
            Why I built this
          </h2>
          <p className="mt-2 text-[15px] leading-[1.6] text-[#57534E] sm:text-base dark:text-[#A8A29E]">
            I built Chat2Action because I kept missing deadlines, train timings, and bill splits buried inside 300-message family, trip, and work WhatsApp groups. Existing tools either required an account login, stored personal chats on their servers, or failed completely on Hinglish voice notes. This runs straight in your browser with zero sign-up—paste your chat, grab your tasks, and get back to your day.
          </p>
        </section>
      </main>

      <footer className="no-print relative z-10 mx-auto mt-12 w-full max-w-[780px] border-t border-[#E4E2DD] px-4 pt-6 pb-28 text-sm text-[#57534E] sm:px-6 md:pb-12 dark:border-[#2E2C29] dark:text-[#A8A29E]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5 text-center sm:text-left">
            <p className="leading-relaxed">
              <strong className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                Chat2Action
              </strong>{' '}
              · Ephemeral in-memory processing — no database storage
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 font-mono text-[13px] text-[#57534E] sm:justify-start dark:text-[#A8A29E]">
              <span>Updated Dec 2026</span>
              <span aria-hidden="true">·</span>
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  openLegalModal('privacy');
                }}
                className="hover:text-[#15803D] hover:underline dark:hover:text-[#22C55E]"
              >
                Privacy Policy
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="/terms"
                onClick={(e) => {
                  e.preventDefault();
                  openLegalModal('terms');
                }}
                className="hover:text-[#15803D] hover:underline dark:hover:text-[#22C55E]"
              >
                Terms of Service
              </a>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2 sm:items-end">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#18181B] dark:text-[#F4F3EF]">
              Quick Tools
            </span>
            <nav
              aria-label="Popular Tools & Guides"
              className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:justify-end"
            >
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  handleSelectRoute('/', 'workspace');
                }}
                className="hover:text-[#15803D] hover:underline dark:hover:text-[#22C55E]"
              >
                Home
              </a>
              <a
                href="/whatsapp-voice-note-to-text"
                onClick={(e) => {
                  e.preventDefault();
                  handleSelectRoute('/whatsapp-voice-note-to-text', 'workspace');
                }}
                className="hover:text-[#15803D] hover:underline dark:hover:text-[#22C55E]"
              >
                Voice Note to Text
              </a>
              <a
                href="/whatsapp-trip-planner"
                onClick={(e) => {
                  e.preventDefault();
                  handleSelectRoute('/whatsapp-trip-planner', 'modes');
                }}
                className="hover:text-[#15803D] hover:underline dark:hover:text-[#22C55E]"
              >
                Trip Planner
              </a>
              <a
                href="/whatsapp-khata-split"
                onClick={(e) => {
                  e.preventDefault();
                  handleSelectRoute('/whatsapp-khata-split', 'modes');
                }}
                className="hover:text-[#15803D] hover:underline dark:hover:text-[#22C55E]"
              >
                Khata Split Calculator
              </a>
              <a
                href="/whatsapp-chat-summarizer"
                onClick={(e) => {
                  e.preventDefault();
                  handleSelectRoute('/whatsapp-chat-summarizer', 'workspace');
                }}
                className="hover:text-[#15803D] hover:underline dark:hover:text-[#22C55E]"
              >
                Chat Summarizer
              </a>
              <a
                href="/whatsapp-vyapar-order"
                onClick={(e) => {
                  e.preventDefault();
                  handleSelectRoute('/whatsapp-vyapar-order', 'modes');
                }}
                className="hover:text-[#15803D] hover:underline dark:hover:text-[#22C55E]"
              >
                Vyapar Orders
              </a>
              <a
                href="/whatsapp-group-roast"
                onClick={(e) => {
                  e.preventDefault();
                  handleSelectRoute('/whatsapp-group-roast', 'modes');
                }}
                className="hover:text-[#15803D] hover:underline dark:hover:text-[#22C55E]"
              >
                Group Roast
              </a>
            </nav>
          </div>
        </div>
      </footer>

      {/* Back to Top Floating Button */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => {
            const workspaceEl = document.getElementById('main-workspace');
            if (workspaceEl && window.scrollY > 500) {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          aria-label="Back to top"
          className="no-print fixed right-5 bottom-20 z-20 inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[8px] border border-[#E4E2DD] bg-[#FFFFFF]/95 px-3 py-1.5 font-mono text-xs font-semibold text-[#18181B] shadow-[0_2px_8px_rgba(24,24,27,0.08)] backdrop-blur-xs transition-all hover:border-[#15803D]/40 hover:bg-[#F4F3EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] md:bottom-5 dark:border-[#2E2C29] dark:bg-[#1E1D1B]/95 dark:text-[#F4F3EF] dark:hover:border-[#22C55E]/40 dark:hover:bg-[#272522]"
        >
          ↑ Top
        </button>
      )}

      {/* Workspace Reset Confirmation Modal */}
      <AccessibleDialog
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        ariaLabelledBy="reset-workspace-title"
        ariaDescribedBy="reset-workspace-desc"
        panelClassName="w-full max-w-sm rounded-[12px] border border-[#E4E2DD] bg-[#FFFFFF] p-5 shadow-xl dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
      >
        <h2
          id="reset-workspace-title"
          className="text-lg font-bold text-[#18181B] dark:text-[#F4F3EF]"
        >
          Clear current workspace?
        </h2>
        <p
          id="reset-workspace-desc"
          className="mt-1.5 text-[15px] leading-relaxed text-[#57534E] dark:text-[#A8A29E]"
        >
          This will remove your current input and extracted summary.
        </p>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setIsResetConfirmOpen(false)}
            className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-[8px] border border-[#E4E2DD] bg-[#FFFFFF] px-3.5 py-1.5 text-sm font-semibold text-[#18181B] transition-colors hover:bg-[#F4F3EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-[#2E2C29] dark:bg-[#272522] dark:text-[#F4F3EF] dark:hover:bg-[#2E2C29]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleResetWorkspace}
            className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-[8px] bg-[#B91C1C] px-3.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-[#991B1B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C1C]"
          >
            Yes, Clear All
          </button>
        </div>
      </AccessibleDialog>

      {/* Friendly Toast Notification */}
      {navToast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-4 z-50 mx-auto flex max-w-lg items-center justify-between gap-3 rounded-lg border border-[#2E2C29] bg-[#1E1D1B] px-4 py-3 text-sm font-medium text-[#F4F3EF] shadow-[0_4px_16px_rgba(24,24,27,0.16)] md:bottom-6"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Info className="h-4 w-4 shrink-0 text-[#22C55E]" aria-hidden="true" />
            <span className="leading-snug">{navToast.message}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {navToast.onUndo && (
              <button
                type="button"
                onClick={() => {
                  const undoFn = navToast.onUndo;
                  if (toastTimerRef.current !== null) {
                    window.clearTimeout(toastTimerRef.current);
                    toastTimerRef.current = null;
                  }
                  setNavToast(null);
                  undoFn?.();
                }}
                className="cursor-pointer rounded-md border border-[#22C55E]/40 bg-[#15803D]/30 px-2.5 py-1 text-[13px] font-semibold text-[#22C55E] whitespace-nowrap transition-colors hover:bg-[#15803D]/50"
              >
                {navToast.undoLabel || 'Undo'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (toastTimerRef.current !== null) {
                  window.clearTimeout(toastTimerRef.current);
                  toastTimerRef.current = null;
                }
                setNavToast(null);
              }}
              aria-label="Dismiss message"
              className="shrink-0 cursor-pointer rounded-md p-1 text-[#A8A29E] transition-colors hover:bg-[#272522] hover:text-[#F4F3EF]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <BottomNav
        activeSection={activeSection}
        onQuickJump={handleQuickJump}
      />

      <Suspense fallback={null}>
        {isHistoryOpen && (
          <HistoryDrawer
            isOpen={isHistoryOpen}
            entries={recentHistory}
            onClose={() => setIsHistoryOpen(false)}
            onSelectEntry={handleSelectHistoryEntry}
            onClearAll={handleClearHistory}
            onDeleteAllLocalData={handleDeleteAllLocalData}
          />
        )}

        {legalModalKind !== null && (
          <LegalModal
            kind={legalModalKind}
            onClose={closeLegalModal}
            onSwitchKind={(nextKind) => openLegalModal(nextKind)}
            onDeleteAllLocalData={() => void handleDeleteAllLocalData()}
          />
        )}
      </Suspense>

      <OfflineIndicator />
    </div>
  );
}
