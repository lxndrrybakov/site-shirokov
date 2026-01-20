import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';
import type { Client, ClientStatus } from '@/types';
import { ClientTable } from '@/components/ClientTable';
import { ClientModal } from '@/components/ClientModal';
import { Plus, Users, Loader2 } from 'lucide-react';

const STATUS_TABS: Array<{ key: ClientStatus | 'all'; label: string }> = [
  { key: 'all', label: 'Все' },
  { key: 'new', label: 'Новые' },
  { key: 'booking', label: 'Бронирование' },
  { key: 'in_progress', label: 'В работе' },
  { key: 'sellers', label: 'Продавцы' },
  { key: 'completed', label: 'Завершено' },
  { key: 'cancelled', label: 'Отменено' },
];

export function Dashboard() {
  const user = useAuthStore((state) => state.user);
  const [clients, setClients] = useState<Client[]>([]);
  const [filteredClients, setFilteredClients] = useState<Client[]>([]);
  const [activeTab, setActiveTab] = useState<ClientStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  const isOwner = user?.role === 'owner';

  useEffect(() => {
    loadClients();
  }, [user]);

  useEffect(() => {
    filterClients();
  }, [clients, activeTab, searchQuery]);

  const loadClients = async () => {
    if (!user) return;

    try {
      setIsLoading(true);
      let query = supabase.from('clients').select('*');

      // Employees only see their own clients
      if (!isOwner) {
        query = query.eq('employee_id', user.id);
      }

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) throw error;
      setClients(data || []);
    } catch (error) {
      console.error('Error loading clients:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filterClients = () => {
    let filtered = clients;

    // Filter by status
    if (activeTab !== 'all') {
      filtered = filtered.filter((client) => client.status === activeTab);
    }

    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter((client) => {
        const fullName = `${client.last_name} ${client.first_name} ${client.patronymic || ''}`.toLowerCase();
        const phones = `${client.phone_primary} ${client.phone_secondary || ''}`;
        const info = `${client.primary_info || ''} ${client.work_stages || ''} ${client.what_bought_sold || ''} ${client.cancellation_reason || ''}`.toLowerCase();

        return (
          fullName.includes(query) ||
          phones.includes(query) ||
          info.includes(query)
        );
      });
    }

    setFilteredClients(filtered);
  };

  const getStatusCount = (status: ClientStatus | 'all'): number => {
    if (status === 'all') return clients.length;
    return clients.filter((client) => client.status === status).length;
  };

  const handleAddClient = () => {
    setEditingClient(null);
    setIsModalOpen(true);
  };

  const handleEditClient = (client: Client) => {
    setEditingClient(client);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingClient(null);
  };

  const handleSaveClient = async () => {
    await loadClients();
    handleCloseModal();
  };

  const handleDeleteClient = async (clientId: string) => {
    if (!isOwner) return; // Only owner can delete

    if (!confirm('Вы уверены, что хотите удалить этого клиента?')) return;

    try {
      const { error } = await supabase.from('clients').delete().eq('id', clientId);

      if (error) throw error;
      await loadClients();
    } catch (error) {
      console.error('Error deleting client:', error);
      alert('Ошибка при удалении клиента');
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
          <Users className="w-8 h-8 text-blue-600 dark:text-blue-400" />
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              {isOwner ? 'Все клиенты' : 'Мои клиенты'}
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Управление базой клиентов
            </p>
          </div>
        </div>

        <button
          onClick={handleAddClient}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
        >
          <Plus className="w-5 h-5" />
          Добавить клиента
        </button>
      </div>

      {/* Search */}
      <div>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Поиск по имени, телефону, информации..."
          className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
        />
      </div>

      {/* Status Tabs */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-2">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => {
            const count = getStatusCount(tab.key);
            const isActive = activeTab === tab.key;

            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Client Table */}
      <ClientTable
        clients={filteredClients}
        onEdit={handleEditClient}
        onDelete={isOwner ? handleDeleteClient : undefined}
        onRefresh={loadClients}
      />

      {/* Client Modal */}
      {isModalOpen && (
        <ClientModal
          client={editingClient}
          onClose={handleCloseModal}
          onSave={handleSaveClient}
        />
      )}
    </div>
  );
}
