import type { Rol, ApiResponse } from './auth.models';

export interface UsuarioSistema {
  id: number;
  nombre: string;
  apellido: string;
  email: string;
  rol: Rol;
  activo: boolean;
  created_at?: string;
}

export interface RolSistema {
  id: number;
  nombre: Rol;
  descripcion?: string | null;
}

export interface UsuarioGuardado {
  id: number;
  nombre: string;
  apellido: string;
  email: string;
  rol_id: number;
  activo: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface UsuarioEstadoRespuesta {
  id: number;
  nombre: string;
  apellido: string;
  email: string;
  activo: boolean;
}

export interface UsuarioPayload {
  nombre: string;
  apellido: string;
  email: string;
  rol_id: number;
}

export interface CrearUsuarioPayload extends UsuarioPayload {
  password: string;
}

export type UsuariosResponse = ApiResponse<UsuarioSistema[]> & {
  total?: number;
};

export type RolesSistemaResponse = ApiResponse<RolSistema[]>;
