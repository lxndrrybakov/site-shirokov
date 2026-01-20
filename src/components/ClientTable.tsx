import { useState } from 'react';
import type { Client, ClientStatus } from '@/types';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';
import { formatPhoneNumber } from '@/utils/phone';
import { formatDate } from '@/utils/date';
import {
  Edit,
  Trash2,
  ChevronRight,
  ChevronDown,
  AlertCircle,
} from 'lucide-react';

interface ClientTableProps {
  clients: Client[];
  onEdit: (client: Client) => void;
  onDelete?: (clientId: string) => void;
  onRefresh: () => void;
}

const STATUS_LABELS: Record<ClientStatus, string> = {
  new: 'Новый',
  booking: 'Бронирование',
  in_progress: 'В работе',
  sellers: 'Продавец',
  completed: 'Завершено',
  cancelled: 'Отменено',
};

const STATUS_COLORS: Record<ClientStatus, string> = {
  new: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
  booking: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
  in_progress: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
  sellers: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300',
  completed: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
  cancelled: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
};

export function ClientTable({ clients, onEdit, onDelete, onRefresh }: ClientTableProps) {
  const user = useAuthStore((state) => state.user);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [changingStatus, setChangingStatus] = useState<string | null>(null);

  const toggleRow = (clientId: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(clientId)) {
      newExpanded.delete(clientId);
    } else {
      newExpanded.add(clientId);
    }
    setExpandedRows(newExpanded);
  };

  const handleStatusChange = async (client: Client, newStatus: ClientStatus) => {
    let additionalData: Partial<Client> = {};

    // For completed status, ask what was bought/sold
    if (newStatus === 'completed') {
      const whatBoughtSold = prompt('Что купил/продал клиент?');
      if (!whatBoughtSold) return; // Cancelled
      additionalData.what_bought_sold = whatBoughtSold;
    }

    // For cancelled status, ask for reason
    if (newStatus === 'cancelled') {
      const reason = prompt('Причина отмены:');
      if (!reason) return; // Cancelled
      additionalData.cancellation_reason = reason;
    }

    try {
      setChangingStatus(client.id);

      const { error } = await supabase
        .from('clients')
        .update({
          status: newStatus,
          ...additionalData,
          updated_by: user?.id,
        })
        .eq('id', client.id);

      if (error) throw error;
      onRefresh();
    } catch (error) {
      console.error('Error updating client status:', error);
      alert('Ошибка при обновлении статуса');
    } finally {
      setChangingStatus(null);
    }
  };

  const getStatusActions = (client: Client): Array<{ status: ClientStatus; label: string }> => {
    const actions: Array<{ status: ClientStatus; label: string }> = [];

    switch (client.status) {
      case 'new':
        actions.push(
          { status: 'booking', label: 'В бронирование' },
          { status: 'in_progress', label: 'В работу' },
          { status: 'cancelled', label: 'Отменить' }
        );
        break;
      case 'booking':
        actions.push(
          { status: 'in_progress', label: 'В работу' },
          { status: 'completed', label: 'Завершить' },
          { status: 'cancelled', label: 'Отменить' }
        );
        break;
      case 'in_progress':
        actions.push(
          { status: 'completed', label: 'Завершить' },
          { status: 'cancelled', label: 'Отменить' }
        );
        break;
      case 'sellers':
        actions.push(
          { status: 'completed', label: 'Завершить' },
          { status: 'cancelled', label: 'Отменить' }
        );
        break;
    }

    return actions;
  };

  if (clients.length === 0) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-12 text-center">
        <AlertCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
        <p className="text-gray-600 dark:text-gray-400">Клиенты не найдены</p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-gray-700">
            <tr>
              <th className="w-8"></th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                ФИО
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                Телефон
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                Статус
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                Дата создания
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                Действия
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
            {clients.map((client) => (
              <>
                <tr
                  key={client.id}
                  className={`hover:bg-gray-50 dark:hover:bg-gray-700 ${
                    client.highlight_color ? `bg-${client.highlight_color}-50 dark:bg-${client.highlight_color}-900/20` : ''
                  }`}
                >
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleRow(client.id)}
                      className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                    >
                      {expandedRows.has(client.id) ? (
                        <ChevronDown className="w-5 h-5" />
                      ) : (
                        <ChevronRight className="w-5 h-5" />
                      )}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-gray-900 dark:text-white">
                    {client.last_name} {client.first_name} {client.patronymic}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                    {formatPhoneNumber(client.phone_primary)}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 text-xs font-medium rounded ${STATUS_COLORS[client.status]}`}>
                      {STATUS_LABELS[client.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                    {formatDate(client.contact_date)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onEdit(client)}
                        className="p-1 text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
                        title="Редактировать"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      {onDelete && (
                        <button
                          onClick={() => onDelete(client.id)}
                          className="p-1 text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300"
                          title="Удалить"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>

                {/* Expanded Row */}
                {expandedRows.has(client.id) && (
                  <tr>
                    <td colSpan={6} className="px-4 py-4 bg-gray-50 dark:bg-gray-900">
                      <div className="space-y-3">
                        {/* Client Details */}
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <span className="font-medium text-gray-700 dark:text-gray-300">Email:</span>
                            <span className="ml-2 text-gray-600 dark:text-gray-400">{client.email || 'Не указан'}</span>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700 dark:text-gray-300">Дата рождения:</span>
                            <span className="ml-2 text-gray-600 dark:text-gray-400">
                              {client.birth_date ? formatDate(client.birth_date) : 'Не указана'}
                            </span>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700 dark:text-gray-300">Источник:</span>
                            <span className="ml-2 text-gray-600 dark:text-gray-400">
                              {client.source === 'social' ? 'Социальные сети' : client.source === 'referral' ? 'Рекомендация' : 'Личный'}
                            </span>
                          </div>
                          {client.referral_name && (
                            <div>
                              <span className="font-medium text-gray-700 dark:text-gray-300">Рекомендатель:</span>
                              <span className="ml-2 text-gray-600 dark:text-gray-400">{client.referral_name}</span>
                            </div>
                          )}
                        </div>

                        {/* Primary Info */}
                        {client.primary_info && (
                          <div>
                            <span className="font-medium text-gray-700 dark:text-gray-300 block mb-1">Первичная информация:</span>
                            <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{client.primary_info}</p>
                          </div>
                        )}

                        {/* Work Stages */}
                        {client.work_stages && (
                          <div>
                            <span className="font-medium text-gray-700 dark:text-gray-300 block mb-1">Этапы работы:</span>
                            <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{client.work_stages}</p>
                          </div>
                        )}

                        {/* Status Actions */}
                        {getStatusActions(client).length > 0 && (
                          <div className="flex gap-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Действия:</span>
                            {getStatusActions(client).map(({ status, label }) => (
                              <button
                                key={status}
                                onClick={() => handleStatusChange(client, status)}
                                disabled={changingStatus === client.id}
                                className="px-3 py-1 text-xs font-medium bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 rounded hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors disabled:opacity-50"
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
