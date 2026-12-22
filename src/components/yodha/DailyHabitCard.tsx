import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Gauge,
  Loader2,
  MessageSquare,
  Pencil,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { YodhaHabit, YodhaHabitEntry } from '@/types/yodha';
import { computeHabitPoints, describeScoringRule, formatPoints } from '@/lib/yodhaScoring';
import { toast } from 'sonner';

interface DailyHabitCardProps {
  habit: YodhaHabit;
  entry?: YodhaHabitEntry;
  entryDate: string;
  onSave: (input: {
    habitId: string;
    entryDate: string;
    numericValue?: number | null;
    booleanValue?: boolean | null;
    note?: string | null;
  }) => Promise<YodhaHabitEntry>;
  onDeleteEntry?: (entryId: string) => Promise<void>;
  disabled?: boolean;
}

export const DailyHabitCard: React.FC<DailyHabitCardProps> = ({
  habit,
  entry,
  entryDate,
  onSave,
  onDeleteEntry,
  disabled = false,
}) => {
  const [numericDraft, setNumericDraft] = useState<string>('');
  const [noteDraft, setNoteDraft] = useState<string>('');
  const [showNote, setShowNote] = useState(false);
  const [editing, setEditing] = useState(!entry);
  const [saving, setSaving] = useState(false);
  const [justEarned, setJustEarned] = useState(false);

  // Keep draft synced when date or entry changes
  useEffect(() => {
    if (entry) {
      setNumericDraft(entry.numeric_value !== null ? String(entry.numeric_value) : '');
      setNoteDraft(entry.note || '');
      setEditing(false);
    } else {
      setNumericDraft('');
      setNoteDraft('');
      setEditing(true);
    }
    setShowNote(false);
  }, [entry?.id, entry?.numeric_value, entry?.boolean_value, entryDate]);

  const isMeasurable = habit.habit_type === 'measurable';
  const hasEntry = Boolean(entry);
  const earnedPoints = entry ? Number(entry.points_earned) || 0 : 0;

  // Target completion percent for measurable habits
  const targetPercent = (() => {
    if (!isMeasurable || !habit.target_value || habit.target_value <= 0) {
      return hasEntry && (entry?.numeric_value || 0) > 0 ? 100 : 0;
    }
    const val = editing ? Number(numericDraft) || 0 : Number(entry?.numeric_value) || 0;
    return Math.min(100, Math.round((val / habit.target_value) * 100));
  })();

  const triggerEarnedFlash = () => {
    setJustEarned(true);
    setTimeout(() => setJustEarned(false), 900);
  };

  const handleSaveMeasurable = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (saving || disabled) return;

    const trimmed = numericDraft.trim();
    if (trimmed === '') {
      toast.error(`Please enter a number (${habit.unit || 'units'})`);
      return;
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0) {
      toast.error('Please enter a valid non-negative number');
      return;
    }

    setSaving(true);
    try {
      const saved = await onSave({
        habitId: habit.id,
        entryDate,
        numericValue: num,
        booleanValue: null,
        note: noteDraft.trim() || null,
      });
      setEditing(false);
      triggerEarnedFlash();
      toast.success(`${habit.name}: +${formatPoints(saved.points_earned)} pts saved!`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save entry');
    } finally {
      setSaving(false);
    }
  };

  const handleSelectYesNo = async (value: boolean) => {
    if (saving || disabled) return;
    // Prevent redundant duplicate write if user clicks already-selected value with unchanged note
    if (entry && entry.boolean_value === value && (entry.note || '') === noteDraft.trim()) {
      setEditing(false);
      return;
    }

    setSaving(true);
    try {
      const saved = await onSave({
        habitId: habit.id,
        entryDate,
        numericValue: null,
        booleanValue: value,
        note: noteDraft.trim() || null,
      });
      setEditing(false);
      triggerEarnedFlash();
      toast.success(
        saved.points_earned > 0
          ? `${habit.name}: +${formatPoints(saved.points_earned)} pts earned! 🔥`
          : `${habit.name}: Recorded (0 pts)`
      );
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save entry');
    } finally {
      setSaving(false);
    }
  };

  const handleClearEntry = async () => {
    if (!entry || !onDeleteEntry || saving) return;
    setSaving(true);
    try {
      await onDeleteEntry(entry.id);
      toast.success(`Cleared entry for ${habit.name}`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to clear entry');
    } finally {
      setSaving(false);
    }
  };

  const previewMeasurablePts = computeHabitPoints(
    habit,
    numericDraft.trim() !== '' ? Number(numericDraft) : 0,
    null
  );

  return (
    <div
      className={`relative rounded-2xl border p-4 sm:p-5 transition-all duration-300 ${
        hasEntry
          ? earnedPoints > 0
            ? 'bg-gradient-to-br from-card/90 via-card/85 to-emerald-500/[0.06] border-emerald-500/35 shadow-sm'
            : 'bg-card/80 border-border/70'
          : 'bg-card/60 border-border/60 hover:border-primary/40'
      } ${justEarned ? 'ring-2 ring-primary/60 scale-[1.01]' : ''}`}
    >
      {/* Top row: Icon, Title, Badges, Points */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
              isMeasurable
                ? 'bg-primary/15 text-primary border-primary/30'
                : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
            }`}
          >
            {hasEntry && earnedPoints > 0 ? (
              <Check className="w-5 h-5" />
            ) : isMeasurable ? (
              <Gauge className="w-5 h-5" />
            ) : (
              <CheckCircle2 className="w-5 h-5" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-bold text-base text-foreground leading-tight">{habit.name}</h4>
              <Badge
                variant="outline"
                className={`text-[10px] py-0 px-2 font-semibold ${
                  isMeasurable
                    ? 'border-primary/30 bg-primary/10 text-primary'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                }`}
              >
                {isMeasurable ? 'Measurable' : 'Yes / No'}
              </Badge>
              {hasEntry && (
                <Badge
                  variant="outline"
                  className="text-[10px] py-0 px-2 font-semibold border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                >
                  Logged
                </Badge>
              )}
            </div>

            {habit.description && (
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                {habit.description}
              </p>
            )}

            <p className="text-[11px] text-muted-foreground mt-1 font-medium">
              Rule: <span className="text-foreground/90">{describeScoringRule(habit)}</span>
            </p>
          </div>
        </div>

        {/* Points Earned Pill */}
        <div
          className={`flex flex-col items-end shrink-0 transition-transform duration-300 ${
            justEarned ? 'scale-110' : 'scale-100'
          }`}
        >
          <div
            className={`px-2.5 py-1 rounded-xl border font-mono font-extrabold text-sm flex items-center gap-1 ${
              hasEntry && earnedPoints > 0
                ? 'bg-primary/20 border-primary/40 text-primary shadow-[0_0_12px_rgba(249,115,22,0.25)]'
                : 'bg-muted/50 border-border/50 text-muted-foreground'
            }`}
          >
            {hasEntry && earnedPoints > 0 && <Sparkles className="w-3.5 h-3.5" />}
            <span>{hasEntry ? `+${formatPoints(earnedPoints)}` : '0'}</span>
            <span className="text-[10px] font-bold opacity-80">pts</span>
          </div>
        </div>
      </div>

      {/* Body: Measurable vs Yes/No */}
      <div className="mt-4 space-y-3">
        {isMeasurable ? (
          <>
            {habit.target_value && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Daily Target Progress</span>
                  <span className="font-mono font-semibold text-foreground">
                    {editing
                      ? numericDraft || '0'
                      : entry?.numeric_value !== null && entry?.numeric_value !== undefined
                      ? entry.numeric_value
                      : '0'}{' '}
                    / {habit.target_value} {habit.unit || 'units'} ({targetPercent}%)
                  </span>
                </div>
                <Progress value={targetPercent} className="h-2 rounded-full" />
              </div>
            )}

            {editing ? (
              <form onSubmit={handleSaveMeasurable} className="space-y-2.5">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Input
                      type="number"
                      step="any"
                      min="0"
                      value={numericDraft}
                      onChange={(e) => setNumericDraft(e.target.value)}
                      placeholder={`Enter ${habit.unit || 'value'} (decimals allowed, e.g. 2.5)`}
                      className="h-10 bg-background/80 rounded-xl font-mono font-bold pr-20"
                      disabled={saving || disabled}
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground pointer-events-none">
                      {habit.unit || 'units'}
                    </span>
                  </div>

                  <div className="flex gap-2 shrink-0">
                    <Button
                      type="submit"
                      disabled={saving || disabled}
                      className="btn-primary-glow rounded-xl h-10 px-5 font-bold flex-1 sm:flex-initial"
                    >
                      {saving ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <Check className="w-4 h-4 mr-1.5" />
                          {hasEntry ? 'Update' : 'Submit'}
                        </>
                      )}
                    </Button>
                    {hasEntry && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          setNumericDraft(entry?.numeric_value !== null ? String(entry?.numeric_value) : '');
                          setEditing(false);
                        }}
                        className="rounded-xl h-10 px-3 text-xs"
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>

                {numericDraft.trim() !== '' && (
                  <p className="text-[11px] text-primary font-semibold">
                    Estimated score: +{formatPoints(previewMeasurablePts)} pts
                  </p>
                )}
              </form>
            ) : (
              <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-background/60 border border-border/50">
                <div className="flex items-baseline gap-2 min-w-0">
                  <span className="text-lg font-extrabold font-mono text-foreground">
                    {entry?.numeric_value ?? 0}
                  </span>
                  <span className="text-xs font-semibold text-muted-foreground truncate">
                    {habit.unit || 'units'} logged
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setEditing(true)}
                    disabled={disabled}
                    className="h-8 rounded-lg text-xs font-semibold px-3"
                  >
                    <Pencil className="w-3 h-3 mr-1" />
                    Edit
                  </Button>
                  {onDeleteEntry && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={handleClearEntry}
                      disabled={saving || disabled}
                      className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      title="Clear today's entry"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          /* Yes/No Selector */
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={saving || disabled}
                onClick={() => handleSelectYesNo(true)}
                className={`flex items-center justify-center gap-2 h-11 rounded-xl border font-bold text-sm transition-all active:scale-[0.98] ${
                  entry?.boolean_value === true
                    ? habit.winning_answer === true
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.22)]'
                      : 'bg-rose-500/20 border-rose-500/70 text-rose-300'
                    : 'bg-background/60 border-border/70 hover:border-emerald-500/50 text-foreground'
                }`}
              >
                {saving && entry?.boolean_value === true ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>Yes</span>
                {habit.winning_answer === true && (
                  <span className="text-[10px] font-mono opacity-80">
                    (+{formatPoints(habit.points)})
                  </span>
                )}
              </button>

              <button
                type="button"
                disabled={saving || disabled}
                onClick={() => handleSelectYesNo(false)}
                className={`flex items-center justify-center gap-2 h-11 rounded-xl border font-bold text-sm transition-all active:scale-[0.98] ${
                  entry?.boolean_value === false
                    ? habit.winning_answer === false
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.22)]'
                      : 'bg-rose-500/20 border-rose-500/70 text-rose-300'
                    : 'bg-background/60 border-border/70 hover:border-emerald-500/50 text-foreground'
                }`}
              >
                {saving && entry?.boolean_value === false ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <XCircle className="w-4 h-4" />
                )}
                <span>No</span>
                {habit.winning_answer === false && (
                  <span className="text-[10px] font-mono opacity-80">
                    (+{formatPoints(habit.points)})
                  </span>
                )}
              </button>
            </div>

            {hasEntry && onDeleteEntry && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleClearEntry}
                  disabled={saving || disabled}
                  className="text-[11px] text-muted-foreground hover:text-destructive transition-colors"
                >
                  Clear selection
                </button>
              </div>
            )}
          </div>
        )}

        {/* Optional Note */}
        <div className="pt-1 border-t border-border/40 flex items-center justify-between gap-2">
          {showNote ? (
            <div className="flex items-center gap-2 w-full">
              <Input
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Add a quick note (optional)…"
                maxLength={280}
                className="h-8 text-xs bg-background/70 rounded-lg"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={saving || !hasEntry}
                onClick={async () => {
                  if (!entry) return;
                  setSaving(true);
                  try {
                    await onSave({
                      habitId: habit.id,
                      entryDate,
                      numericValue: entry.numeric_value,
                      booleanValue: entry.boolean_value,
                      note: noteDraft.trim() || null,
                    });
                    setShowNote(false);
                    toast.success('Note saved');
                  } catch (err: any) {
                    toast.error(err?.message || 'Failed to save note');
                  } finally {
                    setSaving(false);
                  }
                }}
                className="h-8 text-xs rounded-lg shrink-0"
              >
                Save Note
              </Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowNote(true)}
              className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
            >
              <MessageSquare className="w-3 h-3" />
              {entry?.note ? (
                <span className="italic truncate max-w-[260px]">&quot;{entry.note}&quot;</span>
              ) : (
                <span>Add note</span>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

