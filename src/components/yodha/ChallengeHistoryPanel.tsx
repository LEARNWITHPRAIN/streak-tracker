import React, { useMemo } from 'react';
import { BarChart3, Lock, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  YodhaChallenge,
  YodhaHabit,
  YodhaHabitEntry,
  YodhaParticipant,
} from '@/types/yodha';
import {
  formatPoints,
  formatShortDate,
  getAvatarGradient,
  getInitials,
} from '@/lib/yodhaScoring';

interface ChallengeHistoryPanelProps {
  challenge: YodhaChallenge;
  currentUserId: string;
  habits: YodhaHabit[];
  participants: YodhaParticipant[];
  entries: YodhaHabitEntry[];
  selectedDate: string;
}

export const ChallengeHistoryPanel: React.FC<ChallengeHistoryPanelProps> = ({
  challenge,
  currentUserId,
  habits,
  participants,
  entries,
  selectedDate,
}) => {
  // Personal day-by-day history
  const myDailyTotals = useMemo(() => {
    const map: Record<string, { points: number; count: number }> = {};
    entries
      .filter((e) => e.user_id === currentUserId)
      .forEach((e) => {
        if (!map[e.entry_date]) map[e.entry_date] = { points: 0, count: 0 };
        map[e.entry_date].points += Number(e.points_earned) || 0;
        map[e.entry_date].count += 1;
      });
    return Object.entries(map)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, stats]) => ({
        date,
        points: Math.round(stats.points * 100) / 100,
        count: stats.count,
      }));
  }, [entries, currentUserId]);

  const maxDailyPoints = useMemo(
    () => Math.max(1, ...myDailyTotals.map((d) => d.points)),
    [myDailyTotals]
  );

  // Friends' entries on selectedDate (only visible if allow_peer_progress is true)
  const peerSnapshots = useMemo(() => {
    if (!challenge.allow_peer_progress) return [];
    const habitMap = new Map(habits.map((h) => [h.id, h]));

    return participants
      .filter((p) => p.user_id !== currentUserId)
      .map((p) => {
        const pEntries = entries.filter(
          (e) => e.user_id === p.user_id && e.entry_date === selectedDate
        );
        const totalPts = pEntries.reduce((acc, e) => acc + (Number(e.points_earned) || 0), 0);
        return {
          participant: p,
          entries: pEntries.map((e) => ({
            ...e,
            habit: habitMap.get(e.habit_id),
          })),
          totalPts: Math.round(totalPts * 100) / 100,
        };
      })
      .sort((a, b) => b.totalPts - a.totalPts);
  }, [challenge.allow_peer_progress, participants, entries, habits, currentUserId, selectedDate]);

  return (
    <div className="space-y-6">
      {/* Personal Daily History */}
      <div className="glass rounded-2xl p-4 sm:p-5 border border-border/60 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary" />
            <h3 className="font-bold text-sm sm:text-base">Your Daily Performance History</h3>
          </div>
          <Badge variant="outline" className="text-[11px]">
            {myDailyTotals.length} active {myDailyTotals.length === 1 ? 'day' : 'days'}
          </Badge>
        </div>

        {myDailyTotals.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">
            No daily entries logged yet. Complete habits in the Daily Habits tab to build your history!
          </p>
        ) : (
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {myDailyTotals.map((day) => {
              const pct = Math.max(4, Math.round((day.points / maxDailyPoints) * 100));
              return (
                <div key={day.date} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">
                      {formatShortDate(day.date)}
                      <span className="text-muted-foreground font-normal ml-2">
                        {day.count}/{habits.length} habits logged
                      </span>
                    </span>
                    <span className="font-mono font-extrabold text-primary">
                      +{formatPoints(day.points)} pts
                    </span>
                  </div>
                  <div className="h-2.5 bg-muted/60 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-primary to-amber-400 rounded-full transition-all duration-500"
                      style={{ width: `${day.points > 0 ? pct : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Friends Progress Section */}
      <div className="glass rounded-2xl p-4 sm:p-5 border border-border/60 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            <h3 className="font-bold text-sm sm:text-base">
              Friends&apos; Progress ({formatShortDate(selectedDate)})
            </h3>
          </div>
        </div>

        {!challenge.allow_peer_progress ? (
          <div className="p-5 rounded-xl bg-muted/30 border border-border/50 flex items-center gap-3 text-sm text-muted-foreground">
            <Lock className="w-5 h-5 shrink-0 text-amber-400" />
            <p>
              The creator kept individual habit entries private for this challenge. You can still compete on total scores in the <strong>Leaderboard</strong> tab.
            </p>
          </div>
        ) : peerSnapshots.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            No friends have joined yet. Share your invite link to see their daily progress here!
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {peerSnapshots.map(({ participant, entries: pEntries, totalPts }) => {
              const name = participant.display_name || 'Yodha';
              return (
                <div
                  key={participant.id}
                  className="p-4 rounded-xl bg-background/60 border border-border/60 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-full bg-gradient-to-br ${getAvatarGradient(
                          participant.user_id
                        )} flex items-center justify-center text-white text-xs font-bold shrink-0`}
                      >
                        {getInitials(name)}
                      </div>
                      <span className="font-bold text-sm truncate">{name}</span>
                    </div>
                    <Badge variant="outline" className="font-mono font-bold text-primary border-primary/30 bg-primary/10">
                      +{formatPoints(totalPts)} pts
                    </Badge>
                  </div>

                  {pEntries.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">No logs submitted yet for this day.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {pEntries.map((e) => (
                        <div
                          key={e.id}
                          className="flex items-center justify-between text-xs p-2 rounded-lg bg-muted/30"
                        >
                          <span className="truncate font-medium">
                            {e.habit?.name || 'Habit'}:{' '}
                            <span className="text-muted-foreground font-mono">
                              {e.habit?.habit_type === 'yes_no'
                                ? e.boolean_value
                                  ? 'Yes'
                                  : 'No'
                                : `${e.numeric_value ?? 0} ${e.habit?.unit || ''}`}
                            </span>
                          </span>
                          <span className="font-mono font-bold text-primary shrink-0 ml-2">
                            +{formatPoints(e.points_earned)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

