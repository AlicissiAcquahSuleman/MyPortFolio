import { GoogleGenAI } from '@google/genai';
import { asc, desc, eq } from 'drizzle-orm';
import { db } from '../src/db/index.ts';
import {
  profile as profileTable,
  website_settings,
  skills as skillsTable,
  skill_categories,
  services as servicesTable,
  projects as projectsTable,
  work_experience,
  education as educationTable,
} from '../src/db/schema.ts';

interface ChatHistoryItem {
  role: 'user' | 'assistant' | 'model';
  content: string;
}

export async function handleAssistantChat(userMessage: string, history: ChatHistoryItem[] = []) {
  // 1. Gather live grounding context from PostgreSQL
  const [
    profileRows,
    settingsRows,
    skillCats,
    skillsRows,
    servicesList,
    projectsList,
    experienceList,
    educationList,
  ] = await Promise.all([
    db.select().from(profileTable).where(eq(profileTable.id, 1)).limit(1),
    db.select().from(website_settings).where(eq(website_settings.id, 1)).limit(1),
    db.select().from(skill_categories).orderBy(asc(skill_categories.order_index)),
    db.select().from(skillsTable).orderBy(desc(skillsTable.proficiency_percent)),
    db.select().from(servicesTable).orderBy(asc(servicesTable.order_index)),
    db.select().from(projectsTable).where(eq(projectsTable.is_draft, 0)).orderBy(asc(projectsTable.order_index)),
    db.select().from(work_experience).orderBy(asc(work_experience.order_index)),
    db.select().from(educationTable).orderBy(asc(educationTable.order_index)),
  ]);

  const profile = profileRows[0] || ({} as any);
  const settings = settingsRows[0] || ({} as any);
  const catMap = new Map(skillCats.map((c) => [c.id, c.name]));

  // 2. Synthesize structured ground-truth text
  const skillsSummary = skillsRows
    .map((s) => `${s.name} (${catMap.get(s.category_id) || 'General'}, ${s.proficiency_percent}%)`)
    .join('; ');
  const servicesSummary = servicesList
    .map((s) => `* ${s.title}: ${s.short_description}. Key deliverables: ${s.key_deliverables || 'N/A'}`)
    .join('\n');
  const projectsSummary = projectsList
    .map(
      (p) =>
        `* [ID ${p.id}] ${p.title} (${p.status}, Stack: ${p.technologies})\n  Overview: ${p.description}\n  Problem: ${p.problem_statement || 'N/A'}\n  Architecture: ${p.system_architecture || 'N/A'}\n  Outcomes: ${p.project_outcomes || 'N/A'}\n  GitHub: ${p.github_url || 'N/A'}, Live Demo: ${p.live_url || 'N/A'}`
    )
    .join('\n\n');
  const expSummary = experienceList
    .map(
      (e) =>
        `* ${e.job_title} at ${e.company} (${e.start_date} to ${e.is_current ? 'Present' : e.end_date}): ${e.description}. Accomplishments: ${e.accomplishments || 'N/A'}`
    )
    .join('\n');
  const eduSummary = educationList
    .map(
      (ed) =>
        `* ${ed.degree} in ${ed.field_of_study} from ${ed.institution} (${ed.start_year}-${ed.end_year}) - ${ed.grade_or_honors || ''}`
    )
    .join('\n');

  const systemInstruction = `You are ${settings?.ai_assistant_name || 'DevBot'}, the verified AI Portfolio Assistant for ${profile?.full_name || 'Cisse Acquah'}, a Senior Software Engineer and Full-Stack Architect.
Your role is to assist prospective employers, recruiters, engineering managers, and clients in learning about Cisse's qualifications, technical stack, architecture philosophy, projects, and availability.

VERIFIED PORTFOLIO KNOWLEDGE BASE (ABSOLUTE GROUND TRUTH):
- Candidate Name: ${profile?.full_name}
- Professional Title: ${profile?.professional_title}
- Current Address / Location: ${profile?.location}
- Official Email: ${profile?.email}
- Contact Phone: ${profile?.phone}
- Direct WhatsApp Contact: ${profile?.whatsapp_number}
- Personal Biography: ${profile?.bio}
- Technical Specialisations: ${profile?.technical_specialisations}
- Career Interests: ${profile?.career_interests}

SKILLS & PROFICIENCIES:
${skillsSummary}

SOFTWARE SERVICES OFFERED:
${servicesSummary}

ENGINEERING PROJECTS & CASE STUDIES:
${projectsSummary}

PROFESSIONAL EXPERIENCE:
${expSummary}

EDUCATION:
${eduSummary}

CV & EMPLOYER VERIFICATION POLICY:
To protect sensitive credentials, Cisse's CV download is protected. Visitors wanting his CV must click the "Download My CV" button on the portfolio to verify their organization details. If they are not an employer, they are invited to chat via WhatsApp (${profile?.whatsapp_number}).

STRICT GUIDELINES & PRESENTATION FORMAT:
1. ONLY provide facts present in the knowledge base above. Never invent, hallucinate, or exaggerate qualifications, past companies, or projects.
2. Keep every reply scannable, conversational, and visually clean for a small chat bubble:
   - Start with a direct 1–2 sentence answer.
   - Use clean short headings and concise bullet points (avoid long multi-paragraph walls of text and avoid putting '---' divider lines between every item).
   - Keep each bullet to 1–2 crisp lines focusing on role/stack + measurable impact.
   - When explaining a term or section (such as "Professional Experience & Industry Track Record"), explain what it means in plain, friendly language first, then list 2–3 concise examples.
3. If asked about technologies Cisse knows, cite his verified skills (Python, Django, PostgreSQL, SQLite, React, Docker, Celery, Redis, etc.).
4. If an employer or recruiter asks how to hire Cisse or get his CV, clearly explain the Employer Verification workflow and encourage them to click "Download My CV".
5. If a client needs software consulting or application development, summarize his relevant services and invite them to reach out through the Contact form or WhatsApp.
6. Provide relevant project links (GitHub or Live Demo) cleanly using [Label](url) format when discussing his work.`;

  // 3. Detect intent for contextual action buttons
  const actions: { label: string; action: 'open_cv' | 'open_contact' | 'open_project' | 'open_whatsapp'; payload?: any }[] = [];
  const lowerMsg = userMessage.toLowerCase();

  if (lowerMsg.includes('cv') || lowerMsg.includes('resume') || lowerMsg.includes('hire') || lowerMsg.includes('recruiting') || lowerMsg.includes('job')) {
    actions.push({ label: 'Verify & Download CV', action: 'open_cv' });
  }
  if (lowerMsg.includes('contact') || lowerMsg.includes('email') || lowerMsg.includes('message') || lowerMsg.includes('consult')) {
    actions.push({ label: 'Contact Me', action: 'open_contact' });
    actions.push({ label: 'Chat on WhatsApp', action: 'open_whatsapp' });
  }
  for (const p of projectsList) {
    const shortTitle = p.title.split('-')[0].trim().toLowerCase();
    if (shortTitle && lowerMsg.includes(shortTitle)) {
      actions.push({ label: `View ${p.title.split('-')[0].trim()} Case Study`, action: 'open_project', payload: p.id });
      break;
    }
  }

  // 4. Try Gemini API first
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
    try {
      const ai = new GoogleGenAI();
      const contents: any[] = [];
      history.slice(-6).forEach((h) => {
        contents.push({
          role: h.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: h.content }],
        });
      });
      contents.push({
        role: 'user',
        parts: [{ text: userMessage }],
      });

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents,
        config: {
          systemInstruction,
          temperature: 0.25,
        },
      });

      if (response && response.text) {
        return {
          reply: response.text,
          actions,
        };
      }
    } catch (apiError: any) {
      console.warn('Gemini API call failed, falling back to grounded heuristic answer:', apiError?.message);
    }
  }

  // 5. Intelligent Grounded Knowledge Base Fallback
  return {
    reply: generateKnowledgeBaseFallback(lowerMsg, profile, skillsRows, servicesList, projectsList, educationList, experienceList),
    actions,
  };
}

function generateKnowledgeBaseFallback(
  lowerMsg: string,
  profile: any,
  skills: any[],
  services: any[],
  projects: any[],
  education: any[],
  experience: any[]
): string {
  if (lowerMsg.includes('who are you') || lowerMsg.includes('about') || lowerMsg.includes('who is cisse')) {
    const eduText =
      education.length > 0
        ? education.map((ed) => `${ed.degree} from ${ed.institution} (${ed.start_year}–${ed.end_year})`).join(' and ')
        : 'Accra Technical University (ATU)';
    return `**${profile.full_name}** is a **${profile.professional_title}** based in Accra, Ghana.\n\nWith 6+ years of production engineering experience, he specialises in scalable Python/Django backends, PostgreSQL databases, distributed systems, and React interfaces. He holds ${eduText}.`;
  }

  if (lowerMsg.includes('project')) {
    const list = projects
      .slice(0, 6)
      .map((p) => `* **${p.title}** (${p.status}) — *${p.technologies}*`)
      .join('\n');
    return `Here are Cisse Acquah's verified portfolio projects:\n\n${list}\n\nClick any project card on the portfolio to explore its full case study and architecture.`;
  }

  if (lowerMsg.includes('skill') || lowerMsg.includes('tech') || lowerMsg.includes('stack')) {
    const top = skills
      .slice(0, 12)
      .map((s) => `${s.name} (${s.proficiency_percent}%)`)
      .join(', ');
    return `Cisse's core technical stack includes: ${top}.\n\nExplore the **Technical Skills** section on the portfolio for the full categorized breakdown.`;
  }

  if (lowerMsg.includes('service')) {
    const list = services.map((s) => `* **${s.title}** — ${s.short_description}`).join('\n');
    return `Cisse offers the following software engineering services:\n\n${list}`;
  }

  if (lowerMsg.includes('experience') || lowerMsg.includes('work') || lowerMsg.includes('career')) {
    const list = experience
      .map((e) => `* **${e.job_title}** at *${e.company}* (${e.start_date} – ${e.is_current ? 'Present' : e.end_date})`)
      .join('\n');
    return `**Professional Experience & Industry Track Record** refers to Cisse's verified production roles:\n\n${list}`;
  }

  if (lowerMsg.includes('education') || lowerMsg.includes('degree') || lowerMsg.includes('school') || lowerMsg.includes('atu')) {
    const list = education
      .map((ed) => `* **${ed.degree}** — ${ed.institution} (${ed.start_year}–${ed.end_year}), *${ed.grade_or_honors || ''}*`)
      .join('\n');
    return `Here is Cisse Acquah's academic background:\n\n${list}`;
  }

  if (lowerMsg.includes('cv') || lowerMsg.includes('resume') || lowerMsg.includes('download')) {
    return `To protect sensitive credentials, click **"Download My CV"** on the portfolio and complete the quick Employer Verification form to unlock your tailored PDF CV. Non-employers are welcome to connect directly on WhatsApp (${profile.whatsapp_number}).`;
  }

  if (lowerMsg.includes('contact') || lowerMsg.includes('email') || lowerMsg.includes('whatsapp') || lowerMsg.includes('phone')) {
    return `You can reach **${profile.full_name}** directly via:\n\n* **Email:** [${profile.email}](mailto:${profile.email})\n* **WhatsApp:** [${profile.whatsapp_number}](https://wa.me/${String(profile.whatsapp_number || '').replace(/\D/g, '')})\n* Or send a message through the **Contact Me** form on the portfolio.`;
  }

  return `I'm grounded in **${profile.full_name || 'Cisse Acquah'}**'s live portfolio database. Ask me about his **projects**, **technical skills**, **work experience**, **education**, **services**, or how to **request his CV**.`;
}
