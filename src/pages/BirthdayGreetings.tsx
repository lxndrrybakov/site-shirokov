import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';
import type { Client } from '@/types';
import { formatDate, getUpcomingBirthdays } from '@/utils/date';
import { formatPhoneNumber, normalizePhoneNumber } from '@/utils/phone';
import { Gift, Send, Loader2, AlertCircle, CheckCircle } from 'lucide-react';

export function BirthdayGreetings() {
  const user = useAuthStore((state) => state.user);
  const [clients, setClients] = useState<Client[]>([]);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [greetingHistory, setGreetingHistory] = useState<any[]>([]);

  useEffect(() => {
    loadClients();
    loadGreetingHistory();
  }, []);

  const loadClients = async () => {
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .not('birth_date', 'is', null);

      if (error) throw error;

      const sorted = (data || []).sort((a, b) => {
        const daysA = getUpcomingBirthdays(a.birth_date!);
        const daysB = getUpcomingBirthdays(b.birth_date!);
        return daysA - daysB;
      });

      setClients(sorted.filter(c => getUpcomingBirthdays(c.birth_date!) <= 7));
    } catch (error) {
      console.error('Error loading clients:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadGreetingHistory = async () => {
    try {
      const { data, error } = await supabase
        .from('greeting_history')
        .select('*, clients(first_name, last_name)')
        .order('sent_at', { ascending: false })
        .limit(20);

      if (error) throw error;
      setGreetingHistory(data || []);
    } catch (error) {
      console.error('Error loading greeting history:', error);
    }
  };

  const generateMessage = async (client: Client) => {
    try {
      const prompt = `Создай короткое теплое поздравление с днем рождения для клиента риэлторского агентства. Имя: ${client.first_name} ${client.patronymic}. Поздравление должно быть на русском языке, профессиональным, но дружелюбным, не более 3-4 предложений.`;

      // Note: In production, you would call HuggingFace API here
      // For now, use a template
      const template = `Здравствуйте, ${client.first_name} ${client.patronymic}!\n\nОт всей души поздравляем Вас с Днём Рождения! 🎉\n\nЖелаем крепкого здоровья, благополучия и исполнения всех планов. Спасибо, что доверяете нам!\n\nС уважением,\nКоманда ИП Широков`;

      setMessage(template);
    } catch (error) {
      console.error('Error generating message:', error);
    }
  };

  const sendWhatsApp = async (client: Client, message: string) => {
    try {
      const phone = normalizePhoneNumber(client.phone_primary);

      // Note: In production, integrate with Green API
      console.log('Sending WhatsApp to:', phone, 'Message:', message);

      // Log the greeting
      await supabase.from('greeting_history').insert({
        client_id: client.id,
        greeting_type: 'whatsapp',
        message,
        status: 'sent',
        sent_by: user!.id,
      });

      return true;
    } catch (error) {
      console.error('Error sending WhatsApp:', error);
      await supabase.from('greeting_history').insert({
        client_id: client.id,
        greeting_type: 'whatsapp',
        message,
        status: 'failed',
        error_message: (error as Error).message,
        sent_by: user!.id,
      });
      return false;
    }
  };

  const sendEmail = async (client: Client, message: string) => {
    if (!client.email) {
      alert('У клиента нет email адреса');
      return false;
    }

    try {
      // Note: In production, integrate with Resend
      console.log('Sending Email to:', client.email, 'Message:', message);

      await supabase.from('greeting_history').insert({
        client_id: client.id,
        greeting_type: 'email',
        message,
        status: 'sent',
        sent_by: user!.id,
      });

      return true;
    } catch (error) {
      console.error('Error sending Email:', error);
      await supabase.from('greeting_history').insert({
        client_id: client.id,
        greeting_type: 'email',
        message,
        status: 'failed',
        error_message: (error as Error).message,
        sent_by: user!.id,
      });
      return false;
    }
  };

  const handleSendGreeting = async (type: 'whatsapp' | 'email') => {
    if (!selectedClient || !message) {
      alert('Выберите клиента и введите сообщение');
      return;
    }

    setIsSending(true);

    try {
      const success = type === 'whatsapp'
        ? await sendWhatsApp(selectedClient, message)
        : await sendEmail(selectedClient, message);

      if (success) {
        alert(`Поздравление успешно отправлено через ${type === 'whatsapp' ? 'WhatsApp' : 'Email'}`);
        setMessage('');
        setSelectedClient(null);
        await loadGreetingHistory();
      } else {
        alert('Ошибка при отправке поздравления');
      }
    } finally {
      setIsSending(false);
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
        <Gift className="w-8 h-8 text-blue-600 dark:text-blue-400" />
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            Система поздравлений
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Отправка поздравлений клиентам
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Client Selection */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Предстоящие дни рождения (7 дней)
          </h3>

          {clients.length === 0 ? (
            <div className="text-center py-8">
              <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-2" />
              <p className="text-gray-600 dark:text-gray-400">Нет предстоящих дней рождения</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {clients.map((client) => {
                const daysUntil = getUpcomingBirthdays(client.birth_date!);
                return (
                  <div
                    key={client.id}
                    onClick={() => {
                      setSelectedClient(client);
                      generateMessage(client);
                    }}
                    className={`p-3 rounded-lg cursor-pointer transition-colors ${
                      selectedClient?.id === client.id
                        ? 'bg-blue-100 dark:bg-blue-900 border-2 border-blue-500'
                        : 'bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600'
                    }`}
                  >
                    <div className="font-medium text-gray-900 dark:text-white">
                      {client.last_name} {client.first_name}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">
                      {formatDate(client.birth_date!)} • Через {daysUntil} дн.
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">
                      {formatPhoneNumber(client.phone_primary)}
                      {client.email && ` • ${client.email}`}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Message Editor */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Текст поздравления
          </h3>

          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={12}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white mb-4"
            placeholder="Выберите клиента для генерации поздравления..."
          />

          <div className="flex gap-2">
            <button
              onClick={() => handleSendGreeting('whatsapp')}
              disabled={!selectedClient || !message || isSending}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSending ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <Send className="w-5 h-5" />
                  WhatsApp
                </>
              )}
            </button>
            <button
              onClick={() => handleSendGreeting('email')}
              disabled={!selectedClient || !message || isSending || !selectedClient?.email}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSending ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <Send className="w-5 h-5" />
                  Email
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Greeting History */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          История отправленных поздравлений
        </h3>

        <div className="space-y-2 max-h-64 overflow-y-auto">
          {greetingHistory.length === 0 ? (
            <p className="text-center text-gray-600 dark:text-gray-400 py-4">
              История пуста
            </p>
          ) : (
            greetingHistory.map((item: any) => (
              <div
                key={item.id}
                className="flex items-start gap-3 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg"
              >
                {item.status === 'sent' ? (
                  <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-gray-900 dark:text-white">
                    {item.clients?.last_name} {item.clients?.first_name}
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">
                    {item.greeting_type === 'whatsapp' ? 'WhatsApp' : 'Email'} •{' '}
                    {new Date(item.sent_at).toLocaleString('ru-RU')}
                  </div>
                  {item.status === 'failed' && item.error_message && (
                    <div className="text-sm text-red-600 dark:text-red-400">
                      Ошибка: {item.error_message}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
