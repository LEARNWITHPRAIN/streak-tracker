import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import {
  YodhaChallenge,
  YodhaChallengeSummary,
  YodhaHabit,
  YodhaHabitDraft,
  YodhaHabitEntry,
  YodhaInvitePreview,
  YodhaLeaderboardRow,
  YodhaParticipant,
} from '@/types/yodha';
import { getTodayInTimezone } from '@/lib/yodhaScoring';

/** Detect whether the YODHA database migration has been applied yet */
export function isMissingYodhaTableError(error: any): boolean {
  const msg = String(error?.message || error?.details || '');
  const code = String(error?.code || '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    code === '42883' ||
    code === 'PGRST202' ||
    msg.includes('yodha_challenges') && msg.includes('does not exist') ||
    msg.includes('Could not find the table') ||
    msg.includes('Could not find the function')
  );
}

export function useYodhaChallenges() {
  const { user } = useAuth();
  const [challenges, setChallenges] = useState<YodhaChallengeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [migrationMissing, setMigrationMissing] = useState(false);

  const fetchChallenges = useCallback(async () => {
    if (!user) {
      setChallenges([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const { data: rows, error: cErr } = await supabase
        .from('yodha_challenges')
        .select('*')
        .order('created_at', { ascending: false });

      if (cErr) throw cErr;

      const list = (rows || []) as YodhaChallenge[];
      if (list.length === 0) {
        setChallenges([]);
        setMigrationMissing(false);
        return;
      }

      const ids = list.map((c) => c.id);

      const [partRes, habitRes, entryRes] = await Promise.all([
        supabase
          .from('yodha_challenge_participants')
          .select('challenge_id, user_id')
          .in('challenge_id', ids),
        supabase
          .from('yodha_habits')
          .select('challenge_id, id')
          .in('challenge_id', ids),
        supabase
          .from('yodha_habit_entries')
          .select('challenge_id, user_id, entry_date, points_earned')
          .in('challenge_id', ids),
      ]);

      const partCounts: Record<string, number> = {};
      (partRes.data || []).forEach((p) => {
        partCounts[p.challenge_id] = (partCounts[p.challenge_id] || 0) + 1;
      });

      const habitCounts: Record<string, number> = {};
      (habitRes.data || []).forEach((h) => {
        habitCounts[h.challenge_id] = (habitCounts[h.challenge_id] || 0) + 1;
      });

      // Compute my today stats and overall rank from available entries
      const summaries: YodhaChallengeSummary[] = await Promise.all(
        list.map(async (c) => {
          const today = getTodayInTimezone(c.timezone);
          const myTodayEntries = (entryRes.data || []).filter(
            (e) => e.challenge_id === c.id && e.user_id === user.id && e.entry_date === today
          );
          const myPointsToday = myTodayEntries.reduce(
            (acc, e) => acc + (Number(e.points_earned) || 0),
            0
          );

          // Fetch live rank for the challenge's active range
          let myRank: number | null = null;
          try {
            const { data: lb } = await supabase.rpc('get_yodha_leaderboard', {
              _challenge_id: c.id,
              _start_date: c.start_date,
              _end_date: c.end_date,
            });
            const mine = (lb || []).find((r) => r.user_id === user.id);
            if (mine) myRank = Number(mine.rank);
          } catch {
            // Keep null silently
          }

          return {
            ...c,
            participant_count: partCounts[c.id] || 1,
            habit_count: habitCounts[c.id] || 0,
            my_points_today: Math.round(myPointsToday * 100) / 100,
            my_completed_today: myTodayEntries.length,
            my_rank: myRank,
          };
        })
      );

      setMigrationMissing(false);
      setChallenges(summaries);
    } catch (err: any) {
      console.error('Failed to fetch YODHA challenges:', err);
      if (isMissingYodhaTableError(err)) {
        setMigrationMissing(true);
        setError('YODHA database tables are not deployed yet. Please apply the migration SQL.');
      } else {
        setError(err?.message || 'Failed to load challenges');
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchChallenges();
  }, [fetchChallenges]);

  const createChallenge = useCallback(
    async (input: {
      name: string;
      description?: string;
      start_date: string;
      end_date: string;
      timezone: string;
      allow_peer_progress: boolean;
      initialHabits?: YodhaHabitDraft[];
    }): Promise<YodhaChallenge> => {
      if (!user) throw new Error('You must be signed in to create a challenge');

      const { data: created, error: cErr } = await supabase.rpc('create_yodha_challenge', {
        _name: input.name,
        _description: input.description?.trim() || null,
        _start_date: input.start_date,
        _end_date: input.end_date,
        _timezone: input.timezone,
        _allow_peer_progress: input.allow_peer_progress,
      });

      if (cErr || !created) {
        throw new Error(cErr?.message || 'Failed to create challenge');
      }

      if (input.initialHabits && input.initialHabits.length > 0) {
        const habitPayload = input.initialHabits.map((h, idx) => ({
          challenge_id: created.id,
          name: h.name.trim(),
          description: h.description.trim() || null,
          habit_type: h.habit_type,
          unit: h.habit_type === 'measurable' ? h.unit.trim() || 'units' : null,
          target_value:
            h.habit_type === 'measurable' && h.target_value && h.target_value > 0
              ? h.target_value
              : null,
          points_mode: h.habit_type === 'yes_no' ? 'binary' : h.points_mode,
          points: Number(h.points) || 0,
          winning_answer: h.habit_type === 'yes_no' ? h.winning_answer : true,
          allow_over_target: h.habit_type === 'measurable' ? h.allow_over_target : false,
          sort_order: idx,
          created_by: user.id,
        }));

        const { error: hErr } = await supabase.from('yodha_habits').insert(habitPayload);
        if (hErr) {
          console.error('Failed to add initial habits:', hErr);
          throw new Error(`Challenge created, but failed to add habits: ${hErr.message}`);
        }
      }

      await fetchChallenges();
      return created as YodhaChallenge;
    },
    [user, fetchChallenges]
  );

  return {
    challenges,
    loading,
    error,
    migrationMissing,
    refetch: fetchChallenges,
    createChallenge,
  };
}

export function useYodhaChallengeDetail(challengeId: string | undefined) {
  const { user } = useAuth();
  const [challenge, setChallenge] = useState<YodhaChallenge | null>(null);
  const [participants, setParticipants] = useState<YodhaParticipant[]>([]);
  const [habits, setHabits] = useState<YodhaHabit[]>([]);
  const [entries, setEntries] = useState<YodhaHabitEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);

  const fetchAll = useCallback(async () => {
    if (!user || !challengeId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setUnauthorized(false);

    try {
      const { data: challengeRow, error: cErr } = await supabase
        .from('yodha_challenges')
        .select('*')
        .eq('id', challengeId)
        .maybeSingle();

      if (cErr) throw cErr;

      if (!challengeRow) {
        setChallenge(null);
        setUnauthorized(true);
        setLoading(false);
        return;
      }

      const [pRes, hRes, eRes] = await Promise.all([
        supabase
          .from('yodha_challenge_participants')
          .select('*')
          .eq('challenge_id', challengeId)
          .order('joined_at', { ascending: true }),
        supabase
          .from('yodha_habits')
          .select('*')
          .eq('challenge_id', challengeId)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true }),
        supabase
          .from('yodha_habit_entries')
          .select('*')
          .eq('challenge_id', challengeId)
          .order('entry_date', { ascending: false }),
      ]);

      if (pRes.error) throw pRes.error;
      if (hRes.error) throw hRes.error;
      if (eRes.error) throw eRes.error;

      setChallenge(challengeRow as YodhaChallenge);
      setParticipants((pRes.data || []) as YodhaParticipant[]);
      setHabits(
        (hRes.data || []).map((h) => ({
          ...h,
          habit_type: h.habit_type as YodhaHabit['habit_type'],
          points_mode: h.points_mode as YodhaHabit['points_mode'],
          target_value: h.target_value !== null ? Number(h.target_value) : null,
          points: Number(h.points) || 0,
        }))
      );
      setEntries(
        (eRes.data || []).map((e) => ({
          ...e,
          numeric_value: e.numeric_value !== null ? Number(e.numeric_value) : null,
          points_earned: Number(e.points_earned) || 0,
        }))
      );
    } catch (err: any) {
      console.error('Error loading YODHA challenge detail:', err);
      setError(err?.message || 'Failed to load challenge');
    } finally {
      setLoading(false);
    }
  }, [user, challengeId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Real-time updates for entries, participants, and habits
  useEffect(() => {
    if (!user || !challengeId) return;

    const channel = supabase
      .channel(`yodha-challenge-${challengeId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'yodha_habit_entries', filter: `challenge_id=eq.${challengeId}` },
        () => {
          fetchAll();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'yodha_challenge_participants', filter: `challenge_id=eq.${challengeId}` },
        () => {
          fetchAll();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'yodha_habits', filter: `challenge_id=eq.${challengeId}` },
        () => {
          fetchAll();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, challengeId, fetchAll]);

  const updateChallenge = useCallback(
    async (updates: Partial<Pick<YodhaChallenge, 'name' | 'description' | 'start_date' | 'end_date' | 'allow_peer_progress'>>) => {
      if (!challengeId) return;
      const { error: uErr } = await supabase
        .from('yodha_challenges')
        .update(updates)
        .eq('id', challengeId);
      if (uErr) throw uErr;
      await fetchAll();
    },
    [challengeId, fetchAll]
  );

  const deleteChallenge = useCallback(async () => {
    if (!challengeId) return;
    const { error: dErr } = await supabase
      .from('yodha_challenges')
      .delete()
      .eq('id', challengeId);
    if (dErr) throw dErr;
  }, [challengeId]);

  const leaveChallenge = useCallback(async () => {
    if (!challengeId || !user) return;
    const { error: lErr } = await supabase
      .from('yodha_challenge_participants')
      .delete()
      .eq('challenge_id', challengeId)
      .eq('user_id', user.id);
    if (lErr) throw lErr;
  }, [challengeId, user]);

  const regenerateInviteCode = useCallback(async (): Promise<string> => {
    if (!challengeId) throw new Error('Missing challenge');
    const { data, error: rErr } = await supabase.rpc('regenerate_yodha_invite_code', {
      _challenge_id: challengeId,
    });
    if (rErr || !data) throw new Error(rErr?.message || 'Failed to regenerate invite link');
    setChallenge((prev) => (prev ? { ...prev, invite_code: data } : prev));
    return data;
  }, [challengeId]);

  const addHabit = useCallback(
    async (draft: Omit<YodhaHabitDraft, 'tempId'>) => {
      if (!challengeId || !user) throw new Error('Missing challenge');
      const { error: hErr } = await supabase.from('yodha_habits').insert({
        challenge_id: challengeId,
        name: draft.name.trim(),
        description: draft.description.trim() || null,
        habit_type: draft.habit_type,
        unit: draft.habit_type === 'measurable' ? draft.unit.trim() || 'units' : null,
        target_value:
          draft.habit_type === 'measurable' && draft.target_value && draft.target_value > 0
            ? draft.target_value
            : null,
        points_mode: draft.habit_type === 'yes_no' ? 'binary' : draft.points_mode,
        points: Number(draft.points) || 0,
        winning_answer: draft.habit_type === 'yes_no' ? draft.winning_answer : true,
        allow_over_target: draft.habit_type === 'measurable' ? draft.allow_over_target : false,
        sort_order: habits.length,
        created_by: user.id,
      });
      if (hErr) throw hErr;
      await fetchAll();
    },
    [challengeId, user, habits.length, fetchAll]
  );

  const updateHabit = useCallback(
    async (habitId: string, draft: Omit<YodhaHabitDraft, 'tempId'>) => {
      const { error: uErr } = await supabase
        .from('yodha_habits')
        .update({
          name: draft.name.trim(),
          description: draft.description.trim() || null,
          habit_type: draft.habit_type,
          unit: draft.habit_type === 'measurable' ? draft.unit.trim() || 'units' : null,
          target_value:
            draft.habit_type === 'measurable' && draft.target_value && draft.target_value > 0
              ? draft.target_value
              : null,
          points_mode: draft.habit_type === 'yes_no' ? 'binary' : draft.points_mode,
          points: Number(draft.points) || 0,
          winning_answer: draft.habit_type === 'yes_no' ? draft.winning_answer : true,
          allow_over_target: draft.habit_type === 'measurable' ? draft.allow_over_target : false,
        })
        .eq('id', habitId);
      if (uErr) throw uErr;
      await fetchAll();
    },
    [fetchAll]
  );

  const deleteHabit = useCallback(
    async (habitId: string) => {
      const { error: dErr } = await supabase.from('yodha_habits').delete().eq('id', habitId);
      if (dErr) throw dErr;
      await fetchAll();
    },
    [fetchAll]
  );

  const upsertEntry = useCallback(
    async (input: {
      habitId: string;
      entryDate: string;
      numericValue?: number | null;
      booleanValue?: boolean | null;
      note?: string | null;
    }): Promise<YodhaHabitEntry> => {
      if (!challengeId || !user) throw new Error('Not authenticated');

      const { data, error: uErr } = await supabase
        .from('yodha_habit_entries')
        .upsert(
          {
            challenge_id: challengeId,
            habit_id: input.habitId,
            user_id: user.id,
            entry_date: input.entryDate,
            numeric_value: input.numericValue ?? null,
            boolean_value: input.booleanValue ?? null,
            note: input.note?.trim() || null,
          },
          { onConflict: 'habit_id,user_id,entry_date' }
        )
        .select('*')
        .single();

      if (uErr || !data) throw new Error(uErr?.message || 'Failed to save habit entry');

      const normalized: YodhaHabitEntry = {
        ...data,
        numeric_value: data.numeric_value !== null ? Number(data.numeric_value) : null,
        points_earned: Number(data.points_earned) || 0,
      };

      setEntries((prev) => {
        const idx = prev.findIndex(
          (e) =>
            e.habit_id === normalized.habit_id &&
            e.user_id === normalized.user_id &&
            e.entry_date === normalized.entry_date
        );
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = normalized;
          return next;
        }
        return [normalized, ...prev];
      });

      return normalized;
    },
    [challengeId, user]
  );

  const deleteEntry = useCallback(async (entryId: string) => {
    const { error: dErr } = await supabase.from('yodha_habit_entries').delete().eq('id', entryId);
    if (dErr) throw dErr;
    setEntries((prev) => prev.filter((e) => e.id !== entryId));
  }, []);

  const fetchLeaderboard = useCallback(
    async (startDate: string, endDate: string): Promise<YodhaLeaderboardRow[]> => {
      if (!challengeId) return [];
      const { data, error: lErr } = await supabase.rpc('get_yodha_leaderboard', {
        _challenge_id: challengeId,
        _start_date: startDate,
        _end_date: endDate,
      });
      if (lErr) throw lErr;
      return (data || []).map((r) => ({
        user_id: r.user_id,
        display_name: r.display_name,
        avatar_url: r.avatar_url,
        role: r.role as 'creator' | 'member',
        joined_at: r.joined_at,
        total_points: Number(r.total_points) || 0,
        entries_count: Number(r.entries_count) || 0,
        rank: Number(r.rank) || 1,
        gap_from_leader: Number(r.gap_from_leader) || 0,
      }));
    },
    [challengeId]
  );

  return {
    challenge,
    participants,
    habits,
    entries,
    loading,
    error,
    unauthorized,
    isCreator: Boolean(user && challenge && challenge.creator_id === user.id),
    refetch: fetchAll,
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
  };
}

export async function fetchYodhaInvitePreview(inviteCode: string): Promise<YodhaInvitePreview | null> {
  const { data, error } = await supabase.rpc('get_yodha_invite_preview', {
    _invite_code: inviteCode.trim(),
  });
  if (error) throw error;
  if (!data || data.length === 0) return null;
  const row = data[0];
  return {
    ...row,
    participant_count: Number(row.participant_count) || 0,
    habit_count: Number(row.habit_count) || 0,
  };
}

export async function joinYodhaByInviteCode(inviteCode: string): Promise<string> {
  const { data, error } = await supabase.rpc('join_yodha_challenge', {
    _invite_code: inviteCode.trim(),
  });
  if (error || !data) {
    throw new Error(error?.message || 'Failed to join challenge');
  }
  return data;
}

