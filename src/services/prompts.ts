import { AccentTheme, MoodType, ReactionType } from '../types/connectly';

export interface MoodConfig {
  id: Exclude<MoodType, ''>;
  label: string;
  emoji: string;
  chipClass: string;
  borderClass: string;
}

export const MOODS: MoodConfig[] = [
  {
    id: 'happy',
    label: 'Happy',
    emoji: '😊',
    chipClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
    borderClass: 'border-amber-500/30',
  },
  {
    id: 'inspired',
    label: 'Inspired',
    emoji: '✨',
    chipClass: 'bg-violet-500/15 text-violet-600 dark:text-violet-300 border-violet-500/30',
    borderClass: 'border-violet-500/35',
  },
  {
    id: 'chill',
    label: 'Chill',
    emoji: '🌊',
    chipClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30',
    borderClass: 'border-sky-500/30',
  },
  {
    id: 'curious',
    label: 'Curious',
    emoji: '🔭',
    chipClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
    borderClass: 'border-emerald-500/30',
  },
  {
    id: 'excited',
    label: 'Excited',
    emoji: '🔥',
    chipClass: 'bg-orange-500/15 text-orange-600 dark:text-orange-300 border-orange-500/30',
    borderClass: 'border-orange-500/30',
  },
  {
    id: 'grateful',
    label: 'Grateful',
    emoji: '🤍',
    chipClass: 'bg-pink-500/15 text-pink-600 dark:text-pink-300 border-pink-500/30',
    borderClass: 'border-pink-500/30',
  },
];

export function getMoodConfig(mood?: MoodType): MoodConfig | undefined {
  if (!mood) return undefined;
  return MOODS.find((m) => m.id === mood);
}

export interface ReactionConfig {
  id: ReactionType;
  label: string;
  emoji: string;
}

export const REACTIONS: ReactionConfig[] = [
  { id: 'love', label: 'Love', emoji: '❤️' },
  { id: 'spark', label: 'Spark', emoji: '✨' },
  { id: 'fire', label: 'Fire', emoji: '🔥' },
  { id: 'inspired', label: 'Inspired', emoji: '💡' },
  { id: 'clap', label: 'Applause', emoji: '👏' },
];

export function getReactionConfig(id: ReactionType): ReactionConfig {
  return REACTIONS.find((r) => r.id === id) || REACTIONS[0];
}

export interface DailyPrompt {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
}

const DAILY_PROMPTS: Array<{ title: string; subtitle: string }> = [
  {
    title: 'Show us your workspace',
    subtitle: 'Capture the desk, tools, or view fueling your creativity today.',
  },
  {
    title: 'Golden hour moment',
    subtitle: 'Share warm late-afternoon light hitting something ordinary.',
  },
  {
    title: 'Texture & detail',
    subtitle: 'Zoom in on wood, ceramic, fabric, or stone around you.',
  },
  {
    title: 'Evening reflections',
    subtitle: 'Window light, rain on pavement, or a quiet night corner.',
  },
  {
    title: 'Morning ritual',
    subtitle: 'Coffee, tea, sketches, or how you ease into the day.',
  },
  {
    title: 'Color of your day',
    subtitle: 'One frame dominated by the hue matching your mood.',
  },
  {
    title: 'Something handmade',
    subtitle: 'Craft, pottery, notes, or something built with patience.',
  },
];

export function getTodayPrompt(): DailyPrompt {
  const now = new Date();
  const dayIndex = Math.floor(now.getTime() / (1000 * 60 * 60 * 24));
  const picked = DAILY_PROMPTS[dayIndex % DAILY_PROMPTS.length];
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return {
    id: `DailyPrompt_${yyyy}${mm}${dd}`,
    title: picked.title,
    subtitle: picked.subtitle,
    tag: 'DailyPrompt',
  };
}

export const COVER_PRESETS: Array<{ id: string; label: string; css: string }> = [
  {
    id: 'preset:aurora',
    label: 'Prevora Aurora',
    css: 'linear-gradient(135deg, #7C3AED 0%, #EC4899 52%, #F97316 100%)',
  },
  {
    id: 'preset:midnight',
    label: 'Midnight Indigo',
    css: 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 55%, #7C3AED 100%)',
  },
  {
    id: 'preset:sunset',
    label: 'Warm Amber',
    css: 'linear-gradient(135deg, #DB2777 0%, #F97316 60%, #FBBF24 100%)',
  },
  {
    id: 'preset:ocean',
    label: 'Ocean Dusk',
    css: 'linear-gradient(135deg, #0F172A 0%, #0284C7 55%, #2DD4BF 100%)',
  },
  {
    id: 'preset:forest',
    label: 'Sage Studio',
    css: 'linear-gradient(135deg, #064E3B 0%, #059669 55%, #84CC16 100%)',
  },
];

export function getCoverStyle(coverUrl?: string): React.CSSProperties | undefined {
  if (!coverUrl) return undefined;
  const preset = COVER_PRESETS.find((p) => p.id === coverUrl);
  if (preset) {
    return { backgroundImage: preset.css };
  }
  return {
    backgroundImage: `url(${coverUrl})`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };
}

export const ACCENT_THEMES: Array<{
  id: AccentTheme;
  label: string;
  swatch: string;
  textClass: string;
  ringClass: string;
}> = [
  {
    id: 'violet',
    label: 'Violet',
    swatch: '#7C3AED',
    textClass: 'text-violet-500 dark:text-violet-400',
    ringClass: 'ring-violet-500/40',
  },
  {
    id: 'pink',
    label: 'Rose',
    swatch: '#EC4899',
    textClass: 'text-pink-500 dark:text-pink-400',
    ringClass: 'ring-pink-500/40',
  },
  {
    id: 'orange',
    label: 'Tangerine',
    swatch: '#F97316',
    textClass: 'text-orange-500 dark:text-orange-400',
    ringClass: 'ring-orange-500/40',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    swatch: '#10B981',
    textClass: 'text-emerald-500 dark:text-emerald-400',
    ringClass: 'ring-emerald-500/40',
  },
  {
    id: 'sky',
    label: 'Sky',
    swatch: '#0EA5E9',
    textClass: 'text-sky-500 dark:text-sky-400',
    ringClass: 'ring-sky-500/40',
  },
];

export function getAccentTheme(id?: AccentTheme) {
  return ACCENT_THEMES.find((a) => a.id === id) || ACCENT_THEMES[1];
}

export const INTEREST_OPTIONS = [
  'Photography',
  'Architecture',
  'Ceramics',
  'Minimalism',
  'Travel',
  'Film & Analog',
  'UI & Design',
  'Coffee & Craft',
  'Nature',
  'Street Art',
  'Writing',
  'Music',
];

export const QUICK_EMOJIS = [
  '✨', '❤️', '🔥', '😊', '🌊', '☀️', '🌿', '☕',
  '📸', '🎨', '💡', '👏', '🌙', '🏔️', '🫶', '🎉',
];

export const VIBE_PRESETS = [
  { emoji: '✨', text: 'Creating something new' },
  { emoji: '☕', text: 'Slow studio morning' },
  { emoji: '📸', text: 'Chasing golden hour' },
  { emoji: '🎧', text: 'Deep focus mode' },
  { emoji: '🌿', text: 'Out exploring' },
];
