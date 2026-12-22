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
import { CheckCircle2, Gauge, Pencil, Plus, Trash2, Trophy } from 'lucide-react';
import { YodhaChallenge, YodhaHabitDraft } from '@/types/yodha';
import { describeScoringRule, getLocalTimezone, getTodayInTimezone, shiftDateKey } from '@/lib/yodhaScoring';
import { HabitFormDialog } from './HabitFormDialog';
import { toast } from 'sonner';

interface CreateChallengeDialogProps {
  isOpen: boolean;
  onClose: () => void;
  existingChallenge?: YodhaChallenge | null;
  onSubmit: (payload: {
    name: string;
    description: string;
    start_date: string;
    end_date: string;
    timezone: string;
    allow_peer_progress: boolean;
    initialHabits: YodhaHabitDraft[];
  }) => Promise<void>;
}

export const CreateChallengeDialog: React.FC<CreateChallengeDialogProps> = ({
  isOpen,
  onClose,
  existingChallenge,
  onSubmit,
}) => {
  const defaultTz = getLocalTimezone();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [allowPeerProgress, setAllowPeerProgress] = useState(true);
  const [habits, setHabits] = useState<YodhaHabitDraft[]>([]);
  const [saving, setSaving] = useState(false);

  // Habit sub-dialog state (used when creating a new challenge)
  const [habitDialogOpen, setHabitDialogOpen] = useState(false);
  const [editingDraft, setEditingDraft] = useState<YodhaHabitDraft | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (existingChallenge) {
      setName(existingChallenge.name);
      setDescription(existingChallenge.description || '');
      setStartDate(existingChallenge.start_date);
      setEndDate(existingChallenge.end_date);
      setAllowPeerProgress(existingChallenge.allow_peer_progress);
      setHabits([]);
    } else {
      const today = getTodayInTimezone(defaultTz);
      setName('');
      setDescription('');
      setStartDate(today);
      setEndDate(shiftDateKey(today, 29)); // 30-day default challenge
      setAllowPeerProgress(true);
      setHabits([]);
    }
  }, [isOpen, existingChallenge, defaultTz]);

  const handleSaveHabitDraft = (draft: Omit<YodhaHabitDraft, 'tempId'>) => {
    if (editingDraft) {
      setHabits((prev) =>
        prev.map((h) => (h.tempId === editingDraft.tempId ? { ...draft, tempId: editingDraft.tempId } : h))
      );
    } else {
      setHabits((prev) => [...prev, { ...draft, tempId: `draft-${Date.now()}-${Math.random()}` }]);
    }
    setEditingDraft(null);
    setHabitDialogOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Please enter a challenge name');
      return;
    }
    if (!startDate || !endDate) {
      toast.error('Please pick both start and end dates');
      return;
    }
    if (endDate < startDate) {
      toast.error('End date cannot be earlier than start date');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim(),
        start_date: startDate,
        end_date: endDate,
        timezone: existingChallenge?.timezone || defaultTz,
        allow_peer_progress: allowPeerProgress,
        initialHabits: habits,
      });
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save challenge');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl border-border/70 bg-card">
          <DialogHeader>
            <DialogTitle className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center">
                <Trophy className="w-5 h-5 text-primary" />
              </div>
              {existingChallenge ? 'Challenge Settings' : 'Create YODHA Challenge'}
            </DialogTitle>
            <DialogDescription>
              {existingChallenge
                ? 'Update your challenge details and visibility settings.'
                : 'Set up your challenge dates, add custom habits, and invite friends to compete.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-5 pt-1">
            <div className="space-y-1.5">
              <Label htmlFor="challenge-name" className="text-xs font-bold">
                Challenge Name *
              </Label>
              <Input
                id="challenge-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., 30-Day Discipline Arena"
                maxLength={120}
                className="bg-background/70 rounded-xl h-11 font-semibold"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="challenge-desc" className="text-xs font-bold text-muted-foreground">
                Description (optional)
              </Label>
              <Textarea
                id="challenge-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Daily study, clean eating, and zero excuses."
                maxLength={500}
                rows={2}
                className="bg-background/70 rounded-xl resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="start-date" className="text-xs font-bold">
                  Start Date *
                </Label>
                <Input
                  id="start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-background/70 rounded-xl h-10"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="end-date" className="text-xs font-bold">
                  End Date *
                </Label>
                <Input
                  id="end-date"
                  type="date"
                  min={startDate}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-background/70 rounded-xl h-10"
                  required
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-muted/30 border border-border/50">
              <div>
                <p className="text-sm font-bold">Allow friends to view daily habit details</p>
                <p className="text-xs text-muted-foreground">
                  If off, participants only see ranked totals on the leaderboard.
                </p>
              </div>
              <Switch checked={allowPeerProgress} onCheckedChange={setAllowPeerProgress} />
            </div>

            {/* Initial habits builder (only on creation; existing challenges manage habits in-page) */}
            {!existingChallenge && (
              <div className="space-y-3 pt-2 border-t border-border/50">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Habits ({habits.length})
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Add measurable or Yes/No habits now, or edit them anytime before start.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingDraft(null);
                      setHabitDialogOpen(true);
                    }}
                    className="rounded-xl border-primary/40 text-primary hover:bg-primary/10 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    Add Habit
                  </Button>
                </div>

                {habits.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDraft(null);
                      setHabitDialogOpen(true);
                    }}
                    className="w-full p-4 rounded-xl border border-dashed border-border/70 hover:border-primary/50 hover:bg-primary/5 text-center transition-colors"
                  >
                    <p className="text-xs font-semibold text-muted-foreground">
                      No habits added yet — click to add your first habit (e.g., Study, Reading, Gym, Avoid Junk Food)
                    </p>
                  </button>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {habits.map((h) => (
                      <div
                        key={h.tempId}
                        className="flex items-center gap-3 p-3 rounded-xl bg-background/60 border border-border/60"
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            h.habit_type === 'yes_no'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-primary/15 text-primary'
                          }`}
                        >
                          {h.habit_type === 'yes_no' ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <Gauge className="w-4 h-4" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold truncate">{h.name}</p>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                              {h.habit_type === 'yes_no' ? 'Yes/No' : 'Measurable'}
                            </Badge>
                            <span className="text-[11px] text-primary font-semibold">
                              {describeScoringRule(h)}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 rounded-lg"
                            onClick={() => {
                              setEditingDraft(h);
                              setHabitDialogOpen(true);
                            }}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 rounded-lg text-destructive hover:bg-destructive/10"
                            onClick={() => setHabits((prev) => prev.filter((item) => item.tempId !== h.tempId))}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <DialogFooter className="gap-2 sm:gap-0 pt-2">
              <Button type="button" variant="ghost" onClick={onClose} className="rounded-xl">
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="btn-primary-glow rounded-xl font-bold px-6">
                {saving
                  ? 'Saving...'
                  : existingChallenge
                  ? 'Save Changes'
                  : 'Create Challenge'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <HabitFormDialog
        isOpen={habitDialogOpen}
        onClose={() => {
          setHabitDialogOpen(false);
          setEditingDraft(null);
        }}
        initialHabit={editingDraft}
        onSave={handleSaveHabitDraft}
      />
    </>
  );
};

