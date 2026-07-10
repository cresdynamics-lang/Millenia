export type UserRole = 'admin' | 'director' | 'hod' | 'staff'

export type BusinessUnit =
  | 'telecom'
  | 'power'
  | 'ict'
  | 'civil_works'
  | 'security'
  | 'isp'

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
  department: BusinessUnit | 'all'
}

export interface Currency {
  code: string
  name: string
  symbol: string
  exchangeRateToBase: number
  isActive: boolean
  updatedAt: string
}

export interface PaginatedResponse<T> {
  data: T[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface Lead {
  id: string
  name: string
  company: string
  email?: string
  phone?: string
  source: 'referral' | 'website' | 'cold_call' | 'event' | 'agent' | 'other'
  businessUnit: BusinessUnit
  status: 'new' | 'contacted' | 'qualified' | 'converted' | 'lost'
  assignedAgentId?: string
  score: number
  estimatedValue?: number
  estimatedCurrency?: string
  lostReason?: string
  createdAt: string
  updatedAt: string
}

export interface LeadActivity {
  id: string
  leadId: string
  type: 'call' | 'email' | 'meeting' | 'whatsapp' | 'note'
  summary: string
  createdBy: string
  createdAt: string
}

export interface Opportunity {
  id: string
  title: string
  company: string
  businessUnit: BusinessUnit
  stage:
    | 'prospecting'
    | 'qualification'
    | 'proposal'
    | 'negotiation'
    | 'closed_won'
    | 'closed_lost'
  value: number
  currency: string
  probability: number
  expectedCloseDate: string
  ownerId: string
  leadId?: string
  daysInStage: number
  stageHistory: { stage: string; enteredAt: string }[]
  createdAt: string
}

export interface LineItem {
  id: string
  description: string
  quantity: number
  unitPrice: number
  currency: string
  lineTotal: number
}

export interface Quote {
  id: string
  quoteNumber: string
  customerId: string
  businessUnit: BusinessUnit
  currency: string
  lineItems: LineItem[]
  subtotal: number
  taxRate: number
  taxAmount: number
  total: number
  status: 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired'
  validUntil?: string
  createdAt: string
  sentAt?: string
}

export interface Customer {
  id: string
  name: string
  company?: string
  email?: string
  phone?: string
  businessUnits: BusinessUnit[]
  accountOwnerId: string
  totalValue: number
  lastInteractionAt?: string
  address?: string
  createdAt: string
}

export interface SalesAgent {
  id: string
  name: string
  email: string
  businessUnit: BusinessUnit
  status: 'active' | 'onboarding' | 'inactive'
  leadsAssigned: number
  activityCount: number
}

export interface Invoice {
  id: string
  invoiceNumber: string
  customerId: string
  businessUnit: BusinessUnit
  currency: string
  exchangeRateAtCreation: number
  lineItems: LineItem[]
  subtotal: number
  taxAmount: number
  total: number
  amountPaid: number
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'partial'
  dueDate: string
  paymentRef?: string
  createdAt: string
}

export interface JournalLine {
  id: string
  accountCode: string
  accountName: string
  debit: number
  credit: number
  description?: string
}

export interface JournalEntry {
  id: string
  date: string
  reference: string
  description: string
  lines: JournalLine[]
  totalDebit: number
  totalCredit: number
  status: 'draft' | 'posted'
  createdBy: string
}

export interface AgingRecord {
  id: string
  name: string
  total: number
  current: number
  days30: number
  days60: number
  days90: number
  days90Plus: number
}

export interface ISPClient {
  id: string
  name: string
  email?: string
  phone: string
  servicePlanId: string
  monthlyFee: number
  currency: string
  status: 'active' | 'suspended' | 'pending'
  installAddress: string
  nextBillingDate: string
  lastPaymentAt?: string
  businessUnit: 'isp'
  createdAt: string
}

export interface ServicePlan {
  id: string
  name: string
  bandwidth: string
  price: number
  currency: string
  businessUnit: 'isp'
  isActive: boolean
}

export interface BillingStatement {
  id: string
  clientId: string
  periodStart: string
  periodEnd: string
  amount: number
  currency: string
  status: 'pending' | 'paid' | 'overdue'
  dueDate: string
  generatedAt: string
}

export interface MpesaPayment {
  id: string
  transactionRef: string
  mpesaCode: string
  clientId?: string
  amount: number
  currency: string
  status: 'confirmed' | 'pending' | 'failed'
  phoneNumber: string
  timestamp: string
  matchedAt?: string
  matchedBy?: string
}

export interface Ticket {
  id: string
  ticketNumber: string
  subject: string
  description: string
  requesterName: string
  requesterEmail?: string
  clientId?: string
  priority: 'low' | 'medium' | 'high' | 'critical'
  status: 'open' | 'in_progress' | 'resolved' | 'closed'
  assignedAgentId?: string
  slaDeadline: string
  slaBreached: boolean
  businessUnit?: BusinessUnit
  createdAt: string
  updatedAt: string
}

export interface TicketMessage {
  id: string
  ticketId: string
  authorId: string
  authorName: string
  body: string
  isInternal: boolean
  createdAt: string
}

export interface KBArticle {
  id: string
  title: string
  category: string
  content: string
  authorId: string
  publishedAt: string
  updatedAt: string
}

export interface Notification {
  id: string
  title: string
  message: string
  type: 'info' | 'success' | 'warning' | 'danger'
  read: boolean
  createdAt: string
}

export const BUSINESS_UNIT_LABELS: Record<BusinessUnit, string> = {
  telecom: 'Telecom',
  power: 'Power',
  ict: 'ICT',
  civil_works: 'Civil Works',
  security: 'Security & Safety',
  isp: 'Ebeneza Fiber/ISP',
}

export const OPPORTUNITY_STAGES = [
  'prospecting',
  'qualification',
  'proposal',
  'negotiation',
  'closed_won',
  'closed_lost',
] as const
