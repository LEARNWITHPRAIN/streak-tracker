import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, Gauge, Sparkles, XCircle } from 'lucide-react';
import { YodhaHabit, YodhaHabitDraft, YodhaHabitType, YodhaPointsMode } from '@/types/yodha';
import { computeHabitPoints, describeScoringRule, formatPoints } from '@/lib/yodhaScoring';
import { toast } from 'sonner';

interface HabitFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  initialHabit?: YodhaHabit | YodhaHabitDraft | null;
  onSave: (habit: Omit<YodhaHabitDraft, 'tempId'>) => Promise<void> | void;
  saving?: boolean;
}

const UNIT_PRESETS = ['hours', 'minutes', 'pages', 'km', 'liters', 'reps', 'sessions'];

export const HabitFormDialog: React.FC<HabitFormDialogProps> = ({
  isOpen,
  onClose,
  initialHabit,
  onSave,
  saving = false,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [habitType, setHabitType] = useState<YodhaHabitType>('measurable');
  const [unit, setUnit] = useState('hours');
  const [targetValue, setTargetValue] = useState<string>('5');
  const [pointsMode, setPointsMode] = useState<YodhaPointsMode>('proportional');
  const [points, setPoints] = useState<string>('50');
  const [winningAnswer, setWinningAnswer] = useState<boolean>(true);
  const [allowOverTarget, setAllowOverTarget] = useState<boolean>(false);
  const [previewInput, setPreviewInput] = useState<string>('2.5');

  useEffect(() => {
    if (!isOpen) return;
    if (initialHabit) {
      setName(initialHabit.name);
      setDescription(initialHabit.description || '');
      setHabitType(initialHabit.habit_type);
      setUnit(initialHabit.unit || 'hours');
      setTargetValue(initialHabit.target_value !== null ? String(initialHabit.target_value) : '');
      setPointsMode(initialHabit.habit_type === 'yes_no' ? 'binary' : initialHabit.points_mode);
      setPoints(String(initialHabit.points));
      setWinningAnswer(initialHabit.winning_answer);
      setAllowOverTarget(initialHabit.allow_over_target);
      setPreviewInput(
        initialHabit.target_value ? String(Number((initialHabit.target_value / 2).toFixed(2))) : '2'
      );
    } else {
      setName('');
      setDescription('');
      setHabitType('measurable');
      setUnit('hours');
      setTargetValue('5');
      setPointsMode('proportional');
      setPoints('50');
      setWinningAnswer(true);
      setAllowOverTarget(false);
      setPreviewInput('2.5');
    }
  }, [isOpen, initialHabit]);

  const parsedTarget = targetValue.trim() !== '' ? Number(targetValue) : null;
  const parsedPoints = Number(points);

  const draftPreview = {
    habit_type: habitType,
    points_mode: habitType === 'yes_no' ? ('binary' as YodhaPointsMode) : pointsMode,
    points: Number.isFinite(parsedPoints) && parsedPoints >= 0 ? parsedPoints : 0,
    target_value: parsedTarget && Number.isFinite(parsedTarget) && parsedTarget > 0 ? parsedTarget : null,
    unit: unit.trim() || 'units',
    winning_answer: winningAnswer,
    allow_over_target: allowOverTarget,
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Please enter a habit name');
      return;
    }
    if (!Number.isFinite(parsedPoints) || parsedPoints < 0) {
      toast.error('Please enter a valid non-negative points value');
      return;
    }
    if (
      habitType === 'measurable' &&
      pointsMode === 'target_bonus' &&
      (!parsedTarget || parsedTarget <= 0)
    ) {
      toast.error('Target bonus mode requires a target value greater than 0');
      return;
    }
    if (
      habitType === 'measurable' &&
      parsedTarget !== null &&
      (!Number.isFinite(parsedTarget) || parsedTarget <= 0)
    ) {
      toast.error('Target value must be greater than 0');
      return;
    }

    await onSave({
      name: name.trim(),
      description: description.trim(),
      habit_type: habitType,
      unit: habitType === 'measurable' ? unit.trim() || 'units' : '',
      target_value: habitType === 'measurable' && parsedTarget && parsedTarget > 0 ? parsedTarget : null,
      points_mode: habitType === 'yes_no' ? 'binary' : pointsMode,
      points: parsedPoints,
      winning_answer: habitType === 'yes_no' ? winningAnswer : true,
      allow_over_target: habitType === 'measurable' ? allowOverTarget : false,
    });
  };

  const previewVal = Number(previewInput) || 0;
  const previewPoints = computeHabitPoints(draftPreview, previewVal, winningAnswer);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border-border/70 bg-card">
        <DialogHeader>
          <DialogTitle className="text-xl font-extrabold flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            {initialHabit ? 'Edit Habit' : 'Add Habit'}
          </DialogTitle>
          <DialogDescription>
            Define the habit type and custom point scoring rules.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 pt-1">
          {/* Habit Type Selector */}
          <div className="space-y-2">
            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Habit Type
            </Label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setHabitType('measurable');
                  if (pointsMode === 'binary') setPointsMode('proportional');
                }}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  habitType === 'measurable'
                    ? 'border-primary bg-primary/10 shadow-sm shadow-primary/20'
                    : 'border-border/60 bg-muted/30 hover:bg-muted/60'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <Gauge
                    className={`w-4 h-4 ${
                      habitType === 'measurable' ? 'text-primary' : 'text-muted-foreground'
                    }`}
                  />
                  <span className="font-bold text-sm">Measurable</span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  Enter numbers or decimals (hours, pages, km).
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setHabitType('yes_no');
                  setPointsMode('binary');
                }}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  habitType === 'yes_no'
                    ? 'border-emerald-500 bg-emerald-500/10 shadow-sm shadow-emerald-500/20'
                    : 'border-border/60 bg-muted/30 hover:bg-muted/60'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <CheckCircle2
                    className={`w-4 h-4 ${
                      habitType === 'yes_no' ? 'text-emerald-400' : 'text-muted-foreground'
                    }`}
                  />
                  <span className="font-bold text-sm">Yes / No</span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  Simple binary check (Gym, No Junk Food).
                </p>
              </button>
            </div>
          </div>

          {/* Name & Description */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="habit-name" className="text-xs font-bold">
                Habit Name / Question *
              </Label>
              <Input
                id="habit-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  habitType === 'measurable'
                    ? 'e.g., Study, Read Books, Workout'
                    : 'e.g., Did you eat junk food today?'
                }
                maxLength={120}
                className="bg-background/70 rounded-xl"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="habit-desc" className="text-xs font-bold text-muted-foreground">
                Prompt / Description (optional)
              </Label>
              <Textarea
                id="habit-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  habitType === 'measurable'
                    ? 'How many hours did you study today?'
                    : 'Stay disciplined and keep your streak clean.'
                }
                maxLength={300}
                rows={2}
                className="bg-background/70 rounded-xl resize-none text-sm"
              />
            </div>
          </div>

          {/* Measurable Configuration */}
          {habitType === 'measurable' ? (
            <div className="space-y-4 p-4 rounded-xl bg-muted/30 border border-border/50">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="habit-unit" className="text-xs font-bold">
                    Unit
                  </Label>
                  <Input
                    id="habit-unit"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="hours"
                    maxLength={30}
                    className="bg-background/80 rounded-xl h-9"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="habit-target" className="text-xs font-bold">
                    Daily Target {pointsMode === 'target_bonus' ? '*' : '(optional)'}
                  </Label>
                  <Input
                    id="habit-target"
                    type="number"
                    step="any"
                    min="0.01"
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                    placeholder="e.g., 5"
                    className="bg-background/80 rounded-xl h-9 font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {UNIT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setUnit(preset)}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-colors ${
                      unit === preset
                        ? 'bg-primary/20 text-primary border-primary/40'
                        : 'bg-background/50 text-muted-foreground border-border/50 hover:text-foreground'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              {/* Scoring mode */}
              <div className="space-y-2">
                <Label className="text-xs font-bold">Scoring Rule</Label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      mode: 'proportional' as const,
                      title: 'Proportional',
                      desc: 'Part of target = part of pts',
                    },
                    {
                      mode: 'per_unit' as const,
                      title: 'Per Unit',
                      desc: 'Pts × value entered',
                    },
                    {
                      mode: 'target_bonus' as const,
                      title: 'All-or-Nothing',
                      desc: 'Full pts on hitting target',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.mode}
                      type="button"
                      onClick={() => setPointsMode(opt.mode)}
                      className={`p-2 rounded-lg border text-left transition-all ${
                        pointsMode === opt.mode
                          ? 'border-primary bg-primary/15 text-foreground'
                          : 'border-border/50 bg-background/40 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <div className="text-[11px] font-bold">{opt.title}</div>
                      <div className="text-[10px] opacity-80 leading-tight mt-0.5">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="habit-points" className="text-xs font-bold">
                    {pointsMode === 'per_unit'
                      ? `Points per ${unit || 'unit'} *`
                      : pointsMode === 'target_bonus'
                      ? 'Bonus Points on Target *'
                      : parsedTarget
                      ? `Points for ${parsedTarget} ${unit || 'units'} *`
                      : `Points per ${unit || 'unit'} *`}
                  </Label>
                  <Input
                    id="habit-points"
                    type="number"
                    step="any"
                    min="0"
                    value={points}
                    onChange={(e) => setPoints(e.target.value)}
                    placeholder="50"
                    className="bg-background/80 rounded-xl h-9 font-mono font-bold text-primary"
                    required
                  />
                </div>

                {pointsMode === 'proportional' && (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-background/60 border border-border/50">
                    <div>
                      <p className="text-[11px] font-semibold leading-tight">Bonus over target</p>
                      <p className="text-[10px] text-muted-foreground">Allow &gt;100% pts</p>
                    </div>
                    <Switch checked={allowOverTarget} onCheckedChange={setAllowOverTarget} />
                  </div>
                )}
              </div>

              {/* Live preview */}
              <div className="p-3 rounded-xl bg-background/70 border border-primary/25 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground font-medium">Live Rule Preview</span>
                  <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30 text-[10px]">
                    {describeScoringRule(draftPreview)}
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-muted-foreground">If someone logs</span>
                  <Input
                    type="number"
                    step="any"
                    min="0"
                    value={previewInput}
                    onChange={(e) => setPreviewInput(e.target.value)}
                    className="w-20 h-7 text-center font-mono bg-card rounded-lg px-1"
                  />
                  <span className="text-muted-foreground">{unit || 'units'} →</span>
                  <span className="font-extrabold text-primary font-mono ml-auto">
                    +{formatPoints(previewPoints)} pts
                  </span>
                </div>
              </div>
            </div>
          ) : (
            /* Yes/No Configuration */
            <div className="space-y-4 p-4 rounded-xl bg-muted/30 border border-border/50">
              <div className="space-y-2">
                <Label className="text-xs font-bold">Which answer earns points?</Label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setWinningAnswer(true)}
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border font-bold text-sm transition-all ${
                      winningAnswer
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400 shadow-sm'
                        : 'border-border/60 bg-background/40 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    YES earns points
                  </button>
                  <button
                    type="button"
                    onClick={() => setWinningAnswer(false)}
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border font-bold text-sm transition-all ${
                      !winningAnswer
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400 shadow-sm'
                        : 'border-border/60 bg-background/40 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <XCircle className="w-4 h-4" />
                    NO earns points
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Tip: Use <strong>NO earns points</strong> for habits to avoid (e.g., &quot;Did you eat junk food today?&quot;).
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="yesno-points" className="text-xs font-bold">
                  Points Awarded *
                </Label>
                <Input
                  id="yesno-points"
                  type="number"
                  step="any"
                  min="0"
                  value={points}
                  onChange={(e) => setPoints(e.target.value)}
                  placeholder="25"
                  className="bg-background/80 rounded-xl h-10 font-mono font-bold text-primary"
                  required
                />
              </div>

              <div className="p-3 rounded-xl bg-background/70 border border-emerald-500/25 flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  Answering <strong>{winningAnswer ? 'Yes' : 'No'}</strong> gives
                </span>
                <span className="font-extrabold text-emerald-400 font-mono">
                  +{formatPoints(draftPreview.points)} pts
                </span>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="ghost" onClick={onClose} className="rounded-xl">
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="btn-primary-glow rounded-xl font-bold">
              {saving ? 'Saving...' : initialHabit ? 'Save Changes' : 'Add Habit'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

