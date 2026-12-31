'use client'

import { useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'
import { todayStr, positionLabel } from '@/lib/utils'

interface OvertimeRequest {
  id: string
  date: string
  endTime: string
  workContent: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  createdAt: string
  user: { id: string; name: string; department: string | null; position: string | null }
}

const STATUS_LABEL: Record<string, string> = {
  PENDING: '대기',
  APPROVED: '승인',
  REJECTED: '반려',
}

const STATUS_COLOR: Record<string, string> = {
  PENDING: 'bg-yellow-100 text-yellow-700',
  APPROVED: 'bg-green-100 text-green-700',
  REJECTED: 'bg-red-100 text-red-600',
}

export default function OvertimePage() {
  const { data: session } = useSession()
  const isAdmin = session?.user.role === 'ADMIN'

  const [activeTab, setActiveTab] = useState<'my' | 'team'>('my')
  const [myRequests, setMyRequests] = useState<OvertimeRequest[]>([])
  const [teamRequests, setTeamRequests] = useState<OvertimeRequest[]>([])
  const [form, setForm] = useState({ date: todayStr(), endTime: '', workContent: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [exportMonth, setExportMonth] = useState(todayStr().slice(0, 7))

  useEffect(() => {
    fetch('/api/overtime').then((r) => r.json()).then((d) => setMyRequests(Array.isArray(d) ? d : []))
    if (isAdmin) {
      fetch('/api/overtime?all=true').then((r) => r.json()).then((d) => setTeamRequests(Array.isArray(d) ? d : []))
    }
  }, [isAdmin])

  async function submitRequest(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    const res = await fetch('/api/overtime', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    if (res.ok) {
      const created = await res.json()
      setMyRequests((prev) => [created, ...prev])
      setForm({ date: todayStr(), endTime: '', workContent: '' })
    } else {
      const d = await res.json()
      setError(d.error || '신청 실패')
    }
    setSubmitting(false)
  }

  async function deleteRequest(id: string) {
    if (!confirm('취소하시겠습니까?')) return
    const res = await fetch(`/api/overtime/${id}`, { method: 'DELETE' })
    if (res.ok) setMyRequests((prev) => prev.filter((r) => r.id !== id))
  }

  async function updateStatus(id: string, status: 'APPROVED' | 'REJECTED') {
    const res = await fetch(`/api/overtime/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    if (res.ok) {
      const updated = await res.json()
      setTeamRequests((prev) => prev.map((r) => (r.id === id ? updated : r)))
    }
  }

  function exportCSV() {
    window.open(`/api/overtime/export?month=${exportMonth}`, '_blank')
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">🌙 야근 신청</h1>

      {/* 탭 */}
      <div className="flex gap-1 border-b border-gray-200">
        <button
          onClick={() => setActiveTab('my')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'my' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          내 야근 신청
        </button>
        {isAdmin && (
          <button
            onClick={() => setActiveTab('team')}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'team' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            팀원 야근 현황
          </button>
        )}
      </div>

      {/* 내 야근 신청 탭 */}
      {activeTab === 'my' && (
        <div className="space-y-5">
          {/* 신청 폼 */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5">
            <h2 className="font-semibold text-gray-900 mb-4">야근 신청</h2>
            <form onSubmit={submitRequest} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">날짜</label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    required
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">종료 시간</label>
                  <input
                    type="time"
                    value={form.endTime}
                    onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                    required
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">업무 내용</label>
                <textarea
                  value={form.workContent}
                  onChange={(e) => setForm({ ...form, workContent: e.target.value })}
                  required
                  rows={3}
                  placeholder="야근 업무 내용을 입력하세요"
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>
              {error && <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl">{error}</div>}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-5 py-2.5 rounded-xl disabled:opacity-50"
                >
                  {submitting ? '신청 중...' : '야근 신청'}
                </button>
              </div>
            </form>
          </div>

          {/* 내 신청 목록 */}
          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-100 font-semibold text-sm text-gray-700">내 야근 신청 내역</div>
            {myRequests.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-10">신청 내역이 없습니다.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-5 py-3 font-medium text-gray-600">날짜</th>
                    <th className="text-left px-5 py-3 font-medium text-gray-600">종료시간</th>
                    <th className="text-left px-5 py-3 font-medium text-gray-600 hidden sm:table-cell">업무내용</th>
                    <th className="text-left px-5 py-3 font-medium text-gray-600">상태</th>
                    <th className="text-right px-5 py-3 font-medium text-gray-600">관리</th>
                  </tr>
                </thead>
                <tbody>
                  {myRequests.map((r) => (
                    <tr key={r.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="px-5 py-3 text-gray-700">{r.date}</td>
                      <td className="px-5 py-3 text-gray-700">{r.endTime}</td>
                      <td className="px-5 py-3 text-gray-500 hidden sm:table-cell max-w-[200px] truncate">{r.workContent}</td>
                      <td className="px-5 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[r.status]}`}>
                          {STATUS_LABEL[r.status]}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        {r.status === 'PENDING' && (
                          <button onClick={() => deleteRequest(r.id)} className="text-xs text-red-400 hover:text-red-600">
                            취소
                          </button>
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

      {/* 팀원 야근 현황 탭 (ADMIN only) */}
      {activeTab === 'team' && isAdmin && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <input
                type="month"
                value={exportMonth}
                onChange={(e) => setExportMonth(e.target.value)}
                className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                onClick={exportCSV}
                className="bg-green-600 hover:bg-green-700 text-white text-sm font-medium px-4 py-2 rounded-xl"
              >
                📥 CSV 다운로드
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            {teamRequests.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-10">야근 신청이 없습니다.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-5 py-3 font-medium text-gray-600">이름</th>
                    <th className="text-left px-5 py-3 font-medium text-gray-600">날짜</th>
                    <th className="text-left px-5 py-3 font-medium text-gray-600">종료시간</th>
                    <th className="text-left px-5 py-3 font-medium text-gray-600 hidden md:table-cell">업무내용</th>
                    <th className="text-left px-5 py-3 font-medium text-gray-600">상태</th>
                    <th className="text-right px-5 py-3 font-medium text-gray-600">처리</th>
                  </tr>
                </thead>
                <tbody>
                  {teamRequests.map((r) => (
                    <tr key={r.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="px-5 py-3 font-medium text-gray-800">
                        {r.user.name}
                        {r.user.position && (
                          <span className="ml-1 text-xs text-gray-400">{positionLabel(r.user.position)}</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-gray-700">{r.date}</td>
                      <td className="px-5 py-3 text-gray-700">{r.endTime}</td>
                      <td className="px-5 py-3 text-gray-500 hidden md:table-cell max-w-[180px] truncate">{r.workContent}</td>
                      <td className="px-5 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[r.status]}`}>
                          {STATUS_LABEL[r.status]}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        {r.status === 'PENDING' && (
                          <div className="flex gap-2 justify-end">
                            <button
                              onClick={() => updateStatus(r.id, 'APPROVED')}
                              className="text-xs bg-green-100 text-green-700 hover:bg-green-200 px-2 py-1 rounded-lg font-medium"
                            >
                              승인
                            </button>
                            <button
                              onClick={() => updateStatus(r.id, 'REJECTED')}
                              className="text-xs bg-red-100 text-red-600 hover:bg-red-200 px-2 py-1 rounded-lg font-medium"
                            >
                              반려
                            </button>
                          </div>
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
    </div>
  )
}
