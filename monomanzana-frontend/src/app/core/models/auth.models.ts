// Respuesta estándar del backend: { success, data?, message }
export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
}

// Roles definidos en el backend (src/middlewares/auth.js)
export type Rol = 'admin' | 'ventas' | 'almacen' | 'tecnico';

// Payload que devuelve POST /api/auth/login
export interface LoginResponse {
  success: boolean;
  token: string;
  usuario: UsuarioAuth;
}

// Perfil del usuario autenticado
export interface UsuarioAuth {
  id: number;
  nombre: string;
  apellido: string;
  email: string;
  rol: Rol;
  created_at?: string;
}

// Body de POST /api/auth/login
export interface LoginCredentials {
  email: string;
  password: string;
}

// Body de POST /api/auth/cambiar-password
export interface CambiarPasswordPayload {
  password_actual: string;
  password_nuevo: string;
}
