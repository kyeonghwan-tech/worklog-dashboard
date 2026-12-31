import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const token = searchParams.get('token')

  if (!token) return NextResponse.json({ error: '토큰이 없습니다.' }, { status: 400 })

  const invitation = await prisma.invitation.findUnique({ where: { token } })
  if (!invitation) return NextResponse.json({ error: '유효하지 않은 초대 링크입니다.' }, { status: 404 })
  if (invitation.used) return NextResponse.json({ error: '이미 사용된 초대 링크입니다.' }, { status: 400 })
  if (invitation.expiresAt < new Date()) return NextResponse.json({ error: '만료된 초대 링크입니다.' }, { status: 400 })

  return NextResponse.json({ email: invitation.email, token: invitation.token })
}
