import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { Clock } from 'lucide-react';

export function CurrentDateTime() {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-gray-100 dark:bg-gray-700 rounded-lg">
      <Clock className="w-4 h-4 text-gray-600 dark:text-gray-400" />
      <div className="text-sm">
        <div className="font-medium text-gray-900 dark:text-white">
          {format(currentTime, 'HH:mm:ss')}
        </div>
        <div className="text-xs text-gray-600 dark:text-gray-400">
          {format(currentTime, 'd MMMM yyyy', { locale: ru })}
        </div>
      </div>
    </div>
  );
}
