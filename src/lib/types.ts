export type RequestStatus = "not_started" | "partial" | "complete";
export type WorkspacePlan = "demo" | "solo" | "firm";
export type EmailLogKind = "reminder" | "magic_link";
export type EmailLogStatus = "pending" | "simulated" | "sent" | "error";

export type Workspace = {
  id: string;
  owner_sub: string;
  stage: string;
  name: string;
  plan: WorkspacePlan;
  portal_origin: string | null;
  notify_email: string | null;
  polar_customer_id: string | null;
  polar_subscription_id: string | null;
  subscription_status: string | null;
  created_at: string;
};

export type TemplateItem = {
  id: string;
  template_id: string;
  label: string;
  required: boolean;
  sort_order: number;
};

export type Template = {
  id: string;
  name: string;
  description: string;
  created_at: string;
  updated_at: string;
  items: TemplateItem[];
};

export type UploadMeta = {
  id: string;
  item_id: string;
  request_id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
};

export type RequestItem = {
  id: string;
  request_id: string;
  label: string;
  required: boolean;
  sort_order: number;
  client_note: string;
  completed: boolean;
  uploads: UploadMeta[];
};

export type ReminderLog = {
  id: string;
  request_id: string;
  day_offset: number;
  subject: string;
  body: string;
  simulated: boolean;
  kind: EmailLogKind;
  status: EmailLogStatus;
  provider_message_id: string | null;
  error_message: string | null;
  recipient: string | null;
  created_at: string;
};

export type DocumentRequest = {
  id: string;
  token: string;
  title: string;
  client_name: string;
  client_email: string;
  due_date: string | null;
  status: RequestStatus;
  marked_complete: boolean;
  last_reminder_at: string | null;
  last_reminder_day: number | null;
  reminders_stopped: boolean;
  is_demo: boolean;
  token_expires_at: string | null;
  token_revoked_at: string | null;
  archived_at: string | null;
  completion_notified_at: string | null;
  created_at: string;
  updated_at: string;
  items: RequestItem[];
  reminder_logs: ReminderLog[];
};

export type PortalRequest = Omit<DocumentRequest, "reminder_logs" | "client_email">;

export type RequestSummary = Omit<DocumentRequest, "items" | "reminder_logs"> & {
  required_total: number;
  required_done: number;
  item_total: number;
  item_done: number;
};

export const STATUS_LABEL: Record<RequestStatus, string> = {
  not_started: "Not started",
  partial: "Partial",
  complete: "Complete",
};
