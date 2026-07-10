import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export function useAgents(params?: Record<string, string>) {
  return useQuery({ queryKey: ['agents', params], queryFn: () => api.getAgents(params) })
}

export function useCommissionStructures(agentId?: string) {
  const params = agentId ? { agent_id: agentId } : undefined
  return useQuery({ queryKey: ['commission-structures', agentId], queryFn: () => api.getCommissionStructures(params) })
}

export function useCreateCommissionStructure() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.createCommissionStructure(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['commission-structures'] }),
  })
}

export function useCommissions(params?: Record<string, string>) {
  return useQuery({ queryKey: ['commissions', params], queryFn: () => api.getCommissions(params) })
}

export function useAgentDashboard() {
  return useQuery({ queryKey: ['agent-dashboard'], queryFn: () => api.getAgentDashboard() })
}

export function useManagerDashboard(businessUnit?: string) {
  const params = businessUnit ? { business_unit: businessUnit } : undefined
  return useQuery({ queryKey: ['manager-dashboard', businessUnit], queryFn: () => api.getManagerDashboard(params) })
}

export function useLeadAssignmentRules(businessUnit?: string) {
  const params = businessUnit ? { business_unit: businessUnit } : undefined
  return useQuery({ queryKey: ['lead-assignment-rules', businessUnit], queryFn: () => api.getLeadAssignmentRules(params) })
}

export function useCreateLeadAssignmentRule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.createLeadAssignmentRule(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['lead-assignment-rules'] }),
  })
}

export function useDisputeCommission() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api.disputeCommission(id, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['commissions'] }),
  })
}
