import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const announcements = await prisma.announcement.findMany({
    orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
    include: { user: { select: { id: true, name: true } } },
  })
  return NextResponse.json(announcements)
}

export async function POST(req: Request) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { title, content, isPinned } = await req.json()
  if (!title || !content) {
    return NextResponse.json({ error: '제목과 내용을 입력해주세요.' }, { status: 400 })
  }

  const announcement = await prisma.announcement.create({
    data: { title, content, isPinned: !!isPinned, userId: session.user.id },
    include: { user: { select: { id: true, name: true } } },
  })
  return NextResponse.json(announcement)
}
