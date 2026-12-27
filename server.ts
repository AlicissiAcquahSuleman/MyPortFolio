import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { asc, desc, eq, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  profile as profileTable,
  website_settings,
  education as educationTable,
  work_experience,
  skill_categories,
  skills as skillsTable,
  services as servicesTable,
  project_categories,
  projects as projectsTable,
  cv_documents,
  employer_requests,
  contact_messages,
  social_media,
  activity_logs,
  analytics_events,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import { getOrCreateUser } from './src/db/users.ts';
import { requireAdminAuth, type AuthRequest } from './src/middleware/auth.ts';
import { handleAssistantChat } from './server/aiAssistant.ts';

const app = express();

function getPort(): number {
  const pArg = process.argv.findIndex((arg) => arg === '--port' || arg === '-p');
  if (pArg !== -1 && process.argv[pArg + 1]) {
    const parsed = parseInt(process.argv[pArg + 1], 10);
    if (!isNaN(parsed)) return parsed;
  }
  if (process.env.PORT && process.env.PORT !== '8080') {
    const parsed = parseInt(process.env.PORT, 10);
    if (!isNaN(parsed)) return parsed;
  }
  return 3000;
}

function getHost(): string {
  const hArg = process.argv.findIndex((arg) => arg === '--host' || arg === '-h');
  if (hArg !== -1 && process.argv[hArg + 1]) {
    return process.argv[hArg + 1];
  }
  return '0.0.0.0';
}

const PORT = getPort();
const HOST = getHost();
const isProduction = process.env.NODE_ENV === 'production';

// Keep /uploads static serving for any legacy paths if present locally
const uploadsDir = path.resolve(process.cwd(), 'data/uploads');
if (fs.existsSync(uploadsDir)) {
  app.use('/uploads', express.static(uploadsDir));
}

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

async function logActivity(actionType: string, description: string): Promise<void> {
  try {
    await db.insert(activity_logs).values({
      action_type: actionType.slice(0, 80),
      description: description.slice(0, 500),
    });
  } catch (err) {
    console.warn('Activity log write skipped:', err);
  }
}

function normalizeImageDataUrl(imageBase64: string): string {
  const trimmed = imageBase64.trim();
  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  throw new Error('Invalid image payload. Expected a valid image data URL.');
}

function sanitizeUrl(raw: string): string {
  let clean = String(raw).trim();
  if (
    !clean.startsWith('http://') &&
    !clean.startsWith('https://') &&
    !clean.startsWith('mailto:') &&
    !clean.startsWith('tel:') &&
    !clean.startsWith('#')
  ) {
    clean = `https://${clean}`;
  }
  return clean;
}

// ----------------------------------------------------
// Public API Endpoints
// ----------------------------------------------------

app.get('/api/portfolio', async (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  try {
    await ensureSeeded();

    const [
      profileRows,
      settingsRows,
      educationRows,
      experienceRows,
      categoriesRows,
      skillsRows,
      servicesRows,
      projectCategoriesRows,
      projectsRows,
      cvRows,
      socialsRows,
    ] = await Promise.all([
      db.select().from(profileTable).where(eq(profileTable.id, 1)).limit(1),
      db.select().from(website_settings).where(eq(website_settings.id, 1)).limit(1),
      db.select().from(educationTable).orderBy(asc(educationTable.order_index), desc(educationTable.start_year)),
      db.select().from(work_experience).orderBy(asc(work_experience.order_index), desc(work_experience.start_date)),
      db.select().from(skill_categories).orderBy(asc(skill_categories.order_index)),
      db.select().from(skillsTable).orderBy(asc(skillsTable.order_index), desc(skillsTable.proficiency_percent)),
      db.select().from(servicesTable).orderBy(asc(servicesTable.order_index)),
      db.select().from(project_categories).orderBy(asc(project_categories.id)),
      db
        .select()
        .from(projectsTable)
        .where(eq(projectsTable.is_draft, 0))
        .orderBy(asc(projectsTable.order_index), desc(projectsTable.is_featured)),
      db.select().from(cv_documents).orderBy(desc(cv_documents.is_active), asc(cv_documents.id)),
      db
        .select()
        .from(social_media)
        .where(eq(social_media.is_active, 1))
        .orderBy(asc(social_media.order_index)),
    ]);

    const profile = profileRows[0] || null;
    const rawSettings = settingsRows[0];
    const settings = rawSettings
      ? {
          id: rawSettings.id,
          site_title: rawSettings.site_title,
          meta_description: rawSettings.meta_description,
          whatsapp_number: rawSettings.whatsapp_number,
          hero_headline: rawSettings.hero_headline,
          hero_subheadline: rawSettings.hero_subheadline,
          visitor_count: rawSettings.visitor_count,
          ai_assistant_enabled: rawSettings.ai_assistant_enabled,
          ai_assistant_name: rawSettings.ai_assistant_name,
          ai_welcome_message: rawSettings.ai_welcome_message,
        }
      : null;

    const skillCategories = categoriesRows.map((cat) => ({
      ...cat,
      skills: skillsRows.filter((s) => s.category_id === cat.id),
    }));

    const activeCV = cvRows.find((cv) => cv.is_active === 1) || cvRows[0] || null;

    res.json({
      profile,
      settings,
      education: educationRows,
      experience: experienceRows,
      skillCategories,
      allSkills: skillsRows,
      services: servicesRows,
      projectCategories: projectCategoriesRows,
      projects: projectsRows,
      activeCV,
      cvVersions: cvRows,
      socials: socialsRows,
    });
  } catch (error) {
    console.error('Error fetching portfolio data:', error);
    res.status(500).json({ error: 'Failed to load portfolio data. Please try again later.' });
  }
});

// Increment visitor count
app.post('/api/visitor', async (_req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const updated = await db
      .update(website_settings)
      .set({ visitor_count: sql`${website_settings.visitor_count} + 1` })
      .where(eq(website_settings.id, 1))
      .returning({ visitor_count: website_settings.visitor_count });
    res.json({ visitor_count: updated[0]?.visitor_count || 0 });
  } catch (error) {
    console.error('Visitor increment error:', error);
    res.status(500).json({ error: 'Failed to update visitor count.' });
  }
});

// AI-Powered Virtual Portfolio Assistant Chat Endpoint
app.post('/api/assistant/chat', async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const { message, history } = req.body;
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message text is required.' });
    }

    const settingsRows = await db.select().from(website_settings).where(eq(website_settings.id, 1)).limit(1);
    const settings = settingsRows[0];
    if (settings && Number(settings.ai_assistant_enabled) === 0) {
      return res.json({
        reply:
          'The AI Portfolio Assistant is currently paused by the administrator. Please connect with Cisse directly through the Contact Me form or WhatsApp.',
        actions: [
          { label: 'Contact Me Form', action: 'open_contact' },
          { label: 'Chat on WhatsApp', action: 'open_whatsapp' },
        ],
      });
    }

    const result = await handleAssistantChat(message.trim(), Array.isArray(history) ? history : []);

    try {
      await db.insert(analytics_events).values({
        event_type: 'chat_interaction',
        target_name: message.slice(0, 80),
      });
    } catch {
      // non-blocking
    }

    res.json(result);
  } catch (error) {
    console.error('AI Assistant Error:', error);
    res.status(500).json({ error: 'Failed to process AI conversation.' });
  }
});

// Event Analytics Tracking Endpoint
app.post('/api/analytics/track', async (req: Request, res: Response) => {
  try {
    const { eventType, targetId, targetName, path: eventPath } = req.body;
    if (!eventType || typeof eventType !== 'string') {
      return res.status(400).json({ error: 'eventType is required.' });
    }

    const numericTargetId = targetId !== undefined && targetId !== null ? Number(targetId) : null;

    await db.insert(analytics_events).values({
      event_type: eventType.slice(0, 60),
      target_id: Number.isFinite(numericTargetId) ? numericTargetId : null,
      target_name: targetName ? String(targetName).slice(0, 200) : null,
      path: eventPath ? String(eventPath).slice(0, 240) : null,
    });

    if (numericTargetId && Number.isFinite(numericTargetId)) {
      if (eventType === 'project_view') {
        await db
          .update(projectsTable)
          .set({ view_count: sql`${projectsTable.view_count} + 1` })
          .where(eq(projectsTable.id, numericTargetId));
      } else if (eventType === 'github_click') {
        await db
          .update(projectsTable)
          .set({ github_click_count: sql`${projectsTable.github_click_count} + 1` })
          .where(eq(projectsTable.id, numericTargetId));
      } else if (eventType === 'live_demo_click') {
        await db
          .update(projectsTable)
          .set({ live_demo_click_count: sql`${projectsTable.live_demo_click_count} + 1` })
          .where(eq(projectsTable.id, numericTargetId));
      } else if (eventType === 'cv_download') {
        await db
          .update(cv_documents)
          .set({ download_count: sql`${cv_documents.download_count} + 1` })
          .where(eq(cv_documents.id, numericTargetId));
      }
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Analytics track error:', error);
    res.status(500).json({ error: 'Failed to track event.' });
  }
});

// Submit contact message
app.post('/api/contact', async (req: Request, res: Response) => {
  try {
    const { name, email, subject, message } = req.body;
    if (!name || !email || !subject || !message) {
      return res.status(400).json({ error: 'All fields (Name, Email, Subject, Message) are required.' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(String(email).trim())) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    const inserted = await db
      .insert(contact_messages)
      .values({
        name: String(name).trim().slice(0, 140),
        email: String(email).trim().slice(0, 160),
        subject: String(subject).trim().slice(0, 240),
        message: String(message).trim().slice(0, 4000),
        is_read: 0,
      })
      .returning({ id: contact_messages.id });

    await logActivity(
      'Contact',
      `New message received from ${String(name).trim()} (${String(email).trim()}): "${String(subject).trim()}".`
    );

    res.json({
      success: true,
      message: 'Thank you for reaching out! Your message has been received, and I will get back to you shortly.',
      id: inserted[0]?.id,
    });
  } catch (error) {
    console.error('Contact submission error:', error);
    res.status(500).json({ error: 'Failed to send message. Please try again.' });
  }
});

// Employer Verification & Request CV access
app.post('/api/employer-request', async (req: Request, res: Response) => {
  try {
    const { fullName, companyName, email, phone, position, purpose, message, cv_version_id } = req.body;
    if (!fullName || !companyName || !email || !phone || !position || !purpose) {
      return res.status(400).json({
        error: 'Please complete all required fields: Full Name, Company, Email, Phone, Position, and Purpose.',
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(String(email).trim())) {
      return res.status(400).json({ error: 'Please provide a valid business/official email address.' });
    }

    const token = `emp_token_${crypto.randomUUID()}`;
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

    const inserted = await db
      .insert(employer_requests)
      .values({
        full_name: String(fullName).trim().slice(0, 140),
        company_name: String(companyName).trim().slice(0, 160),
        email: String(email).trim().slice(0, 160),
        phone: String(phone).trim().slice(0, 60),
        position: String(position).trim().slice(0, 140),
        purpose: String(purpose).trim().slice(0, 200),
        message: message ? String(message).trim().slice(0, 2000) : null,
        download_token: token,
        token_expires_at: expiresAt,
        is_downloaded: 0,
        status: 'Approved',
        review_status: 'Pending',
        cv_version_id: cv_version_id ? Number(cv_version_id) : 1,
      })
      .returning({ id: employer_requests.id });

    await logActivity(
      'Employer Verified',
      `Employer verification approved for ${String(fullName).trim()} (${String(position).trim()} at ${String(companyName).trim()}).`
    );

    const activeCVRows = await db.select().from(cv_documents).where(eq(cv_documents.is_active, 1)).limit(1);

    res.json({
      success: true,
      download_token: token,
      expires_at: expiresAt.toISOString(),
      requestId: inserted[0]?.id,
      activeCV: activeCVRows[0] || null,
      message: 'Employer verification successful! You have been granted immediate access to download the official CV.',
    });
  } catch (error) {
    console.error('Employer request error:', error);
    res.status(500).json({ error: 'Failed to process employer verification. Please check your details.' });
  }
});

// Protected CV Download verification endpoint
app.get('/api/cv/download', async (req: Request, res: Response) => {
  try {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    if (!token) {
      return res.status(403).json({
        error: 'Access Denied: You must complete the employer verification process before downloading the CV.',
      });
    }

    const reqRows = await db
      .select()
      .from(employer_requests)
      .where(eq(employer_requests.download_token, token))
      .limit(1);

    const employerReq = reqRows[0];
    if (!employerReq) {
      return res.status(403).json({
        error: 'Access Denied: Invalid or expired employer verification token.',
      });
    }

    await db
      .update(employer_requests)
      .set({ is_downloaded: 1, downloaded_at: new Date() })
      .where(eq(employer_requests.id, employerReq.id));

    await logActivity(
      'CV Downloaded',
      `CV downloaded by employer: ${employerReq.full_name} (${employerReq.company_name}).`
    );

    const [activeCVRows, profileRows] = await Promise.all([
      db.select().from(cv_documents).where(eq(cv_documents.is_active, 1)).limit(1),
      db.select().from(profileTable).where(eq(profileTable.id, 1)).limit(1),
    ]);

    res.json({
      success: true,
      status: 'authorized',
      activeCV: activeCVRows[0] || {
        version_title: 'Software Engineer CV',
        file_name: 'Cisse_Acquah_Senior_Software_Engineer_CV.pdf',
        file_size: '248 KB',
      },
      profile: profileRows[0] || null,
    });
  } catch (error) {
    console.error('CV download error:', error);
    res.status(500).json({ error: 'Failed to authorize download.' });
  }
});

// ----------------------------------------------------
// Admin Auth Verification Endpoint (Google Sign-In)
// ----------------------------------------------------

app.get('/api/admin/me', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email || '';
    const userRecord = await getOrCreateUser(uid, email);
    res.json({
      authenticated: true,
      user: { id: userRecord.id, uid: userRecord.uid, email: userRecord.email },
    });
  } catch (error) {
    console.error('Admin user sync error:', error);
    res.status(500).json({ error: 'Failed to verify admin account.' });
  }
});

// ----------------------------------------------------
// Admin Stats & Analytics Endpoints (Secured)
// ----------------------------------------------------

app.get('/api/admin/stats', requireAdminAuth, async (_req: AuthRequest, res: Response) => {
  try {
    await ensureSeeded();

    const [
      allProjects,
      allRequests,
      allMessages,
      settingsRows,
      logsRows,
      eventsRows,
    ] = await Promise.all([
      db.select().from(projectsTable),
      db.select().from(employer_requests),
      db.select().from(contact_messages),
      db.select().from(website_settings).where(eq(website_settings.id, 1)).limit(1),
      db.select().from(activity_logs).orderBy(desc(activity_logs.created_at)).limit(20),
      db.select().from(analytics_events).orderBy(desc(analytics_events.created_at)).limit(300),
    ]);

    const employerStatusCounts: Record<string, number> = {
      Pending: 0,
      Reviewed: 0,
      Contacted: 0,
      Resolved: 0,
    };
    for (const r of allRequests) {
      const key = r.review_status || 'Pending';
      employerStatusCounts[key] = (employerStatusCounts[key] || 0) + 1;
    }

    const dailyMap = new Map<string, { views: number; employers: number }>();
    for (const ev of eventsRows) {
      if (ev.event_type === 'page_view' || ev.event_type === 'project_view') {
        const day = ev.created_at ? new Date(ev.created_at).toISOString().slice(0, 10) : '';
        if (day) {
          const cur = dailyMap.get(day) || { views: 0, employers: 0 };
          cur.views += 1;
          dailyMap.set(day, cur);
        }
      }
    }
    for (const reqItem of allRequests) {
      const day = reqItem.created_at ? new Date(reqItem.created_at).toISOString().slice(0, 10) : '';
      if (day) {
        const cur = dailyMap.get(day) || { views: 0, employers: 0 };
        cur.employers += 1;
        dailyMap.set(day, cur);
      }
    }

    const dailyTraffic = Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-7)
      .map(([date, vals]) => ({ date, ...vals }));

    const mostPopularProjects = [...allProjects]
      .sort((a, b) => (b.view_count || 0) - (a.view_count || 0))
      .slice(0, 5)
      .map((p) => ({
        id: p.id,
        title: p.title,
        views: p.view_count || 0,
        clicks: (p.github_click_count || 0) + (p.live_demo_click_count || 0),
      }));

    res.json({
      totalProjects: allProjects.length,
      completedProjects: allProjects.filter((p) => p.status === 'Completed').length,
      ongoingProjects: allProjects.filter((p) => p.status === 'Ongoing').length,
      totalEmployerRequests: allRequests.length,
      totalCVDownloads: allRequests.filter((r) => r.is_downloaded === 1).length,
      unreadMessages: allMessages.filter((m) => m.is_read === 0).length,
      totalMessages: allMessages.length,
      visitorCount: settingsRows[0]?.visitor_count || 0,
      activityLogs: logsRows.map((l) => ({
        ...l,
        created_at: l.created_at ? new Date(l.created_at).toISOString() : new Date().toISOString(),
      })),
      totalProjectViews: allProjects.reduce((sum, p) => sum + (p.view_count || 0), 0),
      totalGithubClicks: allProjects.reduce((sum, p) => sum + (p.github_click_count || 0), 0),
      totalLiveDemoClicks: allProjects.reduce((sum, p) => sum + (p.live_demo_click_count || 0), 0),
      mostPopularProjects,
      employerStatusCounts,
      dailyTraffic,
    });
  } catch (error) {
    console.error('Error in /api/admin/stats:', error);
    res.status(500).json({ error: 'Failed to fetch admin stats.' });
  }
});

app.get('/api/admin/analytics', requireAdminAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const [eventsRows, projectsRows, cvRows] = await Promise.all([
      db.select().from(analytics_events).orderBy(desc(analytics_events.created_at)).limit(500),
      db.select().from(projectsTable).orderBy(desc(projectsTable.view_count)),
      db.select().from(cv_documents).orderBy(desc(cv_documents.download_count)),
    ]);

    res.json({
      summary: {
        totalEvents: eventsRows.length,
        pageViews: eventsRows.filter((e) => e.event_type === 'page_view').length,
        projectViews: eventsRows.filter((e) => e.event_type === 'project_view').length,
        chatInteractions: eventsRows.filter((e) => e.event_type === 'chat_interaction').length,
        cvDownloads: eventsRows.filter((e) => e.event_type === 'cv_download').length,
      },
      projectsPerformance: projectsRows,
      cvDownloadsByTrack: cvRows,
      recentEvents: eventsRows.slice(0, 50).map((e) => ({
        ...e,
        created_at: e.created_at ? new Date(e.created_at).toISOString() : new Date().toISOString(),
      })),
    });
  } catch (error) {
    console.error('Error in /api/admin/analytics:', error);
    res.status(500).json({ error: 'Failed to load analytics.' });
  }
});

app.get('/api/admin/analytics/export', requireAdminAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const [records, cvDocs] = await Promise.all([
      db.select().from(employer_requests).orderBy(desc(employer_requests.created_at)),
      db.select().from(cv_documents),
    ]);

    const cvMap = new Map(cvDocs.map((c) => [c.id, c.version_title]));
    const escapeCsv = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    const headers = [
      'Request ID',
      'Date Created',
      'Contact Name',
      'Organization / Company',
      'Email Address',
      'Phone Number',
      'Role / Position',
      'Inquiry Purpose',
      'CV Track Requested',
      'Review Status',
      'CV Downloaded',
      'Downloaded At',
      'Admin Notes',
    ];

    const rows = records.map((r) =>
      [
        r.id,
        r.created_at ? new Date(r.created_at).toISOString() : '',
        escapeCsv(r.full_name),
        escapeCsv(r.company_name),
        escapeCsv(r.email),
        escapeCsv(r.phone),
        escapeCsv(r.position),
        escapeCsv(r.purpose),
        escapeCsv(cvMap.get(r.cv_version_id || 1) || 'General Software Engineer'),
        escapeCsv(r.review_status || 'Pending'),
        r.is_downloaded ? 'Yes' : 'No',
        escapeCsv(r.downloaded_at ? new Date(r.downloaded_at).toISOString() : 'N/A'),
        escapeCsv(r.admin_notes || ''),
      ].join(',')
    );

    const csvContent = [headers.join(','), ...rows].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="employer_inquiries_${new Date().toISOString().slice(0, 10)}.csv"`
    );
    res.status(200).send(csvContent);
  } catch (error) {
    console.error('CSV Export Error:', error);
    res.status(500).json({ error: 'Failed to export CSV report.' });
  }
});

// ----------------------------------------------------
// Image Uploads (Persisted directly in PostgreSQL)
// ----------------------------------------------------

app.post('/api/admin/upload-profile-image', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { imageBase64 } = req.body;
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ error: 'No image data provided for upload.' });
    }

    const imageUrl = normalizeImageDataUrl(imageBase64);
    await db
      .update(profileTable)
      .set({ profile_image: imageUrl, updated_at: new Date() })
      .where(eq(profileTable.id, 1));

    await logActivity('Profile Photo Upload', 'Profile picture updated and persisted in PostgreSQL.');

    res.json({
      success: true,
      imageUrl,
      message: 'Profile picture saved permanently to PostgreSQL!',
    });
  } catch (error: any) {
    console.error('Profile image upload failed:', error);
    res.status(500).json({ error: error?.message || 'Failed to save uploaded picture.' });
  }
});

app.post('/api/admin/upload-project-image', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { imageBase64 } = req.body;
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ error: 'No image data provided for upload.' });
    }

    const imageUrl = normalizeImageDataUrl(imageBase64);
    await logActivity('Project Image Upload', 'Project picture prepared for persistent PostgreSQL storage.');

    res.json({
      success: true,
      imageUrl,
      message: 'Project image processed and ready to save!',
    });
  } catch (error: any) {
    console.error('Project image upload failed:', error);
    res.status(500).json({ error: error?.message || 'Failed to process uploaded project picture.' });
  }
});

// ----------------------------------------------------
// Admin Profile CRUD
// ----------------------------------------------------

app.put('/api/admin/profile', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const {
      full_name,
      professional_title,
      personal_intro,
      bio,
      profile_image,
      email,
      phone,
      location,
      career_interests,
      technical_specialisations,
      whatsapp_number,
    } = req.body;

    const updated = await db
      .update(profileTable)
      .set({
        full_name,
        professional_title,
        personal_intro,
        bio,
        profile_image,
        email,
        phone,
        location,
        career_interests: career_interests || '',
        technical_specialisations: technical_specialisations || '',
        whatsapp_number,
        updated_at: new Date(),
      })
      .where(eq(profileTable.id, 1))
      .returning();

    if (whatsapp_number) {
      await db
        .update(website_settings)
        .set({ whatsapp_number })
        .where(eq(website_settings.id, 1));
    }

    await logActivity('Profile Update', 'Personal profile information updated in PostgreSQL.');
    res.json({ success: true, profile: updated[0] });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// ----------------------------------------------------
// Admin Education CRUD
// ----------------------------------------------------

app.post('/api/admin/education', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { degree, institution, field_of_study, start_year, end_year, grade_or_honors, description, order_index } = req.body;
    const inserted = await db
      .insert(educationTable)
      .values({
        degree,
        institution,
        field_of_study,
        start_year,
        end_year,
        grade_or_honors: grade_or_honors || null,
        description: description || null,
        order_index: Number(order_index) || 0,
      })
      .returning({ id: educationTable.id });
    res.json({ success: true, id: inserted[0]?.id });
  } catch (error) {
    console.error('Education create error:', error);
    res.status(500).json({ error: 'Failed to create education record.' });
  }
});

app.put('/api/admin/education/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { degree, institution, field_of_study, start_year, end_year, grade_or_honors, description, order_index } = req.body;
    await db
      .update(educationTable)
      .set({
        degree,
        institution,
        field_of_study,
        start_year,
        end_year,
        grade_or_honors: grade_or_honors || null,
        description: description || null,
        order_index: Number(order_index) || 0,
      })
      .where(eq(educationTable.id, id));
    res.json({ success: true });
  } catch (error) {
    console.error('Education update error:', error);
    res.status(500).json({ error: 'Failed to update education record.' });
  }
});

app.delete('/api/admin/education/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(educationTable).where(eq(educationTable.id, Number(req.params.id)));
    res.json({ success: true });
  } catch (error) {
    console.error('Education delete error:', error);
    res.status(500).json({ error: 'Failed to delete education record.' });
  }
});

// ----------------------------------------------------
// Admin Experience CRUD
// ----------------------------------------------------

app.post('/api/admin/experience', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const {
      job_title,
      company,
      location,
      start_date,
      end_date,
      is_current,
      description,
      accomplishments,
      order_index,
    } = req.body ?? {};

    const cleanTitle = String(job_title ?? '').trim();
    const cleanCompany = String(company ?? '').trim();
    const cleanLocation = String(location ?? '').trim();
    const cleanStartDate = String(start_date ?? '').trim();
    const isCurrentNum = is_current === true || Number(is_current) === 1 ? 1 : 0;
    const cleanEndDate = isCurrentNum ? 'Present' : String(end_date ?? '').trim() || 'Present';
    const cleanDescription = String(description ?? '').trim();
    const cleanAccomplishments = String(accomplishments ?? '').trim() || null;
    const parsedOrder = Number(order_index);
    const cleanOrderIndex = Number.isFinite(parsedOrder) ? Math.max(0, Math.trunc(parsedOrder)) : 0;

    if (!cleanTitle || !cleanCompany || !cleanStartDate || !cleanDescription) {
      return res.status(400).json({
        error: 'Job title, company, start date, and role description are required.',
      });
    }

    const [inserted] = await db
      .insert(work_experience)
      .values({
        job_title: cleanTitle,
        company: cleanCompany,
        location: cleanLocation,
        start_date: cleanStartDate,
        end_date: cleanEndDate,
        is_current: isCurrentNum,
        description: cleanDescription,
        accomplishments: cleanAccomplishments,
        order_index: cleanOrderIndex,
      })
      .returning();

    await logActivity('Experience Added', `Added work experience "${cleanTitle}" at ${cleanCompany}.`);
    res.json({ success: true, id: inserted?.id, experience: inserted });
  } catch (error) {
    console.error('Experience create error:', error);
    res.status(500).json({ error: 'Failed to create experience record.' });
  }
});

app.put('/api/admin/experience/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid work experience ID.' });
    }

    const {
      job_title,
      company,
      location,
      start_date,
      end_date,
      is_current,
      description,
      accomplishments,
      order_index,
    } = req.body ?? {};

    const cleanTitle = String(job_title ?? '').trim();
    const cleanCompany = String(company ?? '').trim();
    const cleanLocation = String(location ?? '').trim();
    const cleanStartDate = String(start_date ?? '').trim();
    const isCurrentNum = is_current === true || Number(is_current) === 1 ? 1 : 0;
    const cleanEndDate = isCurrentNum ? 'Present' : String(end_date ?? '').trim() || 'Present';
    const cleanDescription = String(description ?? '').trim();
    const cleanAccomplishments = String(accomplishments ?? '').trim() || null;
    const parsedOrder = Number(order_index);
    const cleanOrderIndex = Number.isFinite(parsedOrder) ? Math.max(0, Math.trunc(parsedOrder)) : 0;

    if (!cleanTitle || !cleanCompany || !cleanStartDate || !cleanDescription) {
      return res.status(400).json({
        error: 'Job title, company, start date, and role description are required.',
      });
    }

    const [updated] = await db
      .update(work_experience)
      .set({
        job_title: cleanTitle,
        company: cleanCompany,
        location: cleanLocation,
        start_date: cleanStartDate,
        end_date: cleanEndDate,
        is_current: isCurrentNum,
        description: cleanDescription,
        accomplishments: cleanAccomplishments,
        order_index: cleanOrderIndex,
      })
      .where(eq(work_experience.id, id))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: 'Work experience record not found.' });
    }

    await logActivity('Experience Updated', `Updated work experience "${cleanTitle}" at ${cleanCompany}.`);
    res.json({ success: true, experience: updated });
  } catch (error) {
    console.error('Experience update error:', error);
    res.status(500).json({ error: 'Failed to update experience record.' });
  }
});

app.delete('/api/admin/experience/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid work experience ID.' });
    }

    const [deleted] = await db
      .delete(work_experience)
      .where(eq(work_experience.id, id))
      .returning({ id: work_experience.id, job_title: work_experience.job_title });

    if (!deleted) {
      return res.status(404).json({ error: 'Work experience record not found.' });
    }

    await logActivity('Experience Deleted', `Removed work experience "${deleted.job_title}".`);
    res.json({ success: true });
  } catch (error) {
    console.error('Experience delete error:', error);
    res.status(500).json({ error: 'Failed to delete experience record.' });
  }
});

// ----------------------------------------------------
// Admin Skills & Skill Categories CRUD
// ----------------------------------------------------

app.post('/api/admin/skills', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { category_id, name, proficiency_percent, icon_class, badge_color, order_index } = req.body;
    const inserted = await db
      .insert(skillsTable)
      .values({
        category_id: Number(category_id),
        name,
        proficiency_percent: Number(proficiency_percent),
        icon_class: icon_class || 'bi bi-check-circle',
        badge_color: badge_color || '#3b82f6',
        order_index: Number(order_index) || 0,
      })
      .returning({ id: skillsTable.id });
    res.json({ success: true, id: inserted[0]?.id });
  } catch (error) {
    console.error('Skill create error:', error);
    res.status(500).json({ error: 'Failed to create skill.' });
  }
});

app.put('/api/admin/skills/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { category_id, name, proficiency_percent, icon_class, badge_color, order_index } = req.body;
    await db
      .update(skillsTable)
      .set({
        category_id: Number(category_id),
        name,
        proficiency_percent: Number(proficiency_percent),
        icon_class: icon_class || 'bi bi-check-circle',
        badge_color: badge_color || '#3b82f6',
        order_index: Number(order_index) || 0,
      })
      .where(eq(skillsTable.id, Number(req.params.id)));
    res.json({ success: true });
  } catch (error) {
    console.error('Skill update error:', error);
    res.status(500).json({ error: 'Failed to update skill.' });
  }
});

app.delete('/api/admin/skills/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(skillsTable).where(eq(skillsTable.id, Number(req.params.id)));
    res.json({ success: true });
  } catch (error) {
    console.error('Skill delete error:', error);
    res.status(500).json({ error: 'Failed to delete skill.' });
  }
});

app.post('/api/admin/skill-categories', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { name, slug, order_index } = req.body;
    const cleanSlug = (slug || name || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const inserted = await db
      .insert(skill_categories)
      .values({
        name,
        slug: cleanSlug || `cat-${Date.now()}`,
        order_index: Number(order_index) || 0,
      })
      .returning({ id: skill_categories.id });
    res.json({ success: true, id: inserted[0]?.id });
  } catch (error) {
    console.error('Skill category create error:', error);
    res.status(500).json({ error: 'Failed to create skill category.' });
  }
});

// ----------------------------------------------------
// Admin Services CRUD
// ----------------------------------------------------

app.post('/api/admin/services', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { title, icon_class, short_description, full_description, key_deliverables, order_index } = req.body;
    const inserted = await db
      .insert(servicesTable)
      .values({
        title,
        icon_class: icon_class || 'bi bi-gear-fill',
        short_description,
        full_description: full_description || short_description,
        key_deliverables: key_deliverables || null,
        order_index: Number(order_index) || 0,
      })
      .returning({ id: servicesTable.id });
    res.json({ success: true, id: inserted[0]?.id });
  } catch (error) {
    console.error('Service create error:', error);
    res.status(500).json({ error: 'Failed to create service.' });
  }
});

app.put('/api/admin/services/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { title, icon_class, short_description, full_description, key_deliverables, order_index } = req.body;
    await db
      .update(servicesTable)
      .set({
        title,
        icon_class: icon_class || 'bi bi-gear-fill',
        short_description,
        full_description: full_description || short_description,
        key_deliverables: key_deliverables || null,
        order_index: Number(order_index) || 0,
      })
      .where(eq(servicesTable.id, Number(req.params.id)));
    res.json({ success: true });
  } catch (error) {
    console.error('Service update error:', error);
    res.status(500).json({ error: 'Failed to update service.' });
  }
});

app.delete('/api/admin/services/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(servicesTable).where(eq(servicesTable.id, Number(req.params.id)));
    res.json({ success: true });
  } catch (error) {
    console.error('Service delete error:', error);
    res.status(500).json({ error: 'Failed to delete service.' });
  }
});

// ----------------------------------------------------
// Admin Projects CRUD (including drafts)
// ----------------------------------------------------

app.get('/api/admin/projects', requireAdminAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(projectsTable)
      .orderBy(asc(projectsTable.order_index), desc(projectsTable.is_featured));
    res.json(rows);
  } catch (error) {
    console.error('Admin projects fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch projects.' });
  }
});

app.post('/api/admin/projects', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const {
      title,
      category_id,
      description,
      technologies,
      thumbnail_url,
      status,
      commencement_date,
      completion_date,
      github_url,
      live_url,
      key_features,
      is_featured,
      order_index,
    } = req.body;

    const inserted = await db
      .insert(projectsTable)
      .values({
        title,
        category_id: category_id ? Number(category_id) : 1,
        description,
        technologies,
        thumbnail_url:
          thumbnail_url ||
          'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=800&q=80',
        status: status || 'Completed',
        commencement_date: commencement_date || new Date().toISOString().slice(0, 10),
        completion_date: completion_date || null,
        github_url: github_url || null,
        live_url: live_url || null,
        key_features: key_features || '',
        is_featured: is_featured ? 1 : 0,
        order_index: Number(order_index) || 0,
        is_draft: 0,
      })
      .returning({ id: projectsTable.id });

    await logActivity('Project Added', `New project "${title}" saved to PostgreSQL.`);
    res.json({ success: true, id: inserted[0]?.id });
  } catch (error) {
    console.error('Project insert error:', error);
    res.status(500).json({ error: 'Failed to create project.' });
  }
});

app.put('/api/admin/projects/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const {
      title,
      category_id,
      description,
      technologies,
      thumbnail_url,
      status,
      commencement_date,
      completion_date,
      github_url,
      live_url,
      key_features,
      is_featured,
      order_index,
    } = req.body;

    await db
      .update(projectsTable)
      .set({
        title,
        category_id: category_id ? Number(category_id) : 1,
        description,
        technologies,
        thumbnail_url,
        status: status || 'Completed',
        commencement_date,
        completion_date: completion_date || null,
        github_url: github_url || null,
        live_url: live_url || null,
        key_features: key_features || '',
        is_featured: is_featured ? 1 : 0,
        order_index: Number(order_index) || 0,
      })
      .where(eq(projectsTable.id, Number(req.params.id)));

    res.json({ success: true });
  } catch (error) {
    console.error('Project update error:', error);
    res.status(500).json({ error: 'Failed to update project.' });
  }
});

app.delete('/api/admin/projects/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(projectsTable).where(eq(projectsTable.id, Number(req.params.id)));
    res.json({ success: true });
  } catch (error) {
    console.error('Project delete error:', error);
    res.status(500).json({ error: 'Failed to delete project.' });
  }
});

app.put('/api/admin/projects/:id/case-study', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const {
      problem_statement,
      project_objectives,
      proposed_solution,
      system_architecture,
      database_design,
      implementation_process,
      challenges_encountered,
      solutions_implemented,
      project_outcomes,
      future_improvements,
      screenshots_gallery,
      is_draft,
    } = req.body;

    const screenshotsJson =
      typeof screenshots_gallery === 'string'
        ? screenshots_gallery
        : JSON.stringify(screenshots_gallery || []);

    await db
      .update(projectsTable)
      .set({
        problem_statement: problem_statement || null,
        project_objectives: project_objectives || null,
        proposed_solution: proposed_solution || null,
        system_architecture: system_architecture || null,
        database_design: database_design || null,
        implementation_process: implementation_process || null,
        challenges_encountered: challenges_encountered || null,
        solutions_implemented: solutions_implemented || null,
        project_outcomes: project_outcomes || null,
        future_improvements: future_improvements || null,
        screenshots_gallery: screenshotsJson,
        is_draft: is_draft ? 1 : 0,
      })
      .where(eq(projectsTable.id, Number(req.params.id)));

    await logActivity('Case Study Updated', `Case study updated for project ID #${req.params.id}.`);
    res.json({ success: true, message: 'Case study saved successfully.' });
  } catch (error) {
    console.error('Case study update error:', error);
    res.status(500).json({ error: 'Failed to update case study.' });
  }
});

// ----------------------------------------------------
// Admin CV Documents CRUD
// ----------------------------------------------------

app.get('/api/admin/cv-documents', requireAdminAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const docs = await db.select().from(cv_documents).orderBy(desc(cv_documents.upload_date));
    res.json(docs);
  } catch (error) {
    console.error('CV fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch CV documents.' });
  }
});

app.post('/api/admin/cv-documents', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { version_title, file_name, file_size, is_active, notes, summary_content, cv_track, custom_highlights } = req.body;
    if (is_active) {
      await db.update(cv_documents).set({ is_active: 0 });
    }
    const inserted = await db
      .insert(cv_documents)
      .values({
        version_title,
        file_name,
        file_size: file_size || '250 KB',
        is_active: is_active ? 1 : 0,
        notes: notes || null,
        summary_content: summary_content || null,
        cv_track: cv_track || 'software_engineer',
        custom_highlights: custom_highlights || null,
      })
      .returning({ id: cv_documents.id });
    await logActivity('CV Updated', `New CV version "${version_title}" registered.`);
    res.json({ success: true, id: inserted[0]?.id });
  } catch (error) {
    console.error('CV create error:', error);
    res.status(500).json({ error: 'Failed to add CV document.' });
  }
});

app.put('/api/admin/cv-documents/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { version_title, file_name, file_size, notes, summary_content, cv_track, custom_highlights, is_active } = req.body;
    if (is_active) {
      await db.update(cv_documents).set({ is_active: 0 });
    }
    await db
      .update(cv_documents)
      .set({
        version_title,
        file_name,
        file_size: file_size || '250 KB',
        notes: notes || null,
        summary_content: summary_content || null,
        cv_track: cv_track || 'software_engineer',
        custom_highlights: custom_highlights || null,
        ...(is_active !== undefined ? { is_active: is_active ? 1 : 0 } : {}),
      })
      .where(eq(cv_documents.id, id));
    res.json({ success: true });
  } catch (error) {
    console.error('CV update error:', error);
    res.status(500).json({ error: 'Failed to update CV document.' });
  }
});

app.put('/api/admin/cv-documents/:id/activate', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db.update(cv_documents).set({ is_active: 0 });
    await db.update(cv_documents).set({ is_active: 1 }).where(eq(cv_documents.id, Number(req.params.id)));
    res.json({ success: true });
  } catch (error) {
    console.error('CV activate error:', error);
    res.status(500).json({ error: 'Failed to activate CV version.' });
  }
});

app.delete('/api/admin/cv-documents/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(cv_documents).where(eq(cv_documents.id, Number(req.params.id)));
    res.json({ success: true });
  } catch (error) {
    console.error('CV delete error:', error);
    res.status(500).json({ error: 'Failed to delete CV document.' });
  }
});

// ----------------------------------------------------
// Admin Employer Requests Management
// ----------------------------------------------------

app.get('/api/admin/employer-requests', requireAdminAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const requests = await db.select().from(employer_requests).orderBy(desc(employer_requests.created_at));
    res.json(
      requests.map((r) => ({
        ...r,
        created_at: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
        downloaded_at: r.downloaded_at ? new Date(r.downloaded_at).toISOString() : null,
      }))
    );
  } catch (error) {
    console.error('Employer requests fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch employer requests.' });
  }
});

app.put('/api/admin/employer-requests/:id/status', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { status } = req.body;
    await db
      .update(employer_requests)
      .set({ status })
      .where(eq(employer_requests.id, Number(req.params.id)));
    res.json({ success: true });
  } catch (error) {
    console.error('Employer request status error:', error);
    res.status(500).json({ error: 'Failed to update request status.' });
  }
});

app.put('/api/admin/employer-requests/:id/review', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { review_status, admin_notes } = req.body;
    await db
      .update(employer_requests)
      .set({
        ...(review_status ? { review_status } : {}),
        ...(admin_notes !== undefined ? { admin_notes } : {}),
      })
      .where(eq(employer_requests.id, Number(req.params.id)));

    await logActivity(
      'Employer Request Reviewed',
      `Inquiry #${req.params.id} review status updated to "${review_status}".`
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Employer request review error:', error);
    res.status(500).json({ error: 'Failed to update review status.' });
  }
});

app.delete('/api/admin/employer-requests/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(employer_requests).where(eq(employer_requests.id, Number(req.params.id)));
    res.json({ success: true });
  } catch (error) {
    console.error('Employer request delete error:', error);
    res.status(500).json({ error: 'Failed to delete employer request.' });
  }
});

// ----------------------------------------------------
// Admin Contact Messages Management
// ----------------------------------------------------

app.get('/api/admin/contact-messages', requireAdminAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const messages = await db.select().from(contact_messages).orderBy(desc(contact_messages.created_at));
    res.json(
      messages.map((m) => ({
        ...m,
        created_at: m.created_at ? new Date(m.created_at).toISOString() : new Date().toISOString(),
      }))
    );
  } catch (error) {
    console.error('Contact messages fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch contact messages.' });
  }
});

app.put('/api/admin/contact-messages/:id/read', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { is_read } = req.body;
    await db
      .update(contact_messages)
      .set({ is_read: is_read ? 1 : 0 })
      .where(eq(contact_messages.id, Number(req.params.id)));
    res.json({ success: true });
  } catch (error) {
    console.error('Contact message update error:', error);
    res.status(500).json({ error: 'Failed to update message status.' });
  }
});

app.delete('/api/admin/contact-messages/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(contact_messages).where(eq(contact_messages.id, Number(req.params.id)));
    res.json({ success: true });
  } catch (error) {
    console.error('Contact message delete error:', error);
    res.status(500).json({ error: 'Failed to delete message.' });
  }
});

// ----------------------------------------------------
// Admin Social Media Links CRUD
// ----------------------------------------------------

app.get('/api/admin/socials', requireAdminAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const socials = await db
      .select()
      .from(social_media)
      .orderBy(asc(social_media.order_index), asc(social_media.id));
    res.json(socials);
  } catch (error) {
    console.error('Socials fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch social links.' });
  }
});

app.post('/api/admin/socials', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { platform_name, profile_url, icon_class, is_active, order_index } = req.body;
    if (!platform_name || !profile_url) {
      return res.status(400).json({ error: 'Platform Name and Profile URL are required.' });
    }
    const cleanPlatform = String(platform_name).trim();
    const cleanUrl = sanitizeUrl(profile_url);
    const cleanIcon = (icon_class && String(icon_class).trim()) || 'bi bi-link-45deg';
    const inserted = await db
      .insert(social_media)
      .values({
        platform_name: cleanPlatform,
        profile_url: cleanUrl,
        icon_class: cleanIcon,
        is_active: is_active !== undefined ? (is_active ? 1 : 0) : 1,
        order_index: Number(order_index) || 0,
      })
      .returning({ id: social_media.id });

    await logActivity('Social Media Added', `Added social link for "${cleanPlatform}".`);
    res.json({ success: true, id: inserted[0]?.id, message: 'Social link created successfully.' });
  } catch (error) {
    console.error('Add social link error:', error);
    res.status(500).json({ error: 'Failed to add social link.' });
  }
});

app.put('/api/admin/socials/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { platform_name, profile_url, icon_class, is_active, order_index } = req.body;
    if (!id || !platform_name || !profile_url) {
      return res.status(400).json({ error: 'Valid ID, Platform Name, and Profile URL are required.' });
    }
    const cleanPlatform = String(platform_name).trim();
    const cleanUrl = sanitizeUrl(profile_url);
    const cleanIcon = (icon_class && String(icon_class).trim()) || 'bi bi-link-45deg';
    await db
      .update(social_media)
      .set({
        platform_name: cleanPlatform,
        profile_url: cleanUrl,
        icon_class: cleanIcon,
        is_active: is_active !== undefined ? (is_active ? 1 : 0) : 1,
        order_index: Number(order_index) || 0,
      })
      .where(eq(social_media.id, id));

    await logActivity('Social Media Updated', `Updated social link for "${cleanPlatform}".`);
    res.json({ success: true, message: 'Social link updated successfully.' });
  } catch (error) {
    console.error('Update social link error:', error);
    res.status(500).json({ error: 'Failed to update social link.' });
  }
});

app.delete('/api/admin/socials/:id', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    await db.delete(social_media).where(eq(social_media.id, id));
    await logActivity('Social Media Deleted', `Removed social link ID #${id}.`);
    res.json({ success: true, message: 'Social link removed successfully.' });
  } catch (error) {
    console.error('Delete social link error:', error);
    res.status(500).json({ error: 'Failed to delete social link.' });
  }
});

// ----------------------------------------------------
// Admin Website Settings Update
// ----------------------------------------------------

app.put('/api/admin/settings', requireAdminAuth, async (req: AuthRequest, res: Response) => {
  try {
    const {
      site_title,
      meta_description,
      whatsapp_number,
      hero_headline,
      hero_subheadline,
      ai_assistant_enabled,
      ai_assistant_name,
      ai_welcome_message,
    } = req.body;

    const aiEnabledNum = ai_assistant_enabled !== undefined ? (ai_assistant_enabled ? 1 : 0) : 1;
    await db
      .update(website_settings)
      .set({
        site_title,
        meta_description: meta_description || '',
        whatsapp_number: whatsapp_number || '+233244762558',
        hero_headline,
        hero_subheadline: hero_subheadline || '',
        ai_assistant_enabled: aiEnabledNum,
        ai_assistant_name: ai_assistant_name || 'DevBot',
        ai_welcome_message:
          ai_welcome_message ||
          "Hello! How can I assist you with Cisse Acquah's software projects or career credentials?",
      })
      .where(eq(website_settings.id, 1));

    await logActivity('Settings Updated', 'Website settings and AI assistant configuration updated.');
    res.json({ success: true });
  } catch (error) {
    console.error('Settings update error:', error);
    res.status(500).json({ error: 'Failed to update settings.' });
  }
});

// ----------------------------------------------------
// Frontend Serving & Vite Middleware
// ----------------------------------------------------

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, HOST, () => {
    console.log(`Portfolio Server running at http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
