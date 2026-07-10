import { Badge } from '@/components/ui/badge'

export default function RiskBadge({ severity }: { severity: 'green' | 'yellow' | 'orange' | 'red' }) {
  const map = {
    green: { label: '正常', className: 'bg-green-100 text-green-800' },
    yellow: { label: '警戒', className: 'bg-yellow-100 text-yellow-800' },
    orange: { label: '危险', className: 'bg-orange-100 text-orange-800' },
    red: { label: '紧急', className: 'bg-red-100 text-red-800' },
  }
  const { label, className } = map[severity]
  return <Badge className={className}>{label}</Badge>
}
