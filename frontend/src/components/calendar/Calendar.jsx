import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Plus, Calendar as CalendarIcon } from 'lucide-react';
import eventService from '../../services/eventService';

const Calendar = ({ onEventClick, onDateClick, showAddButton = true, refreshTrigger = 0 }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);

  useEffect(() => {
    fetchEvents();
  }, [currentDate, refreshTrigger]); // Re-fetch when refreshTrigger changes

  const fetchEvents = async () => {
    try {
      setLoading(true);
      // Get first and last day of current month
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();
      
      // Format dates manually to avoid timezone issues
      const startDate = `${year}-${String(month + 1).padStart(2, '0')}-01`;
      const lastDay = new Date(year, month + 1, 0).getDate();
      const endDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      
      console.log('📅 Fetching events for month:', { year, month: month + 1, startDate, endDate });
      
      const response = await eventService.getEventsByDateRange(startDate, endDate);
      
      if (response.success) {
        console.log('📅 Calendar events fetched:', response.data);
        console.log('📅 Total events:', response.data.length);
        console.log('📅 Event titles:', response.data.map(e => `${e.title} (${e.start_date})`));
        setEvents(response.data);
      }
    } catch (error) {
      console.error('Error fetching events:', error);
    } finally {
      setLoading(false);
    }
  };

  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    return { daysInMonth, startingDayOfWeek };
  };

  const getEventsForDate = (date) => {
    const matchedEvents = events.filter(event => {
      // Parse date string to extract year, month, day directly (avoid timezone issues)
      const dateStr = event.start_date.split('T')[0]; // Get "2025-10-31" part
      const [eventYear, eventMonth, eventDay] = dateStr.split('-').map(Number);
      
      const targetYear = date.getFullYear();
      const targetMonth = date.getMonth() + 1; // Convert to 1-indexed (1-12)
      const targetDay = date.getDate();
      
      const matches = eventYear === targetYear && 
                      eventMonth === targetMonth && 
                      eventDay === targetDay;
      
      // Debug logging
      if (targetDay === 31 || matches) {
        console.log('🔍 Event matching:', {
          eventTitle: event.title,
          eventStartDate: event.start_date,
          dateStr,
          eventYear, eventMonth, eventDay,
          targetYear, targetMonth, targetDay,
          matches
        });
      }
      
      return matches;
    });
    
    return matchedEvents;
  };

  const previousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1));
  };

  const handleDateClick = (date) => {
    setSelectedDate(date);
    if (onDateClick) {
      onDateClick(date);
    }
  };

  const renderCalendar = () => {
    const { daysInMonth, startingDayOfWeek } = getDaysInMonth(currentDate);
    const days = [];
    const today = new Date();

    // Empty cells for days before month starts
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(
        <div key={`empty-${i}`} className="h-24 bg-gray-50/50 border border-gray-100"></div>
      );
    }

    // Days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
      const dayEvents = getEventsForDate(date);
      const isToday = date.toDateString() === today.toDateString();
      const isSelected = selectedDate && date.toDateString() === selectedDate.toDateString();

      days.push(
        <div
          key={day}
          onClick={() => handleDateClick(date)}
          className={`h-24 border border-gray-100 p-2 cursor-pointer transition-all hover:bg-gray-50 ${
            isToday ? 'bg-blue-50 border-blue-200' : 'bg-white'
          } ${isSelected ? 'ring-2 ring-blue-500' : ''}`}
        >
          <div className={`text-sm font-medium mb-1 ${isToday ? 'text-blue-600' : 'text-gray-700'}`}>
            {day}
          </div>
          <div className="space-y-1 overflow-hidden">
            {dayEvents.slice(0, 2).map((event, idx) => {
              const getEventStyle = (event) => {
                if (event.color) {
                  return {
                    backgroundColor: event.color + '20',
                    color: event.color,
                    borderLeft: `3px solid ${event.color}`
                  };
                }
                
                const typeColors = {
                  meeting: { bg: '#3B82F620', text: '#3B82F6' },
                  task: { bg: '#8B5CF620', text: '#8B5CF6' },
                  event: { bg: '#10B98120', text: '#10B981' },
                  deadline: { bg: '#EF444420', text: '#EF4444' },
                  holiday: { bg: '#F59E0B20', text: '#F59E0B' },
                  reminder: { bg: '#EC489920', text: '#EC4899' }
                };
                
                const colors = typeColors[event.type] || { bg: '#6B728020', text: '#6B7280' };
                return {
                  backgroundColor: colors.bg,
                  color: colors.text,
                  borderLeft: `3px solid ${colors.text}`
                };
              };
              
              return (
                <div
                  key={idx}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onEventClick) onEventClick(event);
                  }}
                  className="text-xs px-1.5 py-0.5 rounded truncate font-medium cursor-pointer hover:opacity-80 transition-opacity"
                  style={getEventStyle(event)}
                  title={`${event.title}${event.category ? ` (${event.category})` : ''}`}
                >
                  {event.category || event.title}
                </div>
              );
            })}
            {dayEvents.length > 2 && (
              <div className="text-xs text-gray-500 px-1.5">
                +{dayEvents.length - 2} more
              </div>
            )}
          </div>
        </div>
      );
    }

    return days;
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white">
        <div className="flex items-center space-x-3">
          <CalendarIcon className="w-5 h-5 text-gray-600" />
          <h2 className="text-lg font-semibold text-gray-900">
            {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
          </h2>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={previousMonth}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronLeft className="w-5 h-5 text-gray-600" />
          </button>
          <button
            onClick={() => setCurrentDate(new Date())}
            className="px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Today
          </button>
          <button
            onClick={nextMonth}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronRight className="w-5 h-5 text-gray-600" />
          </button>
          {showAddButton && (
            <button
              onClick={() => onDateClick && onDateClick(new Date())}
              className="ml-2 px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-1"
            >
              <Plus className="w-4 h-4" />
              <span>Add Event</span>
            </button>
          )}
        </div>
      </div>

      {/* Day names */}
      <div className="grid grid-cols-7 bg-gray-50 border-b border-gray-200">
        {dayNames.map(day => (
          <div key={day} className="py-2 text-center text-sm font-medium text-gray-600">
            {day}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      {loading ? (
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      ) : (
        <div className="grid grid-cols-7">
          {renderCalendar()}
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center justify-center flex-wrap gap-3 p-3 bg-gradient-to-r from-gray-50 to-white border-t border-gray-200 text-xs">
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 rounded" style={{backgroundColor: '#3B82F6'}}></div>
          <span className="text-gray-600">Meeting</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 rounded" style={{backgroundColor: '#8B5CF6'}}></div>
          <span className="text-gray-600">Task</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 rounded" style={{backgroundColor: '#10B981'}}></div>
          <span className="text-gray-600">Event</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 rounded" style={{backgroundColor: '#EF4444'}}></div>
          <span className="text-gray-600">Deadline</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 rounded" style={{backgroundColor: '#F59E0B'}}></div>
          <span className="text-gray-600">Holiday</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 rounded" style={{backgroundColor: '#EC4899'}}></div>
          <span className="text-gray-600">Reminder</span>
        </div>
        <div className="flex items-center space-x-1 border-l border-gray-300 pl-3">
          <span className="text-gray-500 italic">+ Custom colors & categories</span>
        </div>
      </div>
    </div>
  );
};

export default Calendar;
