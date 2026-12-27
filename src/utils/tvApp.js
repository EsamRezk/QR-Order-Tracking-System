// تطبيق webOS بتاع تلفاز الفرع (webos-app/) بيفتح الموقع جوه iframe، ومفيهوش
// مؤشر ماوس: الريموت بيبعت أسهم و OK بس.
export const isInsideTvApp = () => window.self !== window.top

export const isTv = () =>
  isInsideTvApp() || /Web0S|webOS|NetCast|SmartTV|SMART-TV/i.test(navigator.userAgent)
