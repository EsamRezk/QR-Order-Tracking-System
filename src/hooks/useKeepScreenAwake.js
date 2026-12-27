import { useEffect } from 'react'

// ═══════════════════════════════════════════════════════════════════
// إبقاء شاشة العرض (تلفاز الفرع) شغالة دايماً — بدون أي نداء للقاعدة.
//
// التلفاز/المتصفح بيطفّي الشاشة أو يوقّف الصفحة مؤقتاً لما محدش بيلمسها
// (توفير طاقة / شاشة سكون المتصفح). طريقتين شغالين مع بعض دايماً:
//   ١) Screen Wake Lock API — "ما تطفّيش الشاشة" طول ما الصفحة ظاهرة.
//   ٢) فيديو صامت صغير (public/keep-awake-logo.mp4) شغال loop طول الوقت.
//      متصفحات التلفزيونات بتوقف شاشة السكون طول ما فيه فيديو شغال.
//
// ليه الاتنين مع بعض؟ متصفح تلفاز إشبيلية (NetCast SmartTV, Chrome 87)
// بيدعم Wake Lock وبيقبل الطلب، لكن شاشة السكون بتاعته بتتجاهله — فالنسخة
// القديمة (فيديو بس لو Wake Lock مش موجود) ما شغّلتش الفيديو أصلاً.
//
// الفيديو = لوجو كبة زون صغير بيتحرك (256×256، 4 ثواني loop، ~18KB) ظاهر في
// الركن تحت على الشمال. ⚠️ تاريخه:
//   - 1px شفاف: متصفح تلفاز إشبيلية سوّد الشاشة برضو بعد 3–4 دقايق (الصفحة
//     نفسها كانت شغالة — ده "screensaver" المتصفح لما مؤشر الريموت ما يتحركش).
//   - بملء الشاشة: الشاشة كلها بقت خضرا (المتصفح بيرسم الفيديو على طبقة
//     هاردوير فوق الصفحة ومتجاهل الشفافية/z-index، والملف القديم 16×16 ما
//     كانش بيتفك صح). ممنوع نكبّره لملء الشاشة تاني.
//   - دلوقتي: فيديو حقيقي بمقاس سليم وظاهر — تجربة إن المتصفح يعتبره فيديو شغال.
// بنحاول نشغّله بالصوت الأول (الملف صوته صامت أصلاً، فمفيش أي صوت بيطلع)
// لأن بعض التلفزيونات بتعدّ تشغيل الصوت بس؛ لو اترفض → mute. أول ضغطة ريموت
// بتسمح بالتشغيل الكامل.
// الفيديو بيتحمّل مرة واحدة من الموقع نفسه (مش من القاعدة) وبعدها من الكاش.
// ═══════════════════════════════════════════════════════════════════
export function useKeepScreenAwake() {
  useEffect(() => {
    let lock = null
    let video = null
    let stopped = false

    const playVideo = async () => {
      if (!video || stopped) return
      try {
        video.muted = false
        await video.play()
      } catch {
        if (!video || stopped) return
        try {
          video.muted = true
          await video.play()
        } catch { /* هيتشغل مع أول ضغطة ريموت */ }
      }
    }

    const startVideo = () => {
      if (video || stopped) return
      video = document.createElement('video')
      video.src = '/keep-awake-logo.mp4'
      video.loop = true
      video.playsInline = true
      video.setAttribute('playsinline', '')
      video.setAttribute('aria-hidden', 'true')
      video.setAttribute('poster', '/icons/icon-192.png')
      video.setAttribute('tabindex', '-1')
      Object.assign(video.style, {
        position: 'fixed', bottom: '10px', left: '10px',
        width: 'clamp(64px, 5vw, 120px)', height: 'clamp(64px, 5vw, 120px)',
        borderRadius: '12px', background: '#fff', objectFit: 'contain',
        pointerEvents: 'none', zIndex: '20',
      })
      // لو المتصفح وقّفه لأي سبب (توفير طاقة) نرجّعه يشتغل
      video.addEventListener('pause', () => { if (!stopped) setTimeout(playVideo, 1000) })
      document.body.appendChild(video)
      playVideo()
    }

    const requestLock = async () => {
      if (stopped || lock || document.visibilityState !== 'visible') return
      if (!('wakeLock' in navigator)) return
      try {
        lock = await navigator.wakeLock.request('screen')
        lock.addEventListener?.('release', () => { lock = null })
      } catch { /* مرفوض — الفيديو شغال على أي حال */ }
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        requestLock()
        if (video?.paused) playVideo()
      }
    }

    // أول ضغطة ريموت/لمسة = إذن تشغيل كامل من المتصفح
    const onGesture = () => { if (video && (video.paused || video.muted)) playVideo() }

    startVideo()
    requestLock()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pointerdown', onGesture)
    window.addEventListener('keydown', onGesture)
    // المتصفح ممكن يلغي القفل أو يوقف الفيديو من غير ما الصفحة تتخفى — نتأكد كل دقيقة
    const timer = setInterval(() => {
      requestLock()
      if (video?.paused) playVideo()
    }, 60000)

    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pointerdown', onGesture)
      window.removeEventListener('keydown', onGesture)
      lock?.release?.().catch(() => {})
      if (video) { video.pause(); video.remove(); video = null }
    }
  }, [])
}
