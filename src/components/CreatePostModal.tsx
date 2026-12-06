import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Crop,
  ImagePlus,
  Loader2,
  Smile,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { createPost, uploadImageToStorage } from '../services/db';
import { getTodayPrompt, MOODS, QUICK_EMOJIS } from '../services/prompts';
import { compressImageFile, CropAspect } from '../services/utils';
import { MoodType } from '../types/connectly';

interface CreatePostModalProps {
  open: boolean;
  initialPrompt?: boolean;
  onClose: () => void;
  onCreated?: () => void;
}

export function CreatePostModal({
  open,
  initialPrompt = false,
  onClose,
  onCreated,
}: CreatePostModalProps) {
  const { profile, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const dailyPrompt = getTodayPrompt();

  const [step, setStep] = useState<1 | 2>(1);
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [cropAspect, setCropAspect] = useState<CropAspect>('original');
  const [compressedBlob, setCompressedBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [sizeInfo, setSizeInfo] = useState<string>('');
  const [dragging, setDragging] = useState(false);

  const [caption, setCaption] = useState('');
  const [mood, setMood] = useState<MoodType>('');
  const [usePrompt, setUsePrompt] = useState(initialPrompt);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setUsePrompt(initialPrompt);
      setStep(1);
      setError(null);
    }
  }, [open, initialPrompt]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!open) return null;

  const processFile = async (file: File, aspect: CropAspect) => {
    setError(null);
    try {
      const result = await compressImageFile(file, 1200, 0.84, aspect);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setRawFile(file);
      setCompressedBlob(result.blob);
      setPreviewUrl(result.previewUrl);
      const origKb = Math.round(file.size / 1024);
      const compKb = Math.round(result.blob.size / 1024);
      setSizeInfo(`${result.width}×${result.height} · ${origKb} KB → ${compKb} KB`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleAspectChange = async (aspect: CropAspect) => {
    setCropAspect(aspect);
    if (rawFile) {
      await processFile(rawFile, aspect);
    }
  };

  const clearImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setRawFile(null);
    setCompressedBlob(null);
    setPreviewUrl('');
    setSizeInfo('');
    setCropAspect('original');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file, cropAspect);
  };

  const insertEmoji = (emoji: string) => {
    setCaption((prev) => (prev + emoji).slice(0, 2200));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setError(null);

    if (!caption.trim() && !compressedBlob) {
      setError('Add a caption or choose a photo to share.');
      return;
    }

    setSubmitting(true);
    try {
      let imageUrl = '';
      if (compressedBlob) {
        imageUrl = await uploadImageToStorage('posts', profile.uid, compressedBlob);
      }

      await createPost({
        author: profile,
        caption,
        imageUrl,
        mood,
        promptTag: usePrompt ? dailyPrompt.tag : '',
      });

      await refreshProfile();
      setCaption('');
      setMood('');
      setUsePrompt(false);
      setEmojiOpen(false);
      clearImage();
      showToast('Spark shared to your feed!', 'success');
      onCreated?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish post.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderHighlightedTokens = () => {
    if (!caption.trim()) return null;
    const tokens = caption.split(/(\s+)/);
    return (
      <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-hairline)] text-xs leading-relaxed">
        {tokens.map((tok, idx) => {
          if (/^#[a-zA-Z0-9_]+$/.test(tok)) {
            return (
              <span key={idx} className="font-semibold text-pink-500 dark:text-pink-400">
                {tok}
              </span>
            );
          }
          if (/^@[a-zA-Z0-9_.]+$/.test(tok)) {
            return (
              <span key={idx} className="font-semibold text-violet-500 dark:text-violet-400">
                {tok}
              </span>
            );
          }
          return <React.Fragment key={idx}>{tok}</React.Fragment>;
        })}
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-post-title"
      onClick={() => !submitting && onClose()}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-[20px] glass-surface border border-[var(--border-hairline)] shadow-[var(--shadow-float)] overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {step === 2 && (
              <button
                type="button"
                onClick={() => setStep(1)}
                aria-label="Back to photo step"
                className="p-1.5 rounded-xl hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div>
              <h2 id="create-post-title" className="font-display text-base font-bold">
                {step === 1 ? 'Step 1 · Pick a photo' : 'Step 2 · Write your caption'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs"
            >
              {error}
            </div>
          )}

          {step === 1 ? (
            <div className="space-y-4">
              {previewUrl ? (
                <div className="space-y-3">
                  <div className="relative rounded-2xl overflow-hidden bg-black/20 border border-[var(--border-hairline)]">
                    <img
                      src={previewUrl}
                      alt="Cropped preview"
                      className="w-full max-h-72 object-contain mx-auto block"
                    />
                    <div className="px-3.5 py-2 bg-[var(--bg-surface)]/95 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs text-[var(--text-secondary)]">
                      <span className="font-mono-num">{sizeInfo}</span>
                      <button
                        type="button"
                        onClick={clearImage}
                        className="inline-flex items-center gap-1 text-rose-500 font-medium hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>

                  {/* Crop Aspect Selector */}
                  <div className="flex items-center justify-between gap-2 bg-[var(--bg-subtle)] p-1.5 rounded-xl">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] pl-2">
                      <Crop className="w-3.5 h-3.5" />
                      Frame
                    </span>
                    <div className="flex items-center gap-1">
                      {(['original', '1:1', '4:5'] as CropAspect[]).map((aspect) => (
                        <button
                          key={aspect}
                          type="button"
                          onClick={() => void handleAspectChange(aspect)}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                            cropAspect === aspect
                              ? 'brand-gradient text-white'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {aspect === 'original' ? 'Original' : aspect === '1:1' ? 'Square' : '4:5'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={handleDrop}
                >
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`w-full py-10 px-4 rounded-2xl border border-dashed transition-all flex flex-col items-center justify-center gap-2.5 text-center ${
                      dragging
                        ? 'border-pink-500 bg-pink-500/10'
                        : 'border-[var(--border-strong)] bg-[var(--bg-subtle)]/60 hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <div className="w-12 h-12 rounded-2xl brand-gradient brand-glow text-white flex items-center justify-center">
                      <ImagePlus className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        Drag a photo here, or tap to browse
                      </p>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        JPEG, PNG, or WebP · crop to Square or 4:5 on the next step
                      </p>
                    </div>
                  </button>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void processFile(file, cropAspect);
                }}
                className="hidden"
              />

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {previewUrl ? '' : 'Skip photo & write a thought'}
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-2.5 rounded-xl brand-gradient brand-glow text-white text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95"
                >
                  Next
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {previewUrl && (
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                  <img
                    src={previewUrl}
                    alt="Selected thumbnail"
                    className="w-12 h-12 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold truncate">Photo attached</p>
                    <p className="text-[11px] text-[var(--text-muted)] font-mono-num">{sizeInfo}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs font-semibold text-pink-500 hover:underline px-2"
                  >
                    Change
                  </button>
                </div>
              )}

              {/* Caption + Emoji Picker */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="post-caption" className="text-xs font-medium text-[var(--text-secondary)]">
                    What&apos;s on your mind?
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEmojiOpen((o) => !o)}
                      aria-label="Toggle emoji picker"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <Smile className="w-3.5 h-3.5" />
                      Emoji
                    </button>
                    <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                      {caption.length}/2200
                    </span>
                  </div>
                </div>

                {emojiOpen && (
                  <div className="mb-2 p-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex flex-wrap gap-1.5">
                    {QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => insertEmoji(emoji)}
                        className="w-8 h-8 rounded-lg hover:bg-[var(--bg-surface)] flex items-center justify-center text-base transition-transform active:scale-90"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                <textarea
                  id="post-caption"
                  rows={4}
                  maxLength={2200}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Share a story, tag @friends, or add #hashtags..."
                  className="w-full p-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-focus)]"
                />
                {renderHighlightedTokens()}
              </div>

              {/* Post as Mood Selector */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-[var(--text-secondary)]">
                  Post as mood (optional)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {MOODS.map((m) => {
                    const active = mood === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMood(active ? '' : m.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                          active
                            ? `${m.chipClass} ring-2 ring-pink-500/30`
                            : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {m.emoji} {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Daily Prompt Toggle */}
              <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-pink-500" />
                    Answer Today&apos;s Prompt
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] truncate">
                    {dailyPrompt.title} (#DailyPrompt)
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={usePrompt}
                  aria-label="Attach DailyPrompt badge"
                  onClick={() => setUsePrompt((v) => !v)}
                  className={`w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                    usePrompt ? 'brand-gradient' : 'bg-[var(--bg-surface)] border border-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                      usePrompt ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium bg-[var(--bg-subtle)] hover:bg-[var(--border-hairline)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl brand-gradient brand-glow text-white text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 active:scale-[0.98] transition-all disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {submitting ? 'Sharing...' : 'Share post'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
