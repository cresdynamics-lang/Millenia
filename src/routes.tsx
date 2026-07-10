import { Routes, Route, Navigate } from 'react-router-dom'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { AppShell } from '@/layouts/AppShell'
import { RoleHomeRedirect } from '@/components/shared/RoleHomeRedirect'
import { LoginPage } from '@/modules/auth/LoginPage'
import { ForgotPasswordPage } from '@/modules/auth/ForgotPasswordPage'
import { LeadsListPage } from '@/modules/crm/LeadsListPage'
import { LeadDetailPage } from '@/modules/crm/LeadDetailPage'
import { OpportunitiesPage } from '@/modules/crm/OpportunitiesPage'
import { QuotesListPage } from '@/modules/crm/QuotesListPage'
import { QuoteBuilderPage } from '@/modules/crm/QuoteBuilderPage'
import { CustomersListPage } from '@/modules/crm/CustomersListPage'
import { CustomerDetailPage } from '@/modules/crm/CustomerDetailPage'
import { FinanceDashboardPage } from '@/modules/finance/FinanceDashboardPage'
import { InvoicesListPage } from '@/modules/finance/InvoicesListPage'
import { InvoiceBuilderPage } from '@/modules/finance/InvoiceBuilderPage'
import { InvoiceDetailPage } from '@/modules/finance/InvoiceDetailPage'
import { GLPage } from '@/modules/finance/GLPage'
import { APARPage } from '@/modules/finance/APARPage'
import { ISPClientsPage } from '@/modules/isp/ISPClientsPage'
import { ServicePlansPage } from '@/modules/isp/ServicePlansPage'
import { BillingStatementsPage } from '@/modules/isp/BillingStatementsPage'
import { BillingStatementDetailPage } from '@/modules/isp/BillingStatementDetailPage'
import { PaymentsPage } from '@/modules/isp/PaymentsPage'
import { TicketsListPage } from '@/modules/helpdesk/TicketsListPage'
import { TicketDetailPage } from '@/modules/helpdesk/TicketDetailPage'
import { KBListPage } from '@/modules/helpdesk/KBListPage'
import { KBArticlePage } from '@/modules/helpdesk/KBArticlePage'
import { UsersSettingsPage } from '@/modules/settings/UsersSettingsPage'
import { CurrencySettingsPage } from '@/modules/settings/CurrencySettingsPage'
import { RequisitionQueuePage } from '@/modules/supply-chain/RequisitionQueuePage'
import { RequisitionFormPage } from '@/modules/supply-chain/RequisitionFormPage'
import { RequisitionDetailPage } from '@/modules/supply-chain/RequisitionDetailPage'
import { PurchaseOrdersPage } from '@/modules/supply-chain/PurchaseOrdersPage'
import { InventoryDashboardPage } from '@/modules/supply-chain/InventoryDashboardPage'
import { AssetRegisterPage } from '@/modules/supply-chain/AssetRegisterPage'
import { BudgetManagementPage } from '@/modules/supply-chain/BudgetManagementPage'
import { AcceptanceInboxPage } from '@/modules/supply-chain/AcceptanceInboxPage'
import { ProjectsListPage } from '@/modules/projects/ProjectsListPage'
import { ProjectDetailPage } from '@/modules/projects/ProjectDetailPage'
import { TimesheetPage } from '@/modules/projects/TimesheetPage'
import { TimesheetApprovalsPage } from '@/modules/projects/TimesheetApprovalsPage'
import { AgentDirectoryPage } from '@/modules/sales-agents/AgentDirectoryPage'
import { CommissionStructurePage } from '@/modules/sales-agents/CommissionStructurePage'
import { AgentDashboardPage } from '@/modules/sales-agents/AgentDashboardPage'
import { ManagerDashboardPage } from '@/modules/sales-agents/ManagerDashboardPage'
import { CommissionStatementPage } from '@/modules/sales-agents/CommissionStatementPage'
import { LeadAssignmentRulesPage } from '@/modules/sales-agents/LeadAssignmentRulesPage'
import { BDPipelinePage } from '@/modules/bd/BDPipelinePage'
import { PartnerDetailPage } from '@/modules/bd/PartnerDetailPage'
import { BDDashboardPage } from '@/modules/bd/BDDashboardPage'
import { ContentCalendarPage } from '@/modules/marketing/ContentCalendarPage'
import { CampaignsPage } from '@/modules/marketing/CampaignsPage'
import { CampaignDetailPage } from '@/modules/marketing/CampaignDetailPage'
import { EffortDistributionPage } from '@/modules/marketing/EffortDistributionPage'
import { BrandAssetsPage } from '@/modules/marketing/BrandAssetsPage'
import { NetworkStatusPage } from '@/modules/network/NetworkStatusPage'
import { NetworkSiteDetailPage } from '@/modules/network/NetworkSiteDetailPage'
import { NetworkAlertsPage } from '@/modules/network/NetworkAlertsPage'
import { MaintenanceWindowsPage } from '@/modules/network/MaintenanceWindowsPage'
import { UptimeReportPage } from '@/modules/network/UptimeReportPage'
import { OperationsDashboardPage } from '@/modules/operations/OperationsDashboardPage'
import { StatutoryRemittancesPage } from '@/modules/hr/StatutoryRemittancesPage'
import { EmployeeDirectoryPage } from '@/modules/hr/EmployeeDirectoryPage'
import { EmployeeProfilePage } from '@/modules/hr/EmployeeProfilePage'
import { PayrollRunsPage } from '@/modules/hr/PayrollRunsPage'
import { PayrollRunDetailPage } from '@/modules/hr/PayrollRunDetailPage'
import { LeaveManagementPage } from '@/modules/hr/LeaveManagementPage'
import { AttendancePage } from '@/modules/hr/AttendancePage'
import { RecruitmentPage } from '@/modules/hr/RecruitmentPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<RoleHomeRedirect />} />
          <Route path="dashboard" element={<OperationsDashboardPage />} />
          <Route path="operations" element={<OperationsDashboardPage />} />
          {/* CRM */}
          <Route path="crm/leads" element={<LeadsListPage />} />
          <Route path="crm/leads/:id" element={<LeadDetailPage />} />
          <Route path="crm/opportunities" element={<OpportunitiesPage />} />
          <Route path="crm/quotes" element={<QuotesListPage />} />
          <Route path="crm/quotes/new" element={<QuoteBuilderPage />} />
          <Route path="crm/quotes/:id" element={<QuoteBuilderPage />} />
          <Route path="crm/customers" element={<CustomersListPage />} />
          <Route path="crm/customers/:id" element={<CustomerDetailPage />} />
          <Route path="crm/agents" element={<Navigate to="/sales-agents" replace />} />
          {/* Finance */}
          <Route path="finance" element={<FinanceDashboardPage />} />
          <Route path="finance/invoices" element={<InvoicesListPage />} />
          <Route path="finance/invoices/new" element={<InvoiceBuilderPage />} />
          <Route path="finance/invoices/:id" element={<InvoiceDetailPage />} />
          <Route path="finance/gl" element={<GLPage />} />
          <Route path="finance/ap-ar" element={<APARPage />} />
          {/* ISP Billing */}
          <Route path="isp/clients" element={<ISPClientsPage />} />
          <Route path="isp/clients/:id" element={<ISPClientsPage />} />
          <Route path="isp/plans" element={<ServicePlansPage />} />
          <Route path="isp/billing" element={<BillingStatementsPage />} />
          <Route path="isp/billing/:id" element={<BillingStatementDetailPage />} />
          <Route path="isp/payments" element={<PaymentsPage />} />
          {/* Help Desk */}
          <Route path="helpdesk/tickets" element={<TicketsListPage />} />
          <Route path="helpdesk/tickets/:id" element={<TicketDetailPage />} />
          <Route path="helpdesk/kb" element={<KBListPage />} />
          <Route path="helpdesk/kb/:id" element={<KBArticlePage />} />
          {/* Settings */}
          <Route path="settings/users" element={<UsersSettingsPage />} />
          <Route path="settings/currency" element={<CurrencySettingsPage />} />
          {/* Supply Chain — Phase 2 */}
          <Route path="supply-chain/requisitions" element={<RequisitionQueuePage />} />
          <Route path="supply-chain/requisitions/new" element={<RequisitionFormPage />} />
          <Route path="supply-chain/requisitions/:id" element={<RequisitionDetailPage />} />
          <Route path="supply-chain/purchase-orders" element={<PurchaseOrdersPage />} />
          <Route path="supply-chain/inventory" element={<InventoryDashboardPage />} />
          <Route path="supply-chain/assets" element={<AssetRegisterPage />} />
          <Route path="supply-chain/budgets" element={<BudgetManagementPage />} />
          <Route path="acceptance" element={<AcceptanceInboxPage />} />
          {/* Projects — Phase 2 */}
          <Route path="projects" element={<ProjectsListPage />} />
          <Route path="projects/:id" element={<ProjectDetailPage />} />
          <Route path="projects/timesheets" element={<TimesheetPage />} />
          <Route path="projects/timesheets/approvals" element={<TimesheetApprovalsPage />} />
          {/* Sales Agents — Phase 2 */}
          <Route path="sales-agents" element={<AgentDirectoryPage />} />
          <Route path="sales-agents/dashboard" element={<AgentDashboardPage />} />
          <Route path="sales-agents/manager" element={<ManagerDashboardPage />} />
          <Route path="sales-agents/structures" element={<CommissionStructurePage />} />
          <Route path="sales-agents/statement" element={<CommissionStatementPage />} />
          <Route path="sales-agents/assignment-rules" element={<LeadAssignmentRulesPage />} />
          {/* BD Pipeline — Phase 3 */}
          <Route path="bd" element={<BDPipelinePage />} />
          <Route path="bd/dashboard" element={<BDDashboardPage />} />
          <Route path="bd/partners/:id" element={<PartnerDetailPage />} />
          {/* Marketing — Phase 3 */}
          <Route path="marketing/calendar" element={<ContentCalendarPage />} />
          <Route path="marketing/campaigns" element={<CampaignsPage />} />
          <Route path="marketing/campaigns/:id" element={<CampaignDetailPage />} />
          <Route path="marketing/effort" element={<EffortDistributionPage />} />
          <Route path="marketing/assets" element={<BrandAssetsPage />} />
          {/* Network Monitoring — Phase 3 */}
          <Route path="network" element={<NetworkStatusPage />} />
          <Route path="network/sites/:id" element={<NetworkSiteDetailPage />} />
          <Route path="network/alerts" element={<NetworkAlertsPage />} />
          <Route path="network/maintenance" element={<MaintenanceWindowsPage />} />
          <Route path="network/uptime-report" element={<UptimeReportPage />} />
          {/* HR — Phase 4 (native, no FaidiHR) */}
          <Route path="hr/employees" element={<EmployeeDirectoryPage />} />
          <Route path="hr/employees/:id" element={<EmployeeProfilePage />} />
          <Route path="hr/payroll" element={<PayrollRunsPage />} />
          <Route path="hr/payroll/:id" element={<PayrollRunDetailPage />} />
          <Route path="hr/remittances" element={<StatutoryRemittancesPage />} />
          <Route path="hr/leave" element={<LeaveManagementPage />} />
          <Route path="hr/attendance" element={<AttendancePage />} />
          <Route path="hr/recruitment" element={<RecruitmentPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}
