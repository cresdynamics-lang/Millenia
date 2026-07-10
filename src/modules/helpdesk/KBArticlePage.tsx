import { useParams } from 'react-router-dom'
import { PageHeader } from '@/components/shared/PageHeader'
import { Card, CardContent } from '@/components/ui/card'
import { mockKBArticles } from '@/lib/mock-data'
import { formatDate } from '@/lib/utils'

function renderMarkdown(content: string) {
  return content.split('\n').map((line, i) => {
    if (line.startsWith('## ')) return <h2 key={i} className="text-lg font-semibold mt-4 mb-2">{line.slice(3)}</h2>
    if (line.startsWith('- **')) {
      const match = line.match(/- \*\*(.+?)\*\*: (.+)/)
      if (match) return <p key={i} className="text-sm ml-4">• <strong>{match[1]}</strong>: {match[2]}</p>
    }
    if (line.startsWith('- ')) return <p key={i} className="text-sm ml-4">• {line.slice(2)}</p>
    if (line.match(/^\d+\./)) return <p key={i} className="text-sm ml-4">{line}</p>
    if (line.trim() === '') return <br key={i} />
    return <p key={i} className="text-sm">{line}</p>
  })
}

export function KBArticlePage() {
  const { id } = useParams()
  const article = mockKBArticles.find((a) => a.id === id)
  if (!article) return <p>Article not found</p>

  return (
    <div>
      <PageHeader title={article.title} description={`${article.category} · Updated ${formatDate(article.updatedAt)}`} />
      <Card className="max-w-3xl">
        <CardContent className="pt-6 prose-sm">
          {renderMarkdown(article.content)}
        </CardContent>
      </Card>
    </div>
  )
}
