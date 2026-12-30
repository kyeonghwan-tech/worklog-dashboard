import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params
  const { title, author, editorId, status, deadline, memo } = await req.json()
  const data: Record<string, unknown> = {}
  if (title !== undefined) data.title = title
  if (author !== undefined) data.author = author
  if (editorId !== undefined) data.editorId = editorId || null
  if (status !== undefined) data.status = status
  if (deadline !== undefined) data.deadline = deadline
  if (memo !== undefined) data.memo = memo

  const project = await prisma.bookProject.update({
    where: { id },
    data,
    include: { editor: { select: { id: true, name: true } } },
  })
  return NextResponse.json(project)
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params
  await prisma.bookProject.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
