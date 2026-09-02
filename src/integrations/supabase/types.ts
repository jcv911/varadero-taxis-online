export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      reservas: {
        Row: {
          codigo: string;
          created_at: string;
          destino: string;
          estado: string;
          fecha: string;
          hora: string;
          id: string;
          modelo: string;
          nombre: string;
          notas: string | null;
          pasajeros: number;
          recogida: string;
          telefono: string | null;
          updated_at: string;
        };
        Insert: {
          codigo: string;
          created_at?: string;
          destino: string;
          estado?: string;
          fecha: string;
          hora: string;
          id?: string;
          modelo?: string;
          nombre: string;
          notas?: string | null;
          pasajeros?: number;
          recogida: string;
          telefono?: string | null;
          updated_at?: string;
        };
        Update: {
          codigo?: string;
          created_at?: string;
          destino?: string;
          estado?: string;
          fecha?: string;
          hora?: string;
          id?: string;
          modelo?: string;
          nombre?: string;
          notas?: string | null;
          pasajeros?: number;
          recogida?: string;
          telefono?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      modelos_autos: {
        Row: {
          activo: boolean;
          anios: string;
          created_at: string;
          descripcion: string;
          id: string;
          imagen_url: string | null;
          maletas: number;
          nombre: string;
          pasajeros: number;
          precio: number | null;
          unidades_dia: number;
          updated_at: string;
        };
        Insert: {
          activo?: boolean;
          anios?: string;
          created_at?: string;
          descripcion?: string;
          id?: string;
          imagen_url?: string | null;
          maletas: number;
          nombre: string;
          pasajeros: number;
          precio?: number | null;
          unidades_dia?: number;
          updated_at?: string;
        };
        Update: {
          activo?: boolean;
          anios?: string;
          created_at?: string;
          descripcion?: string;
          id?: string;
          imagen_url?: string | null;
          maletas?: number;
          nombre?: string;
          pasajeros?: number;
          precio?: number | null;
          unidades_dia?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      admins: {
        Row: {
          created_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      es_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      actualizar_estado: {
        Args: { p_codigo: string; p_estado: string };
        Returns: {
          codigo: string;
          estado: string;
          updated_at: string;
        }[];
      };
      consultar_reserva: {
        Args: { p_codigo: string };
        Returns: {
          codigo: string;
          created_at: string;
          destino: string;
          estado: string;
          fecha: string;
          hora: string;
          modelo: string;
          nombre: string;
          notas: string;
          pasajeros: number;
          recogida: string;
          updated_at: string;
        }[];
      };
      editar_reserva: {
        Args: {
          p_codigo: string;
          p_destino: string;
          p_fecha: string;
          p_hora: string;
          p_modelo: string;
          p_nombre: string;
          p_notas?: string;
          p_pasajeros: number;
          p_recogida: string;
          p_telefono?: string;
        };
        Returns: {
          codigo: string;
          created_at: string;
          destino: string;
          estado: string;
          fecha: string;
          hora: string;
          modelo: string;
          nombre: string;
          notas: string | null;
          pasajeros: number;
          recogida: string;
          telefono: string | null;
          updated_at: string;
        }[];
      };
      eliminar_reserva: {
        Args: { p_codigo: string };
        Returns: { codigo: string }[];
      };
      crear_reserva: {
        Args: {
          p_destino: string;
          p_fecha: string;
          p_hora: string;
          p_modelo: string;
          p_nombre: string;
          p_notas?: string;
          p_pasajeros: number;
          p_recogida: string;
          p_telefono?: string;
        };
        Returns: {
          codigo: string;
          created_at: string;
          estado: string;
        }[];
      };
      generar_codigo_reserva: { Args: never; Returns: string };
      horarios_ocupados: {
        Args: { p_fecha: string };
        Returns: {
          hora: string;
        }[];
      };
      listar_reservas: {
        Args: Record<string, never>;
        Returns: {
          codigo: string;
          created_at: string;
          destino: string;
          estado: string;
          fecha: string;
          hora: string;
          modelo: string;
          nombre: string;
          notas: string | null;
          pasajeros: number;
          recogida: string;
          telefono: string | null;
          updated_at: string;
        }[];
      };
      listar_modelos: {
        Args: never;
        Returns: {
          activo: boolean;
          anios: string;
          created_at: string;
          descripcion: string;
          id: string;
          imagen_url: string | null;
          maletas: number;
          nombre: string;
          pasajeros: number;
          precio: number | null;
          unidades_dia: number;
          updated_at: string;
        }[];
      };
      guardar_modelo: {
        Args: {
          p_activo: boolean;
          p_anios: string;
          p_descripcion: string;
          p_id: string | null;
          p_imagen_url?: string;
          p_maletas: number;
          p_nombre: string;
          p_pasajeros: number;
          p_precio: number | null;
          p_unidades_dia?: number;
        };
        Returns: { id: string }[];
      };
      disponibilidad_modelo: {
        Args: { p_fecha: string };
        Returns: {
          modelo: string;
          unidades_dia: number;
          reservadas: number;
        }[];
      };
      eliminar_modelo: {
        Args: { p_id: string };
        Returns: undefined;
      };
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
