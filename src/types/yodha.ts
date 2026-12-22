export type YodhaHabitType = 'measurable' | 'yes_no';

export type YodhaPointsMode = 'proportional' | 'per_unit' | 'target_bonus' | 'binary';

export type YodhaLeaderboardPeriod = 'today' | 'yesterday' | 'week' | 'month' | 'custom';

export interface YodhaChallenge {
  id: string;
  creator_id: string;
  name: string;
  description: string | null;
  start_date: string; // YYYY-MM-DD
  end_date: string;   // YYYY-MM-DD
  invite_code: string;
  timezone: string;
  allow_peer_progress: boolean;
  created_at: string;
  updated_at: string;
}

export interface YodhaChallengeSummary extends YodhaChallenge {
  participant_count: number;
  habit_count: number;
  my_points_today: number;
  my_completed_today: number;
  my_rank: number | null;
}

export interface YodhaParticipant {
  id: string;
  challenge_id: string;
  user_id: string;
  role: 'creator' | 'member';
  display_name: string | null;
  avatar_url: string | null;
  joined_at: string;
}

export interface YodhaHabit {
  id: string;
  challenge_id: string;
  name: string;
  description: string | null;
  habit_type: YodhaHabitType;
  unit: string | null;
  target_value: number | null;
  points_mode: YodhaPointsMode;
  points: number;
  winning_answer: boolean;
  allow_over_target: boolean;
  sort_order: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface YodhaHabitDraft {
  tempId: string;
  name: string;
  description: string;
  habit_type: YodhaHabitType;
  unit: string;
  target_value: number | null;
  points_mode: YodhaPointsMode;
  points: number;
  winning_answer: boolean;
  allow_over_target: boolean;
}

export interface YodhaHabitEntry {
  id: string;
  challenge_id: string;
  habit_id: string;
  user_id: string;
  entry_date: string; // YYYY-MM-DD
  numeric_value: number | null;
  boolean_value: boolean | null;
  points_earned: number;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface YodhaLeaderboardRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  role: 'creator' | 'member';
  joined_at: string;
  total_points: number;
  entries_count: number;
  rank: number;
  gap_from_leader: number;
}

export interface YodhaInvitePreview {
  challenge_id: string;
  name: string;
  description: string | null;
  start_date: string;
  end_date: string;
  timezone: string;
  creator_name: string;
  participant_count: number;
  habit_count: number;
  is_member: boolean;
}

