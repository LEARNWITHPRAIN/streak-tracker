import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Crown,
  Dumbbell,
  Flame,
  KeyRound,
  Loader2,
  Plus,
  Sparkles,
  Target,
  Trophy,
  Users,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { useYodhaChallenges, joinYodhaByInviteCode } from '@/hooks/useYodha';
import { CreateChallengeDialog } from '@/components/yodha/CreateChallengeDialog';
import { YodhaNavLink } from '@/components/yodha/YodhaNavLink';
import {
  formatDisplayDate,
  formatPoints,
  getChallengeStatus,
  getDaysCount,
} from '@/lib/yodhaScoring';
import { toast } from 'sonner';

const Yodha = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { challenges, loading, error, migrationMissing, createChallenge } = useYodhaChallenges();

  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [inviteInput, setInviteInput] = useState('');
  const [joining, setJoining] = useState(false);

  const stats = useMemo(() => {
    const active = challenges.filter((c) => getChallengeStatus(c).status === 'live').length;
    const pointsToday = challenges.reduce((sum, c) => sum + (c.my_points_today || 0), 0);
    const ranked = challenges.map((c) => c.my_rank).filter((r): r is number => r !== null);
    const bestRank = ranked.length > 0 ? Math.min(...ranked) : null;
    return {
      total: challenges.length,
      active,
      pointsToday: Math.round(pointsToday * 100) / 100,
      bestRank,
    };
  }, [challenges]);

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = inviteInput.trim();
    if (!raw) {
      toast.error('Please paste an invite link or code');
      return;
    }
    // Extract code if user pasted full URL
    const match = raw.match(/\/yodha\/join\/([A-Za-z0-9_-]+)/i);
    const code = match ? match[1] : raw;

    setJoining(true);
    try {
      const challengeId = await joinYodhaByInviteCode(code);
      toast.success('Joined challenge! Time to compete 🔥');
      setJoinOpen(false);
      setInviteInput('');
      navigate(`/yodha/${challengeId}`);
    } catch (err: any) {
      toast.error(err?.message || 'Invalid or expired invite code');
    } finally {
      setJoining(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-primary/15 border border-primary/40 flex items-center justify-center shadow-[0_0_30px_rgba(249,115,22,0.3)]">
          <Trophy className="w-8 h-8 text-primary" />
        </div>
        <div className="space-y-2 max-w-md">
          <h1 className="text-3xl font-extrabold text-foreground">YODHA Arena</h1>
          <p className="text-muted-foreground text-sm">
            Sign in to create competitive habit challenges, invite friends, earn custom points, and climb the live leaderboard.
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => navigate('/')} className="rounded-xl">
            Home
          </Button>
          <Button
            onClick={() => navigate('/auth?redirect=/yodha')}
            className="btn-primary-glow rounded-xl font-bold px-6"
          >
            Sign In to Enter
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background w-full max-w-full overflow-x-hidden">
      {/* Shared Top Header */}
      <header className="sticky top-0 z-50 glass border-b border-border/50 w-full">
        <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3.5">
          <div className="flex items-center justify-between gap-2">
            {/* Left: Brand & back to Dashboard */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="flex items-center gap-2 sm:gap-2.5 group min-w-0"
                title="Back to Yodha Mode Dashboard"
              >
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-primary/20 flex items-center justify-center shadow-lg shadow-primary/10 shrink-0">
                  <Dumbbell className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
                </div>
                <span className="hidden sm:inline text-base sm:text-lg font-bold text-primary text-glow truncate">
                  Yodha Mode
                </span>
              </button>
            </div>

            {/* Center: Prominent YODHA badge */}
            <div className="flex items-center justify-center">
              <YodhaNavLink active />
            </div>

            {/* Right: Back button */}
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/dashboard')}
                className="rounded-xl text-xs font-semibold h-8 sm:h-9 px-2.5 sm:px-3"
              >
                <ArrowLeft className="w-3.5 h-3.5 sm:mr-1.5" />
                <span className="hidden sm:inline">Dashboard</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Hero Banner */}
        <section className="relative overflow-hidden glass rounded-3xl p-5 sm:p-8 border border-primary/30 shadow-xl">
          <div
            aria-hidden="true"
            className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-primary/15 blur-3xl pointer-events-none"
          />
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <Badge
                variant="outline"
                className="bg-primary/15 text-primary border-primary/40 font-bold text-[11px] uppercase tracking-wider px-3 py-1"
              >
                <Sparkles className="w-3 h-3 mr-1" />
                Social Habit Challenges · Live Leaderboard
              </Badge>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground">
                Compete. Build Discipline.{' '}
                <span className="text-primary text-glow">Win Together.</span>
              </h1>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Create custom habit challenges with measurable or Yes/No goals, assign your own points, invite friends with a private link, and dominate the live leaderboard.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Button
                variant="outline"
                size="lg"
                onClick={() => setJoinOpen(true)}
                className="rounded-xl font-bold h-12 px-5 border-border/70 hover:border-primary/50"
              >
                <KeyRound className="w-4 h-4 mr-2" />
                Join with Code
              </Button>
              <Button
                size="lg"
                onClick={() => setCreateOpen(true)}
                className="btn-primary-glow rounded-xl font-extrabold h-12 px-6"
              >
                <Plus className="w-5 h-5 mr-1.5" />
                Create Challenge
              </Button>
            </div>
          </div>
        </section>

        {/* KPI Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="glass rounded-2xl p-4 border border-border/60">
            <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
              <span>Challenges</span>
              <Target className="w-4 h-4 text-primary" />
            </div>
            <p className="text-2xl sm:text-3xl font-black font-mono mt-1.5">{stats.total}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">{stats.active} live right now</p>
          </div>

          <div className="glass rounded-2xl p-4 border border-border/60">
            <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
              <span>Points Today</span>
              <Flame className="w-4 h-4 text-orange-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-black font-mono text-primary mt-1.5">
              +{formatPoints(stats.pointsToday)}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Across all arenas</p>
          </div>

          <div className="glass rounded-2xl p-4 border border-border/60">
            <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
              <span>Best Rank</span>
              <Crown className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-black font-mono text-amber-400 mt-1.5">
              {stats.bestRank ? `#${stats.bestRank}` : '—'}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Overall standings</p>
          </div>

          <div className="glass rounded-2xl p-4 border border-border/60">
            <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
              <span>Active Arenas</span>
              <Trophy className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-black font-mono text-emerald-400 mt-1.5">
              {stats.active}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Compete daily</p>
          </div>
        </section>

        {/* Migration missing banner (only if DB migration isn't applied yet) */}
        {migrationMissing && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 sm:p-5 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              <p className="font-bold text-amber-300">Database setup required</p>
              <p className="text-amber-200/80 text-xs leading-relaxed">
                Run the migration file{' '}
                <code className="px-1.5 py-0.5 rounded bg-black/30 font-mono">
                  supabase/migrations/20261222163500_yodha_social_habit_tracker.sql
                </code>{' '}
                in your Supabase SQL Editor (or via <code className="font-mono">npx supabase db push</code>) to activate persistent challenges, invites, and live leaderboards.
              </p>
            </div>
          </div>
        )}

        {error && !migrationMissing && (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
            {error}
          </div>
        )}

        {/* Challenges Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-extrabold text-foreground">Your Challenges</h2>
            <span className="text-xs text-muted-foreground font-medium">
              {challenges.length} {challenges.length === 1 ? 'challenge' : 'challenges'}
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-52 rounded-2xl bg-muted/40 animate-pulse border border-border/40" />
              ))}
            </div>
          ) : challenges.length === 0 ? (
            <div className="glass rounded-3xl p-8 sm:p-12 border border-dashed border-primary/35 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center mx-auto">
                <Trophy className="w-8 h-8 text-primary" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-xl font-extrabold text-foreground">Start your first YODHA challenge</h3>
                <p className="text-sm text-muted-foreground">
                  Set custom habits like Study Hours, Reading Pages, Gym, or Avoid Junk Food — assign points, invite friends, and battle on the live leaderboard.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Button
                  onClick={() => setCreateOpen(true)}
                  className="btn-primary-glow rounded-xl font-bold px-6 h-11"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  Create Challenge
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setJoinOpen(true)}
                  className="rounded-xl font-semibold h-11"
                >
                  <KeyRound className="w-4 h-4 mr-1.5" />
                  Join with Invite Code
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {challenges.map((c) => {
                const statusInfo = getChallengeStatus(c);
                const days = getDaysCount(c.start_date, c.end_date);
                const isCreator = c.creator_id === user.id;
                const progressPct =
                  c.habit_count > 0 ? Math.min(100, Math.round((c.my_completed_today / c.habit_count) * 100)) : 0;

                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => navigate(`/yodha/${c.id}`)}
                    className="group text-left glass rounded-2xl p-5 border border-border/60 hover:border-primary/50 hover:bg-card transition-all duration-200 flex flex-col gap-4 shadow-sm hover:shadow-xl hover:shadow-primary/10"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 ${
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
                        {isCreator && (
                          <Badge
                            variant="outline"
                            className="text-[10px] bg-amber-500/10 text-amber-400 border-amber-500/30 py-0.5"
                          >
                            <Crown className="w-2.5 h-2.5 mr-1" />
                            Host
                          </Badge>
                        )}
                      </div>

                      {c.my_rank && (
                        <div className="px-2.5 py-1 rounded-xl bg-primary/15 border border-primary/30 text-primary font-mono font-black text-xs shrink-0">
                          Rank #{c.my_rank}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1 flex-1">
                      <h3 className="text-lg font-extrabold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                        {c.name}
                      </h3>
                      {c.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                          {c.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-primary" />
                        {formatDisplayDate(c.start_date)} · {days}d
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-primary" />
                        {c.participant_count}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Target className="w-3.5 h-3.5 text-primary" />
                        {c.habit_count} habits
                      </span>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-border/40">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground font-medium">
                          Today: {c.my_completed_today}/{c.habit_count} logged
                        </span>
                        <span className="font-mono font-extrabold text-primary">
                          +{formatPoints(c.my_points_today)} pts
                        </span>
                      </div>
                      <div className="h-1.5 bg-muted/60 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-primary to-amber-400 rounded-full transition-all duration-500"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end text-xs font-bold text-primary">
                      <span>Open Arena</span>
                      <ArrowRight className="w-3.5 h-3.5 ml-1 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Create Challenge Dialog */}
      <CreateChallengeDialog
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onSubmit={async (payload) => {
          const created = await createChallenge(payload);
          toast.success(`Challenge "${created.name}" created! Invite your friends to compete.`);
          navigate(`/yodha/${created.id}`);
        }}
      />

      {/* Join by Code Dialog */}
      <Dialog open={joinOpen} onOpenChange={setJoinOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl border-border/70 bg-card">
          <DialogHeader>
            <DialogTitle className="text-xl font-extrabold flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-primary" />
              Join a Challenge
            </DialogTitle>
            <DialogDescription>
              Paste the invite link or code shared by your friend.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleJoinByCode} className="space-y-4">
            <Input
              value={inviteInput}
              onChange={(e) => setInviteInput(e.target.value)}
              placeholder="Paste invite link or code..."
              className="bg-background/80 rounded-xl h-11 font-mono text-sm"
              autoFocus
            />
            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="ghost" onClick={() => setJoinOpen(false)} className="rounded-xl">
                Cancel
              </Button>
              <Button type="submit" disabled={joining} className="btn-primary-glow rounded-xl font-bold">
                {joining ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
                Join Challenge
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Yodha;

