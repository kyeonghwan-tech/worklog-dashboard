import dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })
dotenv.config()

import { PrismaClient } from '../src/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import bcrypt from 'bcryptjs'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

async function main() {
  // admin@hanbit.co.kr - update status to ACTIVE if exists, create if not
  const existing = await prisma.user.findUnique({ where: { email: 'admin@hanbit.co.kr' } })
  if (existing) {
    await prisma.user.update({ where: { email: 'admin@hanbit.co.kr' }, data: { status: 'ACTIVE' } })
    console.log('✅ admin@hanbit.co.kr status updated to ACTIVE')
  } else {
    const hashed = await bcrypt.hash('hanbit1234!', 12)
    await prisma.user.create({
      data: {
        name: '신지원',
        email: 'admin@hanbit.co.kr',
        password: hashed,
        role: 'ADMIN',
        department: '편집부',
        status: 'ACTIVE',
      },
    })
    console.log('✅ admin@hanbit.co.kr 생성 완료')
  }

  // eyeykkk@naver.com
  const existing2 = await prisma.user.findUnique({ where: { email: 'eyeykkk@naver.com' } })
  if (existing2) {
    await prisma.user.update({ where: { email: 'eyeykkk@naver.com' }, data: { status: 'ACTIVE' } })
    console.log('✅ eyeykkk@naver.com status updated to ACTIVE')
  } else {
    const hashed2 = await bcrypt.hash('hanbit1234!', 12)
    await prisma.user.create({
      data: {
        name: '관리자',
        email: 'eyeykkk@naver.com',
        password: hashed2,
        role: 'ADMIN',
        status: 'ACTIVE',
      },
    })
    console.log('✅ eyeykkk@naver.com 생성 완료')
    console.log('   이메일: eyeykkk@naver.com')
    console.log('   비밀번호: hanbit1234!')
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
