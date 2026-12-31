import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function POST(req: Request) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { email } = await req.json()
  if (!email) return NextResponse.json({ error: '이메일을 입력해주세요.' }, { status: 400 })

  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)

  const invitation = await prisma.invitation.create({
    data: {
      email,
      expiresAt,
      createdById: session.user.id,
    },
  })

  return NextResponse.json({ token: invitation.token, email: invitation.email, expiresAt: invitation.expiresAt })
}

export async function GET(req: Request) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const invitations = await prisma.invitation.findMany({
    orderBy: { createdAt: 'desc' },
    take: 20,
  })
  return NextResponse.json(invitations)
}
