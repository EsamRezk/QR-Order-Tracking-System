import { useEffect } from 'react'
import { isInsideTvApp } from '../utils/tvApp'

// ═══════════════════════════════════════════════════════════════════
// إبقاء شاشة العرض (تلفاز الفرع) شغالة دايماً — بدون أي نداء للقاعدة.
//
// التلفاز/المتصفح بيطفّي الشاشة أو يوقّف الصفحة مؤقتاً لما محدش بيلمسها
// (توفير طاقة). طريقتين، الاتنين محليين بالكامل:
//   ١) Screen Wake Lock API — المتصفحات الحديثة: "ما تطفّيش الشاشة" طول ما
//      الصفحة ظاهرة. المتصفح بيلغيه لما الصفحة تتخفى، فنطلبه تاني لما ترجع.
//   ٢) احتياطي للمتصفحات اللي ما تدعمهوش (أغلب متصفحات التلفزيونات القديمة):
//      فيديو صغير جداً (public/keep-awake.mp4 — 2KB، أسود، صامت) شغال loop
//      في ركن الصفحة بحجم 1px. المتصفح بيعتبر إن فيه فيديو شغال فما يطفّيش.
// جوه تطبيق webOS (iframe): ما بنعملش حاجة — التطبيق نفسه بيمنع شاشة التوقف،
// والتلفاز بيشغّل فيديو واحد بس في المرة، ففيديو تاني هنا بيوقف فيديو التطبيق.
// ⚠️ متصفح تلفاز webOS (سيرين SRET-50S4KW2) بيتجاهل الطريقتين — الحل webos-app/.
// الفيديو بيتحمّل مرة واحدة من الموقع نفسه (مش من القاعدة) وبعدها من الكاش.
// ═══════════════════════════════════════════════════════════════════
export function useKeepScreenAwake() {
  useEffect(() => {
    if (isInsideTvApp()) return
    let lock = null
    let video = null
    let stopped = false

    const startVideoFallback = () => {
      if (video || stopped) return
      video = document.createElement('video')
      video.src = '/keep-awake.mp4'
      video.muted = true
      video.loop = true
      video.playsInline = true
      video.setAttribute('playsinline', '')
      video.setAttribute('muted', '')
      video.setAttribute('aria-hidden', 'true')
      // ظاهر تقنياً (بعض المتصفحات تتجاهل الفيديو المخفي) لكن غير مرئي للعين
      Object.assign(video.style, {
        position: 'fixed', bottom: '0', left: '0', width: '1px', height: '1px',
        opacity: '0.01', pointerEvents: 'none', zIndex: '-1',
      })
      document.body.appendChild(video)
      video.play().catch(() => {
        // بعض المتصفحات تحتاج أول لمسة/ضغطة ريموت قبل التشغيل
        const resume = () => { video?.play().catch(() => {}) }
        window.addEventListener('pointerdown', resume, { once: true })
        window.addEventListener('keydown', resume, { once: true })
      })
    }

    const requestLock = async () => {
      if (stopped || document.visibilityState !== 'visible') return
      if (!('wakeLock' in navigator)) { startVideoFallback(); return }
      try {
        lock = await navigator.wakeLock.request('screen')
        lock.addEventListener?.('release', () => { lock = null })
      } catch {
        // مرفوض (سياسة المتصفح / توفير البطارية) → الاحتياطي
        startVideoFallback()
      }
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        if (!lock) requestLock()
        video?.play().catch(() => {})
      }
    }

    requestLock()
    document.addEventListener('visibilitychange', onVisible)
    // المتصفح ممكن يلغي القفل من غير ما الصفحة تتخفى — نتأكد كل دقيقة
    const timer = setInterval(() => { if (!lock && !video) requestLock() }, 60000)

    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      lock?.release?.().catch(() => {})
      if (video) { video.pause(); video.remove(); video = null }
    }
  }, [])
}
