import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export function useProject(id: string) {
  return useQuery({ queryKey: ['project', id], queryFn: () => api.getProject(id), enabled: !!id })
}

export function useProjectTasks(projectId: string) {
  return useQuery({ queryKey: ['project-tasks', projectId], queryFn: () => api.getProjectTasks(projectId), enabled: !!projectId })
}

export function useUpdateTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Record<string, unknown> & { projectId?: string } }) => {
      const { projectId, ...apiBody } = body
      await api.patchTask(id, apiBody)
      return projectId
    },
    onSuccess: (projectId) => {
      if (projectId) qc.invalidateQueries({ queryKey: ['project-tasks', projectId] })
      else qc.invalidateQueries({ queryKey: ['project-tasks'] })
    },
  })
}

export function useTimesheets(params?: Record<string, string>) {
  return useQuery({ queryKey: ['timesheets', params], queryFn: () => api.getTimesheets(params) })
}

export function useCreateTimesheet() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.createTimesheet(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['timesheets'] }),
  })
}

export function useSubmitTimesheet() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.submitTimesheet(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['timesheets'] }),
  })
}

export function useApproveTimesheet() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.approveTimesheet(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['timesheets'] }),
  })
}

export function useProjectProgressReport(projectId: string) {
  return useQuery({
    queryKey: ['project-progress', projectId],
    queryFn: () => api.getProjectProgressReport(projectId),
    enabled: !!projectId,
  })
}

export function usePendingTaskHandoffs() {
  return useQuery({ queryKey: ['task-handoffs-pending'], queryFn: () => api.getPendingTaskHandoffs() })
}

export function useAcceptTaskHandoff() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (taskId: string) => api.acceptTaskHandoff(taskId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['task-handoffs-pending'] })
      qc.invalidateQueries({ queryKey: ['project-tasks'] })
    },
  })
}
