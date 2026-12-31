import { format, parseISO } from 'date-fns'
import { ko } from 'date-fns/locale'

export const POSITION_LABELS: Record<string, string> = {
  TEAM_LEADER: '팀장',
  DIRECTOR: '부장',
  DEPUTY_DIRECTOR: '차장',
  MANAGER: '과장',
  ASSISTANT_MANAGER: '대리',
  CHIEF: '주임',
  STAFF: '사원',
}

export function positionLabel(p?: string | null) {
  return p ? POSITION_LABELS[p] ?? '' : ''
}

export function formatDate(dateStr: string): string {
  return format(parseISO(dateStr), 'yyyy년 MM월 dd일 (EEE)', { locale: ko })
}

export function formatDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, 'MM/dd HH:mm', { locale: ko })
}

export function todayStr(): string {
  return format(new Date(), 'yyyy-MM-dd')
}

export function cn(...classes: (string | undefined | false | null)[]): string {
  return classes.filter(Boolean).join(' ')
}
