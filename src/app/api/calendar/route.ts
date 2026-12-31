import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function GET(req: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const type = searchParams.get('type')

  const events = await prisma.calendarEvent.findMany({
    where: type ? { calendarType: type as 'WORKLOG_CAL' | 'PURCHASE_ORDER' | 'ANNUAL_LEAVE' } : undefined,
    include: { user: { select: { id: true, name: true, position: true } } },
    orderBy: { date: 'asc' },
  })
  return NextResponse.json(events)
}

export async function POST(req: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { title, date, description, calendarType } = body

  if (!title || !date) {
    return NextResponse.json({ error: '제목과 날짜는 필수입니다.' }, { status: 400 })
  }

  const isAdmin = session.user.role === 'ADMIN'
  if ((calendarType === 'PURCHASE_ORDER' || calendarType === 'ANNUAL_LEAVE') && !isAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const event = await prisma.calendarEvent.create({
    data: {
      title,
      date,
      description: description || null,
      calendarType: calendarType || 'WORKLOG_CAL',
      userId: session.user.id,
    },
    include: { user: { select: { id: true, name: true, position: true } } },
  })
  return NextResponse.json(event)
}
