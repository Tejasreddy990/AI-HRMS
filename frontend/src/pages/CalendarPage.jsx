import React, { useState, useEffect } from 'react';
import { X, Calendar as CalendarIcon, MapPin, Clock, Users } from 'lucide-react';
import Calendar from '../components/calendar/Calendar';
import eventService from '../services/eventService';
import { useAuth } from '../context/AuthContext';
import { useRole } from '../context/RoleContext';

const CalendarPage = () => {
  const { user } = useAuth();
  const { isAdmin, isManager, isHR } = useRole();
  const [showEventModal, setShowEventModal] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [refreshCalendar, setRefreshCalendar] = useState(0); // Trigger calendar refresh
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    start_date: '',
    end_date: '',
    type: 'meeting',
    category: '',
    color: '#3B82F6',
    location: '',
    department: '',
    priority: 'medium',
    all_day: false
  });

  useEffect(() => {
    fetchUpcomingEvents();
  }, []);

  const fetchUpcomingEvents = async () => {
    try {
      const response = await eventService.getUpcomingEvents(5);
      if (response.success) {
        setUpcomingEvents(response.data);
      }
    } catch (error) {
      console.error('Error fetching upcoming events:', error);
    }
  };

  const handleEventClick = (event) => {
    setSelectedEvent(event);
    
    // Format dates for datetime-local inputs
    const formatDateTimeLocal = (dateStr) => {
      if (!dateStr) return '';
      // If already in correct format, return as is
      if (dateStr.includes('T') && dateStr.length >= 16) {
        return dateStr.substring(0, 16); // "2025-10-29T12:00"
      }
      // Otherwise add default time
      return dateStr + 'T09:00';
    };
    
    // Populate form with event data
    setFormData({
      title: event.title || '',
      description: event.description || '',
      start_date: formatDateTimeLocal(event.start_date),
      end_date: formatDateTimeLocal(event.end_date),
      type: event.type || 'meeting',
      category: event.category || '',
      color: event.color || '#3B82F6',
      location: event.location || '',
      department: event.department || '',
      priority: event.priority || 'medium',
      all_day: event.all_day || false
    });
    
    setShowEventModal(true);
  };

  const handleDateClick = (date) => {
    if (isAdmin || isManager || isHR) {
      setSelectedDate(date);
      // Format date as datetime-local format: "2025-10-29T09:00"
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const startDateTime = `${year}-${month}-${day}T09:00`;
      const endDateTime = `${year}-${month}-${day}T10:00`;
      
      setFormData({
        ...formData,
        start_date: startDateTime,
        end_date: endDateTime
      });
      setSelectedEvent(null);
      setShowEventModal(true);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (selectedEvent) {
        await eventService.updateEvent(selectedEvent.id, formData);
      } else {
        await eventService.createEvent(formData);
      }
      setShowEventModal(false);
      setFormData({
        title: '',
        description: '',
        start_date: '',
        end_date: '',
        type: 'meeting',
        category: '',
        color: '#3B82F6',
        location: '',
        department: '',
        priority: 'medium',
        all_day: false
      });
      fetchUpcomingEvents();
      // Trigger calendar refresh
      setRefreshCalendar(prev => prev + 1);
    } catch (error) {
      console.error('Error saving event:', error);
    }
  };

  const handleDeleteEvent = async () => {
    if (selectedEvent && window.confirm('Are you sure you want to delete this event?')) {
      try {
        await eventService.deleteEvent(selectedEvent.id);
        setShowEventModal(false);
        fetchUpcomingEvents();
        // Trigger calendar refresh
        setRefreshCalendar(prev => prev + 1);
      } catch (error) {
        console.error('Error deleting event:', error);
      }
    }
  };

  const getEventColor = (event) => {
    // Use custom color if available, otherwise use type-based color
    if (event.color) {
      return { backgroundColor: event.color + '20', color: event.color, borderColor: event.color };
    }
    
    const typeColors = {
      meeting: { bg: '#3B82F6', text: '#1E40AF' },
      task: { bg: '#8B5CF6', text: '#5B21B6' },
      event: { bg: '#10B981', text: '#047857' },
      deadline: { bg: '#EF4444', text: '#991B1B' },
      holiday: { bg: '#F59E0B', text: '#92400E' },
      reminder: { bg: '#EC4899', text: '#9F1239' }
    };
    
    const colors = typeColors[event.type] || { bg: '#6B7280', text: '#1F2937' };
    return { backgroundColor: colors.bg + '20', color: colors.text, borderColor: colors.bg };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-pink-100 rounded-lg">
              <CalendarIcon className="w-8 h-8 text-pink-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Calendar & Events</h1>
              <p className="text-gray-600 mt-1">Manage company events and schedules</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar */}
        <div className="lg:col-span-2">
          <Calendar
            onEventClick={handleEventClick}
            onDateClick={handleDateClick}
            showAddButton={isAdmin || isManager || isHR}
            refreshTrigger={refreshCalendar}
          />
        </div>

        {/* Upcoming Events Sidebar */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Upcoming Events</h3>
            <div className="space-y-3">
              {upcomingEvents.length === 0 ? (
                <p className="text-gray-500 text-sm">No upcoming events</p>
              ) : (
                upcomingEvents.map((event) => (
                  <div
                    key={event.id}
                    onClick={() => handleEventClick(event)}
                    className="p-3 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50/50 cursor-pointer transition-all"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="font-medium text-gray-900 text-sm">{event.title}</h4>
                      <span 
                        className="text-xs px-2 py-0.5 rounded-full font-medium"
                        style={getEventColor(event)}
                      >
                        {event.category || event.type}
                      </span>
                    </div>
                    <div className="flex items-center text-xs text-gray-600 space-x-3">
                      <div className="flex items-center space-x-1">
                        <Clock className="w-3 h-3" />
                        <span>{new Date(event.start_date).toLocaleDateString()}</span>
                      </div>
                      {event.location && (
                        <div className="flex items-center space-x-1">
                          <MapPin className="w-3 h-3" />
                          <span>{event.location}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Event Modal */}
      {showEventModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">
                {selectedEvent ? 'Event Details' : 'Create New Event'}
              </h2>
              <button
                onClick={() => setShowEventModal(false)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Event Title *
                </label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter event title"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  rows="3"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter event description"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Start Date *
                  </label>
                  <input
                    type="datetime-local"
                    name="start_date"
                    value={formData.start_date}
                    onChange={handleInputChange}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    End Date *
                  </label>
                  <input
                    type="datetime-local"
                    name="end_date"
                    value={formData.end_date}
                    onChange={handleInputChange}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Type *
                  </label>
                  <select
                    name="type"
                    value={formData.type}
                    onChange={handleInputChange}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="meeting">Meeting</option>
                    <option value="task">Task</option>
                    <option value="event">Event</option>
                    <option value="deadline">Deadline</option>
                    <option value="holiday">Holiday</option>
                    <option value="reminder">Reminder</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Category (Custom)
                  </label>
                  <input
                    type="text"
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="e.g., Team Meeting, Project Review"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Color *
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      name="color"
                      value={formData.color}
                      onChange={handleInputChange}
                      className="h-10 w-20 border border-gray-300 rounded-lg cursor-pointer"
                    />
                    <input
                      type="text"
                      value={formData.color}
                      onChange={(e) => setFormData({...formData, color: e.target.value})}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="#3B82F6"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Priority
                  </label>
                  <select
                    name="priority"
                    value={formData.priority}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    name="location"
                    value={formData.location}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Meeting room, Office, Online"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    name="department"
                    value={formData.department}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="HR, Engineering, Sales"
                  />
                </div>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  name="all_day"
                  checked={formData.all_day}
                  onChange={handleInputChange}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <label className="ml-2 text-sm text-gray-700">
                  All day event
                </label>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                {selectedEvent && (isAdmin || isManager || isHR) && (
                  <button
                    type="button"
                    onClick={handleDeleteEvent}
                    className="px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    Delete Event
                  </button>
                )}
                <div className="flex items-center space-x-3 ml-auto">
                  <button
                    type="button"
                    onClick={() => setShowEventModal(false)}
                    className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  {(isAdmin || isManager || isHR) && (
                    <button
                      type="submit"
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      {selectedEvent ? 'Update Event' : 'Create Event'}
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CalendarPage;
