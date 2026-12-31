'use client'

import { useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, addMonths, subMonths } from 'date-fns'
import { ko } from 'date-fns/locale'
import { todayStr, positionLabel } from '@/lib/utils'

interface User { id: string; name: string; position?: string | null }
interface WorkLog { id: string; date: string; user: User; status: string }
interface CalendarEvent {
  id: string
  title: string
  date: string
  description?: string | null
  calendarType: 'WORKLOG_CAL' | 'PURCHASE_ORDER' | 'ANNUAL_LEAVE'
  user: User
}

type TabType = 'WORKLOG_CAL' | 'PURCHASE_ORDER' | 'ANNUAL_LEAVE'

const TAB_CONFIG = {
  WORKLOG_CAL: { label: '📋 업무일지 캘린더', color: 'bg-indigo-100 text-indigo-700' },
  PURCHASE_ORDER: { label: '📦 발주현황', color: 'bg-orange-100 text-orange-700' },
  ANNUAL_LEAVE: { label: '🏖️ 연차반차', color: 'bg-green-100 text-green-700' },
}

export default function CalendarPage() {
  const { data: session } = useSession()
  const isAdmin = session?.user.role === 'ADMIN'

  const [activeTab, setActiveTab] = useState<TabType>('WORKLOG_CAL')
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [logs, setLogs] = useState<WorkLog[]>([])
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(false)

  // For add event form
  const [showAddForm, setShowAddForm] = useState(false)
  const [addForm, setAddForm] = useState({ title: '', date: todayStr(), description: '' })
  const [addError, setAddError] = useState('')
  const [addSaving, setAddSaving] = useState(false)

  useEffect(() => {
    if (activeTab === 'WORKLOG_CAL') {
      setLoading(true)
      const start = format(startOfMonth(currentMonth), 'yyyy-MM-dd')
      const end = format(endOfMonth(currentMonth), 'yyyy-MM-dd')
      fetch(`/api/logs/range?start=${start}&end=${end}`)
        .then((r) => r.json())
        .then((data) => { setLogs(Array.isArray(data) ? data : []); setLoading(false) })
    } else {
      setLoading(true)
      fetch(`/api/calendar?type=${activeTab}`)
        .then((r) => r.json())
        .then((data) => { setEvents(Array.isArray(data) ? data : []); setLoading(false) })
    }
  }, [activeTab, currentMonth])

  const days = eachDayOfInterval({ start: startOfMonth(currentMonth), end: endOfMonth(currentMonth) })
  const startWeekday = getDay(startOfMonth(currentMonth))
  const weekdays = ['일', '월', '화', '수', '목', '금', '토']

  // Worklog calendar data
  const logsByDate: Record<string, WorkLog[]> = {}
  for (const log of logs) {
    if (!logsByDate[log.date]) logsByDate[log.date] = []
    logsByDate[log.date].push(log)
  }

  // Event calendar data
  const eventsByDate: Record<string, CalendarEvent[]> = {}
  for (const ev of events) {
    if (!eventsByDate[ev.date]) eventsByDate[ev.date] = []
    eventsByDate[ev.date].push(ev)
  }

  async function addEvent(e: React.FormEvent) {
    e.preventDefault()
    setAddError('')
    setAddSaving(true)
    const res = await fetch('/api/calendar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...addForm, calendarType: activeTab }),
    })
    if (res.ok) {
      const created = await res.json()
      setEvents((prev) => [...prev, created])
      setShowAddForm(false)
      setAddForm({ title: '', date: todayStr(), description: '' })
    } else {
      const d = await res.json()
      setAddError(d.error || '등록 실패')
    }
    setAddSaving(false)
  }

  async function deleteEvent(id: string) {
    if (!confirm('삭제하시겠습니까?')) return
    const res = await fetch(`/api/calendar/${id}`, { method: 'DELETE' })
    if (res.ok) setEvents((prev) => prev.filter((ev) => ev.id !== id))
  }

  const canAdd = activeTab === 'WORKLOG_CAL' || isAdmin

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">캘린더</h1>
        <div className="flex items-center gap-3">
          <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="p-2 rounded-lg hover:bg-gray-100 text-gray-600">‹</button>
          <span className="font-semibold text-gray-800 min-w-[100px] text-center">
            {format(currentMonth, 'yyyy년 MM월', { locale: ko })}
          </span>
          <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="p-2 rounded-lg hover:bg-gray-100 text-gray-600">›</button>
          <button onClick={() => setCurrentMonth(new Date())} className="text-sm px-3 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-600">오늘</button>
        </div>
      </div>

      {/* 탭 */}
      <div className="flex gap-1 border-b border-gray-200 items-center justify-between">
        <div className="flex gap-1">
          {(Object.keys(TAB_CONFIG) as TabType[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {TAB_CONFIG[tab].label}
            </button>
          ))}
        </div>
        {canAdd && activeTab !== 'WORKLOG_CAL' && (
          <button
            onClick={() => setShowAddForm(true)}
            className="text-sm bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg font-medium mb-1"
          >
            + 추가
          </button>
        )}
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400">불러오는 중...</div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-gray-200">
            {weekdays.map((d, i) => (
              <div key={d} className={`py-2.5 text-center text-sm font-semibold ${i === 0 ? 'text-red-500' : i === 6 ? 'text-blue-500' : 'text-gray-600'}`}>
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {Array.from({ length: startWeekday }).map((_, i) => (
              <div key={`empty-${i}`} className="min-h-[100px] border-r border-b border-gray-100 bg-gray-50/50" />
            ))}

            {days.map((day, idx) => {
              const dateStr = format(day, 'yyyy-MM-dd')
              const isToday = dateStr === format(new Date(), 'yyyy-MM-dd')
              const col = (startWeekday + idx) % 7

              return (
                <div
                  key={dateStr}
                  className={`min-h-[100px] border-r border-b border-gray-100 p-1.5 ${col === 0 ? 'bg-red-50/30' : col === 6 ? 'bg-blue-50/30' : ''}`}
                >
                  <div className={`text-sm font-medium mb-1 w-7 h-7 flex items-center justify-center rounded-full ${
                    isToday ? 'bg-indigo-600 text-white' : col === 0 ? 'text-red-500' : col === 6 ? 'text-blue-500' : 'text-gray-700'
                  }`}>
                    {format(day, 'd')}
                  </div>
                  <div className="space-y-0.5">
                    {activeTab === 'WORKLOG_CAL' && (logsByDate[dateStr] || []).map((log) => (
                      <button
                        key={log.id}
                        onClick={() => window.open(`/logs/${log.id}`, '_blank', 'noopener,noreferrer')}
                        className={`w-full text-left text-xs px-1.5 py-0.5 rounded truncate transition-colors ${
                          log.status === 'SUBMITTED' ? 'bg-indigo-100 hover:bg-indigo-200 text-indigo-700' : 'bg-gray-100 hover:bg-gray-200 text-gray-500'
                        }`}
                        title={`${log.user.name}${positionLabel(log.user.position) ? ' ' + positionLabel(log.user.position) : ''}`}
                      >
                        {log.user.name}{positionLabel(log.user.position) ? ` ${positionLabel(log.user.position)}` : ''}
                      </button>
                    ))}
                    {activeTab !== 'WORKLOG_CAL' && (eventsByDate[dateStr] || []).map((ev) => (
                      <div
                        key={ev.id}
                        className={`w-full text-xs px-1.5 py-0.5 rounded truncate group relative ${TAB_CONFIG[activeTab].color}`}
                        title={ev.title}
                      >
                        <span>{ev.title}</span>
                        {(isAdmin || ev.user.id === session?.user.id) && (
                          <button
                            onClick={() => deleteEvent(ev.id)}
                            className="hidden group-hover:inline ml-1 text-current opacity-60 hover:opacity-100"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Add event modal */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4">
            <h2 className="font-bold text-lg text-gray-900">{TAB_CONFIG[activeTab].label} 추가</h2>
            <form onSubmit={addEvent} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">제목</label>
                <input
                  value={addForm.title}
                  onChange={(e) => setAddForm({ ...addForm, title: e.target.value })}
                  required
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">날짜</label>
                <input
                  type="date"
                  value={addForm.date}
                  onChange={(e) => setAddForm({ ...addForm, date: e.target.value })}
                  required
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">메모 (선택)</label>
                <textarea
                  value={addForm.description}
                  onChange={(e) => setAddForm({ ...addForm, description: e.target.value })}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>
              {addError && <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-xl">{addError}</div>}
              <div className="flex gap-3 justify-end pt-2">
                <button type="button" onClick={() => setShowAddForm(false)} className="px-5 py-2.5 border border-gray-300 rounded-xl text-sm text-gray-700 hover:bg-gray-50">취소</button>
                <button type="submit" disabled={addSaving} className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-medium disabled:opacity-50">
                  {addSaving ? '저장 중...' : '저장'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
