import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/shared/PageHeader'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Card, CardContent } from '@/components/ui/card'
import { mockKBArticles } from '@/lib/mock-data'
import { formatDate } from '@/lib/utils'

export function KBListPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')

  const categories = [...new Set(mockKBArticles.map((a) => a.category))]
  const filtered = mockKBArticles.filter((a) => {
    if (category && a.category !== category) return false
    if (search && !a.title.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  return (
    <div>
      <PageHeader title="Knowledge Base" description="Self-service articles and documentation" />
      <div className="mb-4 flex flex-wrap gap-3">
        <Input placeholder="Search articles..." value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-sm" />
        <Select value={category} onChange={(e) => setCategory(e.target.value)} label="Category">
          <option value="">All Categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((article) => (
          <Card key={article.id} className="cursor-pointer" onClick={() => navigate(`/helpdesk/kb/${article.id}`)}>
            <CardContent className="pt-6">
              <p className="text-xs font-medium text-primary">{article.category}</p>
              <h3 className="mt-1 font-semibold">{article.title}</h3>
              <p className="mt-2 text-xs text-neutral-400">Updated {formatDate(article.updatedAt)}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
