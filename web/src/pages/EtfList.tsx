import { useState } from 'react'
import { useEtfs, addEtf, removeEtf } from '@/hooks/useEtfs'
import PageHeader from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'

export default function EtfList() {
  const { etfs } = useEtfs()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ code: '', name: '', category: '宽基', note: '' })

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    await addEtf({ ...form, scale: undefined, avgTurnover: undefined, priceRange: undefined })
    setForm({ code: '', name: '', category: '宽基', note: '' })
    setOpen(false)
  }

  return (
    <div className="space-y-4">
      <PageHeader title="标的管理">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>新增 ETF</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>新增 ETF</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="code">代码</Label>
                <Input id="code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
              </div>
              <div>
                <Label htmlFor="name">名称</Label>
                <Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div>
                <Label htmlFor="category">类别</Label>
                <Input id="category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="note">备注</Label>
                <Input id="note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
              </div>
              <Button type="submit" className="w-full">保存</Button>
            </form>
          </DialogContent>
        </Dialog>
      </PageHeader>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>代码</TableHead>
            <TableHead>名称</TableHead>
            <TableHead>类别</TableHead>
            <TableHead className="text-right">操作</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {etfs.map((etf) => (
            <TableRow key={etf.id}>
              <TableCell className="font-medium">{etf.code}</TableCell>
              <TableCell>{etf.name}</TableCell>
              <TableCell>{etf.category}</TableCell>
              <TableCell className="text-right">
                <Button variant="ghost" size="sm" onClick={() => removeEtf(etf.id)}>删除</Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
