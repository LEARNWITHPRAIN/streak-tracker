export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      meal_logs: {
        Row: {
          calories: number
          carbs: number | null
          created_at: string
          date: string
          fats: number | null
          id: string
          image_url: string | null
          meal_name: string
          protein: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          calories: number
          carbs?: number | null
          created_at?: string
          date?: string
          fats?: number | null
          id?: string
          image_url?: string | null
          meal_name: string
          protein?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          calories?: number
          carbs?: number | null
          created_at?: string
          date?: string
          fats?: number | null
          id?: string
          image_url?: string | null
          meal_name?: string
          protein?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          army_size: number
          calorie_goal: number
          carbs_goal: number
          created_at: string
          display_name: string | null
          fats_goal: number
          fuel_payment_id: string | null
          fuel_unlocked: boolean
          id: string
          protein_goal: number
          razorpay_payment_id: string | null
          referral_code: string | null
          referred_by: string | null
          subscription_status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          army_size?: number
          calorie_goal?: number
          carbs_goal?: number
          created_at?: string
          display_name?: string | null
          fats_goal?: number
          fuel_payment_id?: string | null
          fuel_unlocked?: boolean
          id?: string
          protein_goal?: number
          razorpay_payment_id?: string | null
          referral_code?: string | null
          referred_by?: string | null
          subscription_status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          army_size?: number
          calorie_goal?: number
          carbs_goal?: number
          created_at?: string
          display_name?: string | null
          fats_goal?: number
          fuel_payment_id?: string | null
          fuel_unlocked?: boolean
          id?: string
          protein_goal?: number
          razorpay_payment_id?: string | null
          referral_code?: string | null
          referred_by?: string | null
          subscription_status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_onboarding: {
        Row: {
          id: string
          user_id: string
          goal: string
          experience: string
          equipment: string
          training_days: number
          session_duration: string
          limitations: string | null
          selected_template: string | null
          onboarding_complete: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          goal?: string
          experience?: string
          equipment?: string
          training_days?: number
          session_duration?: string
          limitations?: string | null
          selected_template?: string | null
          onboarding_complete?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          goal?: string
          experience?: string
          equipment?: string
          training_days?: number
          session_duration?: string
          limitations?: string | null
          selected_template?: string | null
          onboarding_complete?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_workouts: {
        Row: {
          created_at: string
          day: string
          exercises: Json
          id: string
          short_day: string
          subtitle: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          day: string
          exercises?: Json
          id?: string
          short_day: string
          subtitle: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          exercises?: Json
          id?: string
          short_day?: string
          subtitle?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workout_logs: {
        Row: {
          created_at: string
          date: string
          exercise_id: string
          exercise_name: string
          id: string
          sets_completed: number
          total_sets: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date: string
          exercise_id: string
          exercise_name: string
          id?: string
          sets_completed?: number
          total_sets: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          date?: string
          exercise_id?: string
          exercise_name?: string
          id?: string
          sets_completed?: number
          total_sets?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      yodha_challenge_participants: {
        Row: {
          avatar_url: string | null
          challenge_id: string
          display_name: string | null
          id: string
          joined_at: string
          role: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          challenge_id: string
          display_name?: string | null
          id?: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          challenge_id?: string
          display_name?: string | null
          id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      yodha_challenges: {
        Row: {
          allow_peer_progress: boolean
          created_at: string
          creator_id: string
          description: string | null
          end_date: string
          id: string
          invite_code: string
          name: string
          start_date: string
          timezone: string
          updated_at: string
        }
        Insert: {
          allow_peer_progress?: boolean
          created_at?: string
          creator_id: string
          description?: string | null
          end_date: string
          id?: string
          invite_code?: string
          name: string
          start_date: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          allow_peer_progress?: boolean
          created_at?: string
          creator_id?: string
          description?: string | null
          end_date?: string
          id?: string
          invite_code?: string
          name?: string
          start_date?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      yodha_habit_entries: {
        Row: {
          boolean_value: boolean | null
          challenge_id: string
          created_at: string
          entry_date: string
          habit_id: string
          id: string
          note: string | null
          numeric_value: number | null
          points_earned: number
          updated_at: string
          user_id: string
        }
        Insert: {
          boolean_value?: boolean | null
          challenge_id: string
          created_at?: string
          entry_date: string
          habit_id: string
          id?: string
          note?: string | null
          numeric_value?: number | null
          points_earned?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          boolean_value?: boolean | null
          challenge_id?: string
          created_at?: string
          entry_date?: string
          habit_id?: string
          id?: string
          note?: string | null
          numeric_value?: number | null
          points_earned?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      yodha_habits: {
        Row: {
          allow_over_target: boolean
          challenge_id: string
          created_at: string
          created_by: string | null
          description: string | null
          habit_type: string
          id: string
          name: string
          points: number
          points_mode: string
          sort_order: number
          target_value: number | null
          unit: string | null
          updated_at: string
          winning_answer: boolean
        }
        Insert: {
          allow_over_target?: boolean
          challenge_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          habit_type: string
          id?: string
          name: string
          points: number
          points_mode?: string
          sort_order?: number
          target_value?: number | null
          unit?: string | null
          updated_at?: string
          winning_answer?: boolean
        }
        Update: {
          allow_over_target?: boolean
          challenge_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          habit_type?: string
          id?: string
          name?: string
          points?: number
          points_mode?: string
          sort_order?: number
          target_value?: number | null
          unit?: string | null
          updated_at?: string
          winning_answer?: boolean
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_yodha_challenge: {
        Args: {
          _name: string
          _description: string | null
          _start_date: string
          _end_date: string
          _timezone?: string
          _allow_peer_progress?: boolean
        }
        Returns: Database["public"]["Tables"]["yodha_challenges"]["Row"]
      }
      get_yodha_invite_preview: {
        Args: { _invite_code: string }
        Returns: {
          challenge_id: string
          name: string
          description: string | null
          start_date: string
          end_date: string
          timezone: string
          creator_name: string
          participant_count: number
          habit_count: number
          is_member: boolean
        }[]
      }
      get_yodha_leaderboard: {
        Args: {
          _challenge_id: string
          _start_date: string
          _end_date: string
        }
        Returns: {
          user_id: string
          display_name: string
          avatar_url: string | null
          role: string
          joined_at: string
          total_points: number
          entries_count: number
          rank: number
          gap_from_leader: number
        }[]
      }
      join_yodha_challenge: {
        Args: { _invite_code: string }
        Returns: string
      }
      regenerate_yodha_invite_code: {
        Args: { _challenge_id: string }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never
