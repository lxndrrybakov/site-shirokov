import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import type { Client, EmployeeStats, DashboardStats, ClientStatus } from '@/types';
import { BarChart3, Download, Loader2 } from 'lucide-react';
import * as XLSX from 'xlsx';

const STATUS_LABELS: Record<ClientStatus, string> = {
  new: 'Новые',
  booking: 'Бронирование',
  in_progress: 'В работе',
  sellers: 'Продавцы',
  completed: 'Завершено',
  cancelled: 'Отменено',
};

export function Statistics() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStatistics();
  }, []);

  const loadStatistics = async () => {
    try {
      setIsLoading(true);

      // Load all clients
      const { data: clients, error: clientsError } = await supabase
        .from('clients')
        .select('*, profiles(full_name)');

      if (clientsError) throw clientsError;

      // Calculate stats
      const totalClients = clients?.length || 0;

      const statusBreakdown: Record<ClientStatus, number> = {
        new: 0,
        booking: 0,
        in_progress: 0,
        sellers: 0,
        completed: 0,
        cancelled: 0,
      };

      const employeeMap = new Map<string, EmployeeStats>();

      clients?.forEach((client: any) => {
        statusBreakdown[client.status as ClientStatus]++;

        if (!employeeMap.has(client.employee_id)) {
          employeeMap.set(client.employee_id, {
            employee_id: client.employee_id,
            employee_name: client.profiles?.full_name || 'Unknown',
            total_clients: 0,
            new_clients: 0,
            booking_clients: 0,
            in_progress_clients: 0,
            sellers_clients: 0,
            completed_clients: 0,
            cancelled_clients: 0,
            conversion_rate: 0,
          });
        }

        const empStats = employeeMap.get(client.employee_id)!;
        empStats.total_clients++;
        empStats[`${client.status}_clients` as keyof EmployeeStats] =
          (empStats[`${client.status}_clients` as keyof EmployeeStats] as number) + 1;
      });

      // Calculate conversion rates
      const employeeStats = Array.from(employeeMap.values()).map(emp => ({
        ...emp,
        conversion_rate: emp.total_clients > 0
          ? Math.round((emp.completed_clients / emp.total_clients) * 100)
          : 0,
      })).sort((a, b) => b.completed_clients - a.completed_clients);

      setStats({
        total_clients: totalClients,
        status_breakdown: statusBreakdown,
        employee_stats: employeeStats,
      });
    } catch (error) {
      console.error('Error loading statistics:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const exportToExcel = async () => {
    if (!stats) return;

    try {
      // Get all clients for export
      const { data: clients } = await supabase
        .from('clients')
        .select('*, profiles(full_name)')
        .order('created_at', { ascending: false });

      // Prepare client data
      const clientData = clients?.map((c: any) => ({
        'Сотрудник': c.profiles?.full_name || '',
        'Фамилия': c.last_name,
        'Имя': c.first_name,
        'Отчество': c.patronymic || '',
        'Телефон': c.phone_primary,
        'Email': c.email || '',
        'Статус': STATUS_LABELS[c.status as ClientStatus],
        'Дата создания': new Date(c.contact_date).toLocaleDateString('ru-RU'),
      })) || [];

      // Prepare stats data
      const statsData = stats.employee_stats.map(emp => ({
        'Сотрудник': emp.employee_name,
        'Всего клиентов': emp.total_clients,
        'Новые': emp.new_clients,
        'Бронирование': emp.booking_clients,
        'В работе': emp.in_progress_clients,
        'Продавцы': emp.sellers_clients,
        'Завершено': emp.completed_clients,
        'Отменено': emp.cancelled_clients,
        'Конверсия %': emp.conversion_rate,
      }));

      // Create workbook
      const wb = XLSX.utils.book_new();
      const wsClients = XLSX.utils.json_to_sheet(clientData);
      const wsStats = XLSX.utils.json_to_sheet(statsData);

      XLSX.utils.book_append_sheet(wb, wsClients, 'Клиенты');
      XLSX.utils.book_append_sheet(wb, wsStats, 'Статистика');

      // Save file
      XLSX.writeFile(wb, `CRM_Statistics_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Ошибка при экспорте в Excel');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BarChart3 className="w-8 h-8 text-blue-600 dark:text-blue-400" />
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              Статистика
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Анализ работы и показателей
            </p>
          </div>
        </div>

        <button
          onClick={exportToExcel}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
        >
          <Download className="w-5 h-5" />
          Экспорт в Excel
        </button>
      </div>

      {/* Overall Stats */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Общая статистика
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <div className="text-3xl font-bold text-blue-600 dark:text-blue-400">
              {stats.total_clients}
            </div>
            <div className="text-sm text-gray-600 dark:text-gray-400">Всего клиентов</div>
          </div>
          {Object.entries(stats.status_breakdown).map(([status, count]) => (
            <div key={status} className="text-center p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <div className="text-2xl font-bold text-gray-900 dark:text-white">{count}</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                {STATUS_LABELS[status as ClientStatus]}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Employee Stats */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
        <div className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Статистика по сотрудникам
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">
                  Сотрудник
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">
                  Всего
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">
                  Новые
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">
                  Бронь
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">
                  В работе
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">
                  Продавцы
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">
                  Завершено
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">
                  Отменено
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">
                  Конверсия
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {stats.employee_stats.map((emp) => (
                <tr key={emp.employee_id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                  <td className="px-4 py-3 text-sm font-medium text-gray-900 dark:text-white">
                    {emp.employee_name}
                  </td>
                  <td className="px-4 py-3 text-sm text-center text-gray-600 dark:text-gray-400">
                    {emp.total_clients}
                  </td>
                  <td className="px-4 py-3 text-sm text-center text-gray-600 dark:text-gray-400">
                    {emp.new_clients}
                  </td>
                  <td className="px-4 py-3 text-sm text-center text-gray-600 dark:text-gray-400">
                    {emp.booking_clients}
                  </td>
                  <td className="px-4 py-3 text-sm text-center text-gray-600 dark:text-gray-400">
                    {emp.in_progress_clients}
                  </td>
                  <td className="px-4 py-3 text-sm text-center text-gray-600 dark:text-gray-400">
                    {emp.sellers_clients}
                  </td>
                  <td className="px-4 py-3 text-sm text-center font-semibold text-green-600 dark:text-green-400">
                    {emp.completed_clients}
                  </td>
                  <td className="px-4 py-3 text-sm text-center text-gray-600 dark:text-gray-400">
                    {emp.cancelled_clients}
                  </td>
                  <td className="px-4 py-3 text-sm text-center font-bold text-blue-600 dark:text-blue-400">
                    {emp.conversion_rate}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
