import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';
import type { Client } from '@/types';
import { formatDate, getUpcomingBirthdays } from '@/utils/date';
import { formatPhoneNumber } from '@/utils/phone';
import { Cake, Loader2, AlertCircle, CheckCircle } from 'lucide-react';

export function BirthdayTracker() {
  const user = useAuthStore((state) => state.user);
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const isOwner = user?.role === 'owner';

  useEffect(() => {
    loadClients();
  }, [user]);

  const loadClients = async () => {
    if (!user) return;

    try {
      setIsLoading(true);
      let query = supabase
        .from('clients')
        .select('*')
        .not('birth_date', 'is', null);

      if (!isOwner) {
        query = query.eq('employee_id', user.id);
      }

      const { data, error } = await query;

      if (error) throw error;

      // Sort by upcoming birthday
      const sorted = (data || []).sort((a, b) => {
        const daysA = getUpcomingBirthdays(a.birth_date!);
        const daysB = getUpcomingBirthdays(b.birth_date!);
        return daysA - daysB;
      });

      setClients(sorted);
    } catch (error) {
      console.error('Error loading clients:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleMarkBirthday = async (clientId: string, currentNotes: string | null) => {
    const notes = prompt('Заметка о поздравлении:', currentNotes || '');
    if (notes === null) return;

    try {
      const { error } = await supabase
        .from('clients')
        .update({ birthday_notes: notes, updated_by: user?.id })
        .eq('id', clientId);

      if (error) throw error;
      await loadClients();
    } catch (error) {
      console.error('Error updating birthday notes:', error);
      alert('Ошибка при обновлении заметки');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Cake className="w-8 h-8 text-blue-600 dark:text-blue-400" />
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            Дни рождения клиентов
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Отслеживание предстоящих дней рождения
          </p>
        </div>
      </div>

      {clients.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-12 text-center">
          <AlertCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600 dark:text-gray-400">
            Клиенты с датами рождения не найдены
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {clients.map((client) => {
            const daysUntil = getUpcomingBirthdays(client.birth_date!);
            const isUrgent = daysUntil <= 7;
            const isWarning = daysUntil <= 30;

            return (
              <div
                key={client.id}
                className={`p-4 rounded-lg shadow-md ${
                  isUrgent
                    ? 'bg-red-50 dark:bg-red-900/20 border-l-4 border-red-500'
                    : isWarning
                    ? 'bg-orange-50 dark:bg-orange-900/20 border-l-4 border-orange-500'
                    : 'bg-white dark:bg-gray-800 border-l-4 border-blue-500'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                      {client.last_name} {client.first_name} {client.patronymic}
                    </h3>

                    <div className="grid grid-cols-2 gap-4 text-sm mb-2">
                      <div>
                        <span className="font-medium text-gray-700 dark:text-gray-300">
                          Дата рождения:
                        </span>
                        <span className="ml-2 text-gray-600 dark:text-gray-400">
                          {formatDate(client.birth_date!)}
                        </span>
                      </div>
                      <div>
                        <span className="font-medium text-gray-700 dark:text-gray-300">
                          Через дней:
                        </span>
                        <span className={`ml-2 font-bold ${
                          isUrgent ? 'text-red-600 dark:text-red-400' :
                          isWarning ? 'text-orange-600 dark:text-orange-400' :
                          'text-blue-600 dark:text-blue-400'
                        }`}>
                          {daysUntil}
                        </span>
                      </div>
                      <div>
                        <span className="font-medium text-gray-700 dark:text-gray-300">
                          Телефон:
                        </span>
                        <span className="ml-2 text-gray-600 dark:text-gray-400">
                          {formatPhoneNumber(client.phone_primary)}
                        </span>
                      </div>
                      {client.email && (
                        <div>
                          <span className="font-medium text-gray-700 dark:text-gray-300">
                            Email:
                          </span>
                          <span className="ml-2 text-gray-600 dark:text-gray-400">
                            {client.email}
                          </span>
                        </div>
                      )}
                    </div>

                    {client.birthday_notes && (
                      <div className="mt-2 p-2 bg-green-50 dark:bg-green-900/20 rounded flex items-start gap-2">
                        <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                        <p className="text-sm text-green-800 dark:text-green-300">
                          {client.birthday_notes}
                        </p>
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => handleMarkBirthday(client.id, client.birthday_notes || null)}
                    className="ml-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm"
                  >
                    {client.birthday_notes ? 'Изменить заметку' : 'Отметить'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
