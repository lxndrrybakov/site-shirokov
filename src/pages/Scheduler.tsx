import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';
import type { CalendarEvent, Client } from '@/types';
import { formatDateTime, isEventUrgent } from '@/utils/date';
import {
  Calendar,
  Plus,
  Edit,
  Trash2,
  CheckCircle,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { EventModal } from '@/components/EventModal';

interface EventWithClient extends CalendarEvent {
  client?: Client;
}

export function Scheduler() {
  const user = useAuthStore((state) => state.user);
  const [events, setEvents] = useState<EventWithClient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);

  const isOwner = user?.role === 'owner';

  useEffect(() => {
    loadEvents();
  }, [user]);

  const loadEvents = async () => {
    if (!user) return;

    try {
      setIsLoading(true);
      let query = supabase
        .from('calendar_events')
        .select(`
          *,
          client:clients(*)
        `);

      if (!isOwner) {
        query = query.eq('employee_id', user.id);
      }

      const { data, error } = await query.order('event_date', { ascending: true });

      if (error) throw error;
      setEvents((data || []) as EventWithClient[]);
    } catch (error) {
      console.error('Error loading events:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddEvent = () => {
    setEditingEvent(null);
    setIsModalOpen(true);
  };

  const handleEditEvent = (event: CalendarEvent) => {
    setEditingEvent(event);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingEvent(null);
  };

  const handleSaveEvent = async () => {
    await loadEvents();
    handleCloseModal();
  };

  const handleDeleteEvent = async (eventId: string, event: CalendarEvent) => {
    if (!confirm('Вы уверены, что хотите удалить это событие?')) return;

    try {
      const { error } = await supabase.from('calendar_events').delete().eq('id', eventId);

      if (error) throw error;

      // If it's a contact event, clear next_contact from client
      if (event.event_type === 'contact' && event.client_id) {
        await supabase
          .from('clients')
          .update({ next_contact: null })
          .eq('id', event.client_id);
      }

      await loadEvents();
    } catch (error) {
      console.error('Error deleting event:', error);
      alert('Ошибка при удалении события');
    }
  };

  const handleCompleteEvent = async (event: CalendarEvent) => {
    const notes = prompt('Заметки о выполнении:');
    if (notes === null) return; // Cancelled

    try {
      const { error } = await supabase
        .from('calendar_events')
        .update({
          is_completed: true,
          completion_notes: notes,
          updated_by: user?.id,
        })
        .eq('id', event.id);

      if (error) throw error;
      await loadEvents();
    } catch (error) {
      console.error('Error completing event:', error);
      alert('Ошибка при отметке события как выполненного');
    }
  };

  const getUrgencyStyles = (eventDate: string) => {
    const urgency = isEventUrgent(eventDate);

    switch (urgency) {
      case 'urgent':
        return 'border-l-4 border-red-500 bg-red-50 dark:bg-red-900/20';
      case 'warning':
        return 'border-l-4 border-orange-500 bg-orange-50 dark:bg-orange-900/20';
      default:
        return 'border-l-4 border-blue-500 bg-white dark:bg-gray-800';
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
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Calendar className="w-8 h-8 text-blue-600 dark:text-blue-400" />
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              Планировщик
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Управление встречами и задачами
            </p>
          </div>
        </div>

        <button
          onClick={handleAddEvent}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
        >
          <Plus className="w-5 h-5" />
          Добавить событие
        </button>
      </div>

      {/* Legend */}
      <div className="flex gap-4 text-sm">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-red-500 rounded"></div>
          <span className="text-gray-600 dark:text-gray-400">Срочно (до 20 мин)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-orange-500 rounded"></div>
          <span className="text-gray-600 dark:text-gray-400">Предупреждение (до 1 часа)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-blue-500 rounded"></div>
          <span className="text-gray-600 dark:text-gray-400">Обычное</span>
        </div>
      </div>

      {/* Events List */}
      <div className="space-y-4">
        {events.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-12 text-center">
            <AlertCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 dark:text-gray-400">События не найдены</p>
          </div>
        ) : (
          events.map((event) => (
            <div
              key={event.id}
              className={`rounded-lg shadow-md p-4 ${getUrgencyStyles(event.event_date)} ${
                event.is_completed ? 'opacity-60' : ''
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      {event.title}
                    </h3>
                    {event.is_completed && (
                      <span className="px-2 py-1 text-xs font-medium bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-300 rounded">
                        Завершено
                      </span>
                    )}
                    <span className="px-2 py-1 text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-300 rounded">
                      {event.event_type === 'meeting' ? 'Встреча' : 'Контакт'}
                    </span>
                    {event.meeting_format && (
                      <span className="px-2 py-1 text-xs font-medium bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-300 rounded">
                        {event.meeting_format === 'online' ? 'Онлайн' : event.meeting_format === 'office' ? 'Офис' : 'Онлайн/Офис'}
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                    {formatDateTime(event.event_date)}
                  </p>

                  {event.description && (
                    <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">
                      {event.description}
                    </p>
                  )}

                  {event.client && (
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Клиент: {event.client.last_name} {event.client.first_name}
                    </p>
                  )}

                  {event.is_completed && event.completion_notes && (
                    <div className="mt-2 p-2 bg-green-50 dark:bg-green-900/20 rounded">
                      <p className="text-sm text-green-800 dark:text-green-300">
                        Заметки: {event.completion_notes}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 ml-4">
                  {!event.is_completed && (
                    <button
                      onClick={() => handleCompleteEvent(event)}
                      className="p-2 text-green-600 hover:text-green-800 dark:text-green-400 dark:hover:text-green-300"
                      title="Отметить как выполненное"
                    >
                      <CheckCircle className="w-5 h-5" />
                    </button>
                  )}
                  <button
                    onClick={() => handleEditEvent(event)}
                    className="p-2 text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
                    title="Редактировать"
                  >
                    <Edit className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => handleDeleteEvent(event.id, event)}
                    className="p-2 text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300"
                    title="Удалить"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Event Modal */}
      {isModalOpen && (
        <EventModal
          event={editingEvent}
          onClose={handleCloseModal}
          onSave={handleSaveEvent}
        />
      )}
    </div>
  );
}
