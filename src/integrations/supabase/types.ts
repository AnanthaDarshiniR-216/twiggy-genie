export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      carts: {
        Row: {
          delivery_fee: number;
          items: NonNullable<Json>;
          platform_fee: number;
          restaurant_id: string | null;
          restaurant_name: string | null;
          subtotal: number;
          total: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          delivery_fee?: number;
          items?: NonNullable<Json>;
          platform_fee?: number;
          restaurant_id?: string | null;
          restaurant_name?: string | null;
          subtotal?: number;
          total?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          delivery_fee?: number;
          items?: NonNullable<Json>;
          platform_fee?: number;
          restaurant_id?: string | null;
          restaurant_name?: string | null;
          subtotal?: number;
          total?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      conversations: {
        Row: {
          history: NonNullable<Json>;
          id: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          history?: NonNullable<Json>;
          id?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          history?: NonNullable<Json>;
          id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      dishes: {
        Row: {
          allergens: string[];
          category: string;
          created_at: string;
          description: string;
          external_id: string | null;
          id: string;
          image_url: string;
          is_available: boolean;
          is_egg: boolean;
          is_jain: boolean | null;
          is_veg: boolean | null;
          name: string;
          prep_time_minutes: number;
          price: number;
          rating: number | null;
          restaurant_id: string;
          spice_level: string;
        };
        ComputedFields: never;
        Insert: {
          allergens?: string[];
          category?: string;
          created_at?: string;
          description?: string;
          external_id?: string | null;
          id?: string;
          image_url?: string;
          is_available?: boolean;
          is_egg?: boolean;
          is_jain?: boolean | null;
          is_veg?: boolean | null;
          name: string;
          prep_time_minutes?: number;
          price: number;
          rating?: number | null;
          restaurant_id: string;
          spice_level?: string;
        };
        Update: {
          allergens?: string[];
          category?: string;
          created_at?: string;
          description?: string;
          external_id?: string | null;
          id?: string;
          image_url?: string;
          is_available?: boolean;
          is_egg?: boolean;
          is_jain?: boolean | null;
          is_veg?: boolean | null;
          name?: string;
          prep_time_minutes?: number;
          price?: number;
          rating?: number | null;
          restaurant_id?: string;
          spice_level?: string;
        };
        Relationships: [
          {
            foreignKeyName: "dishes_restaurant_id_fkey";
            columns: ["restaurant_id"];
            isOneToOne: false;
            referencedRelation: "restaurants";
            referencedColumns: ["id"];
          },
        ];
      };
      order_confirmations: {
        Row: {
          cart_fingerprint: string;
          created_at: string;
          delivery_fee: number;
          expires_at: string;
          items: NonNullable<Json>;
          platform_fee: number;
          restaurant_id: string;
          restaurant_name: string;
          subtotal: number;
          token: string;
          total: number;
          used: boolean;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          cart_fingerprint: string;
          created_at?: string;
          delivery_fee?: number;
          expires_at: string;
          items?: NonNullable<Json>;
          platform_fee?: number;
          restaurant_id: string;
          restaurant_name?: string;
          subtotal?: number;
          token?: string;
          total?: number;
          used?: boolean;
          user_id: string;
        };
        Update: {
          cart_fingerprint?: string;
          created_at?: string;
          delivery_fee?: number;
          expires_at?: string;
          items?: NonNullable<Json>;
          platform_fee?: number;
          restaurant_id?: string;
          restaurant_name?: string;
          subtotal?: number;
          token?: string;
          total?: number;
          used?: boolean;
          user_id?: string;
        };
        Relationships: [];
      };
      orders: {
        Row: {
          cancellation_reason: string | null;
          cancelled_at: string | null;
          confirmation_id: string;
          delivery_address: Json | null;
          delivery_fee: number;
          estimated_delivery_minutes: number | null;
          id: string;
          items: NonNullable<Json>;
          placed_at: string;
          platform_fee: number;
          restaurant_id: string;
          restaurant_name: string;
          status: string;
          subtotal: number;
          total: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          confirmation_id: string;
          delivery_address?: Json | null;
          delivery_fee?: number;
          estimated_delivery_minutes?: number | null;
          id?: string;
          items?: NonNullable<Json>;
          placed_at?: string;
          platform_fee?: number;
          restaurant_id: string;
          restaurant_name?: string;
          status?: string;
          subtotal?: number;
          total?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          confirmation_id?: string;
          delivery_address?: Json | null;
          delivery_fee?: number;
          estimated_delivery_minutes?: number | null;
          id?: string;
          items?: NonNullable<Json>;
          placed_at?: string;
          platform_fee?: number;
          restaurant_id?: string;
          restaurant_name?: string;
          status?: string;
          subtotal?: number;
          total?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          allergens: string[];
          city: string;
          created_at: string;
          default_budget: number;
          delivery_address: Json | null;
          dietary_preference: string;
          email: string;
          id: string;
          lat: number | null;
          lng: number | null;
          location_label: string | null;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          allergens?: string[];
          city?: string;
          created_at?: string;
          default_budget?: number;
          delivery_address?: Json | null;
          dietary_preference?: string;
          email?: string;
          id: string;
          lat?: number | null;
          lng?: number | null;
          location_label?: string | null;
          name?: string;
          updated_at?: string;
        };
        Update: {
          allergens?: string[];
          city?: string;
          created_at?: string;
          default_budget?: number;
          delivery_address?: Json | null;
          dietary_preference?: string;
          email?: string;
          id?: string;
          lat?: number | null;
          lng?: number | null;
          location_label?: string | null;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      restaurants: {
        Row: {
          address: string;
          area: string;
          city: string;
          created_at: string;
          cuisine_type: string;
          description: string;
          external_id: string | null;
          id: string;
          image_url: string;
          is_jain_available: boolean;
          is_open: boolean;
          is_sample: boolean;
          is_veg: boolean;
          lat: number | null;
          lng: number | null;
          name: string;
          opening_hours: string;
          phone: string;
          prep_time_minutes: number;
          price_for_two: number;
          rating: number;
          total_ratings: number;
        };
        ComputedFields: never;
        Insert: {
          address?: string;
          area?: string;
          city?: string;
          created_at?: string;
          cuisine_type?: string;
          description?: string;
          external_id?: string | null;
          id?: string;
          image_url?: string;
          is_jain_available?: boolean;
          is_open?: boolean;
          is_sample?: boolean;
          is_veg?: boolean;
          lat?: number | null;
          lng?: number | null;
          name: string;
          opening_hours?: string;
          phone?: string;
          prep_time_minutes?: number;
          price_for_two?: number;
          rating?: number;
          total_ratings?: number;
        };
        Update: {
          address?: string;
          area?: string;
          city?: string;
          created_at?: string;
          cuisine_type?: string;
          description?: string;
          external_id?: string | null;
          id?: string;
          image_url?: string;
          is_jain_available?: boolean;
          is_open?: boolean;
          is_sample?: boolean;
          is_veg?: boolean;
          lat?: number | null;
          lng?: number | null;
          name?: string;
          opening_hours?: string;
          phone?: string;
          prep_time_minutes?: number;
          price_for_two?: number;
          rating?: number;
          total_ratings?: number;
        };
        Relationships: [];
      };
      user_preferences: {
        Row: {
          favorite_restaurants: NonNullable<Json>;
          frequent_dishes: NonNullable<Json>;
          last_order_summary: Json | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          favorite_restaurants?: NonNullable<Json>;
          frequent_dishes?: NonNullable<Json>;
          last_order_summary?: Json | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          favorite_restaurants?: NonNullable<Json>;
          frequent_dishes?: NonNullable<Json>;
          last_order_summary?: Json | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
