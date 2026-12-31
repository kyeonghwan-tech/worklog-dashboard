import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await req.json()
  const isAdmin = session.user.role === 'ADMIN'

  const existing = await prisma.overtimeRequest.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const isSelf = existing.userId === session.user.id

  if (isAdmin) {
    // Admin can approve/reject
    const { status } = body
    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return NextResponse.json({ error: '잘못된 상태값입니다.' }, { status: 400 })
    }
    const updated = await prisma.overtimeRequest.update({
      where: { id },
      data: { status },
      include: { user: { select: { id: true, name: true, department: true, position: true } } },
    })
    return NextResponse.json(updated)
  } else if (isSelf && existing.status === 'PENDING') {
    // Self can update content if PENDING
    const { date, endTime, workContent } = body
    const updated = await prisma.overtimeRequest.update({
      where: { id },
      data: { ...(date && { date }), ...(endTime && { endTime }), ...(workContent && { workContent }) },
      include: { user: { select: { id: true, name: true, department: true, position: true } } },
    })
    return NextResponse.json(updated)
  } else {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const existing = await prisma.overtimeRequest.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const isSelf = existing.userId === session.user.id
  const isAdmin = session.user.role === 'ADMIN'
  if (!isAdmin && !(isSelf && existing.status === 'PENDING')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  await prisma.overtimeRequest.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
