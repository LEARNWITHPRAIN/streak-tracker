import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Loader2,
  Target,
  Trophy,
  Users,
  Crown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { fetchYodhaInvitePreview, joinYodhaByInviteCode } from '@/hooks/useYodha';
import { YodhaInvitePreview } from '@/types/yodha';
import { formatDisplayDate, getDaysCount } from '@/lib/yodhaScoring';
import { toast } from 'sonner';

const YodhaJoin = () => {
  const { inviteCode } = useParams<{ inviteCode: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [preview, setPreview] = useState<YodhaInvitePreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    const loadPreview = async () => {
      if (!inviteCode) {
        setError('Missing invite code.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const data = await fetchYodhaInvitePreview(inviteCode);
        if (!data) {
          setError('This invite link is invalid or has been reset by the host.');
        } else {
          setPreview(data);
        }
      } catch (err: any) {
        console.error('Failed to load invite preview:', err);
        setError(err?.message || 'Could not load challenge invite.');
      } finally {
        setLoading(false);
      }
    };
    loadPreview();
  }, [inviteCode, user?.id]);

  const handleJoin = async () => {
    if (!inviteCode) return;
    if (!user) {
      navigate(`/auth?redirect=${encodeURIComponent(`/yodha/join/${inviteCode}`)}`);
      return;
    }

    setJoining(true);
    try {
      const challengeId = await joinYodhaByInviteCode(inviteCode);
      toast.success(`Welcome to ${preview?.name || 'the challenge'}! 🔥`);
      navigate(`/yodha/${challengeId}`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to join challenge');
    } finally {
      setJoining(false);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !preview) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-destructive/15 border border-destructive/40 flex items-center justify-center">
          <AlertTriangle className="w-8 h-8 text-destructive" />
        </div>
        <div className="space-y-1.5 max-w-md">
          <h1 className="text-2xl font-extrabold text-foreground">Invite Not Valid</h1>
          <p className="text-sm text-muted-foreground">
            {error || 'This invitation link is invalid or expired. Please ask your friend for a fresh link.'}
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => navigate('/')} className="rounded-xl">
            Home
          </Button>
          <Button onClick={() => navigate('/yodha')} className="btn-primary-glow rounded-xl font-bold">
            Open YODHA
          </Button>
        </div>
      </div>
    );
  }

  const days = getDaysCount(preview.start_date, preview.end_date);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 sm:p-6">
      <div className="relative w-full max-w-lg glass rounded-3xl p-6 sm:p-8 border border-primary/35 shadow-2xl overflow-hidden space-y-6">
        <div
          aria-hidden="true"
          className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-primary/15 blur-3xl pointer-events-none"
        />

        <div className="relative z-10 text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-primary/20 border border-primary/40 flex items-center justify-center mx-auto shadow-[0_0_24px_rgba(249,115,22,0.3)]">
            <Trophy className="w-8 h-8 text-primary" />
          </div>
          <Badge
            variant="outline"
            className="bg-primary/10 text-primary border-primary/30 text-[11px] font-bold uppercase tracking-wider"
          >
            YODHA Challenge Invitation
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-black text-foreground">{preview.name}</h1>
          {preview.description && (
            <p className="text-sm text-muted-foreground leading-relaxed">{preview.description}</p>
          )}
        </div>

        <div className="relative z-10 grid grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-muted/40 border border-border/50 space-y-1">
            <p className="text-muted-foreground flex items-center gap-1.5 font-semibold">
              <Crown className="w-3.5 h-3.5 text-amber-400" />
              Hosted by
            </p>
            <p className="font-bold text-foreground text-sm truncate">{preview.creator_name}</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-muted/40 border border-border/50 space-y-1">
            <p className="text-muted-foreground flex items-center gap-1.5 font-semibold">
              <Calendar className="w-3.5 h-3.5 text-primary" />
              Duration
            </p>
            <p className="font-bold text-foreground text-sm">{days} days</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-muted/40 border border-border/50 space-y-1">
            <p className="text-muted-foreground flex items-center gap-1.5 font-semibold">
              <Users className="w-3.5 h-3.5 text-primary" />
              Participants
            </p>
            <p className="font-bold text-foreground text-sm">{preview.participant_count} joined</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-muted/40 border border-border/50 space-y-1">
            <p className="text-muted-foreground flex items-center gap-1.5 font-semibold">
              <Target className="w-3.5 h-3.5 text-primary" />
              Daily Habits
            </p>
            <p className="font-bold text-foreground text-sm">{preview.habit_count} habits</p>
          </div>
        </div>

        <p className="relative z-10 text-center text-xs text-muted-foreground">
          {formatDisplayDate(preview.start_date)} – {formatDisplayDate(preview.end_date)}
        </p>

        <div className="relative z-10 space-y-3">
          {preview.is_member ? (
            <Button
              size="lg"
              onClick={() => navigate(`/yodha/${preview.challenge_id}`)}
              className="w-full btn-primary-glow rounded-xl font-extrabold h-12"
            >
              Open Challenge Arena
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          ) : user ? (
            <Button
              size="lg"
              onClick={handleJoin}
              disabled={joining}
              className="w-full btn-primary-glow rounded-xl font-extrabold h-12"
            >
              {joining ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Accept Challenge & Join
            </Button>
          ) : (
            <Button
              size="lg"
              onClick={handleJoin}
              className="w-full btn-primary-glow rounded-xl font-extrabold h-12"
            >
              Sign In / Sign Up to Join
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default YodhaJoin;

