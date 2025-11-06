const emailService = require('./emailService');

/**
 * Bulk Email Service for sending emails to multiple candidates
 * Handles rate limiting, batching, and retry logic
 */
class BulkEmailService {
  constructor() {
    // Gmail SMTP limits
    this.RATE_LIMIT_PER_MINUTE = 20; // Conservative limit
    this.RATE_LIMIT_PER_HOUR = 100;
    this.RATE_LIMIT_PER_DAY = 500;
    
    // Tracking
    this.sentThisMinute = 0;
    this.sentThisHour = 0;
    this.sentThisDay = 0;
    
    // Reset counters
    this.resetMinuteCounter();
    this.resetHourCounter();
    this.resetDayCounter();
  }

  /**
   * Reset minute counter every 60 seconds
   */
  resetMinuteCounter() {
    setInterval(() => {
      this.sentThisMinute = 0;
    }, 60 * 1000); // 1 minute
  }

  /**
   * Reset hour counter every hour
   */
  resetHourCounter() {
    setInterval(() => {
      this.sentThisHour = 0;
    }, 60 * 60 * 1000); // 1 hour
  }

  /**
   * Reset day counter every 24 hours
   */
  resetDayCounter() {
    setInterval(() => {
      this.sentThisDay = 0;
    }, 24 * 60 * 60 * 1000); // 24 hours
  }

  /**
   * Check if we can send more emails
   */
  canSendEmail() {
    return (
      this.sentThisMinute < this.RATE_LIMIT_PER_MINUTE &&
      this.sentThisHour < this.RATE_LIMIT_PER_HOUR &&
      this.sentThisDay < this.RATE_LIMIT_PER_DAY
    );
  }

  /**
   * Wait until we can send next email
   */
  async waitForRateLimit() {
    while (!this.canSendEmail()) {
      console.log(`⏳ Rate limit reached. Waiting... (Minute: ${this.sentThisMinute}/${this.RATE_LIMIT_PER_MINUTE}, Hour: ${this.sentThisHour}/${this.RATE_LIMIT_PER_HOUR}, Day: ${this.sentThisDay}/${this.RATE_LIMIT_PER_DAY})`);
      await this.sleep(5000); // Wait 5 seconds
    }
  }

  /**
   * Sleep utility
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Send email with rate limiting
   */
  async sendEmailWithRateLimit(email, candidateName, subject, body) {
    await this.waitForRateLimit();
    
    try {
      const result = await emailService.sendInterviewInvitation(email, candidateName, subject, body);
      
      if (result.success) {
        this.sentThisMinute++;
        this.sentThisHour++;
        this.sentThisDay++;
      }
      
      return result;
    } catch (error) {
      console.error(`❌ Error sending email to ${email}:`, error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send bulk interview invitations
   * @param {Array} candidates - Array of {email, name, subject, body}
   * @param {Function} progressCallback - Optional callback for progress updates
   */
  async sendBulkInterviewInvitations(candidates, progressCallback = null) {
    console.log(`📧 Starting bulk email send for ${candidates.length} candidates...`);
    
    const results = {
      total: candidates.length,
      sent: 0,
      failed: 0,
      errors: []
    };

    for (let i = 0; i < candidates.length; i++) {
      const candidate = candidates[i];
      
      console.log(`📤 Sending email ${i + 1}/${candidates.length} to ${candidate.email}...`);
      
      const result = await this.sendEmailWithRateLimit(
        candidate.email,
        candidate.name,
        candidate.subject,
        candidate.body
      );

      if (result.success) {
        results.sent++;
        console.log(`✅ Email sent to ${candidate.email}`);
      } else {
        results.failed++;
        results.errors.push({
          email: candidate.email,
          name: candidate.name,
          error: result.error
        });
        console.error(`❌ Failed to send email to ${candidate.email}:`, result.error);
      }

      // Progress callback
      if (progressCallback) {
        progressCallback({
          current: i + 1,
          total: candidates.length,
          sent: results.sent,
          failed: results.failed,
          percentage: Math.round(((i + 1) / candidates.length) * 100)
        });
      }

      // Small delay between emails (3 seconds)
      if (i < candidates.length - 1) {
        await this.sleep(3000);
      }
    }

    console.log(`✅ Bulk email send complete. Sent: ${results.sent}, Failed: ${results.failed}`);
    return results;
  }

  /**
   * Send bulk emails in batches
   * @param {Array} candidates - Array of candidates
   * @param {Number} batchSize - Number of emails per batch
   * @param {Function} progressCallback - Progress callback
   */
  async sendInBatches(candidates, batchSize = 20, progressCallback = null) {
    console.log(`📧 Sending ${candidates.length} emails in batches of ${batchSize}...`);
    
    const batches = [];
    for (let i = 0; i < candidates.length; i += batchSize) {
      batches.push(candidates.slice(i, i + batchSize));
    }

    const allResults = {
      total: candidates.length,
      sent: 0,
      failed: 0,
      errors: []
    };

    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex];
      console.log(`📦 Processing batch ${batchIndex + 1}/${batches.length} (${batch.length} emails)...`);
      
      const batchResults = await this.sendBulkInterviewInvitations(batch, progressCallback);
      
      allResults.sent += batchResults.sent;
      allResults.failed += batchResults.failed;
      allResults.errors.push(...batchResults.errors);

      // Wait between batches (1 minute)
      if (batchIndex < batches.length - 1) {
        console.log(`⏸️ Waiting 1 minute before next batch...`);
        await this.sleep(60000);
      }
    }

    console.log(`✅ All batches complete. Total sent: ${allResults.sent}, Total failed: ${allResults.failed}`);
    return allResults;
  }

  /**
   * Get current rate limit status
   */
  getRateLimitStatus() {
    return {
      minute: {
        sent: this.sentThisMinute,
        limit: this.RATE_LIMIT_PER_MINUTE,
        remaining: this.RATE_LIMIT_PER_MINUTE - this.sentThisMinute
      },
      hour: {
        sent: this.sentThisHour,
        limit: this.RATE_LIMIT_PER_HOUR,
        remaining: this.RATE_LIMIT_PER_HOUR - this.sentThisHour
      },
      day: {
        sent: this.sentThisDay,
        limit: this.RATE_LIMIT_PER_DAY,
        remaining: this.RATE_LIMIT_PER_DAY - this.sentThisDay
      }
    };
  }
}

module.exports = new BulkEmailService();
