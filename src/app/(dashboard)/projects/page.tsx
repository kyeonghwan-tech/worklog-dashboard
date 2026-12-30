'use client'

import { useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'

interface Editor {
  id: string
  name: string
}

interface BookProject {
  id: string
  title: string
  author: string | null
  editorId: string | null
  editor: Editor | null
  status: string
  deadline: string | null
  memo: string | null
}

interface User {
  id: string
  name: string
}

const STATUS_COLUMNS = [
  { key: 'PLANNING', label: '기획' },
  { key: 'MANUSCRIPT', label: '원고' },
  { key: 'EDITING', label: '편집' },
  { key: 'DESIGN', label: '디자인' },
  { key: 'PRODUCTION', label: '제작' },
  { key: 'PUBLISHED', label: '출판' },
]

const EMPTY_FORM = { title: '', author: '', editorId: '', status: 'PLANNING', deadline: '', memo: '' }

export default function ProjectsPage() {
  const { data: session } = useSession()
  const isAdmin = session?.user.role === 'ADMIN'
  const [projects, setProjects] = useState<BookProject[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editProject, setEditProject] = useState<BookProject | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch('/api/projects').then((r) => r.json()).then((d) => setProjects(Array.isArray(d) ? d : []))
    fetch('/api/users').then((r) => r.json()).then((d) => setUsers(Array.isArray(d) ? d : []))
  }, [])

  function openNew() {
    setEditProject(null)
    setForm(EMPTY_FORM)
    setShowForm(true)
  }

  function openEdit(p: BookProject) {
    setEditProject(p)
    setForm({
      title: p.title,
      author: p.author || '',
      editorId: p.editorId || '',
      status: p.status,
      deadline: p.deadline || '',
      memo: p.memo || '',
    })
    setShowForm(true)
  }

  async function save() {
    setSaving(true)
    const body = { ...form, editorId: form.editorId || null, author: form.author || null, deadline: form.deadline || null, memo: form.memo || null }
    if (editProject) {
      const res = await fetch(`/api/projects/${editProject.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (res.ok) {
        const updated = await res.json()
        setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
        setShowForm(false)
      }
    } else {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (res.ok) {
        const created = await res.json()
        setProjects((prev) => [...prev, created])
        setShowForm(false)
      }
    }
    setSaving(false)
  }

  async function deleteProject(id: string) {
    if (!confirm('삭제하시겠습니까?')) return
    await fetch(`/api/projects/${id}`, { method: 'DELETE' })
    setProjects((prev) => prev.filter((p) => p.id !== id))
  }

  const activeProjects = projects.filter((p) => p.status !== 'CANCELLED')
  const cancelledProjects = projects.filter((p) => p.status === 'CANCELLED')

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">도서 현황</h1>
        {isAdmin && (
          <button
            onClick={openNew}
            className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-xl"
          >
            + 도서 추가
          </button>
        )}
      </div>

      {/* 칸반 보드 */}
      <div className="overflow-x-auto pb-4">
        <div className="flex gap-4 min-w-max">
          {STATUS_COLUMNS.map((col) => {
            const colProjects = activeProjects.filter((p) => p.status === col.key)
            return (
              <div key={col.key} className="w-56 shrink-0">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-sm text-gray-700">{col.label}</h3>
                  <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">{colProjects.length}</span>
                </div>
                <div className="space-y-2 min-h-20">
                  {colProjects.map((p) => (
                    <div
                      key={p.id}
                      className="bg-white border border-gray-200 rounded-xl p-3 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
                      onClick={() => isAdmin && openEdit(p)}
                    >
                      <p className="font-medium text-sm text-gray-900 leading-snug">{p.title}</p>
                      {p.author && <p className="text-xs text-gray-500 mt-1">저자: {p.author}</p>}
                      {p.editor && <p className="text-xs text-indigo-600 mt-0.5">담당: {p.editor.name}</p>}
                      {p.deadline && <p className="text-xs text-orange-500 mt-0.5">마감: {p.deadline}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* 취소 섹션 */}
      {cancelledProjects.length > 0 && (
        <div>
          <h3 className="font-semibold text-sm text-gray-500 mb-3">취소</h3>
          <div className="flex flex-wrap gap-2">
            {cancelledProjects.map((p) => (
              <div
                key={p.id}
                className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-400 cursor-pointer hover:bg-gray-100"
                onClick={() => isAdmin && openEdit(p)}
              >
                {p.title}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 추가/수정 모달 */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 space-y-4">
            <h2 className="font-bold text-lg text-gray-900">{editProject ? '도서 수정' : '도서 추가'}</h2>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">제목 *</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">저자</label>
                <input
                  value={form.author}
                  onChange={(e) => setForm({ ...form, author: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">마감일</label>
                <input
                  type="date"
                  value={form.deadline}
                  onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">담당 편집자</label>
                <select
                  value={form.editorId}
                  onChange={(e) => setForm({ ...form, editorId: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">없음</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">상태</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {STATUS_COLUMNS.map((s) => (
                    <option key={s.key} value={s.key}>{s.label}</option>
                  ))}
                  <option value="CANCELLED">취소</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">메모</label>
              <textarea
                value={form.memo}
                onChange={(e) => setForm({ ...form, memo: e.target.value })}
                rows={3}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>
            <div className="flex gap-3 justify-between pt-2">
              {editProject && (
                <button
                  onClick={() => { deleteProject(editProject.id); setShowForm(false) }}
                  className="px-4 py-2.5 text-sm text-red-500 hover:text-red-700"
                >
                  삭제
                </button>
              )}
              <div className="flex gap-3 ml-auto">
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
        </div>
      )}
    </div>
  )
}
