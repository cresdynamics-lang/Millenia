const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001/api'

class ApiClient {
  private accessToken: string | null = null
  private refreshToken: string | null = null

  setTokens(access: string, refresh: string) {
    this.accessToken = access
    this.refreshToken = refresh
    localStorage.setItem('millenia-tokens', JSON.stringify({ access, refresh }))
  }

  loadTokens() {
    const stored = localStorage.getItem('millenia-tokens')
    if (stored) {
      const { access, refresh } = JSON.parse(stored)
      this.accessToken = access
      this.refreshToken = refresh
    }
  }

  clearTokens() {
    this.accessToken = null
    this.refreshToken = null
    localStorage.removeItem('millenia-tokens')
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    this.loadTokens()
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    }
    if (this.accessToken) headers.Authorization = `Bearer ${this.accessToken}`

    let res = await fetch(`${API_BASE}${path}`, { ...options, headers })

    if (res.status === 401 && this.refreshToken) {
      const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: this.refreshToken }),
      })
      if (refreshRes.ok) {
        const data = await refreshRes.json()
        this.setTokens(data.accessToken, data.refreshToken)
        headers.Authorization = `Bearer ${data.accessToken}`
        res = await fetch(`${API_BASE}${path}`, { ...options, headers })
      }
    }

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }))
      throw new Error(err.error ?? 'Request failed')
    }
    return res.json()
  }

  login(email: string, password: string) {
    return this.request<{ accessToken: string; refreshToken: string; user: unknown }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
  }

  logout() {
    return this.request('/auth/logout', { method: 'POST' })
  }

  getMe() {
    return this.request<{ user: unknown }>('/auth/me')
  }

  // CRM
  getLeads(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: unknown[] }>(`/leads${q}`)
  }

  getOpportunities() {
    return this.request<{ data: unknown[] }>('/opportunities')
  }

  patchOpportunity(id: string, body: Record<string, unknown>) {
    return this.request(`/opportunities/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
  }

  // Finance
  getInvoices() {
    return this.request<{ data: unknown[] }>('/finance/invoices')
  }

  getExchangeRates() {
    return this.request<{ data: unknown[] }>('/finance/exchange-rates')
  }

  // ISP
  getIspClients() {
    return this.request<{ data: unknown[] }>('/isp/clients')
  }

  getMpesaTransactions() {
    return this.request<{ data: unknown[] }>('/isp/mpesa/transactions').catch(() => ({ data: [] }))
  }

  // Help Desk
  getTickets(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: unknown[] }>(`/tickets${q}`)
  }

  // Supply Chain
  getBudgetHolders() {
    return this.request<{ data: Record<string, unknown>[] }>('/budget-holders')
  }

  getRequisitions(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/requisitions${q}`)
  }

  getRequisition(id: string) {
    return this.request<Record<string, unknown>>(`/requisitions/${id}`)
  }

  createRequisition(body: Record<string, unknown>) {
    return this.request('/requisitions', { method: 'POST', body: JSON.stringify(body) })
  }

  approveRequisition(id: string) {
    return this.request(`/requisitions/${id}/approve`, { method: 'PATCH' })
  }

  rejectRequisition(id: string, rejectionReason: string) {
    return this.request(`/requisitions/${id}/reject`, { method: 'PATCH', body: JSON.stringify({ rejectionReason }) })
  }

  resubmitRequisition(id: string, body: Record<string, unknown>) {
    return this.request(`/requisitions/${id}/resubmit`, { method: 'POST', body: JSON.stringify(body) })
  }

  getPurchaseOrders() {
    return this.request<{ data: Record<string, unknown>[] }>('/purchase-orders')
  }

  getInventory(lowStock?: boolean) {
    const q = lowStock ? '?low_stock=true' : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/inventory${q}`)
  }

  getAssets(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/assets${q}`)
  }

  getPendingAssetTransfers() {
    return this.request<{ data: Record<string, unknown>[] }>('/assets/transfers/pending')
  }

  acceptAssetTransfer(id: string) {
    return this.request(`/assets/transfers/${id}/accept`, { method: 'PATCH' })
  }

  disputeAssetTransfer(id: string, disputeReason: string) {
    return this.request(`/assets/transfers/${id}/dispute`, { method: 'PATCH', body: JSON.stringify({ disputeReason }) })
  }

  // Projects
  getProjects(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/projects${q}`)
  }

  getProject(id: string) {
    return this.request<Record<string, unknown>>(`/projects/${id}`)
  }

  getProjectTasks(projectId: string) {
    return this.request<{ data: Record<string, unknown>[] }>(`/projects/${projectId}/tasks`)
  }

  getPendingTaskHandoffs() {
    return this.request<{ data: Record<string, unknown>[] }>('/tasks/handoffs/pending')
  }

  acceptTaskHandoff(taskId: string) {
    return this.request(`/tasks/${taskId}/handoff/accept`, { method: 'PATCH' })
  }

  patchTask(id: string, body: Record<string, unknown>) {
    return this.request(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
  }

  createTimesheet(body: Record<string, unknown>) {
    return this.request('/timesheets', { method: 'POST', body: JSON.stringify(body) })
  }

  getTimesheets(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/timesheets${q}`)
  }

  submitTimesheet(id: string) {
    return this.request(`/timesheets/${id}/submit`, { method: 'PATCH' })
  }

  approveTimesheet(id: string) {
    return this.request(`/timesheets/${id}/approve`, { method: 'PATCH' })
  }

  getProjectProgressReport(projectId: string) {
    return this.request<Record<string, unknown>>(`/projects/${projectId}/reports/progress`)
  }

  // Sales Agents
  getAgents(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/agents${q}`)
  }

  getCommissionStructures(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/commission-structures${q}`)
  }

  createCommissionStructure(body: Record<string, unknown>) {
    return this.request('/commission-structures', { method: 'POST', body: JSON.stringify(body) })
  }

  getCommissions(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/commissions${q}`)
  }

  disputeCommission(id: string, reason: string) {
    return this.request(`/commissions/${id}/dispute`, { method: 'POST', body: JSON.stringify({ reason }) })
  }

  getAgentDashboard() {
    return this.request<Record<string, unknown>>('/sales-agents/dashboard/agent')
  }

  getManagerDashboard(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/sales-agents/dashboard/manager${q}`)
  }

  getLeadAssignmentRules(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/lead-assignment-rules${q}`)
  }

  createLeadAssignmentRule(body: Record<string, unknown>) {
    return this.request('/lead-assignment-rules', { method: 'POST', body: JSON.stringify(body) })
  }

  createLead(body: Record<string, unknown>) {
    return this.request('/leads', { method: 'POST', body: JSON.stringify(body) })
  }

  // BD Pipeline
  getBdPartners(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/bd/partners${q}`)
  }

  getBdPartner(id: string) {
    return this.request<Record<string, unknown>>(`/bd/partners/${id}`)
  }

  patchBdPartner(id: string, body: Record<string, unknown>) {
    return this.request(`/bd/partners/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
  }

  getBdDashboard() {
    return this.request<Record<string, unknown>>('/bd/dashboard')
  }

  getBdRenewalsUpcoming() {
    return this.request<{ data: Record<string, unknown>[] }>('/bd/renewals-upcoming')
  }

  uploadPartnerDocument(partnerId: string, body: Record<string, unknown>) {
    return this.request(`/bd/partners/${partnerId}/documents`, { method: 'POST', body: JSON.stringify(body) })
  }

  saveEquityStructure(body: Record<string, unknown>) {
    return this.request('/bd/equity-structures', { method: 'POST', body: JSON.stringify(body) })
  }

  logPartnerCommunication(partnerId: string, body: Record<string, unknown>) {
    return this.request(`/bd/partners/${partnerId}/communications`, { method: 'POST', body: JSON.stringify(body) })
  }

  createJvTracking(body: Record<string, unknown>) {
    return this.request('/bd/jv-tracking', { method: 'POST', body: JSON.stringify(body) })
  }

  // Marketing
  getCampaigns(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/marketing/campaigns${q}`)
  }

  getCampaign(id: string) {
    return this.request<Record<string, unknown>>(`/marketing/campaigns/${id}`)
  }

  getContentCalendar(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/marketing/content-calendar${q}`)
  }

  patchContentCalendarItem(id: string, body: Record<string, unknown>) {
    return this.request(`/marketing/content-calendar/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
  }

  getMarketingEffortDistribution(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ period: string; data: Record<string, unknown>[]; calculationMethod: string }>(`/marketing/effort-distribution${q}`)
  }

  getMarketingDashboard() {
    return this.request<Record<string, unknown>>('/marketing/dashboard')
  }

  getBrandAssets(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/marketing/brand-assets${q}`)
  }

  getMarketingAttribution(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/marketing/attribution${q}`)
  }

  // Network
  getNetworkStatus() {
    return this.request<{ data: Record<string, unknown>[] }>('/network/status')
  }

  getNetworkSites(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/network/sites${q}`)
  }

  getNetworkSite(id: string) {
    return this.request<Record<string, unknown>>(`/network/sites/${id}`)
  }

  getNetworkAlerts(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/network/alerts${q}`)
  }

  resolveNetworkAlert(id: string) {
    return this.request(`/network/alerts/${id}/resolve`, { method: 'PATCH' })
  }

  getMaintenanceWindows(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/network/maintenance-windows${q}`)
  }

  createMaintenanceWindow(body: Record<string, unknown>) {
    return this.request('/network/maintenance-windows', { method: 'POST', body: JSON.stringify(body) })
  }

  getUptimeReport(params: Record<string, string>) {
    return this.request<Record<string, unknown>>(`/network/uptime-report?${new URLSearchParams(params)}`)
  }

  // Operations Dashboard
  getOperationsDashboard() {
    return this.request<Record<string, unknown>>('/operations/dashboard')
  }

  // HR
  getHrEmployees(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/hr/employees${q}`)
  }

  getHrEmployee(id: string) {
    return this.request<Record<string, unknown>>(`/hr/employees/${id}`)
  }

  getPayrollRuns() {
    return this.request<{ data: Record<string, unknown>[] }>('/hr/payroll-runs')
  }

  createPayrollRun(body: Record<string, unknown>) {
    return this.request('/hr/payroll-runs', { method: 'POST', body: JSON.stringify(body) })
  }

  calculatePayrollRun(id: string) {
    return this.request(`/hr/payroll-runs/${id}/calculate`, { method: 'POST' })
  }

  getPayrollRun(id: string) {
    return this.request<Record<string, unknown>>(`/hr/payroll-runs/${id}`)
  }

  approvePayrollRun(id: string) {
    return this.request(`/hr/payroll-runs/${id}/approve`, { method: 'PATCH' })
  }

  getStatutoryRemittances(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/hr/statutory-remittances${q}`)
  }

  markRemittanceRemitted(id: string, referenceNumber: string) {
    return this.request(`/hr/statutory-remittances/${id}/mark-remitted`, { method: 'PATCH', body: JSON.stringify({ referenceNumber }) })
  }

  getLeaveApplications(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/hr/leave-applications${q}`)
  }

  approveLeaveApplication(id: string) {
    return this.request(`/hr/leave-applications/${id}/approve`, { method: 'PATCH' })
  }

  clockIn() {
    return this.request('/hr/attendance/clock-in', { method: 'POST', body: '{}' })
  }

  clockOut() {
    return this.request('/hr/attendance/clock-out', { method: 'POST', body: '{}' })
  }

  getApplicants(params?: Record<string, string>) {
    const q = params ? `?${new URLSearchParams(params)}` : ''
    return this.request<{ data: Record<string, unknown>[] }>(`/hr/applicants${q}`)
  }

  patchApplicantStage(id: string, stage: string) {
    return this.request(`/hr/applicants/${id}/stage`, { method: 'PATCH', body: JSON.stringify({ stage }) })
  }
}

export const api = new ApiClient()
