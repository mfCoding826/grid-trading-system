import { useMemo, useState } from 'react'
import {
  useGlossaryTerms,
  saveGlossaryTerm,
  updateGlossaryTerm,
  deleteGlossaryTerm,
} from '@/hooks/useGlossaryTerms'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { GlossaryTerm } from '@/types'

const CATEGORIES = ['策略', '风险', '指标', '操作'] as const

type Category = (typeof CATEGORIES)[number]

type TermForm = Omit<GlossaryTerm, 'id'>

const emptyForm: TermForm = {
  term: '',
  pinyin: '',
  category: '策略',
  definition: '',
  example: '',
  source: '',
  relatedTerms: [],
}

export default function Glossary() {
  const { terms } = useGlossaryTerms()
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<Category | '全部'>('全部')
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<TermForm>(emptyForm)

  const filteredTerms = useMemo(() => {
    const q = search.trim().toLowerCase()
    return terms.filter((t) => {
      const matchesCategory = categoryFilter === '全部' || t.category === categoryFilter
      const matchesSearch =
        !q ||
        t.term.toLowerCase().includes(q) ||
        t.definition.toLowerCase().includes(q)
      return matchesCategory && matchesSearch
    })
  }, [terms, search, categoryFilter])

  function openAdd() {
    setEditingId(null)
    setForm(emptyForm)
    setOpen(true)
  }

  function openEdit(term: GlossaryTerm) {
    setEditingId(term.id)
    setForm({
      term: term.term,
      pinyin: term.pinyin ?? '',
      category: term.category as Category,
      definition: term.definition,
      example: term.example,
      source: term.source ?? '',
      relatedTerms: term.relatedTerms,
    })
    setOpen(true)
  }

  function updateField<K extends keyof TermForm>(key: K, value: TermForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const payload: TermForm = {
      ...form,
      relatedTerms: Array.isArray(form.relatedTerms)
        ? form.relatedTerms.map((r) => (typeof r === 'string' ? r.trim() : '')).filter(Boolean)
        : String(form.relatedTerms)
            .split(',')
            .map((r) => r.trim())
            .filter(Boolean),
    }
    if (editingId) {
      await updateGlossaryTerm(editingId, payload)
    } else {
      await saveGlossaryTerm(payload)
    }
    setOpen(false)
  }

  async function handleDelete(id: string) {
    if (window.confirm('确定要删除这个术语吗？')) {
      await deleteGlossaryTerm(id)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="名词解释">
        <Button onClick={openAdd}>添加术语</Button>
      </PageHeader>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          placeholder="搜索术语或定义..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:flex-1"
        />
        <Select value={categoryFilter} onValueChange={(v) => setCategoryFilter(v as Category | '全部')}>
          <SelectTrigger className="w-full sm:w-40" aria-label="按分类筛选">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="全部">全部</SelectItem>
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>{c}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredTerms.map((term) => (
          <Card key={term.id} className="flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-xl">{term.term}</CardTitle>
                  {term.pinyin ? (
                    <p className="text-sm text-muted-foreground">{term.pinyin}</p>
                  ) : null}
                </div>
                <Badge variant="outline">{term.category}</Badge>
              </div>
            </CardHeader>
            <CardContent className="flex-1 space-y-3">
              <div>
                <p className="text-sm font-medium">定义</p>
                <p className="text-sm text-muted-foreground">{term.definition}</p>
              </div>
              <div>
                <p className="text-sm font-medium">示例</p>
                <p className="text-sm text-muted-foreground">{term.example}</p>
              </div>
              {term.source ? (
                <div>
                  <p className="text-sm font-medium">来源</p>
                  <p className="text-sm text-muted-foreground">{term.source}</p>
                </div>
              ) : null}
              {term.relatedTerms.length > 0 ? (
                <div>
                  <p className="text-sm font-medium">相关术语</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {term.relatedTerms.map((r) => (
                      <Badge key={r} variant="secondary">{r}</Badge>
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
            <CardFooter className="justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => openEdit(term)}>编辑</Button>
              <Button variant="destructive" size="sm" onClick={() => handleDelete(term.id)}>删除</Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      {filteredTerms.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground">未找到匹配的术语</p>
      ) : null}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>{editingId ? '编辑术语' : '添加术语'}</DialogTitle>
              <DialogDescription>
                填写术语信息，保存后即可在名词解释页面查看。
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="term">术语</Label>
                <Input
                  id="term"
                  value={form.term}
                  onChange={(e) => updateField('term', e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="pinyin">拼音（可选）</Label>
                <Input
                  id="pinyin"
                  value={form.pinyin}
                  onChange={(e) => updateField('pinyin', e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="category">分类</Label>
                <Select
                  value={form.category}
                  onValueChange={(v) => updateField('category', v as Category)}
                >
                  <SelectTrigger id="category" aria-label="选择分类">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="definition">定义</Label>
                <Input
                  id="definition"
                  value={form.definition}
                  onChange={(e) => updateField('definition', e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="example">示例</Label>
                <Input
                  id="example"
                  value={form.example}
                  onChange={(e) => updateField('example', e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="source">来源（可选）</Label>
                <Input
                  id="source"
                  value={form.source}
                  onChange={(e) => updateField('source', e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="relatedTerms">相关术语（用逗号分隔）</Label>
                <Input
                  id="relatedTerms"
                  value={form.relatedTerms.join(', ')}
                  onChange={(e) =>
                    updateField(
                      'relatedTerms',
                      e.target.value.split(',').map((s) => s.trim())
                    )
                  }
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>取消</Button>
              <Button type="submit">保存</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
