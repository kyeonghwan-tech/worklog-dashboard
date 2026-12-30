'use client'

import { useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'

interface AnnouncementUser {
  id: string
  name: string
}

interface Announcement {
  id: string
  title: string
  content: string
  isPinned: boolean
  user: AnnouncementUser
  createdAt: string
}

export default function AnnouncementsPage() {
  const { data: session } = useSession()
  const isAdmin = session?.user.role === 'ADMIN'
  const [items, setItems] = useState<Announcement[]>([])
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [showForm, setShowForm] = useState(false)
  const [editItem, setEditItem] = useState<Announcement | null>(null)
  const [form, setForm] = useState({ title: '', content: '', isPinned: false })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch('/api/announcements').then((r) => r.json()).then((d) => setItems(Array.isArray(d) ? d : []))
  }, [])

  function toggleExpand(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function openNew() {
    setEditItem(null)
    setForm({ title: '', content: '', isPinned: false })
    setShowForm(true)
  }

  function openEdit(item: Announcement) {
    setEditItem(item)
    setForm({ title: item.title, content: item.content, isPinned: item.isPinned })
    setShowForm(true)
  }

  async function save() {
    setSaving(true)
    if (editItem) {
      const res = await fetch(`/api/announcements/${editItem.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (res.ok) {
        const updated = await res.json()
        setItems((prev) => {
          const next = prev.map((i) => (i.id === updated.id ? updated : i))
          return next.sort((a, b) => (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        })
        setShowForm(false)
      }
    } else {
      const res = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (res.ok) {
        const created = await res.json()
        setItems((prev) => {
          const next = [created, ...prev]
          return next.sort((a, b) => (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        })
        setShowForm(false)
      }
    }
    setSaving(false)
  }

  async function deleteItem(id: string) {
    if (!confirm('삭제하시겠습니까?')) return
    await fetch(`/api/announcements/${id}`, { method: 'DELETE' })
    setItems((prev) => prev.filter((i) => i.id !== id))
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">공지사항</h1>
        {isAdmin && (
          <button
            onClick={openNew}
            className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-xl"
          >
            + 공지 작성
          </button>
        )}
      </div>

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-sm text-gray-400">
            등록된 공지사항이 없습니다.
          </div>
        ) : (
          items.map((item) => (
            <div key={item.id} className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
              <div
                className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-gray-50"
                onClick={() => toggleExpand(item.id)}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {item.isPinned && <span className="text-base shrink-0">🔔</span>}
                  <span className={`font-medium text-sm text-gray-900 truncate ${item.isPinned ? 'text-indigo-700' : ''}`}>
                    {item.title}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0 ml-3">
                  <span className="text-xs text-gray-400 hidden sm:block">
                    {item.user.name} · {new Date(item.createdAt).toLocaleDateString('ko-KR')}
                  </span>
                  {isAdmin && (
                    <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => openEdit(item)} className="text-xs text-indigo-600 hover:underline">수정</button>
                      <button onClick={() => deleteItem(item.id)} className="text-xs text-red-400 hover:text-red-600">삭제</button>
                    </div>
                  )}
                  <span className="text-gray-400 text-xs">{expanded.has(item.id) ? '▲' : '▼'}</span>
                </div>
              </div>
              {expanded.has(item.id) && (
                <div className="px-5 pb-4 pt-0 border-t border-gray-100">
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">{item.content}</p>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* 작성/수정 모달 */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 space-y-4">
            <h2 className="font-bold text-lg text-gray-900">{editItem ? '공지 수정' : '공지 작성'}</h2>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">제목</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">내용</label>
              <textarea
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                rows={6}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isPinned}
                onChange={(e) => setForm({ ...form, isPinned: e.target.checked })}
                className="w-4 h-4 accent-indigo-600"
              />
              <span className="text-sm text-gray-700">상단 고정</span>
            </label>
            <div className="flex gap-3 justify-end pt-2">
              <button onClick={() => setShowForm(false)} className="px-5 py-2.5 border border-gray-300 rounded-xl text-sm text-gray-700 hover:bg-gray-50">
                취소
              </button>
              <button
                onClick={save}
                disabled={saving}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-medium disabled:opacity-50"
              >
                {saving ? '저장 중...' : '저장'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
