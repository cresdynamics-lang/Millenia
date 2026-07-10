import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export function useBudgetHolders() {
  return useQuery({ queryKey: ['budget-holders'], queryFn: () => api.getBudgetHolders() })
}

export function useRequisitions(params?: Record<string, string>) {
  return useQuery({
    queryKey: ['requisitions', params],
    queryFn: () => api.getRequisitions(params),
  })
}

export function useRequisition(id: string) {
  return useQuery({
    queryKey: ['requisitions', id],
    queryFn: () => api.getRequisition(id),
    enabled: !!id,
  })
}

export function usePurchaseOrders() {
  return useQuery({ queryKey: ['purchase-orders'], queryFn: () => api.getPurchaseOrders() })
}

export function useInventory(lowStock?: boolean) {
  return useQuery({
    queryKey: ['inventory', lowStock],
    queryFn: () => api.getInventory(lowStock),
  })
}

export function useAssets(params?: Record<string, string>) {
  return useQuery({
    queryKey: ['assets', params],
    queryFn: () => api.getAssets(params),
  })
}

export function usePendingTransfers() {
  return useQuery({
    queryKey: ['pending-transfers'],
    queryFn: () => api.getPendingAssetTransfers(),
  })
}

export function useApproveRequisition() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.approveRequisition(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['requisitions'] }),
  })
}

export function useRejectRequisition() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api.rejectRequisition(id, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['requisitions'] }),
  })
}

export function useAcceptTransfer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.acceptAssetTransfer(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pending-transfers'] })
      qc.invalidateQueries({ queryKey: ['assets'] })
    },
  })
}

export function useDisputeTransfer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api.disputeAssetTransfer(id, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['pending-transfers'] }),
  })
}
