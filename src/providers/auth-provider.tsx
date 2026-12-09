import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { ErroreValidazione } from '@/data/api';
import { indirizzoApp, supabase } from '@/data/supabase';

interface AuthContextValue {
  /** null = ancora in caricamento */
  pronto: boolean;
  email: string | null;
  isAdmin: boolean;
  /** true quando l'utente arriva dal link "reimposta password" dell'email */
  recuperoPassword: boolean;
  login: (email: string, password: string) => Promise<void>;
  registrati: (email: string, password: string) => Promise<void>;
  recuperaPassword: (email: string) => Promise<void>;
  impostaNuovaPassword: (password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function traduci(msg: string): string {
  if (/Invalid login credentials/i.test(msg)) return 'Email o password non corretti.';
  if (/Email not confirmed/i.test(msg)) return 'Devi prima confermare l’email: apri il link che ti abbiamo inviato.';
  if (/User already registered/i.test(msg)) return 'Questo indirizzo ha già un account: usa “Accedi” o “Password dimenticata”.';
  if (/Password should be at least/i.test(msg)) return 'La password deve avere almeno 8 caratteri.';
  if (/rate limit|too many/i.test(msg)) return 'Troppi tentativi: riprova tra qualche minuto.';
  if (/Failed to fetch|Network/i.test(msg)) return 'Connessione assente: controlla la rete e riprova.';
  return msg;
}

export function validaPassword(password: string): string | null {
  if (password.length < 8) return 'La password deve avere almeno 8 caratteri.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'La password deve contenere lettere e numeri.';
  return null;
}

export function AuthProvider({ children }: { children: (isAdmin: boolean) => ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [pronto, setPronto] = useState(false);
  const [recuperoPassword, setRecuperoPassword] = useState(false);

  const verificaAdmin = useCallback(async (s: Session | null) => {
    if (!s) {
      setIsAdmin(false);
      return false;
    }
    const { data, error } = await supabase.rpc('is_admin');
    const ok = !error && data === true;
    setIsAdmin(ok);
    return ok;
  }, []);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        setSession(data.session);
        await verificaAdmin(data.session);
      })
      .finally(() => setPronto(true));
    const { data: sub } = supabase.auth.onAuthStateChange((evento, s) => {
      setSession(s);
      if (evento === 'PASSWORD_RECOVERY') setRecuperoPassword(true);
      // Non attendere qui dentro: le chiamate al database vanno fatte fuori dal callback.
      setTimeout(() => void verificaAdmin(s), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [verificaAdmin]);

  const login = useCallback(
    async (email: string, password: string) => {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new ErroreValidazione(traduci(error.message));
      if (!(await verificaAdmin(data.session))) {
        await supabase.auth.signOut();
        throw new ErroreValidazione(
          'Questo account non è abilitato come amministratore. Chiedi a un amministratore di aggiungere la tua email.',
        );
      }
    },
    [verificaAdmin],
  );

  const registrati = useCallback(async (email: string, password: string) => {
    const err = validaPassword(password);
    if (err) throw new ErroreValidazione(err);
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: indirizzoApp() || undefined },
    });
    if (error) throw new ErroreValidazione(traduci(error.message));
  }, []);

  const recuperaPassword = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: indirizzoApp() || undefined,
    });
    if (error) throw new ErroreValidazione(traduci(error.message));
  }, []);

  const impostaNuovaPassword = useCallback(async (password: string) => {
    const err = validaPassword(password);
    if (err) throw new ErroreValidazione(err);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new ErroreValidazione(traduci(error.message));
    setRecuperoPassword(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      pronto,
      email: session?.user.email ?? null,
      isAdmin,
      recuperoPassword,
      login,
      registrati,
      recuperaPassword,
      impostaNuovaPassword,
      logout: async () => {
        await supabase.auth.signOut();
        setIsAdmin(false);
      },
    }),
    [pronto, session, isAdmin, recuperoPassword, login, registrati, recuperaPassword, impostaNuovaPassword],
  );

  return <AuthContext.Provider value={value}>{children(isAdmin)}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve essere usato dentro AuthProvider');
  return ctx;
}
