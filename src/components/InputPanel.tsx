import { useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import JSZip from 'jszip';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  ChevronDown,
  Clock,
  Eraser,
  Eye,
  FileAudio,
  FileText,
  Flame,
  Globe,
  HeartHandshake,
  HelpCircle,
  Image as ImageIcon,
  IndianRupee,
  Info,
  Languages,
  Loader2,
  Lock,
  Plane,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Store,
  Upload,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { MODE_SAMPLE_PRESETS, SAMPLE_HINGLISH_CHATS } from '../data/samples';
import type { CommandModeHint, DialectPreset, InputMode, OutputLanguage } from '../types';
import {
  FILE_INPUT_ACCEPT,
  formatFileSize,
  prepareAudioUpload,
} from '../utils/audio';
import {
  MAX_ATTACHED_IMAGES,
  MAX_COMBINED_IMAGES_BYTES,
  isImageFile,
  prepareImageUpload,
} from '../utils/image';
import { cleanWhatsAppChatDetailed } from '../utils/whatsappCleaner';
import {
  formatShortDateSpan,
  parseWhatsAppExport,
  pickDefaultSlicePreset,
  sliceWhatsAppExport,
  type ChatSlicePreset,
  type ParsedWhatsAppExport,
} from '../utils/chatExportSlicer';
import { redactSensitiveInfo } from '../utils/piiRedactor';
import { HUMAN_LOADING_MESSAGES } from './SkeletonDashboard';

export interface SelectedAudio {
  blob: Blob;
  name: string;
  mimeType: string;
  size: number;
  url: string;
  formatLabel: string;
  source: 'upload';
}

export interface SelectedImage {
  id: string;
  blob: Blob;
  name: string;
  mimeType: string;
  size: number;
  url: string;
  width: number;
  height: number;
  wasCompressed: boolean;
  formatLabel: string;
  source: 'clipboard' | 'upload';
}

interface InputPanelProps {
  mode: InputMode;
  onModeChange: (mode: InputMode) => void;
  contextHint: CommandModeHint;
  onContextHintChange: (hint: CommandModeHint) => void;
  dialectPreset: DialectPreset;
  onDialectPresetChange: (preset: DialectPreset) => void;
  includeNativeScript: boolean;
  onIncludeNativeScriptChange: (enabled: boolean) => void;
  chatText: string;
  onChatTextChange: (value: string) => void;
  selectedAudio: SelectedAudio | null;
  onSelectAudio: (audio: SelectedAudio | null) => void;
  attachedImages: SelectedImage[];
  onAttachedImagesChange: React.Dispatch<React.SetStateAction<SelectedImage[]>>;
  isLoading: boolean;
  errorMessage: string | null;
  errorTone?: 'error' | 'warning';
  onDismissError: () => void;
  onReportError: (msg: string, tone?: 'warning' | 'error') => void;
  onExtract: () => void;
  onNotify?: (message: string) => void;
  onAutoCleaned?: (rawTextBeforeClean: string, toastMessage?: string) => void;
  maskPiiEnabled: boolean;
  onMaskPiiEnabledChange: (enabled: boolean) => void;
  outputLanguage: OutputLanguage;
  onOutputLanguageChange: (language: OutputLanguage) => void;
  hasExistingResult?: boolean;
  onRequestResetWorkspace?: () => void;
  resultOutputLanguage?: OutputLanguage | null;
  onReextractInLanguage?: (language: OutputLanguage) => void;
  externalSampleNotice?: { id: number; label: string } | null;
  isHighlighted?: boolean;
  showApiKeyFallback?: boolean;
  tempApiKey?: string;
  onTempApiKeyChange?: (value: string) => void;
  onRetryWithTempApiKey?: (apiKey: string) => void;
}

const MODE_PILLS: Array<{
  value: CommandModeHint;
  label: string;
  description: string;
  Icon: LucideIcon;
  placeholder: string;
}> = [
  {
    value: 'auto',
    label: 'General',
    description: 'Default balanced extraction',
    Icon: Sparkles,
    placeholder:
      'Paste that chaotic group chat, forwarded society notice, or client message here...',
  },
  {
    value: 'trip',
    label: 'Trip Group',
    description: 'Goa/Kasol/Manali planning, bookings & group splits',
    Icon: Plane,
    placeholder:
      "Paste a Goa/Kasol/Manali trip chat (e.g., 'Rohan Vande Bharat tickets aaj 7 PM tak book karega, Airbnb ₹14,400 lock hai, cab undecided hai...')",
  },
  {
    value: 'gossip',
    label: 'Friends Gossip',
    description: 'Catching up on 500+ unread messages, drama TL;DR & meetup plans',
    Icon: Flame,
    placeholder:
      "Paste 50+ messy friend messages (e.g., 'Wait Rohan ne job switch kar li?! Chhodo, Saturday 7 PM Bandra cafe mil rahe hain na...')",
  },
  {
    value: 'family',
    label: 'Family Group',
    description: 'Shaadi/function duties, elders requests, pickups & health updates',
    Icon: HeartHandshake,
    placeholder:
      "Paste a family group thread (filters out Good Morning forwards & pulls Chacha ji pickup, shaadi halwai advance, Dadi doctor visit...)",
  },
  {
    value: 'office',
    label: 'Office Group',
    description: 'Corporate escalations, EOD/COB deadlines, client follow-ups & tasks',
    Icon: Briefcase,
    placeholder:
      "Paste corporate chats or emails (e.g., 'Aman, please do the needful on Q3 projections by EOD, loop in Rohit for compliance sign-off...')",
  },
  {
    value: 'dukan',
    label: 'Vyapar / Order',
    description: 'Dukan orders, item quantities, rates in ₹, advance & dispatch dates',
    Icon: Store,
    placeholder:
      "Paste a shop/vendor order (e.g., 'Sharma ji, 15 kg Basmati, 4 peti mustard oil kal subah bhej dena, ₹3,500 GPay advance kiya hai...')",
  },
  {
    value: 'khata',
    label: 'Khata & Splits',
    description: 'Who paid whom, Udhari tracking, INR ₹ totals & UPI settlement items',
    Icon: IndianRupee,
    placeholder:
      "Paste trip bills or split messages (e.g., 'Petrol ₹900 aur lunch ₹1,360 maine diya tha, 50-50 settle kar do mere UPI pe...')",
  },
];

const DIALECT_OPTIONS: Array<{ value: DialectPreset; label: string }> = [
  { value: 'auto', label: 'Auto / Hinglish' },
  { value: 'tanglish', label: 'Tanglish (Tamil)' },
  { value: 'manglish', label: 'Manglish (Malayalam)' },
  { value: 'marathi_english', label: 'Marathi-English' },
  { value: 'bengali_english', label: 'Bengali-English' },
];

const OUTPUT_LANGUAGE_OPTIONS: Array<{
  value: OutputLanguage;
  label: string;
  hint: string;
}> = [
  {
    value: 'english',
    label: 'English',
    hint: 'Crisp, clear English action items & summary',
  },
  {
    value: 'hinglish',
    label: 'Hinglish',
    hint: 'Natural Romanized Hindi + English mix',
  },
  {
    value: 'hindi_devanagari',
    label: 'हिंदी (Devanagari)',
    hint: 'Clean Hindi in Devanagari script',
  },
  {
    value: 'same_as_input',
    label: 'Same as Input',
    hint: 'Preserves the original regional language & script',
  },
];

function readFileAsUtf8(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => {
      reject(new Error('Failed to read text file as UTF-8.'));
    };
    reader.readAsText(file, 'UTF-8');
  });
}

function SoundwaveBars({ active }: { active: boolean }) {
  const barClasses = active
    ? ['animate-eq-1', 'animate-eq-2', 'animate-eq-3', 'animate-eq-4', 'animate-eq-5']
    : ['scale-y-50', 'scale-y-75', 'scale-y-100', 'scale-y-60', 'scale-y-40'];

  return (
    <span className="inline-flex h-4 items-center gap-[2.5px]" aria-hidden="true">
      {barClasses.map((cls, idx) => (
        <span
          key={idx}
          className={`h-3.5 w-[2.5px] rounded-xs transition-transform ${
            active ? `bg-[#15803D] dark:bg-[#22C55E] ${cls}` : `bg-[#57534E]/60 dark:bg-[#A8A29E]/60 ${cls}`
          }`}
        />
      ))}
    </span>
  );
}

export function InputPanel({
  mode,
  onModeChange,
  contextHint,
  onContextHintChange,
  dialectPreset,
  onDialectPresetChange,
  includeNativeScript,
  onIncludeNativeScriptChange,
  chatText,
  onChatTextChange,
  selectedAudio,
  onSelectAudio,
  attachedImages,
  onAttachedImagesChange,
  isLoading,
  errorMessage,
  errorTone = 'error',
  onDismissError,
  onReportError,
  onExtract,
  onNotify,
  onAutoCleaned,
  maskPiiEnabled,
  onMaskPiiEnabledChange,
  outputLanguage,
  onOutputLanguageChange,
  hasExistingResult = false,
  onRequestResetWorkspace,
  resultOutputLanguage = null,
  onReextractInLanguage,
  externalSampleNotice,
  isHighlighted = false,
  showApiKeyFallback = false,
  tempApiKey = '',
  onTempApiKeyChange,
  onRetryWithTempApiKey,
}: InputPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const addMoreImageInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const extractButtonRef = useRef<HTMLButtonElement | null>(null);
  const dragDepthRef = useRef<number>(0);
  const feedbackTimerRef = useRef<number | null>(null);
  const pasteFlashTimerRef = useRef<number | null>(null);
  const attachedImagesRef = useRef<SelectedImage[]>(attachedImages);
  attachedImagesRef.current = attachedImages;

  const isMac = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /Mac|iPod|iPhone|iPad/i.test(`${navigator.platform || ''} ${navigator.userAgent || ''}`);
  }, []);

  const [isDragging, setIsDragging] = useState(false);
  const [pasteFlash, setPasteFlash] = useState(false);
  const [draggedImageIdx, setDraggedImageIdx] = useState<number | null>(null);
  const [isUnzipping, setIsUnzipping] = useState(false);
  const [isConvertingAudio, setIsConvertingAudio] = useState(false);
  const [isCompressingImage, setIsCompressingImage] = useState(false);
  const [parsedExport, setParsedExport] = useState<ParsedWhatsAppExport | null>(null);
  const [slicePreset, setSlicePreset] = useState<ChatSlicePreset>('last_7d');
  const [sampleIndex, setSampleIndex] = useState(1);
  const [feedbackNotice, setFeedbackNotice] = useState<string>('');
  const [trimmedNotice, setTrimmedNotice] = useState<string | null>(null);
  const [zipMediaHint, setZipMediaHint] = useState(false);
  const [loadingMessageIdx, setLoadingMessageIdx] = useState(0);

  const triggerPasteFlash = () => {
    if (pasteFlashTimerRef.current) {
      window.clearTimeout(pasteFlashTimerRef.current);
    }
    setPasteFlash(true);
    pasteFlashTimerRef.current = window.setTimeout(() => {
      setPasteFlash(false);
      pasteFlashTimerRef.current = null;
    }, 950);
  };

  useEffect(() => {
    return () => {
      if (pasteFlashTimerRef.current) {
        window.clearTimeout(pasteFlashTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isLoading) {
      setLoadingMessageIdx(0);
      return;
    }
    setLoadingMessageIdx(0);
    const interval = window.setInterval(() => {
      setLoadingMessageIdx((prev) => (prev + 1) % HUMAN_LOADING_MESSAGES.length);
    }, 2000);
    return () => window.clearInterval(interval);
  }, [isLoading]);
  const [previewError, setPreviewError] = useState(false);
  const [showVoiceHelp, setShowVoiceHelp] = useState(false);
  const [isMaskPreviewOpen, setIsMaskPreviewOpen] = useState(false);
  const [helpPlatform, setHelpPlatform] = useState<'android' | 'ios'>(() => {
    if (typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      return 'ios';
    }
    return 'android';
  });

  const activeModeMeta = MODE_PILLS.find((m) => m.value === contextHint) ?? MODE_PILLS[0];
  const piiScan = useMemo(() => redactSensitiveInfo(chatText), [chatText]);
  const hasTextContent = chatText.trim().length > 0;
  const hasDetectedPii = piiScan.totalMasked > 0;

  const sliceOptions = useMemo(() => {
    if (!parsedExport) return null;
    const r24 = sliceWhatsAppExport(parsedExport, 'last_24h');
    const r7d = sliceWhatsAppExport(parsedExport, 'last_7d');
    const r200 = sliceWhatsAppExport(parsedExport, 'last_200');
    return [
      {
        preset: 'last_24h' as ChatSlicePreset,
        label: 'Last 24 Hours',
        result: r24,
      },
      {
        preset: 'last_7d' as ChatSlicePreset,
        label: 'Last 7 Days',
        result: r7d,
      },
      {
        preset: 'last_200' as ChatSlicePreset,
        label: 'Last 200 Messages',
        result: r200,
      },
    ];
  }, [parsedExport]);

  const activeSliceMeta = useMemo(() => {
    if (!sliceOptions) return null;
    return sliceOptions.find((opt) => opt.preset === slicePreset)?.result ?? sliceOptions[1].result;
  }, [sliceOptions, slicePreset]);

  useEffect(() => {
    if (!isMaskPreviewOpen) return;
    if (!hasTextContent || !hasDetectedPii || !maskPiiEnabled) {
      setIsMaskPreviewOpen(false);
      return;
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMaskPreviewOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isMaskPreviewOpen, hasTextContent, hasDetectedPii, maskPiiEnabled]);

  useEffect(() => {
    if (!selectedAudio) {
      setPreviewError(false);
      return;
    }

    const lowerName = selectedAudio.name.toLowerCase();
    if (lowerName.endsWith('.opus') || selectedAudio.mimeType.includes('opus')) {
      const probe = document.createElement('audio');
      const canPlayOpus = probe.canPlayType('audio/ogg; codecs="opus"');
      setPreviewError(canPlayOpus === '');
    } else {
      setPreviewError(false);
    }
  }, [selectedAudio?.url, selectedAudio?.name, selectedAudio?.mimeType]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const showSampleNotice = (notice: string) => {
    setFeedbackNotice(notice);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackNotice('');
      feedbackTimerRef.current = null;
    }, 2400);
  };

  useEffect(() => {
    if (externalSampleNotice) {
      showSampleNotice(`Loaded: ${externalSampleNotice.label}`);
    }
  }, [externalSampleNotice]);

  const applyQuickSample = (label: string, text: string, hint: CommandModeHint) => {
    onDismissError();
    setTrimmedNotice(null);
    setZipMediaHint(false);
    setParsedExport(null);
    onAttachedImagesChange([]);
    onContextHintChange(hint);
    onModeChange('text');
    onChatTextChange(text);
    showSampleNotice(`Loaded: ${label}`);
  };

  const handleCycleMoreSamples = () => {
    onDismissError();
    setTrimmedNotice(null);
    setZipMediaHint(false);
    setParsedExport(null);
    onAttachedImagesChange([]);
    const preset = SAMPLE_HINGLISH_CHATS[sampleIndex % SAMPLE_HINGLISH_CHATS.length];
    onContextHintChange(preset.mode);
    onModeChange('text');
    onChatTextChange(preset.text);
    if (preset.dialect === 'manglish' || preset.dialect === 'tanglish') {
      onDialectPresetChange(preset.dialect);
    } else {
      onDialectPresetChange('auto');
    }
    showSampleNotice(`Loaded: ${preset.label}`);
    setSampleIndex((prev) => (prev + 1) % SAMPLE_HINGLISH_CHATS.length);
  };

  const handleImageFiles = async (files: File[], isClipboard = false) => {
    if (files.length === 0) return;

    const currentImages = attachedImagesRef.current;
    const remainingSlots = Math.max(0, MAX_ATTACHED_IMAGES - currentImages.length);
    if (remainingSlots === 0) {
      const limitMsg = 'Maximum 5 screenshots allowed per extraction.';
      showSampleNotice(limitMsg);
      onNotify?.(limitMsg);
      return;
    }

    onDismissError();
    setTrimmedNotice(null);
    setZipMediaHint(false);
    setParsedExport(null);

    const hitLimit = files.length > remainingSlots;
    const filesToProcess = files.slice(0, remainingSlots);
    setIsCompressingImage(true);

    try {
      const existingBytes = currentImages.reduce((sum, img) => sum + img.size, 0);
      let runningBytes = existingBytes;
      const preparedList: SelectedImage[] = [];
      let lastError: string | null = null;

      for (const file of filesToProcess) {
        const prepared = await prepareImageUpload(file, { isClipboard });
        if (prepared.error || !prepared.image) {
          lastError =
            prepared.error ||
            'Unable to process one of the screenshots. Please upload PNG, JPG, or WebP files.';
          continue;
        }

        if (runningBytes + prepared.image.size > MAX_COMBINED_IMAGES_BYTES) {
          lastError =
            'Combined screenshots exceed the 18 MB limit. Please remove a screenshot or upload smaller images.';
          break;
        }

        runningBytes += prepared.image.size;
        const url = URL.createObjectURL(prepared.image.blob);
        preparedList.push({
          id: `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
          blob: prepared.image.blob,
          name: prepared.image.name,
          mimeType: prepared.image.mimeType,
          size: prepared.image.size,
          url,
          width: prepared.image.width,
          height: prepared.image.height,
          wasCompressed: prepared.image.wasCompressed,
          formatLabel: prepared.image.formatLabel,
          source: isClipboard ? 'clipboard' : 'upload',
        });
      }

      if (preparedList.length === 0) {
        const msg =
          lastError ||
          'Unable to process this screenshot or image. Please upload a PNG, JPG, or WebP file.';
        onReportError(msg, 'error');
        onNotify?.(msg);
        return;
      }

      if (lastError) {
        onReportError(lastError, 'warning');
      }

      if (selectedAudio?.url) {
        URL.revokeObjectURL(selectedAudio.url);
      }
      onSelectAudio(null);

      let overflowedInState = false;
      onAttachedImagesChange((prev) => {
        const available = Math.max(0, MAX_ATTACHED_IMAGES - prev.length);
        if (preparedList.length > available) {
          overflowedInState = true;
        }
        const toAdd = preparedList.slice(0, available);
        if (toAdd.length < preparedList.length) {
          preparedList.slice(toAdd.length).forEach((unused) => URL.revokeObjectURL(unused.url));
        }
        return [...prev, ...toAdd];
      });
      onModeChange('image');

      if (isClipboard) {
        triggerPasteFlash();
      }

      if (hitLimit || overflowedInState) {
        const limitMsg = 'Maximum 5 screenshots allowed per extraction.';
        showSampleNotice(limitMsg);
        onNotify?.(limitMsg);
      } else if (isClipboard) {
        showSampleNotice('Screenshot pasted from clipboard!');
        onNotify?.('Screenshot pasted from clipboard!');
      } else if (preparedList.length > 1) {
        const msg = `Attached ${preparedList.length} screenshots!`;
        showSampleNotice(msg);
        onNotify?.(msg);
      } else {
        showSampleNotice(`Attached: ${preparedList[0].name}`);
      }

      window.requestAnimationFrame(() => {
        extractButtonRef.current?.focus({ preventScroll: true });
      });
    } finally {
      setIsCompressingImage(false);
    }
  };

  const handleAudioFile = async (file: File) => {
    onDismissError();
    setTrimmedNotice(null);
    setZipMediaHint(false);
    setParsedExport(null);
    setIsConvertingAudio(true);

    try {
      const prepared = await prepareAudioUpload(file);
      if (prepared.error || !prepared.audio) {
        const msg =
          prepared.error ||
          'Unable to process this audio file. Please convert it to .mp3, .m4a, or .wav and upload again.';
        onReportError(msg, prepared.tone ?? 'error');
        onNotify?.(msg);
        return;
      }

      onAttachedImagesChange([]);

      if (selectedAudio?.url) {
        URL.revokeObjectURL(selectedAudio.url);
      }

      const url = URL.createObjectURL(prepared.audio.blob);
      onSelectAudio({
        blob: prepared.audio.blob,
        name: prepared.audio.name,
        mimeType: prepared.audio.mimeType,
        size: prepared.audio.size,
        url,
        formatLabel: prepared.audio.formatLabel,
        source: 'upload',
      });
      onModeChange('audio');

      if (prepared.audio.wasConvertedFrom) {
        onNotify?.(
          `Converted ${prepared.audio.wasConvertedFrom.toUpperCase()} locally to 16kHz WAV — ready to extract!`,
        );
      }
    } finally {
      setIsConvertingAudio(false);
    }
  };

  const applyParsedExport = (
    rawText: string,
    fileName: string,
    source: 'txt' | 'zip',
    archiveDisplayName?: string,
    fileSizeBytes?: number,
  ): boolean => {
    const parsed = parseWhatsAppExport(rawText, { fileName, source, fileSizeBytes });

    if (parsed.totalMessages === 0) {
      onReportError(
        source === 'zip'
          ? `Found ${fileName}, but it does not contain readable WhatsApp messages.`
          : 'No readable messages were found in this text file.',
      );
      return false;
    }

    if (selectedAudio?.url) {
      URL.revokeObjectURL(selectedAudio.url);
    }
    onSelectAudio(null);
    onAttachedImagesChange([]);

    const defaultPreset = pickDefaultSlicePreset(parsed);
    const initialSlice = sliceWhatsAppExport(parsed, defaultPreset);

    setParsedExport(parsed);
    setSlicePreset(defaultPreset);

    if (parsed.totalMessages > initialSlice.selectedMessageCount) {
      const presetLabel =
        defaultPreset === 'last_24h'
          ? 'Last 24 Hours'
          : defaultPreset === 'last_7d'
            ? 'Last 7 Days'
            : 'Last 200 Messages';
      setTrimmedNotice(
        `Parsed ${parsed.totalMessages.toLocaleString()} messages (${parsed.totalRawLines.toLocaleString()} lines) from ${archiveDisplayName || fileName}. Sliced to "${presetLabel}" (${initialSlice.selectedMessageCount} msgs) — switch ranges below before extracting.`,
      );
    } else {
      setTrimmedNotice(null);
    }

    onModeChange('text');
    onChatTextChange(initialSlice.slicedText);
    showSampleNotice(
      source === 'zip'
        ? `Extracted: ${fileName}`
        : `Imported: ${fileName}`,
    );
    onNotify?.(
      `${source === 'zip' ? 'Archive extracted' : 'Chat parsed'}: ${parsed.totalMessages.toLocaleString()} messages ready to slice`,
    );

    window.requestAnimationFrame(() => {
      extractButtonRef.current?.focus();
    });
    return true;
  };

  const handleSelectSlicePreset = (nextPreset: ChatSlicePreset) => {
    if (!parsedExport || isLoading) return;
    setSlicePreset(nextPreset);
    const nextSlice =
      sliceOptions?.find((opt) => opt.preset === nextPreset)?.result ??
      sliceWhatsAppExport(parsedExport, nextPreset);
    onModeChange('text');
    onChatTextChange(nextSlice.slicedText);
    setTrimmedNotice(null);
    if (errorMessage) onDismissError();
  };

  const handleTextFile = async (file: File) => {
    onDismissError();
    setZipMediaHint(false);

    if (file.size === 0) {
      onReportError('This text file appears to be empty (0 bytes). Please select a valid WhatsApp chat export.');
      return;
    }

    try {
      const rawText = await readFileAsUtf8(file);
      applyParsedExport(rawText, file.name, 'txt', undefined, file.size);
    } catch {
      onReportError('Unable to read this text file. Please ensure it is a UTF-8 encoded .txt chat export.');
    }
  };

  const handleZipUpload = async (file: File) => {
    onDismissError();
    setZipMediaHint(false);

    if (file.size === 0) {
      onReportError('This ZIP archive appears to be empty (0 bytes). Please select a valid WhatsApp export.');
      return;
    }

    setIsUnzipping(true);
    try {
      const zip = await JSZip.loadAsync(file);
      const entries = Object.values(zip.files).filter((entry) => {
        if (entry.dir) return false;
        const normalized = entry.name.replace(/\\/g, '/');
        return !normalized.startsWith('__MACOSX/') && !normalized.includes('/__MACOSX/');
      });

      const hasVoiceMedia = entries.some((entry) => {
        const base = entry.name.split('/').pop() || entry.name;
        return /\.(opus|m4a)$/i.test(base);
      });

      const txtEntries = entries.filter((entry) => {
        const base = entry.name.split('/').pop() || entry.name;
        return base.toLowerCase().endsWith('.txt');
      });

      const chatFileEntry =
        txtEntries.find((entry) => {
          const base = entry.name.split('/').pop() || entry.name;
          return base.toLowerCase() === '_chat.txt';
        }) ||
        txtEntries.find((entry) => {
          const base = entry.name.split('/').pop() || entry.name;
          return /^whatsapp chat.*\.txt$/i.test(base);
        }) ||
        txtEntries[0];

      if (!chatFileEntry) {
        const noTxtMsg = 'No chat .txt file found inside this zip archive.';
        setZipMediaHint(true);
        onReportError(noTxtMsg);
        onNotify?.(noTxtMsg);
        return;
      }

      const extractedFileName = chatFileEntry.name.split('/').pop() || chatFileEntry.name;
      const rawText = await chatFileEntry.async('string');

      if (hasVoiceMedia) {
        setZipMediaHint(true);
      }

      applyParsedExport(
        rawText,
        extractedFileName,
        'zip',
        `${file.name} → ${extractedFileName}`,
        new Blob([rawText]).size,
      );
    } catch {
      onReportError('Unable to open this ZIP file. Please check that it is a valid WhatsApp export (.zip).');
    } finally {
      setIsUnzipping(false);
    }
  };

  const handleFileList = async (files: File[]) => {
    if (files.length === 0) return;

    const imageFiles = files.filter((file) => isImageFile(file));
    if (imageFiles.length > 0) {
      await handleImageFiles(imageFiles, false);
      return;
    }

    const firstFile = files[0];
    const lowerName = firstFile.name.toLowerCase();
    if (lowerName.endsWith('.zip') || firstFile.type.includes('zip')) {
      await handleZipUpload(firstFile);
      return;
    }
    if (lowerName.endsWith('.txt') || firstFile.type === 'text/plain') {
      await handleTextFile(firstFile);
      return;
    }
    await handleAudioFile(firstFile);
  };

  const extractClipboardImages = (clipboardData: DataTransfer | null): File[] => {
    if (!clipboardData?.items) return [];
    const supportedClipboardMimes = new Set(['image/png', 'image/jpeg', 'image/webp']);
    const found: File[] = [];
    for (const item of Array.from(clipboardData.items)) {
      if (item.kind === 'file' && supportedClipboardMimes.has(item.type.toLowerCase())) {
        const file = item.getAsFile();
        if (file) found.push(file);
      }
    }
    return found;
  };

  const handleImageFilesRef = useRef(handleImageFiles);
  handleImageFilesRef.current = handleImageFiles;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleGlobalPaste = (e: ClipboardEvent) => {
      if (isLoading || e.defaultPrevented) return;
      const imageFiles = extractClipboardImages(e.clipboardData);
      if (imageFiles.length === 0) return;
      e.preventDefault();
      void handleImageFilesRef.current(imageFiles, true);
    };

    window.addEventListener('paste', handleGlobalPaste);
    return () => {
      window.removeEventListener('paste', handleGlobalPaste);
    };
  }, [isLoading]);

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      void handleFileList(files);
    }
    e.target.value = '';
  };

  const handleAddMoreImagesInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((file) => isImageFile(file));
    if (files.length > 0) {
      void handleImageFiles(files, false);
    }
    e.target.value = '';
  };

  const isFileDragEvent = (e: React.DragEvent<HTMLElement>): boolean => {
    const types = Array.from(e.dataTransfer?.types || []);
    return types.includes('Files');
  };

  const handleCardDragEnter = (e: React.DragEvent<HTMLElement>) => {
    if (isLoading || !isFileDragEvent(e)) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleCardDragOver = (e: React.DragEvent<HTMLElement>) => {
    if (isLoading || !isFileDragEvent(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragging) setIsDragging(true);
  };

  const handleCardDragLeave = (e: React.DragEvent<HTMLElement>) => {
    if (!isFileDragEvent(e)) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleCardDrop = (e: React.DragEvent<HTMLElement>) => {
    if (!isFileDragEvent(e)) return;
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDragging(false);
    if (isLoading) return;
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) {
      void handleFileList(files);
    }
  };

  const removeAudio = () => {
    if (selectedAudio?.url) {
      URL.revokeObjectURL(selectedAudio.url);
    }
    onSelectAudio(null);
    onModeChange('text');
  };

  const removeImageById = (imageId: string) => {
    onAttachedImagesChange((prev) => {
      const next = prev.filter((img) => img.id !== imageId);
      if (next.length === 0) {
        onModeChange('text');
      }
      return next;
    });
  };

  const moveImage = (fromIndex: number, toIndex: number) => {
    onAttachedImagesChange((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const clearAllImages = () => {
    onAttachedImagesChange([]);
    onModeChange('text');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      (e.metaKey || e.ctrlKey) &&
      e.key === 'Enter' &&
      !isLoading &&
      !isUnzipping &&
      !isConvertingAudio &&
      !isCompressingImage
    ) {
      e.preventDefault();
      onExtract();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (isLoading) return;

    const imageFiles = extractClipboardImages(e.clipboardData);
    if (imageFiles.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      void handleImageFiles(imageFiles, true);
      return;
    }

    const pasted = e.clipboardData?.getData('text/plain');
    if (!pasted) return;

    const cleanResult = cleanWhatsAppChatDetailed(pasted);
    if (!cleanResult.didStripClutter) return;

    e.preventDefault();
    const target = e.currentTarget;
    const start = target.selectionStart ?? chatText.length;
    const end = target.selectionEnd ?? chatText.length;
    const before = chatText.slice(0, start);
    const after = chatText.slice(end);

    const rawFullText = `${before}${pasted}${after}`;
    const separatorBefore =
      before.length > 0 && !before.endsWith('\n') && cleanResult.cleanedText.length > 0 ? '\n' : '';
    const cleanedFullText = `${before}${separatorBefore}${cleanResult.cleanedText}${after}`;

    onChatTextChange(cleanedFullText);
    if (mode !== 'text') onModeChange('text');
    if (errorMessage) onDismissError();

    onAutoCleaned?.(
      rawFullText,
      'Cleaned WhatsApp timestamps automatically (saved tokens!)',
    );
  };

  const cleanCheck = chatText ? cleanWhatsAppChatDetailed(chatText) : null;
  const hasCleanableClutter = Boolean(cleanCheck?.didClean);

  const handleManualClean = () => {
    if (!chatText || isLoading) return;
    const cleanResult = cleanWhatsAppChatDetailed(chatText);
    if (!cleanResult.didClean) return;

    const rawBefore = chatText;
    onChatTextChange(cleanResult.cleanedText);
    if (mode !== 'text') onModeChange('text');
    if (errorMessage) onDismissError();

    onAutoCleaned?.(
      rawBefore,
      'Cleaned WhatsApp timestamps automatically (saved tokens!)',
    );
  };

  const isAudioPrimary = mode === 'audio' && Boolean(selectedAudio);
  const isImagePrimary = mode === 'image' && attachedImages.length > 0;
  const totalImagesBytes = attachedImages.reduce((sum, img) => sum + img.size, 0);

  const keycapClass =
    'inline-flex items-center rounded-[5px] border border-[#D6D3CD] border-b-2 bg-[#F4F3EF] px-1.5 py-0.5 font-mono text-[11px] leading-none font-medium text-[#44403C] shadow-[0_1px_0_rgba(0,0,0,0.06)] dark:border-[#3F3F46] dark:bg-[#272522] dark:text-[#E4E4E7]';

  return (
    <section
      id="input-studio"
      aria-label="Command input box"
      onDragEnter={handleCardDragEnter}
      onDragOver={handleCardDragOver}
      onDragLeave={handleCardDragLeave}
      onDrop={handleCardDrop}
      className={`relative scroll-mt-20 scroll-mb-28 rounded-[10px] border bg-white p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-all duration-200 sm:p-6 dark:bg-[#1E1D1B] ${
        isHighlighted || pasteFlash
          ? 'border-[#15803D] ring-2 ring-[#15803D]/30 dark:border-[#22C55E] dark:ring-[#22C55E]/30'
          : 'border-[#E4E2DD] dark:border-[#2E2C29]'
      }`}
    >
      {isDragging && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center rounded-[10px] border-2 border-dashed border-[#15803D] bg-[#FAF9F6]/95 p-6 text-center backdrop-blur-[2px] dark:border-[#22C55E] dark:bg-[#141413]/95"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-[#E4E2DD] bg-white text-[#15803D] shadow-[0_1px_2px_rgba(24,24,27,0.04)] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#22C55E]">
            <ImageIcon className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-bold text-[#18181B] dark:text-[#F4F3EF]">
            Drop up to 5 screenshots, a voice note, or exported chat (.txt / .zip)
          </p>
          <p className="mt-1 text-xs text-[#57534E] dark:text-[#A8A29E]">
            Processed &amp; compressed locally in your browser — no microphone access needed
          </p>
        </div>
      )}
      {/* Top Bar: 7 Culturally Tailored Mode Tabs + Compact Dialect & Native Script Controls */}
      <div className="mb-4 flex flex-col gap-3 border-b border-[#E4E2DD]/70 pb-4 dark:border-[#2E2C29]">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between">
          <div
            id="mode-pill-selector"
            role="tablist"
            aria-label="Workspace context mode"
            className="flex scroll-mt-24 items-center gap-1 overflow-x-auto rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] p-1 sm:flex-wrap dark:border-[#2E2C29] dark:bg-[#141413]"
          >
            {MODE_PILLS.map(({ value, label, description, Icon }) => {
              const active = contextHint === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  title={description}
                  disabled={isLoading}
                  onClick={() => onContextHintChange(value)}
                  className={`inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] disabled:opacity-50 ${
                    active
                      ? 'bg-white font-semibold text-[#18181B] shadow-[0_1px_2px_rgba(24,24,27,0.05)] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]'
                      : 'text-[#57534E] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:text-[#F4F3EF]'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      active
                        ? 'text-[#15803D] dark:text-[#22C55E]'
                        : 'opacity-75'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] px-2.5 py-1 transition-colors duration-200 dark:border-[#2E2C29] dark:bg-[#141413]">
            <Globe className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
            <label htmlFor="dialect-select" className="sr-only">
              Language and dialect preset
            </label>
            <select
              id="dialect-select"
              value={dialectPreset}
              disabled={isLoading}
              onChange={(e) => onDialectPresetChange(e.target.value as DialectPreset)}
              className="cursor-pointer bg-transparent py-1 text-xs font-medium text-[#18181B] focus:outline-none dark:text-[#F4F3EF]"
            >
              {DIALECT_OPTIONS.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  className="bg-white text-[#18181B] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]"
                >
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            aria-pressed={includeNativeScript}
            disabled={isLoading}
            onClick={() => onIncludeNativeScriptChange(!includeNativeScript)}
            className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] disabled:opacity-50 ${
              includeNativeScript
                ? 'border-[#15803D]/40 bg-[#DCFCE7]/70 text-[#15803D] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#22C55E]'
                : 'border-[#E4E2DD] bg-white text-[#57534E] hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E] dark:hover:text-[#F4F3EF]'
            }`}
          >
            <span>Native Script</span>
          </button>
          </div>
        </div>

        <p className="text-[11px] font-medium text-[#57534E] dark:text-[#A8A29E]">
          <span className="font-semibold text-[#15803D] dark:text-[#22C55E]">
            {activeModeMeta.label}:
          </span>{' '}
          {activeModeMeta.description}
        </p>
      </div>

      {/* Input Method Tab Switcher (Paste Chat vs Upload Voice Note / Exported Chat) */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Input method"
          className="inline-flex rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] p-1 dark:border-[#2E2C29] dark:bg-[#141413]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode !== 'audio'}
            disabled={isLoading}
            onClick={() => {
              onModeChange('text');
              window.requestAnimationFrame(() => textareaRef.current?.focus({ preventScroll: true }));
            }}
            className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] disabled:opacity-50 ${
              mode !== 'audio'
                ? 'bg-white font-semibold text-[#18181B] shadow-[0_1px_2px_rgba(24,24,27,0.05)] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]'
                : 'text-[#57534E] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:text-[#F4F3EF]'
            }`}
          >
            <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Paste Chat</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'audio'}
            disabled={isLoading}
            onClick={() => {
              onModeChange('audio');
              window.requestAnimationFrame(() => {
                const btn = document.getElementById('upload-voice-note-btn') as HTMLButtonElement | null;
                btn?.focus({ preventScroll: true });
              });
            }}
            className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] disabled:opacity-50 ${
              mode === 'audio'
                ? 'bg-white font-semibold text-[#18181B] shadow-[0_1px_2px_rgba(24,24,27,0.05)] dark:bg-[#1E1D1B] dark:text-[#F4F3EF]'
                : 'text-[#57534E] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:text-[#F4F3EF]'
            }`}
          >
            <FileAudio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Upload Voice Note / Exported Chat</span>
          </button>
        </div>

        {/* Hand-drawn curved callout arrow pointing toward the input area */}
        <div
          aria-hidden="true"
          className="hidden items-end gap-1.5 pr-1 select-none md:flex"
        >
          <span className="-rotate-2 text-xs font-medium tracking-tight text-[#57534E] italic dark:text-[#A8A29E]">
            Try pasting a screenshot (Ctrl+V)
          </span>
          <svg
            viewBox="0 0 38 26"
            className="h-6 w-8 translate-y-1 text-[#57534E] dark:text-[#A8A29E]"
            fill="none"
          >
            <path
              d="M32 3C24 4 15 11 11 21"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
            <path
              d="M6.5 16.5L10.8 22.2L16.8 18.8"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      {/* Dual-Input Area 1: Text Area */}
      <div className="relative">
        {trimmedNotice && (
          <div
            role="status"
            className="mb-2.5 flex items-start justify-between gap-2 rounded-lg border border-[#15803D]/25 bg-[#DCFCE7]/50 px-3 py-2 text-xs text-[#14532D] dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
              <p className="leading-relaxed font-medium">{trimmedNotice}</p>
            </div>
            <button
              type="button"
              onClick={() => setTrimmedNotice(null)}
              aria-label="Dismiss trim notice"
              className="shrink-0 cursor-pointer rounded p-0.5 text-[#15803D] hover:bg-[#DCFCE7] dark:text-emerald-300 dark:hover:bg-emerald-900/40"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        <label htmlFor="chat-input-textarea" className="sr-only">
          Paste WhatsApp chat messages
        </label>
        {feedbackNotice && (
          <div
            role="status"
            className="pointer-events-none absolute top-3 right-3 z-10 rounded-md border border-[#15803D]/25 bg-[#DCFCE7]/90 px-2.5 py-1 text-[11px] font-semibold text-[#15803D] dark:border-emerald-800 dark:bg-emerald-950/90 dark:text-[#22C55E]"
          >
            {feedbackNotice}
          </div>
        )}
        <textarea
          ref={textareaRef}
          id="chat-input-textarea"
          value={chatText}
          onChange={(e) => {
            onChatTextChange(e.target.value);
            if (mode !== 'text') onModeChange('text');
            if (errorMessage) onDismissError();
          }}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          placeholder={activeModeMeta.placeholder}
          rows={6}
          disabled={isLoading}
          className="w-full resize-y rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] p-4 text-sm leading-relaxed text-[#18181B] placeholder:text-[#A8A29E] transition-colors duration-200 focus:border-[#15803D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#15803D]/15 disabled:opacity-60 dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF] dark:placeholder:text-[#71717A] dark:focus:border-[#22C55E] dark:focus:bg-[#141413]"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E] dark:text-[#A8A29E]">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span
              className={`font-mono tabular-nums ${
                chatText.length > 12000 ? 'font-semibold text-red-600 dark:text-red-400' : ''
              }`}
            >
              {chatText.length.toLocaleString()} / 12,000 chars
            </span>
            {hasCleanableClutter && (
              <button
                type="button"
                onClick={handleManualClean}
                disabled={isLoading}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#15803D]/30 bg-[#DCFCE7]/50 px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D] whitespace-nowrap transition-colors hover:bg-[#DCFCE7] disabled:opacity-50 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-[#22C55E] dark:hover:bg-emerald-950"
              >
                <Eraser className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Clean Timestamps</span>
              </button>
            )}
            {chatText.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (hasExistingResult && onRequestResetWorkspace) {
                    onRequestResetWorkspace();
                    return;
                  }
                  onChatTextChange('');
                  setParsedExport(null);
                  setFeedbackNotice('');
                  setTrimmedNotice(null);
                  setZipMediaHint(false);
                  onDismissError();
                }}
                disabled={isLoading || isUnzipping}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-[#57534E] hover:bg-[#F4F1EA] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:bg-[#272522] dark:hover:text-[#F4F3EF]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            <span className="inline-flex items-center gap-1 text-[11px] text-[#57534E] dark:text-[#A8A29E]">
              <span>Paste screenshot with</span>
              {isMac ? (
                <kbd className={keycapClass}>⌘V</kbd>
              ) : (
                <>
                  <kbd className={keycapClass}>Ctrl</kbd>
                  <span>+</span>
                  <kbd className={keycapClass}>V</kbd>
                </>
              )}
            </span>
            <span className="text-[#D6D3CE] dark:text-[#3F3F46]" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[11px] text-[#57534E] dark:text-[#A8A29E]">
              <kbd className={keycapClass}>{isMac ? '⌘↵' : 'Ctrl + Enter'}</kbd>
              <span>to extract</span>
            </span>
          </div>
        </div>
      </div>

      {/* Dual-Input Area 2: Unified Screenshot, Voice Note & Exported Chat (.txt / .zip) Dropzone */}
      <div
        className={`mt-4 rounded-lg border p-3.5 transition-colors duration-200 ${
          isDragging ||
          mode === 'audio' ||
          isAudioPrimary ||
          isImagePrimary ||
          Boolean(parsedExport) ||
          isUnzipping ||
          isConvertingAudio ||
          isCompressingImage
            ? 'border-[#15803D] bg-[#DCFCE7]/30 dark:border-[#22C55E]/70 dark:bg-emerald-950/25'
            : 'border-dashed border-[#D6D3CD] bg-[#FAF9F6] hover:border-[#A8A29E] dark:border-[#2E2C29] dark:bg-[#141413] dark:hover:border-[#3F3F46]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={FILE_INPUT_ACCEPT}
          onChange={handleFileInputChange}
          className="hidden"
          disabled={isLoading || isUnzipping || isConvertingAudio || isCompressingImage}
        />
        <input
          ref={addMoreImageInputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
          onChange={handleAddMoreImagesInputChange}
          className="hidden"
          disabled={isLoading || isUnzipping || isConvertingAudio || isCompressingImage}
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors duration-200 ${
                selectedAudio ||
                attachedImages.length > 0 ||
                parsedExport ||
                isUnzipping ||
                isConvertingAudio ||
                isCompressingImage
                  ? 'border-[#15803D]/30 bg-white text-[#15803D] shadow-[0_1px_2px_rgba(24,24,27,0.04)] dark:border-emerald-800 dark:bg-[#1E1D1B] dark:text-[#22C55E]'
                  : 'border-[#E4E2DD] bg-white text-[#57534E] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E]'
              }`}
            >
              {isUnzipping || isConvertingAudio || isCompressingImage ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : attachedImages.length > 0 ? (
                <ImageIcon className="h-4 w-4" aria-hidden="true" />
              ) : selectedAudio ? (
                <SoundwaveBars active />
              ) : parsedExport ? (
                <FileText className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Upload className="h-4 w-4" aria-hidden="true" />
              )}
            </div>

            <div className="min-w-0">
              {isUnzipping ? (
                <div role="status" className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#15803D] dark:text-[#22C55E]">
                    Unzipping WhatsApp export locally...
                  </span>
                </div>
              ) : isConvertingAudio ? (
                <div role="status" className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#15803D] dark:text-[#22C55E]">
                    Normalizing audio to 16kHz WAV locally...
                  </span>
                </div>
              ) : isCompressingImage ? (
                <div role="status" className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#15803D] dark:text-[#22C55E]">
                    Compressing screenshot(s) locally...
                  </span>
                </div>
              ) : attachedImages.length > 0 ? (
                <div className="space-y-1">
                  <p className="truncate text-xs font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                    {attachedImages.length === 1
                      ? attachedImages[0].name
                      : `${attachedImages.length} / ${MAX_ATTACHED_IMAGES} Screenshots attached`}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                    <span className="font-mono font-semibold text-[#15803D] dark:text-[#22C55E]">
                      {attachedImages.length === 1
                        ? attachedImages[0].formatLabel
                        : `Order #1 → #${attachedImages.length}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatFileSize(totalImagesBytes)} total
                    </span>
                  </div>
                </div>
              ) : selectedAudio ? (
                <div className="space-y-1">
                  <p className="truncate text-xs font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                    {selectedAudio.name}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-md border border-[#15803D]/30 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-[#15803D] whitespace-nowrap dark:border-emerald-800 dark:bg-[#1E1D1B] dark:text-[#22C55E]">
                      {selectedAudio.formatLabel}
                    </span>
                    <span className="font-mono text-[11px] text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                      {formatFileSize(selectedAudio.size)}
                    </span>
                  </div>
                </div>
              ) : parsedExport ? (
                <div className="space-y-0.5">
                  <p className="truncate font-mono text-xs font-semibold text-[#18181B] tabular-nums dark:text-[#F4F3EF]">
                    {parsedExport.fileName} • {formatFileSize(parsedExport.fileSizeBytes ?? parsedExport.totalRawChars)} • {parsedExport.totalRawLines.toLocaleString()} lines
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                    <span className="font-semibold text-[#15803D] dark:text-[#22C55E]">
                      {parsedExport.source === 'zip' ? 'ZIP → TXT' : 'UTF-8 TXT'}
                    </span>
                    <span aria-hidden="true">•</span>
                    <span>
                      {parsedExport.totalMessages.toLocaleString()} msgs
                    </span>
                    {parsedExport.earliestMs !== null && parsedExport.latestMs !== null && (
                      <>
                        <span aria-hidden="true">•</span>
                        <span>{formatShortDateSpan(parsedExport.earliestMs, parsedExport.latestMs)}</span>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                    Drop a WhatsApp voice note (.opus, .m4a) or exported chat (.txt, .zip) — Paste screenshot with{' '}
                    {isMac ? (
                      <kbd className={keycapClass}>⌘V</kbd>
                    ) : (
                      <>
                        <kbd className={keycapClass}>Ctrl</kbd>
                        <span className="mx-0.5 text-[#57534E] dark:text-[#A8A29E]">+</span>
                        <kbd className={keycapClass}>V</kbd>
                      </>
                    )}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                    PNG/JPG/WebP (up to 5) • .opus • .ogg • .m4a • .mp3 • .wav • .txt • .zip
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {parsedExport && !selectedAudio && attachedImages.length === 0 && (
              <>
                <button
                  type="button"
                  onClick={() => textareaRef.current?.focus()}
                  disabled={isLoading}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-lg border border-[#15803D]/35 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#15803D] whitespace-nowrap transition-colors hover:bg-[#DCFCE7]/50 dark:border-emerald-800 dark:bg-[#1E1D1B] dark:text-[#22C55E]"
                >
                  <span>Preview / Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setParsedExport(null);
                    setTrimmedNotice(null);
                    setZipMediaHint(false);
                    onChatTextChange('');
                  }}
                  disabled={isLoading}
                  aria-label="Remove attached chat file"
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-lg border border-[#E4E2DD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E] dark:hover:text-red-400"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </>
            )}

            {attachedImages.length > 0 && mode === 'text' && chatText.trim().length > 0 && (
              <button
                type="button"
                onClick={() => onModeChange('image')}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#15803D]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#15803D] whitespace-nowrap hover:bg-[#DCFCE7]/50 dark:border-emerald-800 dark:bg-[#1E1D1B] dark:text-[#22C55E]"
              >
                <span>Use {attachedImages.length > 1 ? 'Screenshots' : 'Screenshot'}</span>
              </button>
            )}

            {selectedAudio && (
              <>
                {mode === 'text' && chatText.trim().length > 0 ? (
                  <button
                    type="button"
                    onClick={() => onModeChange('audio')}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#15803D]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#15803D] whitespace-nowrap hover:bg-[#DCFCE7]/50 dark:border-emerald-800 dark:bg-[#1E1D1B] dark:text-[#22C55E]"
                  >
                    <span>Use Audio</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={removeAudio}
                  disabled={isLoading || isConvertingAudio}
                  aria-label="Remove attached audio"
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-lg border border-[#E4E2DD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#57534E] whitespace-nowrap transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E] dark:hover:text-red-400"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </>
            )}

            <button
              id="upload-voice-note-btn"
              type="button"
              disabled={isLoading || isUnzipping || isConvertingAudio || isCompressingImage}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#15803D]/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#15803D] whitespace-nowrap transition-colors hover:bg-[#DCFCE7]/50 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:border-emerald-800 dark:bg-[#1E1D1B] dark:text-[#22C55E] dark:hover:bg-emerald-950/60"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Upload Screenshots / Voice / Chat</span>
            </button>
          </div>
        </div>

        {/* Smart Time-Range Slicer for .txt & .zip WhatsApp Exports */}
        {parsedExport && sliceOptions && activeSliceMeta && (
          <div className="mt-3 space-y-2.5 border-t border-[#E4E2DD]/70 pt-3 dark:border-[#2E2C29]">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                <Clock
                  className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#22C55E]"
                  aria-hidden="true"
                />
                <span>Smart Time-Range Slicer</span>
              </div>

              <div
                role="radiogroup"
                aria-label="Chat export time range slice"
                className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E4E2DD] bg-white p-1 dark:border-[#2E2C29] dark:bg-[#141413]"
              >
                {sliceOptions.map((opt) => {
                  const isActive = slicePreset === opt.preset;
                  const isTimePreset = opt.preset === 'last_24h' || opt.preset === 'last_7d';
                  const disabledNoTs = isTimePreset && parsedExport.timestampedMessages === 0;
                  return (
                    <button
                      key={opt.preset}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      disabled={isLoading || disabledNoTs}
                      onClick={() => handleSelectSlicePreset(opt.preset)}
                      title={
                        disabledNoTs
                          ? 'No WhatsApp timestamps detected in this file'
                          : `Slice to ${opt.label} (${opt.result.selectedMessageCount} msgs)`
                      }
                      className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] disabled:cursor-not-allowed disabled:opacity-45 ${
                        isActive
                          ? 'bg-[#15803D] font-semibold text-white dark:bg-[#22C55E] dark:text-[#09090B]'
                          : 'text-[#57534E] hover:bg-[#FAF9F6] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:bg-[#272522] dark:hover:text-[#F4F3EF]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isActive
                            ? 'text-white/90 dark:text-[#09090B]/85'
                            : 'text-[#57534E]/80 dark:text-[#A8A29E]/80'
                        }`}
                      >
                        ({opt.result.selectedMessageCount})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#57534E] tabular-nums dark:text-[#A8A29E]">
              <span className="font-medium text-[#18181B] dark:text-[#F4F3EF]">
                {activeSliceMeta.selectedMessageCount.toLocaleString()} messages loaded
              </span>
              {activeSliceMeta.windowStartMs !== null && activeSliceMeta.windowEndMs !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {formatShortDateSpan(activeSliceMeta.windowStartMs, activeSliceMeta.windowEndMs)}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono">
                {activeSliceMeta.charCount.toLocaleString()} chars
              </span>
              {activeSliceMeta.estimatedTokensSavedPct > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#15803D] dark:text-[#22C55E]">
                    ~{activeSliceMeta.estimatedTokensSavedPct}% tokens saved
                  </span>
                </>
              )}
              {activeSliceMeta.wasCappedForLimit && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 dark:text-amber-300">
                    Trimmed oldest msgs in range to fit 12,000 char window
                  </span>
                </>
              )}
            </div>
          </div>
        )}

        {/* Multi-Screenshot Filmstrip Preview & Reordering Strip */}
        {attachedImages.length > 0 && (
          <div className="mt-3 space-y-2.5 border-t border-[#E4E2DD]/70 pt-3 dark:border-[#2E2C29]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-[#57534E] dark:text-[#A8A29E]">
                <span className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                  Reading sequence (#1 → #{attachedImages.length}):
                </span>{' '}
                Use ← / → or drag thumbnails to match chronological order.
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={
                    isLoading ||
                    isCompressingImage ||
                    attachedImages.length >= MAX_ATTACHED_IMAGES
                  }
                  onClick={() => {
                    if (attachedImages.length >= MAX_ATTACHED_IMAGES) {
                      const msg = 'Maximum 5 screenshots allowed per extraction.';
                      showSampleNotice(msg);
                      onNotify?.(msg);
                      return;
                    }
                    addMoreImageInputRef.current?.click();
                  }}
                  className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-md border border-[#15803D]/35 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#15803D] whitespace-nowrap transition-colors hover:bg-[#DCFCE7]/50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-800 dark:bg-[#1E1D1B] dark:text-[#22C55E] dark:hover:bg-emerald-950/60"
                >
                  <Plus className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>
                    Add More ({attachedImages.length}/{MAX_ATTACHED_IMAGES})
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isLoading || isCompressingImage}
                  onClick={clearAllImages}
                  className="cursor-pointer rounded-md px-2 py-1 text-[11px] font-semibold text-[#57534E] underline-offset-2 transition-colors hover:text-red-700 hover:underline disabled:opacity-50 dark:text-[#A8A29E] dark:hover:text-red-400"
                >
                  Clear All
                </button>
              </div>
            </div>

            <div className="flex gap-2.5 overflow-x-auto pb-1.5 snap-x sm:grid sm:grid-cols-3 md:grid-cols-5 sm:overflow-visible sm:pb-0">
              {attachedImages.map((img, idx) => (
                <div
                  key={img.id}
                  draggable={!isLoading && attachedImages.length > 1}
                  onDragStart={(e) => {
                    setDraggedImageIdx(idx);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(idx));
                  }}
                  onDragOver={(e) => {
                    if (draggedImageIdx === null) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                  }}
                  onDrop={(e) => {
                    if (draggedImageIdx === null) return;
                    e.preventDefault();
                    e.stopPropagation();
                    moveImage(draggedImageIdx, idx);
                    setDraggedImageIdx(null);
                  }}
                  onDragEnd={() => setDraggedImageIdx(null)}
                  className={`group relative flex min-w-[138px] snap-start flex-col overflow-hidden rounded-lg border bg-white shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors sm:min-w-0 dark:bg-[#1E1D1B] ${
                    draggedImageIdx === idx
                      ? 'border-[#15803D] opacity-65 ring-2 ring-[#15803D]/30 dark:border-[#22C55E]'
                      : 'border-[#E4E2DD] hover:border-[#15803D]/50 dark:border-[#2E2C29] dark:hover:border-emerald-800'
                  }`}
                >
                  {/* Thumbnail with #N Badge & Remove Button */}
                  <div className="relative h-28 w-full overflow-hidden bg-[#FAF9F6] dark:bg-[#141413]">
                    <img
                      src={img.url}
                      alt={`Screenshot #${idx + 1}: ${img.name}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top"
                    />
                    <span className="absolute top-1.5 left-1.5 inline-flex items-center rounded-md bg-[#18181B]/85 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-xs">
                      #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeImageById(img.id)}
                      disabled={isLoading || isCompressingImage}
                      aria-label={`Remove screenshot #${idx + 1}`}
                      title={`Remove screenshot #${idx + 1}`}
                      className="absolute top-1.5 right-1.5 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-[#18181B]/80 text-white transition-colors hover:bg-red-600 disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Compact Meta + Left/Right Reorder Controls */}
                  <div className="flex flex-1 flex-col justify-between gap-1.5 p-2">
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                        {img.name}
                      </p>
                      <p className="font-mono text-[10px] text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                        {formatFileSize(img.size)}
                      </p>
                    </div>

                    {attachedImages.length > 1 && (
                      <div className="flex items-center justify-between gap-1 border-t border-[#E4E2DD]/60 pt-1.5 dark:border-[#2E2C29]">
                        <button
                          type="button"
                          onClick={() => moveImage(idx, idx - 1)}
                          disabled={isLoading || idx === 0}
                          aria-label={`Move screenshot #${idx + 1} earlier`}
                          title="Move earlier"
                          className="inline-flex h-6 flex-1 cursor-pointer items-center justify-center rounded-md border border-[#E4E2DD] bg-[#FAF9F6] text-[#57534E] transition-colors hover:border-[#15803D]/40 hover:bg-[#DCFCE7]/50 hover:text-[#15803D] disabled:cursor-not-allowed disabled:opacity-35 dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E] dark:hover:text-[#22C55E]"
                        >
                          <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveImage(idx, idx + 1)}
                          disabled={isLoading || idx === attachedImages.length - 1}
                          aria-label={`Move screenshot #${idx + 1} later`}
                          title="Move later"
                          className="inline-flex h-6 flex-1 cursor-pointer items-center justify-center rounded-md border border-[#E4E2DD] bg-[#FAF9F6] text-[#57534E] transition-colors hover:border-[#15803D]/40 hover:bg-[#DCFCE7]/50 hover:text-[#15803D] disabled:cursor-not-allowed disabled:opacity-35 dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#A8A29E] dark:hover:text-[#22C55E]"
                        >
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Audio Playback Preview */}
        {selectedAudio && (
          <div className="mt-3 border-t border-[#E4E2DD]/70 pt-3 dark:border-[#2E2C29]">
            {previewError ? (
              <div className="flex items-center gap-2 rounded-lg border border-[#E4E2DD] bg-white px-3 py-2 text-xs font-medium text-[#15803D] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#22C55E]">
                <FileAudio className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>WhatsApp Opus/M4A voice note attached — ready for Gemini extraction</span>
              </div>
            ) : (
              <audio
                controls
                preload="metadata"
                src={selectedAudio.url}
                onError={() => setPreviewError(true)}
                className="h-9 w-full"
              />
            )}
          </div>
        )}

        {zipMediaHint && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#15803D]/25 bg-white px-3 py-1.5 text-[11px] text-[#15803D] dark:border-emerald-900/50 dark:bg-[#1E1D1B] dark:text-[#22C55E]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Tip: For fastest results, choose &lsquo;Without Media&rsquo; when exporting from WhatsApp.</span>
            </span>
            <button
              type="button"
              onClick={() => setZipMediaHint(false)}
              aria-label="Dismiss export tip"
              className="shrink-0 cursor-pointer rounded p-0.5 hover:bg-[#DCFCE7]/50 dark:hover:bg-emerald-950/50"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Collapsible Voice Note, Screenshot & Exported Chat Help Guide */}
        <div className="mt-3 border-t border-[#E4E2DD]/70 pt-2.5 dark:border-[#2E2C29]">
          <button
            type="button"
            aria-expanded={showVoiceHelp}
            aria-controls="whatsapp-voice-guide"
            onClick={() => setShowVoiceHelp((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg py-1 text-xs font-medium text-[#57534E] transition-colors hover:text-[#15803D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:text-[#A8A29E] dark:hover:text-[#22C55E]"
          >
            <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
            <span>Need help? How to upload a screenshot, voice note, or chat</span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                showVoiceHelp ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {showVoiceHelp && (
            <div
              id="whatsapp-voice-guide"
              className="mt-2.5 rounded-lg border border-[#E4E2DD] bg-white p-3.5 text-xs transition-all dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
            >
              <ol className="space-y-2 border-b border-[#E4E2DD]/70 pb-3 text-[12px] leading-relaxed text-[#57534E] dark:border-[#2E2C29] dark:text-[#A8A29E]">
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#DCFCE7] text-[11px] font-bold text-[#15803D] dark:bg-emerald-950 dark:text-[#22C55E]">
                    1
                  </span>
                  <span>
                    <strong className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">Multi-Screenshots (Up to 5):</strong>{' '}
                    Press <code className="rounded bg-[#FAF9F6] px-1 py-0.5 font-mono text-[11px] text-[#15803D] dark:bg-[#141413] dark:text-[#22C55E]">Ctrl+V</code> / <code className="rounded bg-[#FAF9F6] px-1 py-0.5 font-mono text-[11px] text-[#15803D] dark:bg-[#141413] dark:text-[#22C55E]">Cmd+V</code> repeatedly or upload 1–5 sequential chat screens, multi-page kacha bills, wedding invites, or PNR tickets.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#DCFCE7] text-[11px] font-bold text-[#15803D] dark:bg-emerald-950 dark:text-[#22C55E]">
                    2
                  </span>
                  <span>
                    <strong className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">Voice Note:</strong>{' '}
                    Long-press voice note &rarr; Share &rarr; Save to Files (
                    <code className="rounded bg-[#FAF9F6] px-1 py-0.5 font-mono text-[11px] text-[#15803D] dark:bg-[#141413] dark:text-[#22C55E]">.opus</code>
                    {' / '}
                    <code className="rounded bg-[#FAF9F6] px-1 py-0.5 font-mono text-[11px] text-[#15803D] dark:bg-[#141413] dark:text-[#22C55E]">.m4a</code>
                    ).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#DCFCE7] text-[11px] font-bold text-[#15803D] dark:bg-emerald-950 dark:text-[#22C55E]">
                    3
                  </span>
                  <span>
                    <strong className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">Exported Chat:</strong>{' '}
                    Open Chat &rarr; Tap Name &rarr; 3 Dots (<code className="font-mono">···</code>) &rarr; Export Chat &rarr; Without Media (
                    <code className="rounded bg-[#FAF9F6] px-1 py-0.5 font-mono text-[11px] text-[#15803D] dark:bg-[#141413] dark:text-[#22C55E]">.txt</code>
                    {' / '}
                    <code className="rounded bg-[#FAF9F6] px-1 py-0.5 font-mono text-[11px] text-[#15803D] dark:bg-[#141413] dark:text-[#22C55E]">.zip</code>
                    ).
                  </span>
                </li>
              </ol>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pb-2">
                <p className="text-[11px] font-semibold text-[#18181B] dark:text-[#F4F3EF]">
                  Device steps for voice notes
                </p>

                <div
                  role="tablist"
                  aria-label="Phone platform instructions"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] p-0.5 dark:border-[#2E2C29] dark:bg-[#141413]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={helpPlatform === 'android'}
                    onClick={() => setHelpPlatform('android')}
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      helpPlatform === 'android'
                        ? 'bg-white text-[#15803D] shadow-[0_1px_2px_rgba(24,24,27,0.05)] dark:bg-[#1E1D1B] dark:text-[#22C55E]'
                        : 'text-[#57534E] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:text-[#F4F3EF]'
                    }`}
                  >
                    Android
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={helpPlatform === 'ios'}
                    onClick={() => setHelpPlatform('ios')}
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      helpPlatform === 'ios'
                        ? 'bg-white text-[#15803D] shadow-[0_1px_2px_rgba(24,24,27,0.05)] dark:bg-[#1E1D1B] dark:text-[#22C55E]'
                        : 'text-[#57534E] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:text-[#F4F3EF]'
                    }`}
                  >
                    iPhone (iOS)
                  </button>
                </div>
              </div>

              {helpPlatform === 'android' ? (
                <p className="text-[11px] leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
                  Long-press voice note &rarr; tap the <strong className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">Share icon</strong> (three connected dots) &rarr; save to <strong className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">Files / Downloads</strong>, then select that <code className="font-mono">.opus</code> or <code className="font-mono">.ogg</code> file above.
                </p>
              ) : (
                <p className="text-[11px] leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
                  Long-press voice note &rarr; tap <strong className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">Forward</strong> &rarr; tap <strong className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">Share</strong> (bottom-right) &rarr; <strong className="font-semibold text-[#18181B] dark:text-[#F4F3EF]">Save to Files</strong>, then pick the <code className="font-mono">.m4a</code> file above.
                </p>
              )}

              <p className="mt-2.5 border-t border-[#E4E2DD]/70 pt-2 text-[11px] italic text-[#57534E] dark:border-[#2E2C29] dark:text-[#A8A29E]">
                Tip: Using WhatsApp Web on a laptop? Click the down-arrow (⌄) on any voice message and select Download.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Quick-Try Sample Chat Presets */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-[#57534E] dark:text-[#A8A29E]">
          Try a real Indian chat:
        </span>
        {MODE_SAMPLE_PRESETS.slice(0, 4).map((preset) => (
          <button
            key={preset.id}
            type="button"
            disabled={isLoading}
            onClick={() => applyQuickSample(preset.label, preset.text, preset.mode)}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-[#18181B] whitespace-nowrap transition-colors hover:border-[#15803D]/40 hover:bg-[#DCFCE7]/40 hover:text-[#15803D] disabled:opacity-50 dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF] dark:hover:border-emerald-800 dark:hover:text-[#22C55E]"
          >
            <span>{preset.label}</span>
          </button>
        ))}

        <button
          type="button"
          disabled={isLoading}
          onClick={handleCycleMoreSamples}
          className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-transparent px-2.5 py-1.5 text-xs font-medium text-[#57534E] whitespace-nowrap transition-colors hover:bg-[#FAF9F6] hover:text-[#18181B] disabled:opacity-50 dark:text-[#A8A29E] dark:hover:bg-[#272522] dark:hover:text-[#F4F3EF]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#15803D] dark:text-[#22C55E]" aria-hidden="true" />
          <span>More Samples</span>
        </button>
      </div>

      {/* Warning / Error Alert Banner */}
      {errorMessage && (
        <div
          role="alert"
          className={`mt-4 flex items-start justify-between gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${
            errorTone === 'warning'
              ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
              : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
          }`}
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="leading-relaxed font-medium">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss notification"
            className="shrink-0 cursor-pointer rounded p-1 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Client-Side PII Redaction Filter Toggle Bar */}
      <div className="mt-4 rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] px-3.5 py-2.5 transition-colors duration-200 dark:border-[#2E2C29] dark:bg-[#141413]">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <button
              id="pii-mask-toggle"
              type="button"
              role="switch"
              aria-checked={maskPiiEnabled}
              disabled={isLoading}
              onClick={() => onMaskPiiEnabledChange(!maskPiiEnabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] disabled:opacity-50 ${
                maskPiiEnabled
                  ? 'border-[#15803D] bg-[#15803D] dark:border-[#22C55E] dark:bg-[#15803D]'
                  : 'border-[#D6D3CE] bg-[#E5E2DC] dark:border-[#3F3F46] dark:bg-[#272522]'
              }`}
            >
              <span className="sr-only">
                Auto-Mask Sensitive Info (Phone numbers, Bank Accounts &amp; Emails)
              </span>
              <span
                aria-hidden="true"
                className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                  maskPiiEnabled ? 'translate-x-5' : 'translate-x-1'
                }`}
              />
            </button>

            <label
              htmlFor="pii-mask-toggle"
              className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#18181B] select-none dark:text-[#F4F3EF]"
            >
              <ShieldCheck
                className={`h-4 w-4 shrink-0 ${
                  maskPiiEnabled
                    ? 'text-[#15803D] dark:text-[#22C55E]'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
                aria-hidden="true"
              />
              <span>Auto-Mask Sensitive Info (Phone numbers, Bank Accounts &amp; Emails)</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 pl-13 sm:pl-0">
            {hasTextContent ? (
              maskPiiEnabled ? (
                hasDetectedPii ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[#15803D]/25 bg-[#DCFCE7]/70 px-2 py-0.5 text-[11px] font-semibold text-[#15803D] tabular-nums dark:border-[#22C55E]/30 dark:bg-[#14532D]/40 dark:text-[#22C55E]">
                      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>
                        {piiScan.totalMasked} sensitive{' '}
                        {piiScan.totalMasked === 1 ? 'item' : 'items'} masked before sending
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsMaskPreviewOpen(true)}
                      disabled={isLoading}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-[#15803D] underline decoration-[#15803D]/50 underline-offset-2 transition-colors hover:text-[#166534] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:text-[#22C55E] dark:hover:text-[#86EFAC]"
                    >
                      <Eye className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>Preview masked text</span>
                    </button>
                  </>
                ) : (
                  <span className="text-[11px] font-medium text-[#15803D] dark:text-[#22C55E]">
                    No phone numbers, accounts, or emails detected
                  </span>
                )
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300">
                  <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Masking off — raw text will be sent</span>
                </span>
              )
            ) : (
              <span className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                Runs locally before sending
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Output Language & Script Segmented Toggle */}
      <div className="mt-3.5 rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] px-3.5 py-2.5 transition-colors duration-200 dark:border-[#2E2C29] dark:bg-[#141413]">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B] whitespace-nowrap dark:text-[#F4F3EF]">
              <Languages
                className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#22C55E]"
                aria-hidden="true"
              />
              <span>Output Language:</span>
            </span>

            <div
              role="radiogroup"
              aria-label="Output Language"
              className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E4E2DD] bg-white p-1 dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
            >
              {OUTPUT_LANGUAGE_OPTIONS.map((opt) => {
                const isSelected = outputLanguage === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    title={opt.hint}
                    disabled={isLoading}
                    onClick={() => onOutputLanguageChange(opt.value)}
                    className={`inline-flex min-h-[32px] cursor-pointer items-center rounded-md px-2.5 py-1 text-xs leading-snug font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] disabled:opacity-50 ${
                      isSelected
                        ? 'bg-[#DCFCE7]/80 font-semibold text-[#15803D] dark:bg-[#14532D]/50 dark:text-[#22C55E]'
                        : 'text-[#57534E] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:text-[#F4F3EF]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {hasExistingResult &&
            resultOutputLanguage &&
            outputLanguage !== resultOutputLanguage &&
            onReextractInLanguage && (
              <button
                type="button"
                disabled={isLoading}
                onClick={() => onReextractInLanguage(outputLanguage)}
                className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-lg border border-[#15803D]/30 bg-[#DCFCE7]/60 px-3 py-1.5 text-xs leading-snug font-semibold text-[#15803D] whitespace-nowrap transition-colors hover:bg-[#DCFCE7] disabled:opacity-50 lg:self-auto dark:border-[#22C55E]/35 dark:bg-[#14532D]/40 dark:text-[#22C55E] dark:hover:bg-[#14532D]/70"
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Re-extract in{' '}
                  {OUTPUT_LANGUAGE_OPTIONS.find((o) => o.value === outputLanguage)?.label ??
                    outputLanguage}
                </span>
              </button>
            )}
        </div>

        <p className="mt-1.5 text-[11px] leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
          Supports voice notes &amp; chats in Hindi, Hinglish, Marathi, Tamil, Telugu, Bengali, Gujarati &amp; more.
        </p>
      </div>

      {/* Full-Width Primary CTA Button */}
      <button
        ref={extractButtonRef}
        type="button"
        onClick={onExtract}
        disabled={isLoading || isUnzipping || isConvertingAudio || isCompressingImage}
        className="mt-4 inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#15803D] px-6 py-3 text-sm font-semibold text-white whitespace-nowrap shadow-[0_1px_2px_rgba(24,24,27,0.08)] transition-colors hover:bg-[#166534] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D]"
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            <span className="truncate">{HUMAN_LOADING_MESSAGES[loadingMessageIdx]}</span>
          </>
        ) : (
          <>
            <span>
              {isImagePrimary && attachedImages.length > 1
                ? `Extract Tasks & Draft Reply (${attachedImages.length} Screenshots)`
                : 'Extract Tasks & Draft Reply'}
            </span>
            <kbd className={`hidden sm:inline-flex ${keycapClass}`}>
              {isMac ? '⌘↵' : 'Ctrl + Enter'}
            </kbd>
          </>
        )}
      </button>

      {/* Plain-English Trust Line */}
      <p className="mt-2.5 text-center text-xs text-[#57534E] dark:text-[#A8A29E]">
        No login required • Nothing saved on our servers • Works with Hinglish
      </p>

      {/* Conditional Temporary API Key Fallback Card (shown only on MISSING_API_KEY) */}
      {showApiKeyFallback && (
        <div
          role="region"
          aria-label="Temporary Gemini API key fallback"
          className="mt-3 rounded-lg border border-amber-200 bg-amber-50/90 p-3.5 text-left dark:border-amber-900/60 dark:bg-amber-950/35"
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-xs font-bold text-[#18181B] dark:text-[#F4F3EF]">
                Server API Key Not Configured Yet
              </h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
                Add <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[10px] font-semibold dark:bg-[#1E1D1B]">GEMINI_API_KEY</code> in Cloudflare Worker Settings, or paste a temporary Gemini API key below to test immediately:
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!tempApiKey.trim() || isLoading) return;
                  onRetryWithTempApiKey?.(tempApiKey);
                }}
                className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center"
              >
                <label htmlFor="temp-gemini-api-key" className="sr-only">
                  Temporary Gemini API key
                </label>
                <input
                  id="temp-gemini-api-key"
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  value={tempApiKey}
                  disabled={isLoading}
                  onChange={(e) => onTempApiKeyChange?.(e.target.value)}
                  placeholder="Paste Gemini API key (AIza...)"
                  className="min-h-[38px] w-full flex-1 rounded-lg border border-[#E4E2DD] bg-white px-3 py-1.5 font-mono text-xs text-[#18181B] placeholder:font-sans placeholder:text-[#A8A29E] focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/15 disabled:opacity-60 dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF] dark:placeholder:text-[#71717A]"
                />
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="submit"
                    disabled={isLoading || !tempApiKey.trim()}
                    className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg bg-[#15803D] px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Use Key &amp; Extract
                  </button>
                  {tempApiKey && (
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => onTempApiKeyChange?.('')}
                      className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg border border-[#E4E2DD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:bg-[#FAF9F6] disabled:opacity-50 dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#A8A29E]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </form>
              <p className="mt-1.5 text-[10px] text-[#57534E] dark:text-[#A8A29E]">
                Stored only in this browser tab&apos;s sessionStorage and sent directly via <code className="font-mono">x-gemini-api-key</code> to your Worker.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Interactive "Preview Masked Text" Modal */}
      {isMaskPreviewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setIsMaskPreviewOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="masked-preview-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl overflow-hidden rounded-[10px] border border-[#E4E2DD] bg-white shadow-xl dark:border-[#2E2C29] dark:bg-[#1E1D1B]"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E4E2DD] px-5 py-4 dark:border-[#2E2C29]">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#15803D] dark:bg-[#14532D]/60 dark:text-[#22C55E]">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="masked-preview-title"
                    className="text-sm font-bold text-[#18181B] dark:text-[#F4F3EF]"
                  >
                    Preview Masked Text Sent to AI
                  </h2>
                  <p className="text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                    Original phone numbers, bank/card numbers, and emails never leave your browser.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMaskPreviewOpen(false)}
                aria-label="Close masked text preview"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#57534E] transition-colors hover:bg-[#FAF9F6] hover:text-[#18181B] dark:text-[#A8A29E] dark:hover:bg-[#272522] dark:hover:text-[#F4F3EF]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3 p-5">
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#57534E] tabular-nums dark:text-[#A8A29E]">
                <span className="font-semibold text-[#15803D] dark:text-[#22C55E]">
                  {piiScan.totalMasked} masked total
                </span>
                <span aria-hidden="true">·</span>
                <span>Phones: {piiScan.counts.phones}</span>
                <span aria-hidden="true">·</span>
                <span>Accounts/Cards: {piiScan.counts.accounts}</span>
                <span aria-hidden="true">·</span>
                <span>Emails: {piiScan.counts.emails}</span>
              </div>

              <div className="max-h-72 overflow-y-auto rounded-lg border border-[#E4E2DD] bg-[#FAF9F6] p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-[#18181B] dark:border-[#2E2C29] dark:bg-[#141413] dark:text-[#F4F3EF]">
                {piiScan.maskedText
                  .split(/(\[(?:PHONE|ACCOUNT|EMAIL)_MASKED\])/g)
                  .map((segment, index) => {
                    if (
                      segment === '[PHONE_MASKED]' ||
                      segment === '[ACCOUNT_MASKED]' ||
                      segment === '[EMAIL_MASKED]'
                    ) {
                      return (
                        <span
                          key={index}
                          className="mx-0.5 inline-block rounded-md border border-[#15803D]/30 bg-[#DCFCE7]/80 px-1.5 py-0.5 text-[11px] font-bold text-[#15803D] dark:border-[#22C55E]/40 dark:bg-[#14532D]/60 dark:text-[#22C55E]"
                        >
                          {segment}
                        </span>
                      );
                    }
                    return <span key={index}>{segment}</span>;
                  })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#E4E2DD] bg-[#FAF9F6] px-5 py-3.5 dark:border-[#2E2C29] dark:bg-[#141413]">
              <button
                type="button"
                onClick={() => setIsMaskPreviewOpen(false)}
                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg border border-[#E4E2DD] bg-white px-4 py-2 text-xs font-semibold text-[#18181B] transition-colors hover:bg-[#FAF9F6] dark:border-[#2E2C29] dark:bg-[#1E1D1B] dark:text-[#F4F3EF] dark:hover:bg-[#272522]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMaskPreviewOpen(false);
                  onExtract();
                }}
                disabled={isLoading}
                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#166534] disabled:opacity-60"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Extract with Masked Text</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
