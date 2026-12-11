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
      "Paste any WhatsApp chat or forward (e.g., 'Bhai kal subah 11 baje client call hai, Amit deck bhej dega, ₹1,500 advance bhi bhejna hai...')",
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
          className={`h-3.5 w-[2.5px] rounded-full transition-transform ${
            active ? `bg-[#059669] dark:bg-[#25D366] ${cls}` : `bg-slate-400/70 dark:bg-slate-500 ${cls}`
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
  const attachedImagesRef = useRef<SelectedImage[]>(attachedImages);
  attachedImagesRef.current = attachedImages;

  const [isDragging, setIsDragging] = useState(false);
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
  ): boolean => {
    const parsed = parseWhatsAppExport(rawText, { fileName, source });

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
      applyParsedExport(rawText, file.name, 'txt');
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

      applyParsedExport(rawText, extractedFileName, 'zip', `${file.name} → ${extractedFileName}`);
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
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isLoading) {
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

  return (
    <section
      id="input-studio"
      aria-label="Command input box"
      onDragEnter={handleCardDragEnter}
      onDragOver={handleCardDragOver}
      onDragLeave={handleCardDragLeave}
      onDrop={handleCardDrop}
      className={`relative scroll-mt-20 scroll-mb-28 rounded-2xl border bg-white p-4 shadow-sm transition-all duration-200 hover:shadow-md sm:p-6 dark:bg-[#111827] rose:bg-white ${
        isHighlighted
          ? 'border-[#059669] ring-2 ring-[#25D366]/70 shadow-[0_0_0_4px_rgba(37,211,102,0.16)] dark:border-[#10B981] rose:border-[#E11D48] rose:ring-[#E11D48]/35'
          : 'border-[#E2E8F0] dark:border-[#1E293B] rose:border-[#FECDD3]'
      }`}
    >
      {isDragging && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#059669] bg-emerald-50/92 p-6 text-center backdrop-blur-[2px] dark:border-[#10B981] dark:bg-emerald-950/90 rose:border-[#E11D48] rose:bg-rose-50/92"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#059669] shadow-sm dark:bg-[#111827] dark:text-[#10B981] rose:text-[#E11D48]">
            <ImageIcon className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
            Drop up to 5 screenshots, a voice note, or exported chat (.txt / .zip)
          </p>
          <p className="mt-1 text-xs text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
            Processed &amp; compressed locally in your browser — no microphone access needed
          </p>
        </div>
      )}
      {/* Top Bar: 7 Culturally Tailored Mode Pills + Compact Dialect & Native Script Controls */}
      <div className="mb-4 flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-[#1E293B] rose:border-[#FECDD3]/60">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between">
          <div
            id="mode-pill-selector"
            role="tablist"
            aria-label="Workspace context mode"
            className="flex scroll-mt-24 items-center gap-1 overflow-x-auto rounded-xl bg-slate-100/90 p-1 sm:flex-wrap dark:bg-[#090D16] rose:bg-rose-100/60"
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
                  className={`inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] disabled:opacity-50 rose:focus-visible:outline-[#E11D48] ${
                    active
                      ? 'bg-white font-semibold text-[#0F172A] shadow-xs dark:bg-[#111827] dark:text-[#F8FAFC] rose:bg-white rose:text-[#E11D48]'
                      : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] rose:text-[#645359] rose:hover:text-[#1E1B1E]'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      active
                        ? 'text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]'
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
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 transition-colors duration-200 dark:border-[#1E293B] dark:bg-[#090D16] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/70">
            <Globe className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
            <label htmlFor="dialect-select" className="sr-only">
              Language and dialect preset
            </label>
            <select
              id="dialect-select"
              value={dialectPreset}
              disabled={isLoading}
              onChange={(e) => onDialectPresetChange(e.target.value as DialectPreset)}
              className="cursor-pointer bg-transparent py-1 text-xs font-medium text-[#0F172A] focus:outline-none dark:text-[#F8FAFC] rose:text-[#1E1B1E]"
            >
              {DIALECT_OPTIONS.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  className="bg-white text-[#0F172A] dark:bg-[#111827] dark:text-[#F8FAFC] rose:bg-white rose:text-[#1E1B1E]"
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
            className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] disabled:opacity-50 rose:focus-visible:outline-[#E11D48] ${
              includeNativeScript
                ? 'border-emerald-300 bg-emerald-50 text-[#059669] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#10B981] rose:border-rose-300 rose:bg-rose-100/80 rose:text-[#E11D48]'
                : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-white rose:text-[#645359] rose:hover:bg-rose-50'
            }`}
          >
            <span>Native Script</span>
          </button>
          </div>
        </div>

        <p className="text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
          <span className="font-semibold text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]">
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
          className="inline-flex rounded-xl bg-slate-100/90 p-1 dark:bg-[#090D16] rose:bg-rose-100/60"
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
            className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium whitespace-nowrap transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] disabled:opacity-50 rose:focus-visible:outline-[#E11D48] ${
              mode !== 'audio'
                ? 'bg-white font-semibold text-[#0F172A] shadow-xs dark:bg-[#111827] dark:text-[#F8FAFC] rose:bg-white rose:text-[#E11D48]'
                : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] rose:text-[#645359] rose:hover:text-[#1E1B1E]'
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
            className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium whitespace-nowrap transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] disabled:opacity-50 rose:focus-visible:outline-[#E11D48] ${
              mode === 'audio'
                ? 'bg-white font-semibold text-[#0F172A] shadow-xs dark:bg-[#111827] dark:text-[#F8FAFC] rose:bg-white rose:text-[#E11D48]'
                : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] rose:text-[#645359] rose:hover:text-[#1E1B1E]'
            }`}
          >
            <FileAudio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Upload Voice Note / Exported Chat</span>
          </button>
        </div>
      </div>

      {/* Dual-Input Area 1: Seamless Text Area */}
      <div className="relative">
        {trimmedNotice && (
          <div
            role="status"
            className="mb-2.5 flex items-start justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/90 px-3 py-2 text-xs text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200 rose:border-[#FECDD3] rose:bg-rose-50 rose:text-[#1E1B1E]"
          >
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
              <p className="leading-relaxed font-medium">{trimmedNotice}</p>
            </div>
            <button
              type="button"
              onClick={() => setTrimmedNotice(null)}
              aria-label="Dismiss trim notice"
              className="shrink-0 cursor-pointer rounded p-0.5 text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/40 rose:text-[#E11D48] rose:hover:bg-rose-100"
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
            className="pointer-events-none absolute top-3 right-3 z-10 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-[#059669] shadow-xs dark:border-emerald-800 dark:bg-emerald-950/90 dark:text-[#10B981] rose:border-rose-300 rose:bg-rose-50 rose:text-[#E11D48]"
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
          className="w-full resize-y rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 p-4 text-sm leading-relaxed text-[#0F172A] placeholder:text-slate-400 transition-colors duration-200 focus:border-[#059669] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#059669]/15 disabled:opacity-60 dark:border-[#1E293B] dark:bg-[#090D16]/80 dark:text-[#F8FAFC] dark:placeholder:text-slate-500 dark:focus:border-[#10B981] dark:focus:bg-[#090D16] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/50 rose:text-[#1E1B1E] rose:placeholder:text-[#645359]/60 rose:focus:border-[#E11D48] rose:focus:bg-white"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span
              className={`font-mono tabular-nums ${
                chatText.length > 12000 ? 'font-semibold text-[#E11D48] dark:text-rose-400' : ''
              }`}
            >
              {chatText.length.toLocaleString()} / 12,000 chars
            </span>
            {hasCleanableClutter && (
              <button
                type="button"
                onClick={handleManualClean}
                disabled={isLoading}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#059669] whitespace-nowrap transition-colors hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-[#10B981] dark:hover:bg-emerald-950 rose:border-rose-300 rose:bg-rose-50 rose:text-[#E11D48] rose:hover:bg-rose-100"
              >
                <Eraser className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Clean Timestamps</span>
              </button>
            )}
            {chatText.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onChatTextChange('');
                  setParsedExport(null);
                  setFeedbackNotice('');
                  setTrimmedNotice(null);
                  setZipMediaHint(false);
                  onDismissError();
                }}
                disabled={isLoading || isUnzipping}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-[#475569] hover:bg-slate-100 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-slate-800 dark:hover:text-[#F8FAFC] rose:text-[#645359] rose:hover:bg-rose-100 rose:hover:text-[#1E1B1E]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>
          <span className="hidden sm:inline">⌘ / Ctrl + Enter to extract</span>
        </div>
      </div>

      {/* Dual-Input Area 2: Unified Screenshot, Voice Note & Exported Chat (.txt / .zip) Dropzone */}
      <div
        className={`mt-4 rounded-xl border p-3.5 transition-all duration-200 ${
          isDragging ||
          mode === 'audio' ||
          isAudioPrimary ||
          isImagePrimary ||
          Boolean(parsedExport) ||
          isUnzipping ||
          isConvertingAudio ||
          isCompressingImage
            ? 'border-[#059669] bg-emerald-50/50 dark:border-[#10B981]/70 dark:bg-emerald-950/25 rose:border-[#E11D48] rose:bg-rose-50/80'
            : 'border-dashed border-slate-300 bg-[#F8FAFC]/80 hover:border-slate-400 dark:border-[#1E293B] dark:bg-[#090D16]/60 dark:hover:border-slate-600 rose:border-[#FECDD3] rose:bg-[#FFF1F2]/60 rose:hover:border-rose-300'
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
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors duration-200 ${
                selectedAudio ||
                attachedImages.length > 0 ||
                parsedExport ||
                isUnzipping ||
                isConvertingAudio ||
                isCompressingImage
                  ? 'border-emerald-200 bg-white text-[#059669] shadow-xs dark:border-emerald-800 dark:bg-[#111827] dark:text-[#10B981] rose:border-rose-300 rose:bg-white rose:text-[#E11D48]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8] rose:border-[#FECDD3] rose:bg-white rose:text-[#645359]'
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
                  <span className="text-xs font-semibold text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]">
                    Unzipping WhatsApp export locally...
                  </span>
                </div>
              ) : isConvertingAudio ? (
                <div role="status" className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]">
                    Normalizing audio to 16kHz WAV locally...
                  </span>
                </div>
              ) : isCompressingImage ? (
                <div role="status" className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]">
                    Compressing screenshot(s) locally...
                  </span>
                </div>
              ) : attachedImages.length > 0 ? (
                <div className="space-y-1">
                  <p className="truncate text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                    {attachedImages.length === 1
                      ? attachedImages[0].name
                      : `${attachedImages.length} / ${MAX_ATTACHED_IMAGES} Screenshots attached`}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                    <span className="font-mono font-semibold text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]">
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
                  <p className="truncate text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                    {selectedAudio.name}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-[#059669] whitespace-nowrap dark:border-emerald-800 dark:bg-[#111827] dark:text-[#10B981] rose:border-rose-300 rose:bg-white rose:text-[#E11D48]">
                      {selectedAudio.formatLabel}
                    </span>
                    <span className="font-mono text-[11px] text-[#475569] tabular-nums dark:text-[#94A3B8] rose:text-[#645359]">
                      {formatFileSize(selectedAudio.size)}
                    </span>
                  </div>
                </div>
              ) : parsedExport ? (
                <div className="space-y-0.5">
                  <p className="truncate text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                    {parsedExport.fileName}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#475569] tabular-nums dark:text-[#94A3B8] rose:text-[#645359]">
                    <span className="font-mono font-semibold text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]">
                      {parsedExport.source === 'zip' ? 'ZIP → TXT' : 'UTF-8 TXT'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      {parsedExport.totalRawLines.toLocaleString()} lines
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      {parsedExport.totalMessages.toLocaleString()} messages
                    </span>
                    {parsedExport.earliestMs !== null && parsedExport.latestMs !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatShortDateSpan(parsedExport.earliestMs, parsedExport.latestMs)}</span>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                    Drop or paste (Ctrl+V) up to 5 screenshots, a voice note, or exported chat (.txt / .zip)
                  </p>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                    Supports multi-screen PNG/JPG/WebP chats &amp; bills, .opus, .ogg, .m4a, .mp3, .wav, .txt, and .zip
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
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-xl border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#059669] whitespace-nowrap transition-colors hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#111827] dark:text-[#10B981] rose:border-rose-300 rose:text-[#E11D48]"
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
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#475569] transition-colors hover:border-rose-200 hover:bg-[#FFF1F2] hover:text-[#E11D48] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8] dark:hover:text-rose-400 rose:border-[#FECDD3] rose:bg-white rose:text-[#645359]"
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
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#059669] whitespace-nowrap hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#111827] dark:text-[#10B981] rose:border-rose-300 rose:text-[#E11D48]"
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
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#059669] whitespace-nowrap hover:bg-emerald-50 dark:border-emerald-800 dark:bg-[#111827] dark:text-[#10B981] rose:border-rose-300 rose:text-[#E11D48]"
                  >
                    <span>Use Audio</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={removeAudio}
                  disabled={isLoading || isConvertingAudio}
                  aria-label="Remove attached audio"
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#475569] whitespace-nowrap transition-colors hover:border-rose-200 hover:bg-[#FFF1F2] hover:text-[#E11D48] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8] dark:hover:text-rose-400 rose:border-[#FECDD3] rose:bg-white rose:text-[#645359]"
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
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-1.5 text-xs font-semibold text-[#059669] whitespace-nowrap shadow-xs transition-colors hover:bg-emerald-100/80 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#10B981] dark:hover:bg-emerald-950 rose:border-rose-300 rose:bg-rose-100/80 rose:text-[#E11D48] rose:hover:bg-rose-200/70 rose:focus-visible:outline-[#E11D48]"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Upload Screenshots / Voice / Chat</span>
            </button>
          </div>
        </div>

        {/* Smart Time-Range Slicer for .txt & .zip WhatsApp Exports */}
        {parsedExport && sliceOptions && activeSliceMeta && (
          <div className="mt-3 space-y-2.5 border-t border-emerald-200/70 pt-3 dark:border-emerald-900/40 rose:border-[#FECDD3]">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                <Clock
                  className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]"
                  aria-hidden="true"
                />
                <span>Smart Time-Range Slicer</span>
              </div>

              <div
                role="radiogroup"
                aria-label="Chat export time range slice"
                className="flex flex-wrap items-center gap-1 rounded-xl bg-white/90 p-1 shadow-2xs dark:bg-[#090D16] rose:bg-rose-100/70"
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
                      className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] disabled:cursor-not-allowed disabled:opacity-45 rose:focus-visible:outline-[#E11D48] ${
                        isActive
                          ? 'bg-[#059669] font-semibold text-white shadow-2xs dark:bg-[#10B981] dark:text-slate-950 rose:bg-[#E11D48] rose:text-white'
                          : 'text-[#475569] hover:bg-slate-100 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-slate-800 dark:hover:text-[#F8FAFC] rose:text-[#645359] rose:hover:bg-rose-50 rose:hover:text-[#1E1B1E]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isActive
                            ? 'text-white/90 dark:text-slate-950/85'
                            : 'text-[#475569]/80 dark:text-[#94A3B8]/80'
                        }`}
                      >
                        ({opt.result.selectedMessageCount})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#475569] tabular-nums dark:text-[#94A3B8] rose:text-[#645359]">
              <span className="font-medium text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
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
                  <span className="font-semibold text-[#059669] dark:text-[#34D399] rose:text-[#E11D48]">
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
          <div className="mt-3 space-y-2.5 border-t border-emerald-200/70 pt-3 dark:border-emerald-900/40 rose:border-[#FECDD3]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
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
                  className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#059669] whitespace-nowrap transition-colors hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-800 dark:bg-[#111827] dark:text-[#10B981] dark:hover:bg-emerald-950/60 rose:border-rose-300 rose:bg-white rose:text-[#E11D48] rose:hover:bg-rose-50"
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
                  className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold text-[#475569] underline-offset-2 transition-colors hover:text-[#E11D48] hover:underline disabled:opacity-50 dark:text-[#94A3B8] dark:hover:text-rose-400 rose:text-[#645359] rose:hover:text-[#E11D48]"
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
                  className={`group relative flex min-w-[138px] snap-start flex-col overflow-hidden rounded-xl border bg-white shadow-2xs transition-all sm:min-w-0 dark:bg-[#111827] ${
                    draggedImageIdx === idx
                      ? 'border-[#059669] opacity-65 ring-2 ring-[#059669]/30 dark:border-[#10B981] rose:border-[#E11D48]'
                      : 'border-[#E2E8F0] hover:border-emerald-300 dark:border-[#1E293B] dark:hover:border-emerald-800 rose:border-[#FECDD3] rose:hover:border-rose-300'
                  }`}
                >
                  {/* Thumbnail with #N Badge & Remove Button */}
                  <div className="relative h-28 w-full overflow-hidden bg-slate-100 dark:bg-[#090D16] rose:bg-rose-50/50">
                    <img
                      src={img.url}
                      alt={`Screenshot #${idx + 1}: ${img.name}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top"
                    />
                    <span className="absolute top-1.5 left-1.5 inline-flex items-center rounded-md bg-slate-900/85 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white shadow-xs backdrop-blur-xs">
                      #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeImageById(img.id)}
                      disabled={isLoading || isCompressingImage}
                      aria-label={`Remove screenshot #${idx + 1}`}
                      title={`Remove screenshot #${idx + 1}`}
                      className="absolute top-1.5 right-1.5 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-slate-900/80 text-white shadow-xs transition-colors hover:bg-[#E11D48] disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Compact Meta + Left/Right Reorder Controls */}
                  <div className="flex flex-1 flex-col justify-between gap-1.5 p-2">
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                        {img.name}
                      </p>
                      <p className="font-mono text-[10px] text-[#475569] tabular-nums dark:text-[#94A3B8] rose:text-[#645359]">
                        {formatFileSize(img.size)}
                      </p>
                    </div>

                    {attachedImages.length > 1 && (
                      <div className="flex items-center justify-between gap-1 border-t border-slate-100 pt-1.5 dark:border-[#1E293B] rose:border-[#FECDD3]/60">
                        <button
                          type="button"
                          onClick={() => moveImage(idx, idx - 1)}
                          disabled={isLoading || idx === 0}
                          aria-label={`Move screenshot #${idx + 1} earlier`}
                          title="Move earlier"
                          className="inline-flex h-6 flex-1 cursor-pointer items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#059669] disabled:cursor-not-allowed disabled:opacity-35 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#94A3B8] dark:hover:text-[#10B981] rose:border-[#FECDD3] rose:bg-rose-50/40 rose:text-[#645359] rose:hover:text-[#E11D48]"
                        >
                          <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveImage(idx, idx + 1)}
                          disabled={isLoading || idx === attachedImages.length - 1}
                          aria-label={`Move screenshot #${idx + 1} later`}
                          title="Move later"
                          className="inline-flex h-6 flex-1 cursor-pointer items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#059669] disabled:cursor-not-allowed disabled:opacity-35 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#94A3B8] dark:hover:text-[#10B981] rose:border-[#FECDD3] rose:bg-rose-50/40 rose:text-[#645359] rose:hover:text-[#E11D48]"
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
          <div className="mt-3 border-t border-emerald-200/70 pt-3 dark:border-emerald-900/40 rose:border-[#FECDD3]">
            {previewError ? (
              <div className="flex items-center gap-2 rounded-lg bg-white/90 px-3 py-2 text-xs font-medium text-[#059669] dark:bg-[#111827] dark:text-[#10B981] rose:text-[#E11D48]">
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
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200/80 bg-white/85 px-3 py-1.5 text-[11px] text-[#059669] dark:border-emerald-900/50 dark:bg-[#111827] dark:text-[#10B981] rose:border-[#FECDD3] rose:bg-white rose:text-[#E11D48]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Tip: For fastest results, choose &lsquo;Without Media&rsquo; when exporting from WhatsApp.</span>
            </span>
            <button
              type="button"
              onClick={() => setZipMediaHint(false)}
              aria-label="Dismiss export tip"
              className="shrink-0 cursor-pointer rounded p-0.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rose:hover:bg-rose-50"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Collapsible Voice Note, Screenshot & Exported Chat Help Guide */}
        <div className="mt-3 border-t border-slate-200/70 pt-2.5 dark:border-[#1E293B] rose:border-[#FECDD3]/70">
          <button
            type="button"
            aria-expanded={showVoiceHelp}
            aria-controls="whatsapp-voice-guide"
            onClick={() => setShowVoiceHelp((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg py-1 text-xs font-medium text-[#475569] transition-colors hover:text-[#059669] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:text-[#94A3B8] dark:hover:text-[#10B981] rose:text-[#645359] rose:hover:text-[#E11D48] rose:focus-visible:outline-[#E11D48]"
          >
            <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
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
              className="mt-2.5 rounded-xl border border-emerald-200/70 bg-emerald-50/55 p-3.5 text-xs transition-all dark:border-emerald-900/50 dark:bg-[#0B1420] rose:border-[#FECDD3] rose:bg-white/90"
            >
              <ol className="space-y-2 border-b border-emerald-200/60 pb-3 text-[12px] leading-relaxed text-[#334155] dark:border-[#1E293B] dark:text-[#CBD5E1] rose:border-[#FECDD3]/70 rose:text-[#4A3B40]">
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-[#059669] dark:bg-emerald-950 dark:text-[#10B981] rose:bg-rose-100 rose:text-[#E11D48]">
                    1
                  </span>
                  <span>
                    <strong className="font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">Multi-Screenshots (Up to 5):</strong>{' '}
                    Press <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[11px] text-[#059669] dark:bg-[#111827] dark:text-[#10B981] rose:bg-rose-50 rose:text-[#E11D48]">Ctrl+V</code> / <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[11px] text-[#059669] dark:bg-[#111827] dark:text-[#10B981] rose:bg-rose-50 rose:text-[#E11D48]">Cmd+V</code> repeatedly or upload 1–5 sequential chat screens, multi-page kacha bills, wedding invites, or PNR tickets.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-[#059669] dark:bg-emerald-950 dark:text-[#10B981] rose:bg-rose-100 rose:text-[#E11D48]">
                    2
                  </span>
                  <span>
                    <strong className="font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">Voice Note:</strong>{' '}
                    Long-press voice note &rarr; Share &rarr; Save to Files (
                    <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[11px] text-[#059669] dark:bg-[#111827] dark:text-[#10B981] rose:bg-rose-50 rose:text-[#E11D48]">.opus</code>
                    {' / '}
                    <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[11px] text-[#059669] dark:bg-[#111827] dark:text-[#10B981] rose:bg-rose-50 rose:text-[#E11D48]">.m4a</code>
                    ).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-[#059669] dark:bg-emerald-950 dark:text-[#10B981] rose:bg-rose-100 rose:text-[#E11D48]">
                    3
                  </span>
                  <span>
                    <strong className="font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">Exported Chat:</strong>{' '}
                    Open Chat &rarr; Tap Name &rarr; 3 Dots (<code className="font-mono">···</code>) &rarr; Export Chat &rarr; Without Media (
                    <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[11px] text-[#059669] dark:bg-[#111827] dark:text-[#10B981] rose:bg-rose-50 rose:text-[#E11D48]">.txt</code>
                    {' / '}
                    <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[11px] text-[#059669] dark:bg-[#111827] dark:text-[#10B981] rose:bg-rose-50 rose:text-[#E11D48]">.zip</code>
                    ).
                  </span>
                </li>
              </ol>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pb-2">
                <p className="text-[11px] font-semibold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                  Device steps for voice notes
                </p>

                <div
                  role="tablist"
                  aria-label="Phone platform instructions"
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-0.5 dark:bg-[#111827] rose:bg-rose-100/80"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={helpPlatform === 'android'}
                    onClick={() => setHelpPlatform('android')}
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      helpPlatform === 'android'
                        ? 'bg-white text-[#059669] shadow-xs dark:bg-[#1E293B] dark:text-[#10B981] rose:bg-white rose:text-[#E11D48]'
                        : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] rose:text-[#645359] rose:hover:text-[#1E1B1E]'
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
                        ? 'bg-white text-[#059669] shadow-xs dark:bg-[#1E293B] dark:text-[#10B981] rose:bg-white rose:text-[#E11D48]'
                        : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] rose:text-[#645359] rose:hover:text-[#1E1B1E]'
                    }`}
                  >
                    iPhone (iOS)
                  </button>
                </div>
              </div>

              {helpPlatform === 'android' ? (
                <p className="text-[11px] leading-relaxed text-[#334155] dark:text-[#CBD5E1] rose:text-[#4A3B40]">
                  Long-press voice note &rarr; tap the <strong className="font-semibold">Share icon</strong> (three connected dots) &rarr; save to <strong className="font-semibold">Files / Downloads</strong>, then select that <code className="font-mono">.opus</code> or <code className="font-mono">.ogg</code> file above.
                </p>
              ) : (
                <p className="text-[11px] leading-relaxed text-[#334155] dark:text-[#CBD5E1] rose:text-[#4A3B40]">
                  Long-press voice note &rarr; tap <strong className="font-semibold">Forward</strong> &rarr; tap <strong className="font-semibold">Share</strong> (bottom-right) &rarr; <strong className="font-semibold">Save to Files</strong>, then pick the <code className="font-mono">.m4a</code> file above.
                </p>
              )}

              <p className="mt-2.5 border-t border-emerald-200/60 pt-2 text-[11px] italic text-[#475569] dark:border-[#1E293B] dark:text-[#94A3B8] rose:border-[#FECDD3]/70 rose:text-[#645359]">
                Tip: Using WhatsApp Web on a laptop? Click the down-arrow (⌄) on any voice message and select Download.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Quick-Try Sample Chat Presets */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold tracking-wide text-[#475569] uppercase dark:text-[#94A3B8] rose:text-[#645359]">
          Load Sample:
        </span>
        {MODE_SAMPLE_PRESETS.slice(0, 4).map((preset) => (
          <button
            key={preset.id}
            type="button"
            disabled={isLoading}
            onClick={() => applyQuickSample(preset.label, preset.text, preset.mode)}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#0F172A] whitespace-nowrap transition-all hover:border-emerald-300 hover:bg-emerald-50/60 hover:text-[#059669] disabled:opacity-50 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:hover:border-emerald-800 dark:hover:text-[#10B981] rose:border-[#FECDD3] rose:bg-white rose:text-[#1E1B1E] rose:hover:border-rose-300 rose:hover:bg-rose-50 rose:hover:text-[#E11D48]"
          >
            <span>{preset.label}</span>
          </button>
        ))}

        <button
          type="button"
          disabled={isLoading}
          onClick={handleCycleMoreSamples}
          className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border border-transparent px-2.5 py-1.5 text-xs font-medium text-[#475569] whitespace-nowrap transition-colors hover:bg-slate-100 hover:text-[#0F172A] disabled:opacity-50 dark:text-[#94A3B8] dark:hover:bg-slate-800 dark:hover:text-[#F8FAFC] rose:text-[#645359] rose:hover:bg-rose-100/70 rose:hover:text-[#1E1B1E]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]" aria-hidden="true" />
          <span>More Samples</span>
        </button>
      </div>

      {/* Warning / Error Alert Banner */}
      {errorMessage && (
        <div
          role="alert"
          className={`mt-4 flex items-start justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
            errorTone === 'warning'
              ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
              : 'border-rose-200 bg-[#FFF1F2] text-[#E11D48] dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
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
      <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/90 px-3.5 py-2.5 transition-colors duration-200 dark:border-[#1E293B] dark:bg-[#090D16]/75 rose:border-[#FECDD3] rose:bg-[#FFF1F2]/60">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <button
              id="pii-mask-toggle"
              type="button"
              role="switch"
              aria-checked={maskPiiEnabled}
              disabled={isLoading}
              onClick={() => onMaskPiiEnabledChange(!maskPiiEnabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] disabled:opacity-50 rose:focus-visible:outline-[#E11D48] ${
                maskPiiEnabled
                  ? 'border-[#059669] bg-[#059669] dark:border-[#10B981] dark:bg-[#10B981]'
                  : 'border-slate-300 bg-slate-200 dark:border-slate-600 dark:bg-slate-700'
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
              className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#0F172A] select-none dark:text-[#F8FAFC] rose:text-[#1E1B1E]"
            >
              <ShieldCheck
                className={`h-4 w-4 shrink-0 ${
                  maskPiiEnabled
                    ? 'text-[#059669] dark:text-[#10B981]'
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
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#059669] tabular-nums dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-[#34D399]">
                      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>
                        {piiScan.totalMasked} sensitive{' '}
                        {piiScan.totalMasked === 1 ? 'item' : 'items'} masked before AI processing
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsMaskPreviewOpen(true)}
                      disabled={isLoading}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-[#059669] underline decoration-emerald-400/70 underline-offset-2 transition-colors hover:text-[#047857] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] dark:text-[#34D399] dark:hover:text-[#6EE7B7]"
                    >
                      <Eye className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>Preview masked text</span>
                    </button>
                  </>
                ) : (
                  <span className="text-[11px] font-medium text-[#059669] dark:text-[#34D399]">
                    No phone numbers, accounts, or emails detected
                  </span>
                )
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300">
                  <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Masking off — raw text will be sent</span>
                </span>
              )
            ) : (
              <span className="text-[11px] text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                Runs locally before sending
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Output Language & Script Segmented Toggle */}
      <div className="mt-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/90 px-3.5 py-2.5 transition-colors duration-200 dark:border-[#1E293B] dark:bg-[#090D16]/75 rose:border-[#FECDD3] rose:bg-[#FFF1F2]/60">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] whitespace-nowrap dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
              <Languages
                className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#10B981] rose:text-[#E11D48]"
                aria-hidden="true"
              />
              <span>Output Language:</span>
            </span>

            <div
              role="radiogroup"
              aria-label="Output Language"
              className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-[#111827] rose:bg-rose-100/70"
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
                    className={`inline-flex min-h-[32px] cursor-pointer items-center rounded-lg px-2.5 py-1 text-xs leading-snug font-medium whitespace-nowrap transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] disabled:opacity-50 rose:focus-visible:outline-[#E11D48] ${
                      isSelected
                        ? 'bg-white font-semibold text-[#059669] shadow-2xs dark:bg-[#1E293B] dark:text-[#34D399] rose:bg-white rose:text-[#E11D48]'
                        : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] rose:text-[#645359] rose:hover:text-[#1E1B1E]'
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
                className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs leading-snug font-semibold text-[#059669] whitespace-nowrap transition-colors hover:bg-emerald-100 disabled:opacity-50 lg:self-auto dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#34D399] dark:hover:bg-emerald-950 rose:border-rose-300 rose:bg-rose-50 rose:text-[#E11D48] rose:hover:bg-rose-100"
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

        <p className="mt-1.5 text-[11px] leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
          Supports voice notes &amp; chats in Hindi, Hinglish, Marathi, Tamil, Telugu, Bengali, Gujarati &amp; more.
        </p>
      </div>

      {/* Full-Width Primary CTA Button */}
      <button
        ref={extractButtonRef}
        type="button"
        onClick={onExtract}
        disabled={isLoading || isUnzipping || isConvertingAudio || isCompressingImage}
        className="relative mt-4 inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-[#059669] to-[#10B981] px-6 py-3 text-sm font-semibold text-white whitespace-nowrap shadow-sm shadow-emerald-600/20 transition-all hover:from-[#047857] hover:to-[#059669] hover:shadow-md active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] rose:from-[#E11D48] rose:to-[#F43F5E] rose:shadow-rose-600/20 rose:hover:from-[#BE123C] rose:hover:to-[#E11D48] rose:focus-visible:outline-[#E11D48]"
      >
        {isLoading && (
          <span
            aria-hidden="true"
            className="animate-shimmer pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent"
          />
        )}
        {isLoading ? (
          <>
            <Loader2 className="relative h-4 w-4 animate-spin" aria-hidden="true" />
            <span className="relative">
              {isImagePrimary
                ? attachedImages.length > 1
                  ? `Reading ${attachedImages.length} Screenshots & Extracting...`
                  : 'Reading Screenshot & Extracting...'
                : 'Extracting Actions & Drafts...'}
            </span>
          </>
        ) : (
          <span className="relative">
            {isImagePrimary
              ? attachedImages.length > 1
                ? `Extract from ${attachedImages.length} Screenshots & Drafts`
                : 'Extract from Screenshot & Drafts'
              : isAudioPrimary
                ? 'Extract Voice Note & Drafts'
                : 'Extract Actions & Drafts'}
          </span>
        )}
      </button>

      {/* Conditional Temporary API Key Fallback Card (shown only on MISSING_API_KEY) */}
      {showApiKeyFallback && (
        <div
          role="region"
          aria-label="Temporary Gemini API key fallback"
          className="mt-3 rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 text-left dark:border-amber-900/60 dark:bg-amber-950/35 rose:border-[#FECDD3] rose:bg-[#FFF1F2]/90"
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 rose:bg-rose-100 rose:text-[#E11D48]">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]">
                Server API Key Not Configured Yet
              </h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                Add <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[10px] font-semibold dark:bg-[#111827]">GEMINI_API_KEY</code> in Cloudflare Worker Settings, or paste a temporary Gemini API key below to test immediately:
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
                  className="min-h-[38px] w-full flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-mono text-xs text-[#0F172A] placeholder:font-sans placeholder:text-slate-400 focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/15 disabled:opacity-60 dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] dark:placeholder:text-slate-500 rose:border-[#FECDD3] rose:focus:border-[#E11D48]"
                />
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="submit"
                    disabled={isLoading || !tempApiKey.trim()}
                    className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg bg-[#059669] px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-50 rose:bg-[#E11D48] rose:hover:bg-[#BE123C]"
                  >
                    Use Key &amp; Extract
                  </button>
                  {tempApiKey && (
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => onTempApiKeyChange?.('')}
                      className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#475569] transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8] rose:border-[#FECDD3]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </form>
              <p className="mt-1.5 text-[10px] text-[#64748B] dark:text-[#94A3B8] rose:text-[#645359]">
                Stored only in this browser tab&apos;s sessionStorage and sent directly via <code className="font-mono">x-gemini-api-key</code> to your Worker.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Interactive "Preview Masked Text" Modal */}
      {isMaskPreviewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setIsMaskPreviewOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="masked-preview-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xl dark:border-[#1E293B] dark:bg-[#111827] rose:border-[#FECDD3]"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-[#1E293B] rose:border-[#FECDD3]/70">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/70 dark:text-[#34D399]">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="masked-preview-title"
                    className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] rose:text-[#1E1B1E]"
                  >
                    Preview Masked Text Sent to AI
                  </h2>
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] rose:text-[#645359]">
                    Original phone numbers, bank/card numbers, and emails never leave your browser.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMaskPreviewOpen(false)}
                aria-label="Close masked text preview"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#475569] transition-colors hover:bg-slate-100 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-slate-800 dark:hover:text-[#F8FAFC]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3 p-5">
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#475569] tabular-nums dark:text-[#94A3B8]">
                <span className="font-semibold text-[#059669] dark:text-[#34D399]">
                  {piiScan.totalMasked} masked total
                </span>
                <span aria-hidden="true">·</span>
                <span>Phones: {piiScan.counts.phones}</span>
                <span aria-hidden="true">·</span>
                <span>Accounts/Cards: {piiScan.counts.accounts}</span>
                <span aria-hidden="true">·</span>
                <span>Emails: {piiScan.counts.emails}</span>
              </div>

              <div className="max-h-72 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-[#0F172A] dark:border-[#1E293B] dark:bg-[#090D16] dark:text-[#F8FAFC] rose:border-[#FECDD3] rose:bg-[#FFF1F2]/40">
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
                          className="mx-0.5 inline-block rounded-md border border-emerald-300 bg-emerald-100/90 px-1.5 py-0.5 text-[11px] font-bold text-[#047857] dark:border-emerald-700 dark:bg-emerald-950 dark:text-[#34D399]"
                        >
                          {segment}
                        </span>
                      );
                    }
                    return <span key={index}>{segment}</span>;
                  })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 dark:border-[#1E293B] dark:bg-[#0B1220] rose:border-[#FECDD3]/60 rose:bg-[#FFF1F2]/50">
              <button
                type="button"
                onClick={() => setIsMaskPreviewOpen(false)}
                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:bg-slate-800"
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
                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#047857] disabled:opacity-60"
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
