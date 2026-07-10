import { useEffect, useState } from 'react'
import type { MpesaPayment } from '@/types'
import { mockPayments } from '@/lib/mock-data'

export function usePaymentsSocket() {
  const [payments, setPayments] = useState<MpesaPayment[]>(mockPayments)

  useEffect(() => {
    const interval = setInterval(() => {
      const newPayment: MpesaPayment = {
        id: `pay-${Date.now()}`,
        transactionRef: `TXN${Math.random().toString(36).slice(2, 10).toUpperCase()}`,
        mpesaCode: `QG${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        amount: Math.floor(Math.random() * 5000) + 1500,
        currency: 'KES',
        status: 'pending',
        phoneNumber: `2547${Math.floor(Math.random() * 90000000 + 10000000)}`,
        timestamp: new Date().toISOString(),
      }
      setPayments((prev) => [newPayment, ...prev])
    }, 30000)

    return () => clearInterval(interval)
  }, [])

  const matchToClient = (paymentId: string, clientId: string) => {
    setPayments((prev) =>
      prev.map((p) =>
        p.id === paymentId
          ? {
              ...p,
              clientId,
              status: 'confirmed' as const,
              matchedAt: new Date().toISOString(),
              matchedBy: 'current-user',
            }
          : p,
      ),
    )
  }

  return { payments, matchToClient }
}
