import React, { useEffect, useState, useCallback } from 'react';
import { Crown, Flame, Medal, Radio, RefreshCw, Trophy, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { YodhaChallenge, YodhaLeaderboardPeriod, YodhaLeaderboardRow } from '@/types/yodha';
import {
  formatPoints,
  formatShortDate,
  getAvatarGradient,
  getCurrentMonthRange,
  getInitials,
  getTodayInTimezone,
  resolvePeriodRange,
} from '@/lib/yodhaScoring';

interface LeaderboardPanelProps {
  challenge: YodhaChallenge;
  currentUserId: string;
  fetchLeaderboard: (startDate: string, endDate: string) => Promise<YodhaLeaderboardRow[]>;
  refreshKey: number;
  onInviteClick: () => void;
}

const PERIOD_TABS: { key: YodhaLeaderboardPeriod; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
  { key: 'custom', label: 'Custom Period' },
];

export const LeaderboardPanel: React.FC<LeaderboardPanelProps> = ({
  challenge,
  currentUserId,
  fetchLeaderboard,
  refreshKey,
  onInviteClick,
}) => {
  const [period, setPeriod] = useState<YodhaLeaderboardPeriod>('today');
  const [customStart, setCustomStart] = useState<string>(() => getCurrentMonthRange(challenge.timezone).start);
  const [customEnd, setCustomEnd] = useState<string>(() => getTodayInTimezone(challenge.timezone));
  const [rows, setRows] = useState<YodhaLeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const range = resolvePeriodRange(period, challenge.timezone, customStart, customEnd);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLeaderboard(range.start, range.end);
      setRows(data);
    } catch (err: any) {
      console.error('Leaderboard error:', err);
      setError(err?.message || 'Failed to load leaderboard');
    } finally {
      setLoading(false);
    }
  }, [fetchLeaderboard, range.start, range.end]);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard, refreshKey]);

  const myRow = rows.find((r) => r.user_id === currentUserId) || null;
  const maxPoints = rows.length > 0 ? Math.max(...rows.map((r) => r.total_points)) : 0;

  return (
    <div className="space-y-5">
      {/* Period Filters */}
      <div className="glass rounded-2xl p-3 sm:p-4 border border-border/60 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-primary" />
            <h3 className="font-bold text-sm sm:text-base">Live Leaderboard</h3>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              <Radio className="w-3 h-3 animate-pulse" />
              LIVE
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-muted-foreground font-medium">
              {range.start === range.end
                ? formatShortDate(range.start)
                : `${formatShortDate(range.start)} – ${formatShortDate(range.end)}`}
            </span>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={loadLeaderboard}
              className="h-7 w-7 rounded-lg"
              title="Refresh leaderboard"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {PERIOD_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setPeriod(tab.key)}
              className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all border ${
                period === tab.key
                  ? 'bg-primary text-primary-foreground border-primary shadow-md shadow-primary/25'
                  : 'bg-muted/40 text-muted-foreground border-border/50 hover:text-foreground hover:bg-muted/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {period === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border/40">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground">Start Date</label>
              <Input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-9 bg-background/80 rounded-xl text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground">End Date</label>
              <Input
                type="date"
                min={customStart}
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-9 bg-background/80 rounded-xl text-xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* Prominent Current User Rank Card */}
      {myRow && (
        <div className="relative overflow-hidden rounded-2xl border border-primary/50 bg-gradient-to-r from-primary/20 via-primary/10 to-amber-500/10 p-4 sm:p-5 shadow-lg shadow-primary/10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-primary text-primary-foreground flex flex-col items-center justify-center shadow-lg shadow-primary/30 shrink-0">
                <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">Rank</span>
                <span className="text-lg sm:text-xl font-black leading-none">#{myRow.rank}</span>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1">
                  {myRow.rank === 1 ? (
                    <>
                      <Crown className="w-3.5 h-3.5 text-amber-400" />
                      You are leading {range.label}!
                    </>
                  ) : (
                    <>
                      <Flame className="w-3.5 h-3.5" />
                      Your Standing · {range.label}
                    </>
                  )}
                </p>
                <p className="text-sm sm:text-base font-extrabold text-foreground mt-0.5">
                  {myRow.display_name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {myRow.gap_from_leader > 0
                    ? `${formatPoints(myRow.gap_from_leader)} pts behind #1`
                    : rows.filter((r) => r.rank === 1).length > 1
                    ? 'Tied for 1st place!'
                    : 'Keep pushing to defend your crown!'}
                </p>
              </div>
            </div>

            <div className="text-right ml-auto">
              <p className="text-2xl sm:text-3xl font-black font-mono text-primary leading-none">
                {formatPoints(myRow.total_points)}
              </p>
              <p className="text-[11px] font-semibold text-muted-foreground mt-1">
                points · {myRow.entries_count} logs
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Leaderboard List */}
      {loading && rows.length === 0 ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-2xl bg-muted/40 animate-pulse border border-border/30" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="glass rounded-2xl p-8 text-center border border-dashed border-border/70 space-y-3">
          <Users className="w-10 h-10 mx-auto text-muted-foreground/60" />
          <p className="font-bold text-foreground">No participants yet</p>
          <Button onClick={onInviteClick} className="btn-primary-glow rounded-xl font-bold">
            Invite Friends
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {rows.map((row, idx) => {
            const isMe = row.user_id === currentUserId;
            const isFirst = row.rank === 1;
            const isSecond = row.rank === 2;
            const isThird = row.rank === 3;
            const prevRow = idx > 0 ? rows[idx - 1] : null;
            const diffFromPrev = prevRow ? Math.round((prevRow.total_points - row.total_points) * 100) / 100 : 0;
            const barWidth = maxPoints > 0 ? Math.max(4, Math.round((row.total_points / maxPoints) * 100)) : 0;

            return (
              <div
                key={row.user_id}
                className={`relative rounded-2xl border p-3.5 sm:p-4 transition-all duration-300 ${
                  isFirst
                    ? 'bg-gradient-to-r from-amber-500/15 via-card/90 to-card/80 border-amber-400/50 shadow-[0_0_24px_rgba(245,158,11,0.12)]'
                    : isMe
                    ? 'bg-primary/10 border-primary/45'
                    : 'bg-card/70 border-border/60 hover:border-border'
                }`}
              >
                <div className="flex items-center gap-3 sm:gap-4">
                  {/* Rank Badge */}
                  <div className="w-9 sm:w-11 flex flex-col items-center justify-center shrink-0">
                    {isFirst ? (
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-400">
                        <Crown className="w-5 h-5" />
                      </div>
                    ) : isSecond ? (
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-400/15 border border-slate-300/40 flex items-center justify-center text-slate-300 font-black text-sm">
                        <Medal className="w-4 h-4 mr-0.5" />2
                      </div>
                    ) : isThird ? (
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-orange-700/25 border border-orange-500/40 flex items-center justify-center text-orange-300 font-black text-sm">
                        3
                      </div>
                    ) : (
                      <span className="font-mono font-extrabold text-sm sm:text-base text-muted-foreground">
                        #{row.rank}
                      </span>
                    )}
                  </div>

                  {/* Avatar */}
                  {row.avatar_url ? (
                    <img
                      src={row.avatar_url}
                      alt={row.display_name}
                      className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover border-2 border-border/60 shrink-0"
                    />
                  ) : (
                    <div
                      className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-gradient-to-br ${getAvatarGradient(
                        row.user_id
                      )} flex items-center justify-center text-white text-xs sm:text-sm font-black shrink-0 ring-2 ${
                        isFirst ? 'ring-amber-400/60' : 'ring-background'
                      }`}
                    >
                      {getInitials(row.display_name)}
                    </div>
                  )}

                  {/* Name & Gap Bar */}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-sm sm:text-base text-foreground truncate">
                        {row.display_name}
                      </span>
                      {isMe && (
                        <Badge className="text-[10px] py-0 px-1.5 bg-primary/20 text-primary border border-primary/40 hover:bg-primary/20">
                          YOU
                        </Badge>
                      )}
                      {isFirst && rows.filter((r) => r.rank === 1).length > 1 && (
                        <Badge
                          variant="outline"
                          className="text-[10px] py-0 px-1.5 border-amber-400/40 text-amber-300"
                        >
                          TIED #1
                        </Badge>
                      )}
                    </div>

                    <div className="h-1.5 w-full bg-muted/60 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isFirst
                            ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                            : isMe
                            ? 'bg-primary'
                            : 'bg-primary/50'
                        }`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>

                  {/* Points & Difference */}
                  <div className="text-right shrink-0">
                    <p
                      className={`font-mono font-black text-base sm:text-lg leading-none ${
                        isFirst ? 'text-amber-400' : isMe ? 'text-primary' : 'text-foreground'
                      }`}
                    >
                      {formatPoints(row.total_points)}{' '}
                      <span className="text-[11px] font-bold text-muted-foreground">pts</span>
                    </p>
                    <p className="text-[10px] sm:text-[11px] font-medium mt-1 text-muted-foreground">
                      {isFirst ? (
                        <span className="text-amber-400/90 font-semibold">
                          {rows.filter((r) => r.rank === 1).length > 1 ? 'Co-Leader' : 'Leader'}
                        </span>
                      ) : diffFromPrev > 0 ? (
                        <span>-{formatPoints(diffFromPrev)} from #{prevRow?.rank}</span>
                      ) : (
                        <span>Tied with #{prevRow?.rank}</span>
                      )}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}

          {rows.length === 1 && (
            <div className="rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 mt-2">
              <div className="text-center sm:text-left">
                <p className="text-sm font-bold text-foreground">It&apos;s more fun with rivals!</p>
                <p className="text-xs text-muted-foreground">
                  Share your private invite link so friends can join and compete live.
                </p>
              </div>
              <Button onClick={onInviteClick} size="sm" className="btn-primary-glow rounded-xl font-bold shrink-0">
                <Users className="w-3.5 h-3.5 mr-1.5" />
                Invite Friend
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

