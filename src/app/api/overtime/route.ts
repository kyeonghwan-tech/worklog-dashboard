import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function GET(req: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const isAdmin = session.user.role === 'ADMIN'
  const { searchParams } = new URL(req.url)
  const all = searchParams.get('all') === 'true'

  const requests = await prisma.overtimeRequest.findMany({
    where: isAdmin && all ? undefined : { userId: session.user.id },
    include: { user: { select: { id: true, name: true, department: true, position: true } } },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json(requests)
}

export async function POST(req: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { date, endTime, workContent } = await req.json()
  if (!date || !endTime || !workContent) {
    return NextResponse.json({ error: '날짜, 종료시간, 업무내용은 필수입니다.' }, { status: 400 })
  }

  const request = await prisma.overtimeRequest.create({
    data: { date, endTime, workContent, userId: session.user.id },
    include: { user: { select: { id: true, name: true, department: true, position: true } } },
  })
  return NextResponse.json(request)
}
