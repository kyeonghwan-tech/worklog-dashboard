import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const projects = await prisma.bookProject.findMany({
    orderBy: { createdAt: 'desc' },
    include: { editor: { select: { id: true, name: true } } },
  })
  return NextResponse.json(projects)
}

export async function POST(req: Request) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { title, author, editorId, status, deadline, memo } = await req.json()
  if (!title) {
    return NextResponse.json({ error: '제목을 입력해주세요.' }, { status: 400 })
  }

  const project = await prisma.bookProject.create({
    data: {
      title,
      author: author || null,
      editorId: editorId || null,
      status: status || 'PLANNING',
      deadline: deadline || null,
      memo: memo || null,
    },
    include: { editor: { select: { id: true, name: true } } },
  })
  return NextResponse.json(project)
}
