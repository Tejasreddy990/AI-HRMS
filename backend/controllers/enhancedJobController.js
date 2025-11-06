const express = require('express');
const { supabase } = require('../config/db');
const updateJobStatuses = require('../utils/jobStatusUpdater');

// Modify getAllJobs function to update statuses first
const getAllJobs = async (req, res) => {
  try {
    // First update any jobs that need to be closed
    await updateJobStatuses();

    const { limit = 100, offset = 0 } = req.query;
    
    // Get jobs with updated statuses
    const { data: jobs, error } = await supabase
      .from('jobs')
      .select('*')
      .eq('is_deleted', false)
      .order('posted_date', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;
    
    res.status(200).json({
      success: true,
      data: {
        jobs
      }
    });
  } catch (error) {
    console.error('Error getting jobs:', error);
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// Modify isAcceptingApplications to be more strict
const isAcceptingApplications = async (jobId) => {
  try {
    // Get the job
    const { data: job, error } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', jobId)
      .single();

    if (error) throw error;
    if (!job) return { accepting: false, reason: 'Job not found' };

    // Check if job status is open
    if (job.status !== 'open') {
      return { accepting: false, reason: 'Job is not accepting applications' };
    }

    // Check if last date to apply has passed
    if (job.last_date_to_apply) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const lastDate = new Date(job.last_date_to_apply);
      lastDate.setHours(23, 59, 59, 999);

      if (today > lastDate) {
        // Also update the job status
        await supabase
          .from('jobs')
          .update({ 
            status: 'closed',
            closed_at: new Date().toISOString(),
            closure_reason: 'Application deadline passed'
          })
          .eq('id', jobId);

        return { accepting: false, reason: 'Application deadline has passed' };
      }
    }

    // Check if positions are filled
    if (job.filled_positions >= job.vacancies) {
      // Update job status
      await supabase
        .from('jobs')
        .update({ 
          status: 'closed',
          closed_at: new Date().toISOString(),
          closure_reason: 'All positions filled'
        })
        .eq('id', jobId);

      return { accepting: false, reason: 'All positions have been filled' };
    }

    return { accepting: true };
  } catch (error) {
    console.error('Error checking job applications:', error);
    throw error;
  }
};

// Export the functions
module.exports = {
  getAllJobs,
  isAcceptingApplications
};