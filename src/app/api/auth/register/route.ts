import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'

export async function POST(req: Request) {
  const { name, email, password, department, token } = await req.json()

  if (!name || !email || !password) {
    return NextResponse.json({ error: '필수 항목을 입력해주세요.' }, { status: 400 })
  }

  // If token provided, validate invitation
  if (token) {
    const invitation = await prisma.invitation.findUnique({ where: { token } })
    if (!invitation) return NextResponse.json({ error: '유효하지 않은 초대 링크입니다.' }, { status: 400 })
    if (invitation.used) return NextResponse.json({ error: '이미 사용된 초대 링크입니다.' }, { status: 400 })
    if (invitation.expiresAt < new Date()) return NextResponse.json({ error: '만료된 초대 링크입니다.' }, { status: 400 })

    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) return NextResponse.json({ error: '이미 사용 중인 이메일입니다.' }, { status: 400 })

    const hashed = await bcrypt.hash(password, 12)
    await prisma.user.create({
      data: {
        name,
        email,
        password: hashed,
        department: department || null,
        status: 'ACTIVE',
      },
    })

    await prisma.invitation.update({ where: { token }, data: { used: true } })
    return NextResponse.json({ ok: true })
  }

  // No token: normal registration, PENDING status
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    return NextResponse.json({ error: '이미 사용 중인 이메일입니다.' }, { status: 400 })
  }

  const hashed = await bcrypt.hash(password, 12)
  await prisma.user.create({
    data: {
      name,
      email,
      password: hashed,
      department: department || null,
      status: 'PENDING',
    },
  })

  return NextResponse.json({ ok: true })
}
