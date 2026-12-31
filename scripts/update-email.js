require('dotenv').config({ path: '.env.local' })
require('dotenv').config()

const { PrismaClient } = require('../src/generated/prisma/client')
const { PrismaPg } = require('@prisma/adapter-pg')

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter })

async function main() {
  const old = await prisma.user.findUnique({ where: { email: 'eyeykk@naver.com' } })
  if (old) {
    await prisma.user.update({ where: { email: 'eyeykk@naver.com' }, data: { email: 'eyeykkk@naver.com' } })
    console.log('✅ eyeykk@naver.com → eyeykkk@naver.com 업데이트 완료')
  } else {
    console.log('ℹ️  eyeykk@naver.com 사용자가 없습니다.')
  }
}

main().catch(console.error).finally(() => prisma.$disconnect())
