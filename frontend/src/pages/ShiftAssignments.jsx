import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useRole } from '../context/RoleContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Clock, Users, Filter, ArrowLeft } from 'lucide-react';
import api from '../services/api';

const ShiftAssignments = () => {
  const { user } = useAuth();
  const { isAdmin, isHR, isManager } = useRole();
  const navigate = useNavigate();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all, active, upcoming, past

  useEffect(() => {
    fetchAssignments();
  }, []);

  const fetchAssignments = async () => {
    try {
      setLoading(true);
      // Using the new view for shift assignments
      const response = await api.get('/shifts/assignments');
      setAssignments(response.data.data.assignments || []);
    } catch (error) {
      console.error('Error fetching shift assignments:', error);
    } finally {
      setLoading(false);
    }
  };

  const getFilteredAssignments = () => {
    const today = new Date().toISOString().split('T')[0];
    
    switch(filter) {
      case 'active':
        return assignments.filter(a => 
          a.effective_from <= today && 
          (!a.effective_to || a.effective_to >= today)
        );
      case 'upcoming':
        return assignments.filter(a => a.effective_from > today);
      case 'past':
        return assignments.filter(a => 
          a.effective_to && a.effective_to < today
        );
      default:
        return assignments;
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <Button 
        variant="ghost" 
        className="mb-4"
        onClick={() => navigate('/shifts')}
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Shifts
      </Button>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Shift Assignments</CardTitle>
              <CardDescription>Current and upcoming shift assignments</CardDescription>
            </div>
            <div className="flex items-center space-x-2">
              <Filter className="h-4 w-4 text-gray-500" />
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="text-sm border rounded p-1"
              >
                <option value="all">All Assignments</option>
                <option value="active">Active</option>
                <option value="upcoming">Upcoming</option>
                <option value="past">Past</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Shift</TableHead>
                <TableHead>Timing</TableHead>
                <TableHead>Effective From</TableHead>
                <TableHead>Effective To</TableHead>
                <TableHead>Assigned By</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {getFilteredAssignments().map((assignment) => (
                <TableRow key={assignment.assignment_id}>
                  <TableCell>
                    <div>
                      <div className="font-medium">{assignment.user_name}</div>
                      <div className="text-sm text-gray-500">{assignment.user_email}</div>
                    </div>
                  </TableCell>
                  <TableCell>{assignment.shift_name}</TableCell>
                  <TableCell>
                    <div className="flex items-center space-x-1">
                      <Clock className="h-4 w-4 text-gray-500" />
                      <span>{assignment.start_time} - {assignment.end_time}</span>
                    </div>
                  </TableCell>
                  <TableCell>{new Date(assignment.effective_from).toLocaleDateString()}</TableCell>
                  <TableCell>
                    {assignment.effective_to 
                      ? new Date(assignment.effective_to).toLocaleDateString() 
                      : 'Ongoing'}
                  </TableCell>
                  <TableCell>{assignment.assigned_by_name || 'System'}</TableCell>
                  <TableCell>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium 
                      ${assignment.status === 'active' ? 'bg-green-100 text-green-800' : 
                        'bg-gray-100 text-gray-800'}`}>
                      {assignment.status.charAt(0).toUpperCase() + assignment.status.slice(1)}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default ShiftAssignments;