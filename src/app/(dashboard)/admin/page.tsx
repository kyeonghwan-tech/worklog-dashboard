'use client'

import { useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { todayStr, POSITION_LABELS } from '@/lib/utils'

interface User {
  id: string
  name: string
  email: string
  role: string
  department: string | null
  position: string | null
  status: string
}

interface Invitation {
  id: string
  email: string
  token: string
  used: boolean
  expiresAt: string
  createdAt: string
}

const ABSENCE_TYPES = [
  { value: 'FULL_DAY', label: '연차' },
  { value: 'HALF_DAY_AM', label: '오전 반차' },
  { value: 'HALF_DAY_PM', label: '오후 반차' },
]

const POSITION_OPTIONS = [
  { value: '', label: '직급 없음' },
  ...Object.entries(POSITION_LABELS).map(([value, label]) => ({ value, label })),
]

export default function AdminPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [users, setUsers] = useState<User[]>([])
  const [activeTab, setActiveTab] = useState<'members' | 'pending' | 'invitations'>('members')
  const [showForm, setShowForm] = useState(false)
  const [editUser, setEditUser] = useState<User | null>(null)
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'MEMBER', department: '', position: '' })
  const [absenceModal, setAbsenceModal] = useState<User | null>(null)
  const [absenceDate, setAbsenceDate] = useState(todayStr())
  const [absenceType, setAbsenceType] = useState('FULL_DAY')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // Invitation state
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteResult, setInviteResult] = useState<{ token: string; email: string } | null>(null)
  const [inviteError, setInviteError] = useState('')
  const [inviteSaving, setInviteSaving] = useState(false)
  const [copiedToken, setCopiedToken] = useState(false)

  useEffect(() => {
    if (session && session.user.role !== 'ADMIN') router.push('/')
  }, [session, router])

  useEffect(() => {
    fetch('/api/users').then((r) => r.json()).then((d) => setUsers(Array.isArray(d) ? d : []))
  }, [])

  useEffect(() => {
    if (activeTab === 'invitations') {
      fetch('/api/invitations').then((r) => r.json()).then((d) => setInvitations(Array.isArray(d) ? d : []))
    }
  }, [activeTab])

  const activeUsers = users.filter((u) => u.status === 'ACTIVE')
  const pendingUsers = users.filter((u) => u.status === 'PENDING')

  async function approveUser(id: string) {
    const res = await fetch(`/api/users/${id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'ACTIVE' }),
    })
    if (res.ok) { const updated = await res.json(); setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u))) }
  }

  async function rejectUser(id: string) {
    const res = await fetch(`/api/users/${id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'REJECTED' }),
    })
    if (res.ok) { const updated = await res.json(); setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u))) }
  }

  async function updatePosition(id: string, position: string) {
    const res = await fetch(`/api/users/${id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ position: position || null }),
    })
    if (res.ok) { const updated = await res.json(); setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u))) }
  }

  async function saveUser() {
    setError('')
    setSaving(true)
    if (editUser) {
      const body: Record<string, string | null> = {}
      if (form.name) body.name = form.name
      if (form.role) body.role = form.role
      if (form.department !== undefined) body.department = form.department
      if (form.password) body.password = form.password
      body.position = form.position || null

      const res = await fetch(`/api/users/${editUser.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      })
      if (res.ok) { const updated = await res.json(); setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u))); closeForm() }
      else { const d = await res.json(); setError(d.error || '수정 실패') }
    } else {
      const res = await fetch('/api/users', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      })
      if (res.ok) { const user = await res.json(); setUsers((prev) => [...prev, user]); closeForm() }
      else { const d = await res.json(); setError(d.error || '생성 실패') }
    }
    setSaving(false)
  }

  async function deleteUser(id: string) {
    if (!confirm('정말 삭제하시겠습니까?')) return
    await fetch(`/api/users/${id}`, { method: 'DELETE' })
    setUsers((prev) => prev.filter((u) => u.id !== id))
  }

  async function setAbsence() {
    setSaving(true)
    await fetch('/api/absences', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: absenceModal?.id, date: absenceDate, type: absenceType }),
    })
    setAbsenceModal(null)
    setSaving(false)
  }

  async function createInvitation(e: React.FormEvent) {
    e.preventDefault()
    setInviteError('')
    setInviteSaving(true)
    const res = await fetch('/api/invitations', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: inviteEmail }),
    })
    if (res.ok) {
      const data = await res.json()
      setInviteResult(data)
      setInvitations((prev) => [{ id: data.token, email: data.email, token: data.token, used: false, expiresAt: data.expiresAt, createdAt: new Date().toISOString() }, ...prev])
    } else {
      const d = await res.json()
      setInviteError(d.error || '초대 생성 실패')
    }
    setInviteSaving(false)
  }

  function getInviteLink(token: string) {
    return `${window.location.origin}/register?token=${token}`
  }

  async function copyLink(token: string) {
    await navigator.clipboard.writeText(getInviteLink(token))
    setCopiedToken(true)
    setTimeout(() => setCopiedToken(false), 2000)
  }

  function openEdit(user: User) {
    setEditUser(user)
    setForm({ name: user.name, email: user.email, password: '', role: user.role, department: user.department || '', position: user.position || '' })
    setShowForm(true)
    setError('')
  }

  function closeForm() {
    setShowForm(false)
    setEditUser(null)
    setForm({ name: '', email: '', password: '', role: 'MEMBER', department: '', position: '' })
    setError('')
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">팀원 관리</h1>
        {activeTab === 'members' && (
          <button onClick={() => { closeForm(); setShowForm(true) }} className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-xl">
            + 팀원 추가
          </button>
        )}
      </div>

      {/* 탭 */}
      <div className="flex gap-1 border-b border-gray-200">
        <button onClick={() => setActiveTab('members')} className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${activeTab === 'members' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>팀원 관리</button>
        <button onClick={() => setActiveTab('pending')} className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${activeTab === 'pending' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
          가입 승인
          {pendingUsers.length > 0 && <span className="bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5 leading-none">{pendingUsers.length}</span>}
        </button>
        <button onClick={() => setActiveTab('invitations')} className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${activeTab === 'invitations' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>✉️ 초대장 발송</button>
      </div>

      {/* 팀원 목록 탭 */}
      {activeTab === 'members' && (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-5 py-3 font-medium text-gray-600">이름</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600 hidden sm:table-cell">이메일</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600">직급</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600">역할</th>
                <th className="text-right px-5 py-3 font-medium text-gray-600">관리</th>
              </tr>
            </thead>
            <tbody>
              {activeUsers.map((user) => (
                <tr key={user.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-5 py-3 font-medium text-gray-800">
                    {user.name}
                    {user.department && <span className="ml-1 text-xs text-gray-400">{user.department}</span>}
                  </td>
                  <td className="px-5 py-3 text-gray-500 hidden sm:table-cell">{user.email}</td>
                  <td className="px-5 py-3">
                    <select
                      value={user.position || ''}
                      onChange={(e) => updatePosition(user.id, e.target.value)}
                      className="text-xs border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      {POSITION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-5 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${user.role === 'ADMIN' ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-100 text-gray-600'}`}>
                      {user.role === 'ADMIN' ? '팀장' : '팀원'}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="flex gap-2 justify-end">
                      <button onClick={() => { setAbsenceModal(user); setAbsenceDate(todayStr()) }} className="text-xs text-yellow-600 hover:underline">부재설정</button>
                      <button onClick={() => openEdit(user)} className="text-xs text-indigo-600 hover:underline">수정</button>
                      <button onClick={() => deleteUser(user.id)} className="text-xs text-red-400 hover:text-red-600">삭제</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 가입 승인 탭 */}
      {activeTab === 'pending' && (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          {pendingUsers.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-10">승인 대기 중인 가입 신청이 없습니다.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-5 py-3 font-medium text-gray-600">이름</th>
                  <th className="text-left px-5 py-3 font-medium text-gray-600 hidden sm:table-cell">이메일</th>
                  <th className="text-left px-5 py-3 font-medium text-gray-600 hidden sm:table-cell">부서</th>
                  <th className="text-right px-5 py-3 font-medium text-gray-600">처리</th>
                </tr>
              </thead>
              <tbody>
                {pendingUsers.map((user) => (
                  <tr key={user.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-5 py-3 font-medium text-gray-800">{user.name}</td>
                    <td className="px-5 py-3 text-gray-500 hidden sm:table-cell">{user.email}</td>
                    <td className="px-5 py-3 text-gray-500 hidden sm:table-cell">{user.department || '-'}</td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex gap-2 justify-end">
                        <button onClick={() => approveUser(user.id)} className="text-xs bg-green-100 text-green-700 hover:bg-green-200 px-3 py-1 rounded-lg font-medium">승인</button>
                        <button onClick={() => rejectUser(user.id)} className="text-xs bg-red-100 text-red-600 hover:bg-red-200 px-3 py-1 rounded-lg font-medium">거절</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* 초대장 발송 탭 */}
      {activeTab === 'invitations' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-gray-200 p-5">
            <h2 className="font-semibold text-gray-900 mb-4">초대장 생성</h2>
            <form onSubmit={createInvitation} className="flex gap-3">
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
                placeholder="초대할 이메일 주소"
                className="flex-1 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button type="submit" disabled={inviteSaving} className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-5 py-2.5 rounded-xl disabled:opacity-50">
                {inviteSaving ? '생성 중...' : '초대 링크 생성'}
              </button>
            </form>
            {inviteError && <div className="mt-3 bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl">{inviteError}</div>}
            {inviteResult && (
              <div className="mt-3 bg-indigo-50 rounded-xl p-4 space-y-2">
                <p className="text-sm font-medium text-indigo-800">초대 링크 생성 완료 (24시간 유효)</p>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={getInviteLink(inviteResult.token)}
                    className="flex-1 text-xs bg-white border border-indigo-200 rounded-lg px-3 py-2 text-gray-600"
                  />
                  <button
                    onClick={() => copyLink(inviteResult.token)}
                    className="text-sm bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 rounded-lg font-medium whitespace-nowrap"
                  >
                    {copiedToken ? '✅ 복사됨' : '📋 복사'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-100 font-semibold text-sm text-gray-700">최근 초대 내역</div>
            {invitations.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-10">초대 내역이 없습니다.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-5 py-3 font-medium text-gray-600">이메일</th>
                    <th className="text-left px-5 py-3 font-medium text-gray-600">상태</th>
                    <th className="text-left px-5 py-3 font-medium text-gray-600 hidden sm:table-cell">만료일시</th>
                    <th className="text-right px-5 py-3 font-medium text-gray-600">링크</th>
                  </tr>
                </thead>
                <tbody>
                  {invitations.map((inv) => (
                    <tr key={inv.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="px-5 py-3 text-gray-700">{inv.email}</td>
                      <td className="px-5 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${inv.used ? 'bg-gray-100 text-gray-500' : new Date(inv.expiresAt) < new Date() ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-700'}`}>
                          {inv.used ? '사용됨' : new Date(inv.expiresAt) < new Date() ? '만료' : '유효'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-gray-400 text-xs hidden sm:table-cell">{new Date(inv.expiresAt).toLocaleString('ko-KR')}</td>
                      <td className="px-5 py-3 text-right">
                        {!inv.used && new Date(inv.expiresAt) >= new Date() && (
                          <button onClick={() => copyLink(inv.token)} className="text-xs text-indigo-600 hover:underline">링크 복사</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* 팀원 추가/수정 모달 */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4">
            <h2 className="font-bold text-lg text-gray-900">{editUser ? '팀원 수정' : '팀원 추가'}</h2>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">이름</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            {!editUser && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">이메일</label>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">비밀번호 {editUser && <span className="font-normal text-gray-400">(변경 시만 입력)</span>}</label>
              <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={editUser ? '변경할 비밀번호' : '초기 비밀번호'} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">부서</label>
              <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="예: 편집1팀" className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">직급</label>
              <select value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                {POSITION_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">역할</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                <option value="MEMBER">팀원</option>
                <option value="ADMIN">팀장</option>
              </select>
            </div>
            {error && <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl">{error}</div>}
            <div className="flex gap-3 justify-end pt-2">
              <button onClick={closeForm} className="px-5 py-2.5 border border-gray-300 rounded-xl text-sm text-gray-700 hover:bg-gray-50">취소</button>
              <button onClick={saveUser} disabled={saving} className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-medium disabled:opacity-50">{saving ? '저장 중...' : '저장'}</button>
            </div>
          </div>
        </div>
      )}

      {/* 부재 설정 모달 */}
      {absenceModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 space-y-4">
            <h2 className="font-bold text-lg text-gray-900">{absenceModal.name} 부재 설정</h2>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">날짜</label>
              <input type="date" value={absenceDate} onChange={(e) => setAbsenceDate(e.target.value)} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">구분</label>
              <select value={absenceType} onChange={(e) => setAbsenceType(e.target.value)} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                {ABSENCE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="flex gap-3 justify-end pt-2">
              <button onClick={() => setAbsenceModal(null)} className="px-5 py-2.5 border border-gray-300 rounded-xl text-sm text-gray-700 hover:bg-gray-50">취소</button>
              <button onClick={setAbsence} disabled={saving} className="px-5 py-2.5 bg-yellow-500 hover:bg-yellow-600 text-white rounded-xl text-sm font-medium disabled:opacity-50">설정</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
