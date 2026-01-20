import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';
import { Lock, User, AlertCircle, Loader2 } from 'lucide-react';

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes

export function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const login = useAuthStore((state) => state.login);

  const checkLockout = (username: string): { isLocked: boolean; remainingTime?: number } => {
    const lockoutKey = `lockout_${username}`;
    const lockoutData = localStorage.getItem(lockoutKey);

    if (lockoutData) {
      const { timestamp, attempts } = JSON.parse(lockoutData);
      const now = Date.now();
      const timeSinceLockout = now - timestamp;

      if (attempts >= MAX_LOGIN_ATTEMPTS && timeSinceLockout < LOCKOUT_DURATION) {
        const remainingTime = Math.ceil((LOCKOUT_DURATION - timeSinceLockout) / 1000 / 60);
        return { isLocked: true, remainingTime };
      }

      if (timeSinceLockout >= LOCKOUT_DURATION) {
        localStorage.removeItem(lockoutKey);
      }
    }

    return { isLocked: false };
  };

  const recordLoginAttempt = async (username: string, success: boolean) => {
    try {
      await supabase.from('login_attempts').insert({
        username,
        ip_address: '', // Will be filled by backend
        user_agent: navigator.userAgent,
        success,
      });

      if (!success) {
        const lockoutKey = `lockout_${username}`;
        const lockoutData = localStorage.getItem(lockoutKey);
        const attempts = lockoutData ? JSON.parse(lockoutData).attempts + 1 : 1;

        localStorage.setItem(lockoutKey, JSON.stringify({
          timestamp: Date.now(),
          attempts,
        }));
      } else {
        localStorage.removeItem(`lockout_${username}`);
      }
    } catch (err) {
      console.error('Error recording login attempt:', err);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!username || !password) {
      setError('Пожалуйста, заполните все поля');
      return;
    }

    const lockout = checkLockout(username);
    if (lockout.isLocked) {
      setError(`Слишком много неудачных попыток входа. Попробуйте снова через ${lockout.remainingTime} минут.`);
      return;
    }

    setIsLoading(true);

    try {
      // Get user by username
      const { data: simpleUser, error: userError } = await supabase
        .from('simple_users')
        .select('*, profiles(*)')
        .eq('username', username)
        .single();

      if (userError || !simpleUser) {
        await recordLoginAttempt(username, false);
        setError('Неверное имя пользователя или пароль');
        return;
      }

      // Check password (in production, use proper password hashing)
      if (simpleUser.password !== password) {
        await recordLoginAttempt(username, false);
        setError('Неверное имя пользователя или пароль');
        return;
      }

      // Check user status
      const profile = (simpleUser as any).profiles;
      if (profile.status !== 'active') {
        setError('Ваш аккаунт неактивен. Обратитесь к администратору.');
        return;
      }

      // Successful login
      await recordLoginAttempt(username, true);
      localStorage.setItem('crm_session', JSON.stringify({
        userId: profile.id,
        timestamp: Date.now(),
      }));

      login(profile);
    } catch (err) {
      console.error('Login error:', err);
      setError('Произошла ошибка при входе. Попробуйте снова.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="w-full max-w-md p-8">
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl p-8">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
              CRM ИП Широков
            </h1>
            <p className="text-gray-600 dark:text-gray-400">Версия 2.0</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Имя пользователя
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  placeholder="Введите имя пользователя"
                  disabled={isLoading}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Пароль
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  placeholder="Введите пароль"
                  disabled={isLoading}
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                <AlertCircle className="w-5 h-5 text-red-500" />
                <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Вход...
                </>
              ) : (
                'Войти'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
