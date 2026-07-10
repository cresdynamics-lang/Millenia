export function hoursUntil(deadline: string | Date): number {
  const d = typeof deadline === 'string' ? new Date(deadline) : deadline
  return (d.getTime() - Date.now()) / (1000 * 60 * 60)
}
