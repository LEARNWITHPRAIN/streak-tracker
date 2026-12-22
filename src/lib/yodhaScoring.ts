import {
  YodhaChallenge,
  YodhaHabit,
  YodhaHabitDraft,
  YodhaLeaderboardPeriod,
} from '@/types/yodha';

/** Get browser timezone or fallback to Asia/Kolkata */
export function getLocalTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

/** Format a Date object as YYYY-MM-DD in the given IANA timezone */
export function formatDateInTimezone(date: Date, timeZone: string = getLocalTimezone()): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(date);
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

export function getTodayInTimezone(timeZone: string = getLocalTimezone()): string {
  return formatDateInTimezone(new Date(), timeZone);
}

/** Add/subtract calendar days on a YYYY-MM-DD string safely (UTC math, no DST drift) */
export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

export function getYesterdayInTimezone(timeZone: string = getLocalTimezone()): string {
  return shiftDateKey(getTodayInTimezone(timeZone), -1);
}

/** Returns Monday..Sunday range for the current week containing today */
export function getCurrentWeekRange(timeZone: string = getLocalTimezone()): {
  start: string;
  end: string;
} {
  const today = getTodayInTimezone(timeZone);
  const [y, m, d] = today.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const start = shiftDateKey(today, diffToMonday);
  const end = shiftDateKey(start, 6);
  return { start, end };
}

/** Returns first..last day of current month in timezone */
export function getCurrentMonthRange(timeZone: string = getLocalTimezone()): {
  start: string;
  end: string;
} {
  const today = getTodayInTimezone(timeZone);
  const [y, m] = today.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    start: `${y}-${String(m).padStart(2, '0')}-01`,
    end: `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function resolvePeriodRange(
  period: YodhaLeaderboardPeriod,
  timeZone: string,
  customStart: string,
  customEnd: string
): { start: string; end: string; label: string } {
  switch (period) {
    case 'today': {
      const t = getTodayInTimezone(timeZone);
      return { start: t, end: t, label: 'Today' };
    }
    case 'yesterday': {
      const y = getYesterdayInTimezone(timeZone);
      return { start: y, end: y, label: 'Yesterday' };
    }
    case 'week': {
      const { start, end } = getCurrentWeekRange(timeZone);
      return { start, end, label: 'This Week' };
    }
    case 'month': {
      const { start, end } = getCurrentMonthRange(timeZone);
      return { start, end, label: 'This Month' };
    }
    case 'custom':
    default: {
      const start = customStart || getCurrentMonthRange(timeZone).start;
      const end = customEnd || getTodayInTimezone(timeZone);
      return {
        start: start <= end ? start : end,
        end: start <= end ? end : start,
        label: 'Custom Period',
      };
    }
  }
}

/** Human-readable date formatting e.g. "22 Dec 2026" */
export function formatDisplayDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(dt);
}

/** Client-side points preview mirroring SQL compute_yodha_points exactly */
export function computeHabitPoints(
  habit: Pick<
    YodhaHabit | YodhaHabitDraft,
    'habit_type' | 'points_mode' | 'points' | 'target_value' | 'winning_answer' | 'allow_over_target'
  >,
  numericValue: number | null,
  booleanValue: boolean | null
): number {
  const pts = Math.max(0, Number(habit.points) || 0);

  if (habit.habit_type === 'yes_no') {
    if (booleanValue !== null && booleanValue === habit.winning_answer) {
      return Math.round(pts * 100) / 100;
    }
    return 0;
  }

  const val = Math.max(0, Number(numericValue) || 0);
  const target = habit.target_value !== null ? Number(habit.target_value) : null;

  if (habit.points_mode === 'per_unit') {
    return Math.round(val * pts * 100) / 100;
  }

  if (habit.points_mode === 'target_bonus') {
    if (target !== null && target > 0 && val >= target) {
      return Math.round(pts * 100) / 100;
    }
    return 0;
  }

  // proportional
  if (target !== null && target > 0) {
    const rawRatio = val / target;
    const ratio = habit.allow_over_target ? rawRatio : Math.min(rawRatio, 1);
    return Math.round(ratio * pts * 100) / 100;
  }

  return Math.round(val * pts * 100) / 100;
}

/** Human-readable scoring rule summary */
export function describeScoringRule(
  habit: Pick<
    YodhaHabit | YodhaHabitDraft,
    'habit_type' | 'points_mode' | 'points' | 'target_value' | 'unit' | 'winning_answer' | 'allow_over_target'
  >
): string {
  const pts = formatPoints(habit.points);
  if (habit.habit_type === 'yes_no') {
    return `${habit.winning_answer ? 'Yes' : 'No'} = +${pts} pts`;
  }
  const unit = habit.unit?.trim() || 'units';
  if (habit.points_mode === 'per_unit') {
    return `${pts} pts per ${unit}`;
  }
  if (habit.points_mode === 'target_bonus') {
    return habit.target_value
      ? `${pts} pts on hitting ${habit.target_value} ${unit}`
      : `${pts} pts bonus`;
  }
  if (habit.target_value) {
    return `${pts} pts for ${habit.target_value} ${unit}${habit.allow_over_target ? ' (+bonus)' : ''}`;
  }
  return `${pts} pts per ${unit}`;
}

export function formatPoints(value: number): string {
  const num = Number(value) || 0;
  if (Number.isInteger(num)) return String(num);
  return num.toFixed(2).replace(/\.?0+$/, '');
}

export function getChallengeStatus(
  challenge: Pick<YodhaChallenge, 'start_date' | 'end_date' | 'timezone'>
): { status: 'upcoming' | 'live' | 'ended'; label: string } {
  const today = getTodayInTimezone(challenge.timezone || getLocalTimezone());
  if (today < challenge.start_date) {
    return { status: 'upcoming', label: 'Upcoming' };
  }
  if (today > challenge.end_date) {
    return { status: 'ended', label: 'Ended' };
  }
  return { status: 'live', label: 'Live' };
}

export function getDaysCount(startDate: string, endDate: string): number {
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const start = Date.UTC(sy, sm - 1, sd);
  const end = Date.UTC(ey, em - 1, ed);
  return Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1);
}

export function getInitials(name: string | null | undefined): string {
  const cleaned = (name || 'Y').trim();
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

const AVATAR_GRADIENTS = [
  'from-orange-500 to-amber-500',
  'from-emerald-500 to-teal-500',
  'from-blue-500 to-indigo-500',
  'from-rose-500 to-pink-500',
  'from-violet-500 to-purple-500',
  'from-cyan-500 to-sky-500',
];

export function getAvatarGradient(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

export function buildInviteUrl(inviteCode: string): string {
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://yodhamode.cloud';
  return `${origin}/yodha/join/${inviteCode}`;
}

export function isValidRedirectPath(path: string | null): path is string {
  return Boolean(path && path.startsWith('/') && !path.startsWith('//'));
}

