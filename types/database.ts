export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      TravioTable1: {
        Row: {
          id: string;
          name: string;
          email: string;
          created_at: string;
          premium_status: boolean;
        };
        Insert: {
          id: string;
          name: string;
          email: string;
          created_at?: string;
          premium_status?: boolean;
        };
        Update: {
          name?: string;
          email?: string;
          premium_status?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'TravioTable1_id_fkey';
            columns: ['id'];
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      travio_app_state: {
        Row: {
          user_id: string;
          key: string;
          value: Json;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          key: string;
          value: Json;
          updated_at?: string;
        };
        Update: {
          value?: Json;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'travio_app_state_user_id_fkey';
            columns: ['user_id'];
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
