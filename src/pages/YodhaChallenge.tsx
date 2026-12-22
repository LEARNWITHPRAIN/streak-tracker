import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  Gauge,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  Settings,
  ShieldAlert,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/contexts/AuthContext';
import { useYodhaChallengeDetail } from '@/hooks/useYodha';
import { YodhaNavLink } from '@/components/yodha/YodhaNavLink';
import { DailyHabitCard } from '@/components/yodha/DailyHabitCard';
import { LeaderboardPanel } from '@/components/yodha/LeaderboardPanel';
import { ChallengeHistoryPanel } from '@/components/yodha/ChallengeHistoryPanel';
import { InviteFriendDialog } from '@/components/yodha/InviteFriendDialog';
import { HabitFormDialog } from '@/components/yodha/HabitFormDialog';
import { CreateChallengeDialog } from '@/components/yodha/CreateChallengeDialog';
import { YodhaHabit, YodhaHabitEntry } from '@/types/yodha';
import {
  describeScoringRule,
  formatDisplayDate,
  formatPoints,
  formatShortDate,
  getAvatarGradient,
  getChallengeStatus,
  getInitials,
  getLocalTimezone,
  getTodayInTimezone,
  shiftDateKey,
} from '@/lib/yodhaScoring';
import { toast } from 'sonner';

const MOTIVATIONAL_MESSAGES = [
  'All daily habits crushed! Absolute Yodha discipline!',
  '100% locked in! Keep stacking points on the leaderboard!',
  'Victory today builds champions tomorrow. Unstoppable!',
];

const YodhaChallenge = () => {
  const { challengeId } = useParams<{ challengeId: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const {
    challenge,
    participants,
    habits,
    entries,
    loading,
    error,
    unauthorized,
    isCreator,
    updateChallenge,
    deleteChallenge,
    leaveChallenge,
    regenerateInviteCode,
    addHabit,
    updateHabit,
    deleteHabit,
    upsertEntry,
    deleteEntry,
    fetchLeaderboard,
  } = useYodhaChallengeDetail(challengeId);

  const [activeTab, setActiveTab] = useState('habits');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayInTimezone(getLocalTimezone()));
  const [inviteOpen, setInviteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [habitDialogOpen, setHabitDialogOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<YodhaHabit | null>(null);
  const [savingHabit, setSavingHabit] = useState(false);
  const [leaderboardRefreshKey, setLeaderboardRefreshKey] = useState(0);

  // Sync selectedDate to challenge timezone once loaded
  const tz = challenge?.timezone || getLocalTimezone();
  const todayInChallengeTz = getTodayInTimezone(tz);

  const myEntriesForDate = useMemo(() => {
    const map = new Map<string, YodhaHabitEntry>();
    if (!user) return map;
    entries.forEach((e) => {
      if (e.user_id === user.id && e.entry_date === selectedDate) {
        map.set(e.habit_id, e);
      }
    });
    return map;
  }, [entries, user, selectedDate]);

  const dailyStats = useMemo(() => {
    let earned = 0;
    let completed = 0;
    habits.forEach((h) => {
      const e = myEntriesForDate.get(h.id);
      if (e) {
        completed += 1;
        earned += Number(e.points_earned) || 0;
      }
    });
    const pct = habits.length > 0 ? Math.round((completed / habits.length) * 100) : 0;
    return {
      earned: Math.round(earned * 100) / 100,
      completed,
      total: habits.length,
      pending: Math.max(0, habits.length - completed),
      pct,
    };
  }, [habits, myEntriesForDate]);

  const handleSaveEntryAndRefresh = async (input: {
    habitId: string;
    entryDate: string;
    numericValue?: number | null;
    booleanValue?: boolean | null;
    note?: string | null;
  }) => {
    const saved = await upsertEntry(input);
    setLeaderboardRefreshKey((k) => k + 1);
    return saved;
  };

  const handleDeleteEntryAndRefresh = async (entryId: string) => {
    await deleteEntry(entryId);
    setLeaderboardRefreshKey((k) => k + 1);
  };

  const handleDeleteHabit = async (habit: YodhaHabit) => {
    const confirmed = window.confirm(
      `Remove "${habit.name}" from this challenge? Any logged entries for this habit will also be removed.`
    );
    if (!confirmed) return;
    try {
      await deleteHabit(habit.id);
      setLeaderboardRefreshKey((k) => k + 1);
      toast.success(`Removed "${habit.name}"`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete habit');
    }
  };

  const handleDeleteChallenge = async () => {
    if (!challenge) return;
    const confirmed = window.confirm(
      `Permanently delete "${challenge.name}" and all participant records? This cannot be undone.`
    );
    if (!confirmed) return;
    try {
      await deleteChallenge();
      toast.success('Challenge deleted');
      navigate('/yodha');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete challenge');
    }
  };

  const handleLeaveChallenge = async () => {
    if (!challenge) return;
    const confirmed = window.confirm(`Leave "${challenge.name}"?`);
    if (!confirmed) return;
    try {
      await leaveChallenge();
      toast.success('Left challenge');
      navigate('/yodha');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to leave challenge');
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center space-y-4">
        <ShieldAlert className="w-12 h-12 text-primary" />
        <h1 className="text-2xl font-extrabold">Sign in required</h1>
        <p className="text-sm text-muted-foreground max-w-sm">
          Please sign in to access this private YODHA challenge.
        </p>
        <Button
          onClick={() => navigate(`/auth?redirect=/yodha/${challengeId}`)}
          className="btn-primary-glow rounded-xl font-bold px-6"
        >
          Sign In
        </Button>
      </div>
    );
  }

  if (unauthorized || !challenge) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center space-y-4">
        <ShieldAlert className="w-12 h-12 text-destructive" />
        <h1 className="text-2xl font-extrabold">Access Denied</h1>
        <p className="text-sm text-muted-foreground max-w-md">
          This challenge doesn&apos;t exist or you are not an authorized participant. Ask the host for a valid invite link to join.
        </p>
        <Button onClick={() => navigate('/yodha')} className="btn-primary-glow rounded-xl font-bold">
          Back to YODHA Hub
        </Button>
      </div>
    );
  }

  const statusInfo = getChallengeStatus(challenge);
  const motivationMsg = MOTIVATIONAL_MESSAGES[dailyStats.completed % MOTIVATIONAL_MESSAGES.length];
  const isTodaySelected = selectedDate === todayInChallengeTz;

  return (
    <div className="min-h-screen bg-background w-full max-w-full overflow-x-hidden">
      {/* Header */}
      <header className="sticky top-0 z-50 glass border-b border-border/50 w-full">
        <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => navigate('/yodha')}
              className="flex items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">All Challenges</span>
            </button>

            <YodhaNavLink active />

            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                size="sm"
                onClick={() => setInviteOpen(true)}
                className="btn-primary-glow rounded-xl text-xs font-bold h-8 sm:h-9 px-3"
              >
                <UserPlus className="w-3.5 h-3.5 sm:mr-1.5" />
                <span className="hidden sm:inline">Invite Friend</span>
              </Button>
              {isCreator ? (
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => setSettingsOpen(true)}
                  className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl"
                  title="Challenge Settings"
                >
                  <Settings className="w-4 h-4" />
                </Button>
              ) : (
                <Button
                  size="icon"
                  variant="outline"
                  onClick={handleLeaveChallenge}
                  className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl text-muted-foreground hover:text-destructive"
                  title="Leave Challenge"
                >
                  <LogOut className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-6">
        {error && (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
            {error}
          </div>
        )}

        {/* Challenge Hero */}
        <section className="glass rounded-3xl p-5 sm:p-6 border border-border/60 shadow-xl space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge
                  variant="outline"
                  className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 ${
                    statusInfo.status === 'live'
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                      : statusInfo.status === 'upcoming'
                      ? 'bg-sky-500/15 text-sky-400 border-sky-500/40'
                      : 'bg-muted text-muted-foreground border-border/60'
                  }`}
                >
                  {statusInfo.status === 'live' && (
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 mr-1.5 animate-pulse" />
                  )}
                  {statusInfo.label}
                </Badge>
                <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-primary" />
                  {formatDisplayDate(challenge.start_date)} – {formatDisplayDate(challenge.end_date)}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
                {challenge.name}
              </h1>
              {challenge.description && (
                <p className="text-sm text-muted-foreground max-w-2xl">{challenge.description}</p>
              )}
            </div>

            {/* Participant avatars + Invite CTA */}
            <div className="flex items-center gap-3 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => setInviteOpen(true)}
                className="flex items-center -space-x-2 hover:scale-105 transition-transform"
                title="View participants & invite link"
              >
                {participants.slice(0, 5).map((p) => (
                  <div
                    key={p.id}
                    className={`w-9 h-9 rounded-full bg-gradient-to-br ${getAvatarGradient(
                      p.user_id
                    )} border-2 border-card flex items-center justify-center text-white text-[11px] font-bold`}
                    title={p.display_name || 'Yodha'}
                  >
                    {getInitials(p.display_name)}
                  </div>
                ))}
                {participants.length > 5 && (
                  <div className="w-9 h-9 rounded-full bg-muted border-2 border-card flex items-center justify-center text-[11px] font-bold">
                    +{participants.length - 5}
                  </div>
                )}
              </button>
              <span className="text-xs font-semibold text-muted-foreground">
                {participants.length} {participants.length === 1 ? 'warrior' : 'warriors'}
              </span>
            </div>
          </div>

          {/* Daily Points & Progress Bar */}
          <div className="pt-4 border-t border-border/50 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Date Switcher */}
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={() => setSelectedDate((d) => shiftDateKey(d, -1))}
                  className="h-8 w-8 rounded-lg"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <button
                  type="button"
                  onClick={() => setSelectedDate(todayInChallengeTz)}
                  className="px-3 h-8 rounded-lg bg-muted/50 border border-border/50 text-xs font-bold hover:border-primary/40 transition-colors"
                >
                  {isTodaySelected ? `Today · ${formatShortDate(selectedDate)}` : formatDisplayDate(selectedDate)}
                </button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  disabled={selectedDate >= todayInChallengeTz}
                  onClick={() => setSelectedDate((d) => shiftDateKey(d, 1))}
                  className="h-8 w-8 rounded-lg"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>

              {/* Earned points summary */}
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {isTodaySelected ? 'Points Today' : `Points (${formatShortDate(selectedDate)})`}
                  </p>
                  <p className="text-2xl font-black font-mono text-primary leading-none mt-0.5">
                    +{formatPoints(dailyStats.earned)}{' '}
                    <span className="text-xs font-bold text-muted-foreground">pts</span>
                  </p>
                </div>

                <div className="h-9 w-px bg-border/60" />

                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Completed
                  </p>
                  <p className="text-2xl font-black font-mono text-foreground leading-none mt-0.5">
                    {dailyStats.completed}
                    <span className="text-sm font-semibold text-muted-foreground">/{dailyStats.total}</span>
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Progress value={dailyStats.pct} className="h-2.5 rounded-full" />
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground font-medium">
                  {dailyStats.pct}% daily progress
                  {dailyStats.pending > 0 ? ` · ${dailyStats.pending} pending` : ''}
                </span>
                {dailyStats.total > 0 && dailyStats.pct === 100 && (
                  <span className="text-emerald-400 font-bold flex items-center gap-1 animate-fade-in">
                    <Sparkles className="w-3.5 h-3.5" />
                    {motivationMsg}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Challenge Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="overflow-x-auto pb-1 scrollbar-none">
            <TabsList className="inline-flex sm:grid sm:grid-cols-4 bg-muted/40 p-1 rounded-2xl border border-border/50 min-w-max sm:min-w-0 w-full">
              <TabsTrigger
                value="habits"
                className="rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <Flame className="w-4 h-4 mr-1.5" />
                Daily Habits
              </TabsTrigger>
              <TabsTrigger
                value="leaderboard"
                className="rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <Trophy className="w-4 h-4 mr-1.5" />
                Leaderboard
              </TabsTrigger>
              <TabsTrigger
                value="history"
                className="rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <BarChart3 className="w-4 h-4 mr-1.5" />
                History & Friends
              </TabsTrigger>
              <TabsTrigger
                value="manage"
                className="rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
              >
                <Target className="w-4 h-4 mr-1.5" />
                Habits ({habits.length})
              </TabsTrigger>
            </TabsList>
          </div>

          {/* ── Daily Habits Tab ── */}
          <TabsContent value="habits" className="mt-5 space-y-4">
            {habits.length === 0 ? (
              <div className="glass rounded-2xl p-8 text-center border border-dashed border-border/70 space-y-3">
                <Target className="w-10 h-10 mx-auto text-muted-foreground/60" />
                <p className="font-bold text-foreground">No habits added to this challenge yet</p>
                {isCreator ? (
                  <Button
                    onClick={() => {
                      setEditingHabit(null);
                      setHabitDialogOpen(true);
                    }}
                    className="btn-primary-glow rounded-xl font-bold"
                  >
                    <Plus className="w-4 h-4 mr-1.5" />
                    Add First Habit
                  </Button>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    The challenge host will add habits soon.
                  </p>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {habits.map((habit) => (
                  <DailyHabitCard
                    key={habit.id}
                    habit={habit}
                    entry={myEntriesForDate.get(habit.id)}
                    entryDate={selectedDate}
                    onSave={handleSaveEntryAndRefresh}
                    onDeleteEntry={handleDeleteEntryAndRefresh}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          {/* ── Leaderboard Tab ── */}
          <TabsContent value="leaderboard" className="mt-5">
            <LeaderboardPanel
              challenge={challenge}
              currentUserId={user.id}
              fetchLeaderboard={fetchLeaderboard}
              refreshKey={leaderboardRefreshKey}
              onInviteClick={() => setInviteOpen(true)}
            />
          </TabsContent>

          {/* ── History & Friends Tab ── */}
          <TabsContent value="history" className="mt-5">
            <ChallengeHistoryPanel
              challenge={challenge}
              currentUserId={user.id}
              habits={habits}
              participants={participants}
              entries={entries}
              selectedDate={selectedDate}
            />
          </TabsContent>

          {/* ── Manage Habits Tab ── */}
          <TabsContent value="manage" className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-base sm:text-lg">Challenge Habits & Scoring Rules</h3>
                <p className="text-xs text-muted-foreground">
                  {statusInfo.status === 'upcoming'
                    ? 'Add, edit, or remove habits before the challenge starts.'
                    : 'Updating scoring rules automatically recalculates leaderboard totals.'}
                </p>
              </div>
              {isCreator && (
                <Button
                  onClick={() => {
                    setEditingHabit(null);
                    setHabitDialogOpen(true);
                  }}
                  className="btn-primary-glow rounded-xl font-bold"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  Add Habit
                </Button>
              )}
            </div>

            {habits.length === 0 ? (
              <div className="glass rounded-2xl p-8 text-center border border-dashed border-border/70 text-sm text-muted-foreground">
                No habits configured yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {habits.map((h) => (
                  <div
                    key={h.id}
                    className="glass rounded-2xl p-4 border border-border/60 flex items-center gap-3.5"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        h.habit_type === 'yes_no'
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : 'bg-primary/15 text-primary border-primary/30'
                      }`}
                    >
                      {h.habit_type === 'yes_no' ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <Gauge className="w-5 h-5" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-bold text-sm sm:text-base truncate">{h.name}</p>
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                          {h.habit_type === 'yes_no' ? 'Yes / No' : 'Measurable'}
                        </Badge>
                      </div>
                      {h.description && (
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{h.description}</p>
                      )}
                      <p className="text-xs font-semibold text-primary mt-1">
                        {describeScoringRule(h)}
                      </p>
                    </div>
                    {isCreator && (
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            setEditingHabit(h);
                            setHabitDialogOpen(true);
                          }}
                          className="h-8 w-8 rounded-lg"
                          title="Edit habit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleDeleteHabit(h)}
                          className="h-8 w-8 rounded-lg text-destructive hover:bg-destructive/10"
                          title="Remove habit"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {isCreator && (
              <div className="pt-6 border-t border-border/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Crown className="w-4 h-4 text-amber-400" />
                  <span>You are the host of this challenge.</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDeleteChallenge}
                  className="rounded-xl text-destructive border-destructive/40 hover:bg-destructive/10"
                >
                  <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                  Delete Challenge
                </Button>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>

      {/* Dialogs */}
      <InviteFriendDialog
        isOpen={inviteOpen}
        onClose={() => setInviteOpen(false)}
        challenge={challenge}
        participants={participants}
        isCreator={isCreator}
        onRegenerateCode={regenerateInviteCode}
      />

      <CreateChallengeDialog
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        existingChallenge={challenge}
        onSubmit={async (payload) => {
          await updateChallenge({
            name: payload.name,
            description: payload.description || null,
            start_date: payload.start_date,
            end_date: payload.end_date,
            allow_peer_progress: payload.allow_peer_progress,
          });
          toast.success('Challenge settings updated');
        }}
      />

      <HabitFormDialog
        isOpen={habitDialogOpen}
        onClose={() => {
          setHabitDialogOpen(false);
          setEditingHabit(null);
        }}
        initialHabit={editingHabit}
        saving={savingHabit}
        onSave={async (draft) => {
          setSavingHabit(true);
          try {
            if (editingHabit) {
              await updateHabit(editingHabit.id, draft);
              toast.success('Habit updated & leaderboard recalculated');
            } else {
              await addHabit(draft);
              toast.success('Habit added to challenge!');
            }
            setLeaderboardRefreshKey((k) => k + 1);
            setHabitDialogOpen(false);
            setEditingHabit(null);
          } catch (err: any) {
            toast.error(err?.message || 'Failed to save habit');
          } finally {
            setSavingHabit(false);
          }
        }}
      />
    </div>
  );
};

export default YodhaChallenge;

