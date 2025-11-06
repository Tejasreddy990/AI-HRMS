const { supabase } = require('../config/db');

/**
 * Updates job statuses based on last_date_to_apply and filled positions
 */
async function updateJobStatuses() {
  try {
    const now = new Date().toISOString();
    
    // Get all open jobs
    const { data: openJobs, error } = await supabase
      .from('jobs')
      .select('*')
      .eq('status', 'open')
      .eq('is_deleted', false);

    if (error) throw error;

    // Update jobs where last_date_to_apply has passed
    const jobsToClose = openJobs.filter(job => 
      job.last_date_to_apply && new Date(job.last_date_to_apply) < new Date()
    );

    if (jobsToClose.length > 0) {
      const { error: updateError } = await supabase
        .from('jobs')
        .update({ 
          status: 'closed',
          closed_at: now,
          closure_reason: 'Application deadline passed'
        })
        .in('id', jobsToClose.map(job => job.id));

      if (updateError) throw updateError;

      console.log(`✅ Closed ${jobsToClose.length} jobs due to passed deadline`);
    }

    // Also close jobs where all positions are filled
    const filledJobs = openJobs.filter(job => 
      job.filled_positions >= job.vacancies
    );

    if (filledJobs.length > 0) {
      const { error: filledError } = await supabase
        .from('jobs')
        .update({ 
          status: 'closed',
          closed_at: now,
          closure_reason: 'All positions filled'
        })
        .in('id', filledJobs.map(job => job.id));

      if (filledError) throw filledError;

      console.log(`✅ Closed ${filledJobs.length} jobs due to filled positions`);
    }

    return {
      deadlinePassed: jobsToClose.length,
      positionsFilled: filledJobs.length,
      totalClosed: jobsToClose.length + filledJobs.length
    };
  } catch (error) {
    console.error('Error updating job statuses:', error);
    throw error;
  }
}

module.exports = updateJobStatuses;