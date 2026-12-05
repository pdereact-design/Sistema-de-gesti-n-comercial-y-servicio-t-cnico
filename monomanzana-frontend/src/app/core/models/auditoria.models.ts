export interface AuditoriaEvento {
  id: number;
  tabla: string;
  registro_id: number | null;
  accion: string;
  datos_antes: unknown;
  datos_despues: unknown;
  created_at: string;
  usuario_id: number | null;
  nombre: string | null;
  apellido: string | null;
  usuario_email: string | null;
}

export interface AuditoriaResponse {
  success: boolean;
  total?: number;
  data?: AuditoriaEvento[];
  message?: string;
}
