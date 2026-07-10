import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { api } from '@/lib/api'

export function BrandAssetsPage() {
  const { data, isError } = useQuery({ queryKey: ['brand-assets'], queryFn: () => api.getBrandAssets() })
  const assets = (data?.data ?? []) as Record<string, unknown>[]

  return (
    <div>
      <PageHeader title="Brand Asset Library" description="Logos, templates, imagery, and guidelines by business unit" />
      {isError && <p className="mb-4 text-sm text-warning">Connect API for live data.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {assets.map((a) => (
          <Card key={String(a.id)}>
            <CardContent className="pt-6">
              <div className="mb-3 flex h-24 items-center justify-center rounded bg-neutral-100 text-neutral-400 text-xs">
                {String(a.category) === 'imagery' ? '🖼 Preview' : '📄 Asset'}
              </div>
              <p className="font-medium text-sm">{String(a.name)}</p>
              <div className="mt-2 flex gap-2">
                <Badge variant="neutral" className="capitalize">{String(a.category)}</Badge>
                {a.business_unit_name != null && <Badge variant="primary">{String(a.business_unit_name)}</Badge>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      {assets.length === 0 && <p className="text-sm text-neutral-500">No brand assets uploaded yet.</p>}
    </div>
  )
}
