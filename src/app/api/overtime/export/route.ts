import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import { positionLabel } from '@/lib/utils'

export async function GET(req: Request) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(req.url)
  const month = searchParams.get('month') // e.g. 2024-01

  const where = month
    ? { date: { gte: `${month}-01`, lte: `${month}-31` } }
    : undefined

  const requests = await prisma.overtimeRequest.findMany({
    where,
    include: { user: { select: { id: true, name: true, department: true, position: true } } },
    orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
  })

  const statusLabel: Record<string, string> = {
    PENDING: '대기',
    APPROVED: '승인',
    REJECTED: '반려',
  }

  const rows = [
    ['이름', '직급', '부서', '날짜', '종료시간', '업무내용', '상태'],
    ...requests.map((r) => [
      r.user.name,
      positionLabel(r.user.position),
      r.user.department || '',
      r.date,
      r.endTime,
      r.workContent,
      statusLabel[r.status] || r.status,
    ]),
  ]

  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n')
  const bom = '\uFEFF'

  return new NextResponse(bom + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="overtime_${month || 'all'}.csv"`,
    },
  })
}
