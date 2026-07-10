import type {
  Lead,
  LeadActivity,
  Opportunity,
  Quote,
  Customer,
  SalesAgent,
  Invoice,
  JournalEntry,
  AgingRecord,
  ISPClient,
  ServicePlan,
  BillingStatement,
  MpesaPayment,
  Ticket,
  TicketMessage,
  KBArticle,
  Notification,
} from '@/types'

export const mockAgents: SalesAgent[] = [
  { id: 'a1', name: 'James Kariuki', email: 'james@millenia.co.ke', businessUnit: 'telecom', status: 'active', leadsAssigned: 12, activityCount: 45 },
  { id: 'a2', name: 'Mary Akinyi', email: 'mary@millenia.co.ke', businessUnit: 'isp', status: 'active', leadsAssigned: 8, activityCount: 32 },
  { id: 'a3', name: 'David Otieno', email: 'david@millenia.co.ke', businessUnit: 'ict', status: 'onboarding', leadsAssigned: 3, activityCount: 7 },
]

export const mockCustomers: Customer[] = [
  { id: 'c1', name: 'Safaricom Ltd', company: 'Safaricom', email: 'procurement@safaricom.co.ke', phone: '+254700000001', businessUnits: ['telecom', 'ict'], accountOwnerId: 'a1', totalValue: 4500000, lastInteractionAt: '2026-07-08', createdAt: '2025-03-15' },
  { id: 'c2', name: 'Kenya Power', company: 'KPLC', email: 'vendor@kplc.co.ke', businessUnits: ['power'], accountOwnerId: 'a1', totalValue: 2800000, lastInteractionAt: '2026-07-05', createdAt: '2025-06-20' },
  { id: 'c3', name: 'Nairobi Tech Park', company: 'NTP', email: 'admin@ntp.co.ke', businessUnits: ['isp', 'ict'], accountOwnerId: 'a2', totalValue: 890000, lastInteractionAt: '2026-07-09', createdAt: '2026-01-10' },
  { id: 'c4', name: 'Westlands Mall', company: 'WM Ltd', businessUnits: ['security', 'civil_works'], accountOwnerId: 'a3', totalValue: 1200000, lastInteractionAt: '2026-06-28', createdAt: '2025-11-01' },
]

export const mockLeads: Lead[] = [
  { id: 'l1', name: 'John Mwangi', company: 'East Africa Logistics', email: 'john@ealogistics.co.ke', phone: '+254712345678', source: 'referral', businessUnit: 'telecom', status: 'qualified', assignedAgentId: 'a1', score: 78, estimatedValue: 350000, estimatedCurrency: 'KES', createdAt: '2026-06-15', updatedAt: '2026-07-08' },
  { id: 'l2', name: 'Grace Wambui', company: 'Green Energy Solutions', source: 'website', businessUnit: 'power', status: 'contacted', assignedAgentId: 'a1', score: 55, estimatedValue: 1200000, estimatedCurrency: 'KES', createdAt: '2026-06-20', updatedAt: '2026-07-02' },
  { id: 'l3', name: 'Brian Kimani', company: 'Startup Hub KE', source: 'event', businessUnit: 'isp', status: 'new', assignedAgentId: 'a2', score: 42, estimatedValue: 45000, estimatedCurrency: 'KES', createdAt: '2026-07-01', updatedAt: '2026-07-01' },
  { id: 'l4', name: 'Alice Njeri', company: 'County Government', source: 'cold_call', businessUnit: 'security', status: 'converted', assignedAgentId: 'a3', score: 92, estimatedValue: 5000000, estimatedCurrency: 'KES', createdAt: '2026-05-10', updatedAt: '2026-06-25' },
  { id: 'l5', name: 'Tom Ouma', company: 'Construction Plus', source: 'agent', businessUnit: 'civil_works', status: 'lost', assignedAgentId: 'a3', score: 30, lostReason: 'Budget constraints', createdAt: '2026-04-01', updatedAt: '2026-05-15' },
]

export const mockLeadActivities: LeadActivity[] = [
  { id: 'la1', leadId: 'l1', type: 'call', summary: 'Initial discovery call — interested in fiber backup link', createdBy: 'James Kariuki', createdAt: '2026-06-16T10:00:00Z' },
  { id: 'la2', leadId: 'l1', type: 'email', summary: 'Sent proposal overview and pricing sheet', createdBy: 'James Kariuki', createdAt: '2026-06-18T14:30:00Z' },
  { id: 'la3', leadId: 'l1', type: 'meeting', summary: 'Site visit scheduled for network assessment', createdBy: 'James Kariuki', createdAt: '2026-07-05T09:00:00Z' },
]

export const mockOpportunities: Opportunity[] = [
  { id: 'o1', title: 'Fiber Link — East Africa Logistics', company: 'East Africa Logistics', businessUnit: 'telecom', stage: 'proposal', value: 350000, currency: 'KES', probability: 65, expectedCloseDate: '2026-08-15', ownerId: 'a1', leadId: 'l1', daysInStage: 5, stageHistory: [{ stage: 'prospecting', enteredAt: '2026-06-15' }, { stage: 'qualification', enteredAt: '2026-06-25' }, { stage: 'proposal', enteredAt: '2026-07-05' }], createdAt: '2026-06-15' },
  { id: 'o2', title: 'Solar Installation — Green Energy', company: 'Green Energy Solutions', businessUnit: 'power', stage: 'qualification', value: 1200000, currency: 'KES', probability: 40, expectedCloseDate: '2026-09-30', ownerId: 'a1', leadId: 'l2', daysInStage: 12, stageHistory: [{ stage: 'prospecting', enteredAt: '2026-06-20' }, { stage: 'qualification', enteredAt: '2026-06-28' }], createdAt: '2026-06-20' },
  { id: 'o3', title: 'ISP Package — Startup Hub', company: 'Startup Hub KE', businessUnit: 'isp', stage: 'prospecting', value: 45000, currency: 'KES', probability: 25, expectedCloseDate: '2026-08-01', ownerId: 'a2', leadId: 'l3', daysInStage: 3, stageHistory: [{ stage: 'prospecting', enteredAt: '2026-07-01' }], createdAt: '2026-07-01' },
  { id: 'o4', title: 'Security Contract — County Govt', company: 'County Government', businessUnit: 'security', stage: 'closed_won', value: 5000000, currency: 'KES', probability: 100, expectedCloseDate: '2026-06-30', ownerId: 'a3', leadId: 'l4', daysInStage: 15, stageHistory: [{ stage: 'negotiation', enteredAt: '2026-06-01' }, { stage: 'closed_won', enteredAt: '2026-06-25' }], createdAt: '2026-05-10' },
]

export const mockQuotes: Quote[] = [
  { id: 'q1', quoteNumber: 'QT-2026-0042', customerId: 'c1', businessUnit: 'telecom', currency: 'KES', lineItems: [{ id: 'li1', description: 'Dedicated Fiber Link 100Mbps', quantity: 1, unitPrice: 85000, currency: 'KES', lineTotal: 85000 }, { id: 'li2', description: 'Installation & Setup', quantity: 1, unitPrice: 25000, currency: 'KES', lineTotal: 25000 }], subtotal: 110000, taxRate: 0.16, taxAmount: 17600, total: 127600, status: 'sent', validUntil: '2026-08-15', createdAt: '2026-07-05', sentAt: '2026-07-06' },
  { id: 'q2', quoteNumber: 'QT-2026-0043', customerId: 'c3', businessUnit: 'isp', currency: 'KES', lineItems: [{ id: 'li3', description: 'Business Fiber 50Mbps', quantity: 1, unitPrice: 15000, currency: 'KES', lineTotal: 15000 }], subtotal: 15000, taxRate: 0.16, taxAmount: 2400, total: 17400, status: 'draft', createdAt: '2026-07-09' },
]

export const mockInvoices: Invoice[] = [
  { id: 'inv1', invoiceNumber: 'INV-2026-0101', customerId: 'c1', businessUnit: 'telecom', currency: 'KES', exchangeRateAtCreation: 1, lineItems: [{ id: 'li1', description: 'Monthly Fiber Service — July', quantity: 1, unitPrice: 85000, currency: 'KES', lineTotal: 85000 }], subtotal: 85000, taxAmount: 13600, total: 98600, amountPaid: 98600, status: 'paid', dueDate: '2026-07-15', paymentRef: 'QGH7X8Y9Z0', createdAt: '2026-07-01' },
  { id: 'inv2', invoiceNumber: 'INV-2026-0102', customerId: 'c2', businessUnit: 'power', currency: 'USD', exchangeRateAtCreation: 129.5, lineItems: [{ id: 'li4', description: 'Transformer Maintenance', quantity: 2, unitPrice: 5000, currency: 'USD', lineTotal: 10000 }], subtotal: 10000, taxAmount: 1600, total: 11600, amountPaid: 0, status: 'overdue', dueDate: '2026-06-30', createdAt: '2026-06-01' },
  { id: 'inv3', invoiceNumber: 'INV-2026-0103', customerId: 'c3', businessUnit: 'isp', currency: 'KES', exchangeRateAtCreation: 1, lineItems: [{ id: 'li5', description: 'ISP Monthly — July', quantity: 1, unitPrice: 15000, currency: 'KES', lineTotal: 15000 }], subtotal: 15000, taxAmount: 2400, total: 17400, amountPaid: 0, status: 'sent', dueDate: '2026-07-20', createdAt: '2026-07-01' },
]

export const mockJournalEntries: JournalEntry[] = [
  { id: 'je1', date: '2026-07-01', reference: 'JE-2026-0150', description: 'July revenue recognition', lines: [{ id: 'jl1', accountCode: '1100', accountName: 'Accounts Receivable', debit: 98600, credit: 0 }, { id: 'jl2', accountCode: '4000', accountName: 'Revenue', debit: 0, credit: 85000 }, { id: 'jl3', accountCode: '2200', accountName: 'VAT Payable', debit: 0, credit: 13600 }], totalDebit: 98600, totalCredit: 98600, status: 'posted', createdBy: 'Finance Admin' },
  { id: 'je2', date: '2026-07-05', reference: 'JE-2026-0151', description: 'Office supplies purchase', lines: [{ id: 'jl4', accountCode: '5100', accountName: 'Office Expenses', debit: 12500, credit: 0 }, { id: 'jl5', accountCode: '1000', accountName: 'Cash', debit: 0, credit: 12500 }], totalDebit: 12500, totalCredit: 12500, status: 'posted', createdBy: 'Finance Admin' },
]

export const mockAgingAR: AgingRecord[] = [
  { id: 'ar1', name: 'Kenya Power', total: 1295000, current: 0, days30: 0, days60: 1295000, days90: 0, days90Plus: 0 },
  { id: 'ar2', name: 'Nairobi Tech Park', total: 17400, current: 17400, days30: 0, days60: 0, days90: 0, days90Plus: 0 },
]

export const mockAgingAP: AgingRecord[] = [
  { id: 'ap1', name: 'Huawei Kenya', total: 450000, current: 450000, days30: 0, days60: 0, days90: 0, days90Plus: 0 },
  { id: 'ap2', name: 'Safaricom Wholesale', total: 89000, current: 0, days30: 89000, days60: 0, days90: 0, days90Plus: 0 },
]

export const mockServicePlans: ServicePlan[] = [
  { id: 'sp1', name: 'Home Basic', bandwidth: '10 Mbps', price: 2500, currency: 'KES', businessUnit: 'isp', isActive: true },
  { id: 'sp2', name: 'Business Standard', bandwidth: '50 Mbps', price: 15000, currency: 'KES', businessUnit: 'isp', isActive: true },
  { id: 'sp3', name: 'Enterprise Premium', bandwidth: '200 Mbps', price: 45000, currency: 'KES', businessUnit: 'isp', isActive: true },
]

export const mockISPClients: ISPClient[] = [
  { id: 'ic1', name: 'Nairobi Tech Park', email: 'admin@ntp.co.ke', phone: '254712345678', servicePlanId: 'sp2', monthlyFee: 15000, currency: 'KES', status: 'active', installAddress: 'Westlands, Nairobi', nextBillingDate: '2026-08-01', lastPaymentAt: '2026-07-01', businessUnit: 'isp', createdAt: '2026-01-10' },
  { id: 'ic2', name: 'Karen Home Estate', phone: '254723456789', servicePlanId: 'sp1', monthlyFee: 2500, currency: 'KES', status: 'active', installAddress: 'Karen, Nairobi', nextBillingDate: '2026-08-01', lastPaymentAt: '2026-07-02', businessUnit: 'isp', createdAt: '2026-03-20' },
  { id: 'ic3', name: 'Industrial Area Co.', email: 'it@industrial.co.ke', phone: '254734567890', servicePlanId: 'sp3', monthlyFee: 45000, currency: 'KES', status: 'suspended', installAddress: 'Industrial Area, Nairobi', nextBillingDate: '2026-08-01', businessUnit: 'isp', createdAt: '2025-11-15' },
]

export const mockBillingStatements: BillingStatement[] = [
  { id: 'bs1', clientId: 'ic1', periodStart: '2026-07-01', periodEnd: '2026-07-31', amount: 15000, currency: 'KES', status: 'pending', dueDate: '2026-07-20', generatedAt: '2026-07-01' },
  { id: 'bs2', clientId: 'ic2', periodStart: '2026-07-01', periodEnd: '2026-07-31', amount: 2500, currency: 'KES', status: 'paid', dueDate: '2026-07-15', generatedAt: '2026-07-01' },
  { id: 'bs3', clientId: 'ic3', periodStart: '2026-06-01', periodEnd: '2026-06-30', amount: 45000, currency: 'KES', status: 'overdue', dueDate: '2026-06-20', generatedAt: '2026-06-01' },
]

export const mockPayments: MpesaPayment[] = [
  { id: 'mp1', transactionRef: 'TXN20260701001', mpesaCode: 'QGH7X8Y9Z0', clientId: 'ic1', amount: 15000, currency: 'KES', status: 'confirmed', phoneNumber: '254712345678', timestamp: '2026-07-01T08:30:00Z', matchedAt: '2026-07-01T08:30:05Z' },
  { id: 'mp2', transactionRef: 'TXN20260702001', mpesaCode: 'QGI9A2B3C4', clientId: 'ic2', amount: 2500, currency: 'KES', status: 'confirmed', phoneNumber: '254723456789', timestamp: '2026-07-02T10:15:00Z', matchedAt: '2026-07-02T10:15:03Z' },
  { id: 'mp3', transactionRef: 'TXN20260709001', mpesaCode: 'QGJ5D6E7F8', amount: 15000, currency: 'KES', status: 'pending', phoneNumber: '254745678901', timestamp: '2026-07-09T14:20:00Z' },
]

export const mockTickets: Ticket[] = [
  { id: 't1', ticketNumber: 'HD-2026-0089', subject: 'Internet outage — Westlands office', description: 'Complete loss of connectivity since 9am', requesterName: 'Admin NTP', requesterEmail: 'admin@ntp.co.ke', clientId: 'ic1', priority: 'critical', status: 'in_progress', assignedAgentId: 'a2', slaDeadline: '2026-07-10T18:00:00Z', slaBreached: false, businessUnit: 'isp', createdAt: '2026-07-10T09:15:00Z', updatedAt: '2026-07-10T11:00:00Z' },
  { id: 't2', ticketNumber: 'HD-2026-0088', subject: 'Invoice discrepancy', description: 'Charged twice for June billing', requesterName: 'Finance Team', requesterEmail: 'finance@kplc.co.ke', priority: 'medium', status: 'open', slaDeadline: '2026-07-12T17:00:00Z', slaBreached: false, businessUnit: 'power', createdAt: '2026-07-09T16:30:00Z', updatedAt: '2026-07-09T16:30:00Z' },
  { id: 't3', ticketNumber: 'HD-2026-0087', subject: 'Password reset request', description: 'Cannot access customer portal', requesterName: 'John Mwangi', priority: 'low', status: 'resolved', assignedAgentId: 'a2', slaDeadline: '2026-07-08T17:00:00Z', slaBreached: false, createdAt: '2026-07-07T10:00:00Z', updatedAt: '2026-07-07T14:00:00Z' },
]

export const mockTicketMessages: TicketMessage[] = [
  { id: 'tm1', ticketId: 't1', authorId: 'a2', authorName: 'Mary Akinyi', body: 'Acknowledged. Checking network node in Westlands area.', isInternal: false, createdAt: '2026-07-10T09:30:00Z' },
  { id: 'tm2', ticketId: 't1', authorId: 'a2', authorName: 'Mary Akinyi', body: 'Fiber cut detected at junction box WB-12. Field team dispatched.', isInternal: true, createdAt: '2026-07-10T10:45:00Z' },
  { id: 'tm3', ticketId: 't1', authorId: 'a2', authorName: 'Mary Akinyi', body: 'Repair in progress. ETA 2 hours for full restoration.', isInternal: false, createdAt: '2026-07-10T11:00:00Z' },
]

export const mockKBArticles: KBArticle[] = [
  { id: 'kb1', title: 'How to reset your ISP router', category: 'ISP Support', content: '## Router Reset\n\n1. Locate the reset button on the back of your router.\n2. Press and hold for 10 seconds.\n3. Wait for all lights to flash.\n4. Reconfigure your WiFi settings.', authorId: 'a2', publishedAt: '2026-05-01', updatedAt: '2026-05-01' },
  { id: 'kb2', title: 'Understanding your M-Pesa payment receipt', category: 'Billing', content: '## M-Pesa Receipt\n\nYour M-Pesa confirmation code is your proof of payment. Keep it for reference when contacting support.', authorId: 'a2', publishedAt: '2026-04-15', updatedAt: '2026-06-01' },
  { id: 'kb3', title: 'SLA response times by priority', category: 'General', content: '## SLA Guidelines\n\n- **Critical**: 4 hours\n- **High**: 8 hours\n- **Medium**: 24 hours\n- **Low**: 48 hours', authorId: 'u1', publishedAt: '2026-01-01', updatedAt: '2026-01-01' },
]

export const mockNotifications: Notification[] = [
  { id: 'n1', title: 'M-Pesa Payment Received', message: 'KES 15,000 from 254745678901 — pending match', type: 'info', read: false, createdAt: '2026-07-09T14:20:00Z' },
  { id: 'n2', title: 'SLA Warning', message: 'Ticket HD-2026-0089 approaching deadline', type: 'warning', read: false, createdAt: '2026-07-10T16:00:00Z' },
  { id: 'n3', title: 'Invoice Paid', message: 'INV-2026-0101 marked as paid via M-Pesa', type: 'success', read: true, createdAt: '2026-07-01T08:35:00Z' },
]

export function getAgentName(id?: string) {
  return mockAgents.find((a) => a.id === id)?.name ?? 'Unassigned'
}

export function getCustomerName(id: string) {
  return mockCustomers.find((c) => c.id === id)?.name ?? 'Unknown'
}

export function getClientName(id: string) {
  return mockISPClients.find((c) => c.id === id)?.name ?? 'Unknown'
}

export function getPlanName(id: string) {
  return mockServicePlans.find((p) => p.id === id)?.name ?? 'Unknown'
}
