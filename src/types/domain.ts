export const platformRoles = ["NONE", "PLATFORM_ADMIN"] as const;
export const organizationRoles = [
  "ORG_ADMIN",
  "SUPPORT_LEAD",
  "AGENT",
  "VIEWER",
  "BOT",
] as const;
export const channels = ["EMAIL", "CHAT", "SMS", "SOCIAL"] as const;
export const conversationStatuses = ["OPEN", "PENDING", "RESOLVED", "CLOSED"] as const;
export const conversationPriorities = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export const cannedResponseVisibility = ["PERSONAL", "TEAM"] as const;

export type PlatformRole = (typeof platformRoles)[number];
export type OrganizationRole = (typeof organizationRoles)[number];
export type Channel = (typeof channels)[number];
export type ConversationStatus = (typeof conversationStatuses)[number];
export type ConversationPriority = (typeof conversationPriorities)[number];
export type CannedResponseVisibility = (typeof cannedResponseVisibility)[number];

export type Permission =
  | "inbox:view"
  | "conversation:reply"
  | "conversation:note"
  | "conversation:assign"
  | "conversation:status"
  | "contact:viewTimeline"
  | "cannedResponse:view"
  | "cannedResponse:create";

export type SlaState = "ON_TRACK" | "AT_RISK" | "BREACHED" | "PAUSED";

export interface SessionUser {
  userId: string;
  organizationId: string;
  email: string;
  name: string;
  platformRole: PlatformRole;
  organizationRole: OrganizationRole;
}

export interface AssigneeSummary {
  id: string;
  name: string;
  role: OrganizationRole;
}

export interface ContactSummary {
  id: string;
  fullName: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  timezone: string | null;
  tags: string[];
}

export interface IdentitySummary {
  id: string;
  channel: Channel;
  label: string;
  isPrimary: boolean;
}

export interface InboxConversation {
  id: string;
  subject: string;
  status: ConversationStatus;
  priority: ConversationPriority;
  openedViaChannel: Channel;
  lastActivityAt: string;
  lastMessagePreview: string | null;
  activeDueAt: string | null;
  slaState: SlaState;
  contact: ContactSummary;
  assignee: AssigneeSummary | null;
  linkedChannels: Channel[];
}

export interface ConversationMessageView {
  id: string;
  channel: Channel;
  direction: "INBOUND" | "OUTBOUND";
  authorKind: "CONTACT" | "AGENT" | "BOT" | "SYSTEM";
  body: string;
  sentAt: string;
  authorName: string | null;
}

export interface ConversationNoteView {
  id: string;
  body: string;
  createdAt: string;
  authorName: string;
}

export interface AssignmentHistoryView {
  id: string;
  reason: string;
  createdAt: string;
  changedByName: string;
  fromAssigneeName: string | null;
  toAssigneeName: string | null;
}

export interface ConversationDetail {
  id: string;
  subject: string;
  status: ConversationStatus;
  priority: ConversationPriority;
  openedViaChannel: Channel;
  firstResponseDueAt: string | null;
  nextResponseDueAt: string | null;
  activeDueAt: string | null;
  slaState: SlaState;
  contact: ContactSummary;
  assignee: AssigneeSummary | null;
  linkedIdentities: IdentitySummary[];
  messages: ConversationMessageView[];
  notes: ConversationNoteView[];
  assignmentHistory: AssignmentHistoryView[];
  assignableUsers: AssigneeSummary[];
}

export interface CannedResponseSummary {
  id: string;
  title: string;
  body: string;
  channel: Channel | null;
  visibility: CannedResponseVisibility;
  authorName: string;
}

export interface ContactTimelineEvent {
  id: string;
  occurredAt: string;
  type: "MESSAGE" | "NOTE" | "ASSIGNMENT";
  channel: Channel | null;
  summary: string;
  conversationId: string;
  conversationSubject: string;
  actorName: string | null;
}

export interface ContactTimelineView {
  contact: ContactSummary & { identities: IdentitySummary[] };
  events: ContactTimelineEvent[];
}
