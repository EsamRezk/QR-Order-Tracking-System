import { useEffect } from 'react'
import { isTv } from '../utils/tvApp'

// ═══════════════════════════════════════════════════════════════════
// تنقّل بالريموت (أسهم + OK) في فورم على التلفاز — بدون مؤشر ماوس.
//   - أول خانة بتاخد التركيز لوحدها.
//   - ↑ ↓ بين العناصر. OK في خانة مليانة ← العنصر اللي بعدها.
//   - OK في خانة فاضية ← نعيد التركيز عشان كيبورد التلفاز يفتح.
//   - OK على زر الدخول ← ضغطة عادية (سلوك المتصفح).
// focus() من جوه الصفحة بينقل ضغطات الريموت للـ iframe بتاع التطبيق كمان.
// على غير التلفاز: ما بيعملش أي حاجة.
// ═══════════════════════════════════════════════════════════════════
export function useRemoteFormNav(ids) {
  const key = ids.join('|')

  useEffect(() => {
    if (!isTv()) return
    const order = key.split('|')
    const focusAt = (i) => document.getElementById(order[i])?.focus()

    const focusFirst = () => {
      if (!order.includes(document.activeElement?.id)) focusAt(0)
    }
    focusFirst()
    // التلفاز ممكن ياخد التركيز لنفسه لحظة فتح التطبيق
    const timers = [300, 1500].map((ms) => setTimeout(focusFirst, ms))

    const onKeyDown = (e) => {
      const down = e.key === 'ArrowDown' || e.keyCode === 40
      const up = e.key === 'ArrowUp' || e.keyCode === 38
      const ok = e.key === 'Enter' || e.keyCode === 13
      if (!down && !up && !ok) return

      const i = order.indexOf(document.activeElement?.id)
      if (i === -1) {
        e.preventDefault()
        focusAt(0)
        return
      }
      if (down || up) {
        e.preventDefault()
        focusAt(Math.min(order.length - 1, Math.max(0, i + (down ? 1 : -1))))
        return
      }
      const el = document.activeElement
      if (el.tagName !== 'INPUT') return
      e.preventDefault()
      if (el.value) {
        focusAt(i + 1)
      } else {
        el.blur()
        el.focus()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      timers.forEach(clearTimeout)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [key])
}
