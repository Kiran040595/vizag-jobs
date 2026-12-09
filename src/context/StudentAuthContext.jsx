import { useEffect, useState } from 'react';
import { StudentAuthContext } from './studentAuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { getAuthRedirectUrl } from '../lib/site';
import { mapStudentProfileRow } from '../lib/adminStudentProfile';
import { validateStudentProfilePayload } from '../lib/studentProfileValidation';
import { recordStudentRegistrationConsents } from '../services/studentConsent';
import { upsertStudentProfile } from '../services/studentJobs';
import { resolveStudentLoginEmail } from '../lib/studentPhoneAuth';
import { deferAuthWork } from '../lib/deferAuthWork';
import { hasStoredSupabaseSession } from '../lib/supabaseSessionHelper';

const STUDENT_ACCESS_CACHE_TTL_MS = 15 * 60 * 1000;
const STUDENT_ACCESS_CACHE_KEY = 'vizagjobs:student-access-cache';

const readStudentAccessCache = () => {
  try {
    const rawValue = sessionStorage.getItem(STUDENT_ACCESS_CACHE_KEY);
    return rawValue ? JSON.parse(rawValue) : null;
  } catch {
    return null;
  }
};

const writeStudentAccessCache = (userId, isStudent, profile, profileComplete) => {
  try {
    sessionStorage.setItem(
      STUDENT_ACCESS_CACHE_KEY,
      JSON.stringify({
        userId,
        isStudent,
        profile,
        profileComplete,
        expiresAt: Date.now() + STUDENT_ACCESS_CACHE_TTL_MS,
      }),
    );
  } catch {
    // Ignore cache write failures.
  }
};

const clearStudentAccessCache = () => {
  try {
    sessionStorage.removeItem(STUDENT_ACCESS_CACHE_KEY);
  } catch {
    // Ignore cache clear failures.
  }
};

const getCachedStudentAccess = (userId) => {
  const cachedValue = readStudentAccessCache();
  if (!cachedValue || cachedValue.userId !== userId) {
    return null;
  }
  if (typeof cachedValue.expiresAt !== 'number' || cachedValue.expiresAt <= Date.now()) {
    clearStudentAccessCache();
    return null;
  }
  return {
    isStudent: Boolean(cachedValue.isStudent),
    profile: cachedValue.profile ?? null,
    profileComplete: Boolean(cachedValue.profileComplete),
  };
};

const getStudentProfile = async (userId) => {
  if (!supabase || !userId) {
    return { isStudent: false, profile: null, profileComplete: false };
  }

  const { data, error } = await supabase
    .from('student_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  const isStudent = Boolean(data?.user_id && data.is_active !== false);
  const mapped = mapStudentProfileRow(data);
  return { isStudent, profile: data, profileComplete: Boolean(mapped?.profileComplete) };
};

export function StudentAuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [isStudent, setIsStudent] = useState(false);
  const [profileComplete, setProfileComplete] = useState(false);
  const [profile, setProfile] = useState(null);
  const [isLoading, setIsLoading] = useState(() => isSupabaseConfigured && Boolean(supabase) && hasStoredSupabaseSession());
  const [authError, setAuthError] = useState('');

  const refreshStudentAccess = async (userId) => {
    const access = await getStudentProfile(userId);
    setIsStudent(access.isStudent);
    setProfile(access.profile);
    setProfileComplete(access.profileComplete);
    writeStudentAccessCache(userId, access.isStudent, access.profile, access.profileComplete);
    return access;
  };

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return undefined;
    }

    let isMounted = true;

    const syncSession = async (nextSession, options = {}) => {
      const { showLoader = false } = options;
      if (!isMounted) return;

      if (showLoader && nextSession?.user) {
        setIsLoading(true);
      }

      setAuthError('');
      setSession(nextSession);

      if (!nextSession?.user) {
        setIsStudent(false);
        setProfile(null);
        setProfileComplete(false);
        clearStudentAccessCache();
        if (isMounted) {
          setIsLoading(false);
        }
        return;
      }

      try {
        const cached = getCachedStudentAccess(nextSession.user.id);
        const access =
          cached !== null
            ? {
                isStudent: cached.isStudent,
                profile: cached.profile,
                profileComplete: cached.profileComplete,
              }
            : await getStudentProfile(nextSession.user.id);

        if (!isMounted) return;

        setIsStudent(access.isStudent);
        setProfile(access.profile);
        setProfileComplete(access.profileComplete);
        writeStudentAccessCache(
          nextSession.user.id,
          access.isStudent,
          access.profile,
          access.profileComplete,
        );
      } catch (error) {
        if (!isMounted) return;
        setIsStudent(false);
        setProfile(null);
        setProfileComplete(false);
        setAuthError(error instanceof Error ? error.message : 'Could not verify student access.');
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    supabase.auth.getSession().then(({ data, error }) => {
      deferAuthWork(() => {
        if (!isMounted) return;
        if (error) {
          setAuthError(error.message);
          setIsLoading(false);
          return;
        }
        void syncSession(data.session, { showLoader: Boolean(data.session?.user) });
      });
    }).catch(() => {
      if (isMounted) {
        setIsLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      deferAuthWork(() => {
        if (!isMounted) return;
        const shouldShowLoader =
          (event === 'SIGNED_IN' ||
          event === 'SIGNED_OUT' ||
          event === 'USER_UPDATED' ||
          event === 'PASSWORD_RECOVERY') && Boolean(nextSession?.user);
        void syncSession(nextSession, { showLoader: shouldShowLoader });
      });
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async ({ identifier, email, password }) => {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }

    const loginEmail = await resolveStudentLoginEmail(supabase, identifier ?? email);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: loginEmail,
      password,
    });
    if (error) {
      throw error;
    }

    if (data.session?.user) {
      setSession(data.session);
      const access = await refreshStudentAccess(data.session.user.id);
      setIsLoading(false);
      if (!access.isStudent) {
        await supabase.auth.signOut();
        clearStudentAccessCache();
        setSession(null);
        setIsStudent(false);
        setProfile(null);
        setProfileComplete(false);
        throw new Error(
          'This account is not registered as a student. Create a student account, or use the employer login.',
        );
      }
    }

    return data;
  };

  const signUp = async ({ email, phone, password, profile, consents, returnPath }) => {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }

    const signupEmail = String(email || '').trim();
    if (!signupEmail) {
      throw new Error('Email is required.');
    }

    const profileInput = {
      ...(profile || {}),
      contact_email: profile?.contact_email || signupEmail,
      phone: profile?.phone || phone,
    };
    const validatedProfile = validateStudentProfilePayload(profileInput, { requireMatchingDetails: true });

    const postAuthPath =
      returnPath && returnPath.startsWith('/') && !returnPath.startsWith('//')
        ? returnPath
        : '/student/profile';

    const { data, error } = await supabase.auth.signUp({
      email: signupEmail,
      password,
      options: {
        data: {
          user_type: 'student',
          full_name: validatedProfile.full_name,
          college: validatedProfile.college,
          phone: validatedProfile.phone,
          gender: validatedProfile.gender,
          auth_method: 'email',
          registration_consents: Boolean(consents),
        },
        emailRedirectTo: getAuthRedirectUrl(postAuthPath),
      },
    });

    if (error) {
      throw error;
    }

    let session = data.session;

    if (data.user && !session) {
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: signupEmail,
        password,
      });
      if (signInError) {
        throw signInError;
      }
      session = signInData.session;
    }

    if (!data.user || !session) {
      throw new Error('Account created but sign-in did not complete. Try signing in.');
    }

    setSession(session);
    if (consents) {
      await recordStudentRegistrationConsents(consents, { userId: data.user.id });
    }
    await upsertStudentProfile({
      ...profileInput,
      contact_email: validatedProfile.contact_email || signupEmail,
    });
    await refreshStudentAccess(data.user.id);
    setIsLoading(false);

    return { ...data, session };
  };

  const signOut = async () => {
    if (!supabase) {
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw error;
    }
    clearStudentAccessCache();
  };

  const requestPasswordReset = async (identifier) => {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }

    const loginEmail = await resolveStudentLoginEmail(supabase, identifier);
    const { error } = await supabase.auth.resetPasswordForEmail(loginEmail, {
      redirectTo: getAuthRedirectUrl('/student/reset-password'),
    });
    if (error) {
      throw error;
    }
  };

  const updatePassword = async (password) => {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }

    const nextPassword = String(password || '');
    if (nextPassword.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    const { error } = await supabase.auth.updateUser({ password: nextPassword });
    if (error) {
      throw error;
    }
  };

  return (
    <StudentAuthContext.Provider
      value={{
        authError,
        isStudent,
        isLoading,
        isSupabaseConfigured,
        profile,
        profileComplete,
        refreshStudentAccess,
        requestPasswordReset,
        session,
        signIn,
        signOut,
        signUp,
        updatePassword,
        user: session?.user ?? null,
      }}
    >
      {children}
    </StudentAuthContext.Provider>
  );
}
