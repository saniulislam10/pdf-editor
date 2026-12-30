export interface User {
  id: string;
  email: string;
  name: string;
  avatar_url: string | null;
  provider: 'email' | 'google';
  role?: 'user' | 'admin';
  status?: 'active' | 'suspended';
  last_login_at?: number | null;
  created_at: number;
}

export type AuthModalTab = 'login' | 'register' | 'forgot';
