export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string | null;
          display_name: string | null;
          avatar_url: string | null;
          bio: string | null;
          is_premium: boolean;
          premium_expires_at: string | null;
          reputation: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username?: string | null;
          display_name?: string | null;
          avatar_url?: string | null;
          bio?: string | null;
          is_premium?: boolean;
          premium_expires_at?: string | null;
          reputation?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          username?: string | null;
          display_name?: string | null;
          avatar_url?: string | null;
          bio?: string | null;
          is_premium?: boolean;
          premium_expires_at?: string | null;
          reputation?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      products: {
        Row: {
          id: string;
          name: string;
          brand: string | null;
          category: string | null;
          barcode: string | null;
          image_url: string | null;
          current_size: number | null;
          current_unit: string | null;
          current_price: number | null;
          shrinkflation_score: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          brand?: string | null;
          category?: string | null;
          barcode?: string | null;
          image_url?: string | null;
          current_size?: number | null;
          current_unit?: string | null;
          current_price?: number | null;
          shrinkflation_score?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          brand?: string | null;
          category?: string | null;
          barcode?: string | null;
          image_url?: string | null;
          current_size?: number | null;
          current_unit?: string | null;
          current_price?: number | null;
          shrinkflation_score?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      product_history: {
        Row: {
          id: string;
          product_id: string;
          size: number;
          price: number | null;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          size: number;
          price?: number | null;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          size?: number;
          price?: number | null;
          recorded_at?: string;
        };
      };
      shrinkflation_reports: {
        Row: {
          id: string;
          product_id: string;
          reporter_id: string;
          old_size: string;
          new_size: string;
          old_price: number | null;
          new_price: number | null;
          evidence_url: string | null;
          description: string | null;
          status: string;
          upvotes: number;
          downvotes: number;
          store_name: string | null;
          store_id: string | null;
          store_address: string | null;
          latitude: number | null;
          longitude: number | null;
          reported_price: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          reporter_id: string;
          old_size: string;
          new_size: string;
          old_price?: number | null;
          new_price?: number | null;
          evidence_url?: string | null;
          description?: string | null;
          status?: string;
          upvotes?: number;
          downvotes?: number;
          store_name?: string | null;
          store_id?: string | null;
          store_address?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          reported_price?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          reporter_id?: string;
          old_size?: string;
          new_size?: string;
          old_price?: number | null;
          new_price?: number | null;
          evidence_url?: string | null;
          description?: string | null;
          status?: string;
          upvotes?: number;
          downvotes?: number;
          store_name?: string | null;
          store_id?: string | null;
          store_address?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          reported_price?: number | null;
          created_at?: string;
        };
      };
      report_votes: {
        Row: {
          id: string;
          report_id: string;
          user_id: string;
          vote: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          report_id: string;
          user_id: string;
          vote: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          report_id?: string;
          user_id?: string;
          vote?: number;
          created_at?: string;
        };
      };
      community_posts: {
        Row: {
          id: string;
          author_id: string;
          title: string;
          body: string | null;
          category: string;
          likes_count: number;
          comments_count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          author_id: string;
          title: string;
          body?: string | null;
          category?: string;
          likes_count?: number;
          comments_count?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          author_id?: string;
          title?: string;
          body?: string | null;
          category?: string;
          likes_count?: number;
          comments_count?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      comments: {
        Row: {
          id: string;
          post_id: string;
          author_id: string;
          body: string;
          parent_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          post_id: string;
          author_id: string;
          body: string;
          parent_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          post_id?: string;
          author_id?: string;
          body?: string;
          parent_id?: string | null;
          created_at?: string;
        };
      };
      direct_messages: {
        Row: {
          id: string;
          sender_id: string;
          receiver_id: string;
          body: string;
          read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          sender_id: string;
          receiver_id: string;
          body: string;
          read?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          sender_id?: string;
          receiver_id?: string;
          body?: string;
          read?: boolean;
          created_at?: string;
        };
      };
      product_watches: {
        Row: {
          id: string;
          user_id: string;
          product_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          product_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          product_id?: string;
          created_at?: string;
        };
      };
      stores: {
        Row: {
          id: string;
          name: string;
          chain: string | null;
          city: string | null;
          state: string | null;
          address: string | null;
          latitude: number | null;
          longitude: number | null;
          logo_url: string | null;
          is_preloaded: boolean;
          added_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          chain?: string | null;
          city?: string | null;
          state?: string | null;
          address?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          logo_url?: string | null;
          is_preloaded?: boolean;
          added_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          chain?: string | null;
          city?: string | null;
          state?: string | null;
          address?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          logo_url?: string | null;
          is_preloaded?: boolean;
          added_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      subscriptions: {
        Row: {
          id: string;
          user_id: string;
          plan: string;
          status: string;
          store_product_id: string | null;
          store_transaction_id: string | null;
          started_at: string;
          expires_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          plan: string;
          status?: string;
          store_product_id?: string | null;
          store_transaction_id?: string | null;
          started_at?: string;
          expires_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          plan?: string;
          status?: string;
          store_product_id?: string | null;
          store_transaction_id?: string | null;
          started_at?: string;
          expires_at?: string | null;
          created_at?: string;
        };
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
}
