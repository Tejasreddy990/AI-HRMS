const nodemailer = require('nodemailer');
const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Email Service for sending verification codes and notifications
 */

class EmailService {
  constructor() {
    // Check if email is configured
    this.isConfigured = !!(process.env.EMAIL_USER && process.env.EMAIL_PASSWORD);
    
    // Initialize Gemini AI for email generation
    this.geminiApiKey = process.env.GEMINI_EMAIL_API_KEY || process.env.GEMINI_API_KEY;
    if (this.geminiApiKey) {
      this.genAI = new GoogleGenerativeAI(this.geminiApiKey);
      this.model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
      console.log('✅ Gemini AI initialized for email generation');
    } else {
      console.warn('⚠️ Gemini API key not found. AI email generation will use templates.');
    }
    
    if (!this.isConfigured) {
      console.warn('⚠️ Email service not configured. Set EMAIL_USER and EMAIL_PASSWORD in .env file');
      this.transporter = null;
      return;
    }

    // Configure email transporter
    // For development, you can use services like Gmail, SendGrid, or Mailtrap
    try {
      this.transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.EMAIL_PORT) || 587,
        secure: false, // true for 465, false for other ports
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASSWORD
        }
      });
      console.log('✅ Email service initialized');
    } catch (error) {
      console.error('❌ Email service initialization error:', error);
      this.transporter = null;
    }
  }

  /**
   * Send email verification link
   */
  async sendVerificationEmail(email, userName, verificationLink) {
    if (!this.isConfigured || !this.transporter) {
      console.error('❌ Email service not configured');
      console.log('🔗 VERIFICATION LINK (for development):', verificationLink);
      console.log('📧 Email would be sent to:', email);
      return { 
        success: false, 
        error: 'Email service not configured. Check backend logs for verification link.' 
      };
    }

    try {
      const mailOptions = {
        from: `"AI HRMS" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Verify Your Email Address - AI-HRMS',
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f4; }
              .email-wrapper { background-color: #f4f4f4; padding: 40px 20px; }
              .email-container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.05); }
              .logo-section { background-color: #ffffff; padding: 30px 40px 20px; text-align: center; }
              .logo { display: inline-flex; align-items: center; gap: 8px; font-size: 24px; font-weight: 600; color: #F22F46; text-decoration: none; }
              .logo-icon { width: 32px; height: 32px; background-color: #F22F46; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: white; font-weight: bold; }
              .content-section { padding: 40px 40px 30px; background-color: #ffffff; }
              .title { font-size: 20px; font-weight: 600; color: #121212; margin: 0 0 20px 0; }
              .text { font-size: 14px; line-height: 1.6; color: #3C3C3C; margin: 0 0 16px 0; }
              .welcome-icon { font-size: 48px; text-align: center; margin: 20px 0; }
              .button-container { text-align: center; margin: 30px 0; }
              .verify-button { display: inline-block; padding: 14px 40px; background-color: #F22F46; color: white; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 15px; }
              .verify-button:hover { background-color: #d91e36; }
              .link-box { background-color: #F8F8F8; border: 1px solid #E8E8E8; border-radius: 6px; padding: 16px; margin: 20px 0; word-break: break-all; }
              .link-text { font-size: 12px; color: #737373; margin-bottom: 8px; }
              .link-url { font-size: 13px; color: #F22F46; }
              .info-notice { background-color: #E6F7FF; border-left: 3px solid #1890FF; padding: 16px; margin: 24px 0; border-radius: 4px; }
              .info-notice-title { font-size: 13px; font-weight: 600; color: #121212; margin: 0 0 8px 0; }
              .info-notice-text { font-size: 13px; color: #3C3C3C; margin: 0; line-height: 1.5; }
              .footer-section { background-color: #F8F8F8; padding: 30px 40px; text-align: center; border-top: 1px solid #E8E8E8; }
              .footer-text { font-size: 12px; color: #737373; margin: 4px 0; }
              .footer-company { font-size: 12px; color: #121212; font-weight: 500; margin: 8px 0; }
            </style>
          </head>
          <body>
            <div class="email-wrapper">
              <div class="email-container">
                <div class="logo-section">
                  <a href="#" class="logo">
                    <span class="logo-icon">🚀</span>
                    <span>AI-HRMS</span>
                  </a>
                </div>
                <div class="content-section">
                  <div class="welcome-icon">👋</div>
                  <h1 class="title">Welcome to AI-HRMS, ${userName}!</h1>
                  <p class="text">Thank you for registering with AI-HRMS. We're excited to have you on board! To get started, please verify your email address by clicking the button below:</p>
                  
                  <div class="button-container">
                    <a href="${verificationLink}" class="verify-button">Verify Email Address</a>
                  </div>
                  
                  <div class="link-box">
                    <div class="link-text">Or copy and paste this link into your browser:</div>
                    <div class="link-url">${verificationLink}</div>
                  </div>
                  
                  <div class="info-notice">
                    <p class="info-notice-title">⏰ Important Information</p>
                    <p class="info-notice-text">This verification link will expire in 24 hours. If you didn't create an account with AI-HRMS, you can safely ignore this email.</p>
                  </div>
                  
                  <p class="text">Once verified, you'll have full access to all AI-HRMS features including:</p>
                  <ul style="font-size: 14px; color: #3C3C3C; line-height: 1.8;">
                    <li>Employee management dashboard</li>
                    <li>AI-powered recruitment tools</li>
                    <li>Performance tracking & analytics</li>
                    <li>Automated payroll processing</li>
                  </ul>
                </div>
                <div class="footer-section">
                  <p class="footer-company">AI-HRMS, 101 Space Street, San Francisco, CA 94105</p>
                  <p class="footer-text">This is an automated message. Please do not reply.</p>
                  <p class="footer-text">© ${new Date().getFullYear()} AI-HRMS. All rights reserved.</p>
                </div>
              </div>
            </div>
          </body>
          </html>
        `
      };

      await this.transporter.sendMail(mailOptions);
      console.log(`✅ Verification email sent to ${email}`);
      return { success: true };
    } catch (error) {
      console.error('❌ Error sending verification email:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send password reset verification code
   */
  async sendPasswordResetCode(email, code, userName) {
    // Check if email service is configured
    if (!this.isConfigured || !this.transporter) {
      console.error('❌ Email service not configured');
      // For development: Log the code to console
      console.log('🔑 PASSWORD RESET CODE (for development):', code);
      console.log('📧 Email would be sent to:', email);
      return { 
        success: false, 
        error: 'Email service not configured. Check backend logs for verification code.' 
      };
    }

    try {
      const mailOptions = {
        from: `"AI HRMS" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Password Reset Verification Code',
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f4; }
              .email-wrapper { background-color: #f4f4f4; padding: 40px 20px; }
              .email-container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.05); }
              .logo-section { background-color: #ffffff; padding: 30px 40px 20px; text-align: center; }
              .logo { display: inline-flex; align-items: center; gap: 8px; font-size: 24px; font-weight: 600; color: #F22F46; text-decoration: none; }
              .logo-icon { width: 32px; height: 32px; background-color: #F22F46; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: white; font-weight: bold; }
              .content-section { padding: 40px 40px 30px; background-color: #ffffff; }
              .title { font-size: 20px; font-weight: 600; color: #121212; margin: 0 0 20px 0; }
              .text { font-size: 14px; line-height: 1.6; color: #3C3C3C; margin: 0 0 16px 0; }
              .code-box { background-color: #F8F8F8; border: 1px solid #E8E8E8; border-radius: 6px; padding: 24px; text-align: center; margin: 24px 0; }
              .code { font-size: 36px; font-weight: 700; color: #121212; letter-spacing: 8px; font-family: 'Courier New', monospace; }
              .code-label { font-size: 12px; color: #737373; margin-bottom: 12px; text-transform: uppercase; letter-spacing: 0.5px; }
              .ip-info { font-size: 12px; color: #737373; font-style: italic; margin: 20px 0; }
              .security-notice { background-color: #FFF9E6; border-left: 3px solid #FFB800; padding: 16px; margin: 24px 0; border-radius: 4px; }
              .security-notice-title { font-size: 13px; font-weight: 600; color: #121212; margin: 0 0 8px 0; }
              .security-notice-text { font-size: 13px; color: #3C3C3C; margin: 0; line-height: 1.5; }
              .bullet-list { margin: 12px 0; padding-left: 20px; }
              .bullet-list li { font-size: 13px; color: #3C3C3C; margin: 6px 0; }
              .footer-section { background-color: #F8F8F8; padding: 30px 40px; text-align: center; border-top: 1px solid #E8E8E8; }
              .footer-text { font-size: 12px; color: #737373; margin: 4px 0; }
              .footer-company { font-size: 12px; color: #121212; font-weight: 500; margin: 8px 0; }
            </style>
          </head>
          <body>
            <div class="email-wrapper">
              <div class="email-container">
                <div class="logo-section">
                  <a href="#" class="logo">
                    <span class="logo-icon">🚀</span>
                    <span>AI-HRMS</span>
                  </a>
                </div>
                <div class="content-section">
                  <h1 class="title">Reset your password</h1>
                  <p class="text">You need to reset your password to continue using your AI-HRMS account. Enter the following code to reset your password:</p>
                  
                  <div class="code-box">
                    <div class="code-label">Verification Code</div>
                    <div class="code">${code}</div>
                  </div>
                  
                  <p class="ip-info">The request for this access originated from IP address ${process.env.CLIENT_IP || 'Unknown'}.</p>
                  
                  <div class="security-notice">
                    <p class="security-notice-title">In case you were not trying to access your AI-HRMS Account & are seeing this email, please follow the instructions below:</p>
                    <ul class="bullet-list">
                      <li>Reset your password</li>
                      <li>Check if any changes were made to your account & user settings. If yes, revert them immediately</li>
                      <li>If you are unable to access your AI-HRMS Account then contact <a href="mailto:support@ai-hrms.com" style="color: #F22F46; text-decoration: none;">AI-HRMS Support</a></li>
                    </ul>
                  </div>
                </div>
                <div class="footer-section">
                  <p class="footer-company">AI-HRMS, 101 Space Street, San Francisco, CA 94105</p>
                  <p class="footer-text">This is an automated message. Please do not reply.</p>
                </div>
              </div>
            </div>
          </body>
          </html>
        `
      };

      const info = await this.transporter.sendMail(mailOptions);
      console.log('✅ Password reset email sent:', info.messageId);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      console.error('❌ Email send error:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send password reset confirmation email
   */
  async sendPasswordResetConfirmation(email, userName) {
    try {
      const mailOptions = {
        from: `"AI HRMS" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Password Successfully Reset',
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
              .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
              .success-icon { font-size: 48px; text-align: center; margin: 20px 0; }
              .footer { text-align: center; margin-top: 20px; color: #666; font-size: 12px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1>✅ Password Reset Successful</h1>
              </div>
              <div class="content">
                <div class="success-icon">🎉</div>
                <p>Hello <strong>${userName}</strong>,</p>
                <p>Your password has been successfully reset.</p>
                <p>You can now log in to your AI HRMS account using your new password.</p>
                <p>If you did not make this change, please contact your administrator immediately.</p>
                <p>Best regards,<br><strong>AI HRMS Team</strong></p>
              </div>
              <div class="footer">
                <p>This is an automated email. Please do not reply to this message.</p>
                <p>&copy; 2025 AI HRMS. All rights reserved.</p>
              </div>
            </div>
          </body>
          </html>
        `
      };

      const info = await this.transporter.sendMail(mailOptions);
      console.log('✅ Password reset confirmation email sent:', info.messageId);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      console.error('❌ Email send error:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send welcome email to hired candidate
   */
  async sendWelcomeEmail(email, candidateName, jobTitle, startDate, onboardingLink) {
    if (!this.isConfigured || !this.transporter) {
      console.error('❌ Email service not configured');
      console.log('📧 Welcome email would be sent to:', email);
      console.log('🔗 Onboarding link:', onboardingLink);
      return { 
        success: false, 
        error: 'Email service not configured. Check backend logs for email details.' 
      };
    }

    try {
      const mailOptions = {
        from: `"AI-HRMS" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: `🎉 Welcome to AI-HRMS - You're Hired!`,
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f4; }
              .email-wrapper { background-color: #f4f4f4; padding: 40px 20px; }
              .email-container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.05); }
              .logo-section { background-color: #ffffff; padding: 30px 40px 20px; text-align: center; }
              .logo { display: inline-flex; align-items: center; gap: 8px; font-size: 24px; font-weight: 600; color: #F22F46; text-decoration: none; }
              .logo-icon { width: 32px; height: 32px; background-color: #F22F46; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: white; font-weight: bold; }
              .content-section { padding: 40px 40px 30px; background-color: #ffffff; }
              .title { font-size: 20px; font-weight: 600; color: #121212; margin: 0 0 20px 0; }
              .text { font-size: 14px; line-height: 1.6; color: #3C3C3C; margin: 0 0 16px 0; }
              .celebration-icon { font-size: 64px; text-align: center; margin: 20px 0; }
              .highlight-box { background-color: #F0FDF4; border: 2px solid #10B981; border-radius: 8px; padding: 24px; margin: 24px 0; }
              .highlight-title { font-size: 16px; font-weight: 600; color: #065F46; margin: 0 0 12px 0; }
              .highlight-text { font-size: 14px; color: #047857; margin: 0; line-height: 1.6; }
              .button-container { text-align: center; margin: 30px 0; }
              .onboarding-button { display: inline-block; padding: 16px 48px; background-color: #F22F46; color: white; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 16px; }
              .onboarding-button:hover { background-color: #d91e36; }
              .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 24px 0; }
              .info-item { background-color: #F8F8F8; border-radius: 6px; padding: 16px; }
              .info-label { font-size: 12px; color: #737373; margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.5px; }
              .info-value { font-size: 15px; color: #121212; font-weight: 600; }
              .benefits-list { margin: 20px 0; padding-left: 0; list-style: none; }
              .benefits-list li { font-size: 14px; color: #3C3C3C; margin: 12px 0; padding-left: 28px; position: relative; }
              .benefits-list li:before { content: "✓"; position: absolute; left: 0; color: #10B981; font-weight: bold; font-size: 18px; }
              .important-notice { background-color: #FEF3C7; border-left: 3px solid: #F59E0B; padding: 16px; margin: 24px 0; border-radius: 4px; }
              .important-notice-title { font-size: 13px; font-weight: 600; color: #92400E; margin: 0 0 8px 0; }
              .important-notice-text { font-size: 13px; color: #78350F; margin: 0; line-height: 1.5; }
              .footer-section { background-color: #F8F8F8; padding: 30px 40px; text-align: center; border-top: 1px solid #E8E8E8; }
              .footer-text { font-size: 12px; color: #737373; margin: 4px 0; }
              .footer-company { font-size: 12px; color: #121212; font-weight: 500; margin: 8px 0; }
            </style>
          </head>
          <body>
            <div class="email-wrapper">
              <div class="email-container">
                <div class="logo-section">
                  <a href="#" class="logo">
                    <span class="logo-icon">🚀</span>
                    <span>AI-HRMS</span>
                  </a>
                </div>
                <div class="content-section">
                  <div class="celebration-icon">🎉</div>
                  <h1 class="title">Congratulations, ${candidateName}!</h1>
                  <p class="text">We are thrilled to officially welcome you to the AI-HRMS family! After careful consideration of your impressive skills, experience, and performance throughout the interview process, we are delighted to offer you the position of <strong>${jobTitle}</strong>.</p>
                  
                  <div class="highlight-box">
                    <p class="highlight-title">🎯 You're Officially Part of Our Team!</p>
                    <p class="highlight-text">Your journey with us begins now. We believe you will be a valuable addition to our team and look forward to the contributions you'll make.</p>
                  </div>

                  <div class="info-grid">
                    <div class="info-item">
                      <div class="info-label">Position</div>
                      <div class="info-value">${jobTitle}</div>
                    </div>
                    <div class="info-item">
                      <div class="info-label">Start Date</div>
                      <div class="info-value">${startDate}</div>
                    </div>
                  </div>

                  <p class="text" style="margin-top: 24px;"><strong>Next Steps: Complete Your Onboarding</strong></p>
                  <p class="text">To finalize your hiring process and activate your employee account, please complete the onboarding process by clicking the button below:</p>
                  
                  <div class="button-container">
                    <a href="${onboardingLink}" class="onboarding-button">Complete Onboarding</a>
                  </div>

                  <div class="important-notice">
                    <p class="important-notice-title">⏰ Important Information</p>
                    <p class="important-notice-text">This onboarding link will expire in 7 days. Please complete the process at your earliest convenience to ensure a smooth transition.</p>
                  </div>

                  <p class="text" style="margin-top: 24px;"><strong>What to Expect:</strong></p>
                  <ul class="benefits-list">
                    <li>Access to your employee dashboard and company resources</li>
                    <li>Complete onboarding documentation and training materials</li>
                    <li>Meet your team and get familiar with company culture</li>
                    <li>Set up your workspace and necessary tools</li>
                    <li>Review benefits, policies, and employee handbook</li>
                  </ul>

                  <p class="text">If you have any questions or need assistance during the onboarding process, please don't hesitate to reach out to our HR team at <a href="mailto:hr@ai-hrms.com" style="color: #F22F46; text-decoration: none;">hr@ai-hrms.com</a>.</p>

                  <p class="text" style="margin-top: 24px;">Once again, congratulations on your new role! We're excited to have you on board and can't wait to see the amazing things we'll accomplish together.</p>

                  <p class="text" style="margin-top: 30px;">
                    Welcome to the team!<br>
                    <strong>The AI-HRMS Team</strong>
                  </p>
                </div>
                <div class="footer-section">
                  <p class="footer-company">AI-HRMS, 101 Space Street, San Francisco, CA 94105</p>
                  <p class="footer-text">This is an automated message. Please do not reply.</p>
                  <p class="footer-text">© ${new Date().getFullYear()} AI-HRMS. All rights reserved.</p>
                </div>
              </div>
            </div>
          </body>
          </html>
        `
      };

      await this.transporter.sendMail(mailOptions);
      console.log(`✅ Welcome email sent to ${email}`);
      return { success: true };
    } catch (error) {
      console.error('❌ Error sending welcome email:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send interview invitation email
   */
  async sendInterviewInvitation(email, candidateName, emailSubject, emailBody) {
    if (!this.isConfigured || !this.transporter) {
      console.error('❌ Email service not configured');
      console.log('📧 Interview invitation would be sent to:', email);
      console.log('📄 Subject:', emailSubject);
      console.log('📄 Body:', emailBody);
      return { 
        success: false, 
        error: 'Email service not configured. Check backend logs for email details.' 
      };
    }

    try {
      const mailOptions = {
        from: `"AI-HRMS Recruitment" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: emailSubject,
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f4; }
              .email-wrapper { background-color: #f4f4f4; padding: 40px 20px; }
              .email-container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.05); }
              .logo-section { background-color: #ffffff; padding: 30px 40px 20px; text-align: center; }
              .logo { display: inline-flex; align-items: center; gap: 8px; font-size: 24px; font-weight: 600; color: #F22F46; text-decoration: none; }
              .logo-icon { width: 32px; height: 32px; background-color: #F22F46; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: white; font-weight: bold; }
              .content-section { padding: 40px 40px 30px; background-color: #ffffff; }
              .title { font-size: 20px; font-weight: 600; color: #121212; margin: 0 0 20px 0; }
              .text { font-size: 14px; line-height: 1.6; color: #3C3C3C; margin: 0 0 16px 0; }
              .interview-details { background-color: #F8F8F8; border: 1px solid #E8E8E8; border-radius: 6px; padding: 24px; margin: 24px 0; }
              .detail-row { display: flex; margin: 12px 0; }
              .detail-label { font-size: 13px; font-weight: 600; color: #737373; min-width: 120px; }
              .detail-value { font-size: 14px; color: #121212; font-weight: 500; }
              .button-container { text-align: center; margin: 30px 0; }
              .button { display: inline-block; padding: 14px 32px; background-color: #F22F46; color: #ffffff; text-decoration: none; border-radius: 6px; font-size: 14px; font-weight: 600; }
              .button:hover { background-color: #D91E36; }
              .info-box { background-color: #E8F4FD; border-left: 3px solid: #0091DA; padding: 16px; margin: 24px 0; border-radius: 4px; }
              .info-box-text { font-size: 13px; color: #3C3C3C; margin: 0; line-height: 1.5; }
              .footer-section { background-color: #F8F8F8; padding: 30px 40px; text-align: center; border-top: 1px solid #E8E8E8; }
              .footer-text { font-size: 12px; color: #737373; margin: 4px 0; }
              .footer-company { font-size: 12px; color: #121212; font-weight: 500; margin: 8px 0; }
            </style>
          </head>
          <body>
            <div class="email-wrapper">
              <div class="email-container">
                <div class="logo-section">
                  <a href="#" class="logo">
                    <span class="logo-icon">🚀</span>
                    <span>AI-HRMS</span>
                  </a>
                </div>
                <div class="content-section">
                  ${emailBody}
                </div>
                <div class="footer-section">
                  <p class="footer-company">AI-HRMS Recruitment Team</p>
                  <p class="footer-text">AI-HRMS, 101 Space Street, San Francisco, CA 94105</p>
                  <p class="footer-text">This is an automated message. Please do not reply.</p>
                </div>
              </div>
            </div>
          </body>
          </html>
        `
      };

      await this.transporter.sendMail(mailOptions);
      console.log(`✅ Interview invitation email sent to ${email}`);
      return { success: true };
    } catch (error) {
      console.error('❌ Error sending interview invitation:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * AI-powered email content generation using Gemini
   */
  async generateEmailContent(context) {
    if (!this.geminiApiKey || !this.model) {
      console.warn('⚠️ Gemini AI not available, using template');
      return this._generateTemplateEmail(context);
    }

    try {
      const prompt = this._buildEmailPrompt(context);
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const generatedContent = response.text();
      
      console.log('✅ AI-generated email content created');
      return {
        success: true,
        subject: this._extractSubject(generatedContent),
        body: this._extractBody(generatedContent)
      };
    } catch (error) {
      console.error('❌ Gemini AI generation failed:', error);
      return this._generateTemplateEmail(context);
    }
  }

  /**
   * Build prompt for Gemini based on email context
   */
  _buildEmailPrompt(context) {
    const { type, candidateName, jobTitle, companyName, interviewDate, interviewTime, position, additionalInfo } = context;

    switch (type) {
      case 'interview_invitation':
        return `Generate a professional interview invitation email with the following details:
- Candidate Name: ${candidateName}
- Position: ${jobTitle || position}
- Company: ${companyName || 'AI-HRMS'}
- Interview Date: ${interviewDate}
- Interview Time: ${interviewTime}
- Additional Info: ${additionalInfo || 'Online assessment via AI-HRMS platform'}

Requirements:
1. Professional and welcoming tone
2. Clear interview details
3. Instructions for preparation
4. Encouragement and positive closing
5. Format as HTML with proper structure

Return in this format:
SUBJECT: [subject line]
BODY: [HTML email body with proper formatting]`;

      case 'test_invitation':
        return `Generate a professional assessment test invitation email with the following details:
- Candidate Name: ${candidateName}
- Position: ${jobTitle || position}
- Company: ${companyName || 'AI-HRMS'}
- Test Type: ${additionalInfo || 'Technical Assessment'}

Requirements:
1. Clear and motivating tone
2. Test instructions and duration
3. Technical requirements (browser, internet, etc.)
4. Tips for success
5. Format as HTML with proper structure

Return in this format:
SUBJECT: [subject line]
BODY: [HTML email body]`;

      case 'rejection':
        return `Generate a professional and empathetic rejection email with the following details:
- Candidate Name: ${candidateName}
- Position: ${jobTitle || position}
- Company: ${companyName || 'AI-HRMS'}

Requirements:
1. Respectful and empathetic tone
2. Thank them for their time
3. Encourage future applications
4. Keep it brief but warm
5. Format as HTML with proper structure

Return in this format:
SUBJECT: [subject line]
BODY: [HTML email body]`;

      case 'offer_letter':
        return `Generate a professional job offer email with the following details:
- Candidate Name: ${candidateName}
- Position: ${jobTitle || position}
- Company: ${companyName || 'AI-HRMS'}
- Additional Details: ${additionalInfo || ''}

Requirements:
1. Congratulatory and professional tone
2. Clear next steps
3. Express excitement
4. Mention HR will follow up with formal offer
5. Format as HTML with proper structure

Return in this format:
SUBJECT: [subject line]
BODY: [HTML email body]`;

      default:
        return `Generate a professional email with the following details:
- Recipient: ${candidateName}
- Context: ${additionalInfo || 'General communication'}

Requirements:
1. Professional tone
2. Clear and concise
3. Format as HTML

Return in this format:
SUBJECT: [subject line]
BODY: [HTML email body]`;
    }
  }

  /**
   * Extract subject from AI-generated content
   */
  _extractSubject(content) {
    const subjectMatch = content.match(/SUBJECT:\s*(.+?)(?:\n|BODY:)/i);
    return subjectMatch ? subjectMatch[1].trim() : 'Important Update from AI-HRMS';
  }

  /**
   * Extract body from AI-generated content
   */
  _extractBody(content) {
    const bodyMatch = content.match(/BODY:\s*([\s\S]+)/i);
    if (bodyMatch) {
      let body = bodyMatch[1].trim();
      // Remove markdown code blocks if present
      body = body.replace(/```html\n?/g, '').replace(/```\n?/g, '');
      return body;
    }
    return content;
  }

  /**
   * Fallback template-based email generation
   */
  _generateTemplateEmail(context) {
    const { type, candidateName, jobTitle, interviewDate, interviewTime } = context;

    switch (type) {
      case 'interview_invitation':
        return {
          success: true,
          subject: `Interview Invitation - ${jobTitle}`,
          body: `
            <h1 class="title">You're Invited to Interview!</h1>
            <p class="text">Dear ${candidateName},</p>
            <p class="text">We're excited to invite you for an interview for the <strong>${jobTitle}</strong> position.</p>
            <div class="interview-details">
              <div class="detail-row">
                <span class="detail-label">Date:</span>
                <span class="detail-value">${interviewDate}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Time:</span>
                <span class="detail-value">${interviewTime}</span>
              </div>
            </div>
            <p class="text">We look forward to learning more about you!</p>
          `
        };

      default:
        return {
          success: true,
          subject: 'Update from AI-HRMS',
          body: `<p class="text">Dear ${candidateName},</p><p class="text">Thank you for your interest.</p>`
        };
    }
  }

  /**
   * Send AI-generated interview invitation
   */
  async sendAIGeneratedInvitation(email, context) {
    const aiContent = await this.generateEmailContent({
      type: 'interview_invitation',
      ...context
    });

    if (!aiContent.success) {
      return { success: false, error: 'Failed to generate email content' };
    }

    return await this.sendInterviewInvitation(
      email,
      context.candidateName,
      aiContent.subject,
      aiContent.body
    );
  }

  /**
   * Verify email configuration
   */
  async verifyConnection() {
    try {
      await this.transporter.verify();
      console.log('✅ Email service is ready');
      return true;
    } catch (error) {
      console.error('❌ Email service error:', error);
      return false;
    }
  }
}

module.exports = new EmailService();
