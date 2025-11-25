
import React, { useState } from 'react';
import { Plant, LogEntry, GrowthStage } from '../types';
import { ChevronLeft, Plus } from './Icons';

interface CalendarViewProps {
  plants: Plant[];
  onBack: () => void;
  onDateClick: (date: Date, plantId: string) => void;
}

// Simple color mapper for Calendar (matches App.tsx)
const getCalendarStageColor = (stage: GrowthStage) => {
  switch (stage) {
    case GrowthStage.GERMINATION:
      return 'bg-blue-100 text-blue-800 border-blue-200';
    case GrowthStage.SEEDLING:
      return 'bg-lime-100 text-lime-800 border-lime-200';
    case GrowthStage.VEGETATION:
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case GrowthStage.FLOWERING:
      return 'bg-pink-100 text-pink-800 border-pink-200';
    case GrowthStage.HARVEST:
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case GrowthStage.CURING:
      return 'bg-purple-100 text-purple-800 border-purple-200';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200';
  }
};

const getStageDotColor = (stage: GrowthStage) => {
   switch (stage) {
    case GrowthStage.GERMINATION: return 'bg-blue-500';
    case GrowthStage.SEEDLING: return 'bg-lime-500';
    case GrowthStage.VEGETATION: return 'bg-emerald-500';
    case GrowthStage.FLOWERING: return 'bg-pink-500';
    case GrowthStage.HARVEST: return 'bg-amber-500';
    case GrowthStage.CURING: return 'bg-purple-500';
    default: return 'bg-gray-500';
  }
}

export const CalendarView: React.FC<CalendarViewProps> = ({ plants, onBack, onDateClick }) => {
  const [currentDate, setCurrentDate] = useState(new Date());

  const getDaysInMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  };

  const changeMonth = (offset: number) => {
    const newDate = new Date(currentDate.setMonth(currentDate.getMonth() + offset));
    setCurrentDate(new Date(newDate));
  };

  const renderDays = () => {
    const daysInMonth = getDaysInMonth(currentDate);
    const firstDay = getFirstDayOfMonth(currentDate);
    const days = [];

    // Empty cells for days before the first day of the month
    for (let i = 0; i < firstDay; i++) {
      days.push(<div key={`empty-${i}`} className="h-24 bg-gray-50/50 border-r border-b border-gray-100"></div>);
    }

    // Day cells
    for (let i = 1; i <= daysInMonth; i++) {
      const dayDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), i);
      const dayString = dayDate.toISOString().split('T')[0];

      // Find logs for this day across all plants
      const dayLogs: { log: LogEntry; plantName: string; plantId: string }[] = [];
      plants.forEach(p => {
        p.logs.forEach(l => {
          if (l.date.startsWith(dayString)) {
            dayLogs.push({ log: l, plantName: p.name, plantId: p.id });
          }
        });
      });

      days.push(
        <div key={i} className="min-h-[6rem] p-1 bg-white border-r border-b border-gray-100 hover:bg-emerald-50 transition-colors relative">
          <span className={`text-xs font-semibold ${dayLogs.length > 0 ? 'text-gray-800' : 'text-gray-400'}`}>
            {i}
          </span>
          <div className="flex flex-col gap-1 mt-1 overflow-y-auto max-h-[4.5rem] scrollbar-hide">
            {dayLogs.map((item, idx) => (
              <button 
                key={`${item.log.id}-${idx}`}
                onClick={() => onDateClick(dayDate, item.plantId)}
                className={`text-[10px] rounded px-1 py-0.5 text-left truncate w-full flex items-center gap-1 ${getCalendarStageColor(item.log.stage)}`}
              >
                 <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${getStageDotColor(item.log.stage)}`}></span>
                 {item.plantName}: {item.log.stage}
              </button>
            ))}
          </div>
        </div>
      );
    }
    return days;
  };

  const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-emerald-600 text-white shadow-sm">
        <button onClick={onBack} className="p-2 hover:bg-emerald-700 rounded-full transition-colors">
          <ChevronLeft size={24} />
        </button>
        <h2 className="text-lg font-bold">Calendário</h2>
        <div className="w-8"></div> {/* Spacer */}
      </div>

      {/* Month Controls */}
      <div className="flex items-center justify-between p-4 bg-gray-50 border-b border-gray-200">
        <button onClick={() => changeMonth(-1)} className="p-2 hover:bg-gray-200 rounded-full text-gray-600">
          <ChevronLeft size={20} />
        </button>
        <span className="text-lg font-medium text-gray-800">
          {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
        </span>
        <button onClick={() => changeMonth(1)} className="p-2 hover:bg-gray-200 rounded-full text-gray-600 rotate-180 transform">
          <ChevronLeft size={20} />
        </button>
      </div>

      {/* Weekday Headers */}
      <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50">
        {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(day => (
          <div key={day} className="text-center py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">
            {day}
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 flex-1 overflow-auto bg-gray-100 gap-[1px] border-b border-gray-200">
        {renderDays()}
      </div>
    </div>
  );
};
