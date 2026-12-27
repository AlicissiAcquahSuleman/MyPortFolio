import { relations } from 'drizzle-orm';
import {
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const profile = pgTable('profile', {
  id: serial('id').primaryKey(),
  full_name: text('full_name').notNull(),
  professional_title: text('professional_title').notNull(),
  personal_intro: text('personal_intro').notNull(),
  bio: text('bio').notNull(),
  profile_image: text('profile_image').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  location: text('location').notNull(),
  career_interests: text('career_interests').notNull(),
  technical_specialisations: text('technical_specialisations').notNull(),
  whatsapp_number: text('whatsapp_number').notNull(),
  updated_at: timestamp('updated_at').defaultNow(),
});

export const education = pgTable('education', {
  id: serial('id').primaryKey(),
  degree: text('degree').notNull(),
  institution: text('institution').notNull(),
  field_of_study: text('field_of_study').notNull(),
  start_year: text('start_year').notNull(),
  end_year: text('end_year').notNull(),
  grade_or_honors: text('grade_or_honors'),
  description: text('description'),
  order_index: integer('order_index').notNull().default(0),
});

export const work_experience = pgTable('work_experience', {
  id: serial('id').primaryKey(),
  job_title: text('job_title').notNull(),
  company: text('company').notNull(),
  location: text('location').notNull(),
  start_date: text('start_date').notNull(),
  end_date: text('end_date').notNull(),
  is_current: integer('is_current').notNull().default(0),
  description: text('description').notNull(),
  accomplishments: text('accomplishments'),
  order_index: integer('order_index').notNull().default(0),
});

export const skill_categories = pgTable('skill_categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  order_index: integer('order_index').notNull().default(0),
});

export const skills = pgTable('skills', {
  id: serial('id').primaryKey(),
  category_id: integer('category_id')
    .references(() => skill_categories.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  proficiency_percent: integer('proficiency_percent').notNull(),
  icon_class: text('icon_class'),
  badge_color: text('badge_color'),
  order_index: integer('order_index').notNull().default(0),
});

export const services = pgTable('services', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  icon_class: text('icon_class').notNull(),
  short_description: text('short_description').notNull(),
  full_description: text('full_description').notNull(),
  key_deliverables: text('key_deliverables'),
  order_index: integer('order_index').notNull().default(0),
});

export const project_categories = pgTable('project_categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
});

export const projects = pgTable('projects', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category_id: integer('category_id').references(() => project_categories.id, {
    onDelete: 'set null',
  }),
  description: text('description').notNull(),
  technologies: text('technologies').notNull(),
  thumbnail_url: text('thumbnail_url').notNull(),
  status: text('status').notNull().default('Completed'),
  commencement_date: text('commencement_date').notNull(),
  completion_date: text('completion_date'),
  github_url: text('github_url'),
  live_url: text('live_url'),
  key_features: text('key_features').notNull(),
  is_featured: integer('is_featured').notNull().default(0),
  order_index: integer('order_index').notNull().default(0),
  problem_statement: text('problem_statement'),
  project_objectives: text('project_objectives'),
  proposed_solution: text('proposed_solution'),
  system_architecture: text('system_architecture'),
  database_design: text('database_design'),
  implementation_process: text('implementation_process'),
  challenges_encountered: text('challenges_encountered'),
  solutions_implemented: text('solutions_implemented'),
  project_outcomes: text('project_outcomes'),
  future_improvements: text('future_improvements'),
  screenshots_gallery: text('screenshots_gallery'),
  is_draft: integer('is_draft').notNull().default(0),
  view_count: integer('view_count').notNull().default(0),
  github_click_count: integer('github_click_count').notNull().default(0),
  live_demo_click_count: integer('live_demo_click_count').notNull().default(0),
});

export const cv_documents = pgTable('cv_documents', {
  id: serial('id').primaryKey(),
  version_title: text('version_title').notNull(),
  file_name: text('file_name').notNull(),
  file_size: text('file_size').notNull(),
  upload_date: timestamp('upload_date').defaultNow(),
  is_active: integer('is_active').notNull().default(0),
  notes: text('notes'),
  summary_content: text('summary_content'),
  cv_track: text('cv_track').notNull().default('software_engineer'),
  custom_highlights: text('custom_highlights'),
  download_count: integer('download_count').notNull().default(0),
});

export const employer_requests = pgTable('employer_requests', {
  id: serial('id').primaryKey(),
  full_name: text('full_name').notNull(),
  company_name: text('company_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  position: text('position').notNull(),
  purpose: text('purpose').notNull(),
  message: text('message'),
  download_token: text('download_token').unique(),
  token_expires_at: timestamp('token_expires_at'),
  is_downloaded: integer('is_downloaded').notNull().default(0),
  downloaded_at: timestamp('downloaded_at'),
  status: text('status').notNull().default('Approved'),
  review_status: text('review_status').notNull().default('Pending'),
  cv_version_id: integer('cv_version_id').default(1),
  admin_notes: text('admin_notes'),
  created_at: timestamp('created_at').defaultNow(),
});

export const contact_messages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  is_read: integer('is_read').notNull().default(0),
  created_at: timestamp('created_at').defaultNow(),
});

export const social_media = pgTable('social_media', {
  id: serial('id').primaryKey(),
  platform_name: text('platform_name').notNull(),
  profile_url: text('profile_url').notNull(),
  icon_class: text('icon_class').notNull(),
  is_active: integer('is_active').notNull().default(1),
  order_index: integer('order_index').notNull().default(0),
});

export const website_settings = pgTable('website_settings', {
  id: integer('id').primaryKey(),
  site_title: text('site_title').notNull(),
  meta_description: text('meta_description').notNull(),
  whatsapp_number: text('whatsapp_number').notNull(),
  hero_headline: text('hero_headline').notNull(),
  hero_subheadline: text('hero_subheadline').notNull(),
  visitor_count: integer('visitor_count').notNull().default(0),
  ai_assistant_enabled: integer('ai_assistant_enabled').notNull().default(1),
  ai_assistant_name: text('ai_assistant_name').notNull().default('DevBot'),
  ai_welcome_message: text('ai_welcome_message')
    .notNull()
    .default("Hello! How can I assist you with Cisse Acquah's software projects or career credentials?"),
});

export const activity_logs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  action_type: text('action_type').notNull(),
  description: text('description').notNull(),
  created_at: timestamp('created_at').defaultNow(),
});

export const analytics_events = pgTable('analytics_events', {
  id: serial('id').primaryKey(),
  event_type: text('event_type').notNull(),
  target_id: integer('target_id'),
  target_name: text('target_name'),
  path: text('path'),
  created_at: timestamp('created_at').defaultNow(),
});

export const skillCategoriesRelations = relations(skill_categories, ({ many }) => ({
  skills: many(skills),
}));

export const skillsRelations = relations(skills, ({ one }) => ({
  category: one(skill_categories, {
    fields: [skills.category_id],
    references: [skill_categories.id],
  }),
}));

export const projectCategoriesRelations = relations(project_categories, ({ many }) => ({
  projects: many(projects),
}));

export const projectsRelations = relations(projects, ({ one }) => ({
  category: one(project_categories, {
    fields: [projects.category_id],
    references: [project_categories.id],
  }),
}));
