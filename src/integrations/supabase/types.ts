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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          created_at: string | null
          entity_id: string
          entity_type: string
          id: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string | null
          entity_id: string
          entity_type: string
          id?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          action?: string
          created_at?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      devices: {
        Row: {
          created_at: string | null
          device_name: string | null
          id: string
          last_seen_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          device_name?: string | null
          id: string
          last_seen_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          device_name?: string | null
          id?: string
          last_seen_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      problems: {
        Row: {
          category: string
          created_at: string
          created_by: string
          deleted: boolean
          description: string
          id: string
          status: string
          village: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at: string
          created_by: string
          deleted?: boolean
          description: string
          id: string
          status: string
          village: string
          workspace_id: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string
          deleted?: boolean
          description?: string
          id?: string
          status?: string
          village?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "problems_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "problems_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string | null
          email: string | null
          full_name: string | null
          id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      survey_needs: {
        Row: {
          created_at: string | null
          id: string
          need_category: string
          survey_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          need_category: string
          survey_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          need_category?: string
          survey_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "survey_needs_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      surveys: {
        Row: {
          additional_notes: string | null
          agriculture_available: boolean
          change_seq: number
          client_updated_at: string
          consent_confirmed: boolean
          created_at: string
          created_by: string
          deleted_at: string | null
          drinking_water_source: string
          electricity_available: string
          healthcare_accessibility: string
          household_code: string
          household_size: number
          id: string
          income_category: string
          internet_available: string
          livestock_available: boolean
          medical_accessibility: string | null
          municipality: string
          nearest_healthcare_type: string
          primary_occupation: string
          road_accessibility: string
          school_accessibility: string
          school_age_children: number
          server_version: number
          status: string
          toilet_available: boolean
          updated_at: string
          village_id: string | null
          village_name: string
          ward_number: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          additional_notes?: string | null
          agriculture_available: boolean
          change_seq?: number
          client_updated_at: string
          consent_confirmed: boolean
          created_at?: string
          created_by: string
          deleted_at?: string | null
          drinking_water_source: string
          electricity_available: string
          healthcare_accessibility: string
          household_code: string
          household_size: number
          id: string
          income_category: string
          internet_available: string
          livestock_available: boolean
          medical_accessibility?: string | null
          municipality: string
          nearest_healthcare_type: string
          primary_occupation: string
          road_accessibility: string
          school_accessibility: string
          school_age_children: number
          server_version?: number
          status: string
          toilet_available: boolean
          updated_at?: string
          village_id?: string | null
          village_name: string
          ward_number: number
          workspace_id: string
        }
        Update: {
          additional_notes?: string | null
          agriculture_available?: boolean
          change_seq?: number
          client_updated_at?: string
          consent_confirmed?: boolean
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          drinking_water_source?: string
          electricity_available?: string
          healthcare_accessibility?: string
          household_code?: string
          household_size?: number
          id?: string
          income_category?: string
          internet_available?: string
          livestock_available?: boolean
          medical_accessibility?: string | null
          municipality?: string
          nearest_healthcare_type?: string
          primary_occupation?: string
          road_accessibility?: string
          school_accessibility?: string
          school_age_children?: number
          server_version?: number
          status?: string
          toilet_available?: boolean
          updated_at?: string
          village_id?: string | null
          village_name?: string
          ward_number?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "surveys_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "surveys_village_id_workspace_id_fkey"
            columns: ["village_id", "workspace_id"]
            isOneToOne: false
            referencedRelation: "villages"
            referencedColumns: ["id", "workspace_id"]
          },
          {
            foreignKeyName: "surveys_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_logs: {
        Row: {
          created_at: string | null
          device_id: string | null
          error_message: string | null
          id: string
          operation: string
          record_id: string
          server_version: number | null
          status: string
          synced_at: string | null
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          device_id?: string | null
          error_message?: string | null
          id: string
          operation: string
          record_id: string
          server_version?: number | null
          status: string
          synced_at?: string | null
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          device_id?: string | null
          error_message?: string | null
          id?: string
          operation?: string
          record_id?: string
          server_version?: number | null
          status?: string
          synced_at?: string | null
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_logs_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sync_logs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      villages: {
        Row: {
          created_at: string | null
          deleted_at: string | null
          district: string | null
          id: string
          municipality: string
          updated_at: string | null
          village_name: string
          ward_number: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          deleted_at?: string | null
          district?: string | null
          id?: string
          municipality: string
          updated_at?: string | null
          village_name: string
          ward_number: number
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          deleted_at?: string | null
          district?: string | null
          id?: string
          municipality?: string
          updated_at?: string | null
          village_name?: string
          ward_number?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "villages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          created_at: string | null
          id: string
          role: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          role: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          created_at: string | null
          id: string
          name: string
          organization_name: string | null
          owner_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          organization_name?: string | null
          owner_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          organization_name?: string | null
          owner_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workspaces_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_workspace: { Args: { p_name: string }; Returns: string }
      role_in: { Args: { ws: string }; Returns: string }
      sync_apply: { Args: { op: Json }; Returns: Json }
      sync_pull: { Args: { since: number; ws: string }; Returns: Json }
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
