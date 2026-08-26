# K-Hub V3 Rebuild Guide (for source reconstruction from minified extracts)

You are reconstructing React source files for the K-Hub frontend (Vite + React 19 + Tailwind v4)
from minified bundle extracts. Follow this guide EXACTLY.

## Golden rules
1. NO comments in code. NO console.log/console.debug statements (console.error/warn are OK for errors).
2. NO telemetry: never call `fetch("http://127.0.0.1:7571/...")` or anything referencing `Ie("H3"...`.
3. Keep ALL Tailwind classNames EXACTLY as they appear in the extract (pixel fidelity), including
   arbitrary values like `bg-white/6`, `border-white/8`, `p-[35px]`, `from-[#00F0D0]`.
4. Each output file: named export = `default`, file name matches exported component.
5. Only import what exists (see module map below). If the extract references an icon component
   not in the Icons module, map to the closest equivalent listed below.
6. Do not add features not present in the extract. Preserve all buttons/links/state behavior.
7. Unminified helper functions (like auth headers) should be replaced by the mapped module imports.
8. Mock/demo data inside the extract (e.g. sample lessons) is preserved as-is.
9. Minified variable names (`s`, `t`, `r`...) must be renamed to sensible names (e.g. `state`, `setState`).

## Module map (imports)
- `src/api/request.js`:
  - `authHeaders(json=true)` (adds Bearer token from getToken; json adds Content-Type)
  - `fetchWithTimeout(url, options, timeout=15000)`, `normalizeList(data)` (deep snake→camel normalize)
  - `uploadFile(file)` → `{url, key, ...}` (worker R2 mode when IS_WORKER_HOST)
  - `getR2Url(key)` → full R2 URL
  - `apiCourses()`, `apiUploads()`, `apiSubscriptions()`, `apiSettings()`
- `src/utils/auth.js`:
  - `getStoredUser()` (= `K()`), `setStoredUser(user)` (= `Fe(u)`), `clearAuthStorage()` (= `he()`),
    `setAuthStorage(token, user)` (= `vt(t,u)`), `getToken()` (= `O()`)
- `src/api/coursesApi.js`: `fetchCourses()` (=`Q()`), `fetchCourse(id)` (=`Ye(s)`),
  `createCourse(payload)` (=`kt(s)`), `updateCourse(id, payload)` (=`Ms(s,t)`),
  `deleteCourse(id)` (=`Rs(s)`), `fetchCourseVideos(id)` (=`zs(s)`), `seedDemoCourses()` (=`Hs()`)
- `src/api/categoriesApi.js`: `fetchCategories()` (=`Ct()`), `createCategory(name, icon)` (=`Os(name,icon)`)
- `src/api/subscriptionsApi.js`: `fetchSubscriptions()` (=`te()`),
  `createSubscription({course_id, user_email, payment_plan, screenshot_url})` (=`Ts(id,email,plan,shot)`),
  `updateSubscription(id, payload)` (=`Us(s,t)`)
- `src/api/settingsApi.js`: `getSetting(key)` (=`Kt(key)`), `setSetting(key, value)` (=`aa(s,t)`),
  `getPaymentQr()` (=`Ht()`), `setPaymentQr(url)` (=`ra(u)`)
- `src/api/newsApi.js`: `fetchNews()` (=`Gr()`), `createNews({title, body})` (=`Xr(s)`),
  `deleteNews(id)` (=`Zr(s)`)
- `src/api/statsApi.js`: `fetchStats()` → GET `${getApiOrigin()}/api/stats`, returns null on error
- `src/components/Icons.jsx`: named exports `IconPen, IconClock, IconUsers, IconStar, IconEdit,
  IconTrash, IconComment, IconLock, IconCheck, IconUpload, IconHelp, IconPlus, IconMinus, IconCart,
  IconAward, IconInfinity, IconCode, IconDatabase, IconSmartphone, IconCloud, IconTool, IconChevronLeft,
  IconChevronRight, IconSend, IconSearch, IconBell, IconEye, IconLogOut, IconSave, IconRefresh,
  IconExternalLink, IconPlay, IconUser, IconGrid, IconCalendar, IconBook, IconBarChart, IconX,
  IconMenu, IconArrowLeft, IconChevronDown, IconSun, IconTelegram, IconFacebook, IconYoutube`
  (default export is an object map of icon-name → icon)
- `src/components/Navbar.jsx` (default) — the site navbar (route-aware, shows avatar for logged in users)
- `src/components/Footer.jsx` (default) — site footer with Takumi banner
- `src/components/Faq.jsx` (default) — FAQ accordion
- React Router: `Link` from `react-router-dom` replaces `$` in extracts; `useNavigate` replaces `Y()`;
  `useLocation` replaces `Ke()`; `useParams` replaces `os()`.
- React: `import { useState, useEffect, useRef, useMemo, lazy, Suspense } from 'react'`.

## Vendor icon component mapping (extract → Icon)
- `Ne` user icon → `IconUser`; `ft` (folder/modules) → `IconGrid`; `Re` clock → `IconClock`;
  `bt`/`pt` chevrons → `IconChevronLeft`/`IconChevronRight`; `ue` play → `IconPlay`;
  `le` check → `IconCheck`; `Xs`/`Xt` cart → `IconCart`; `us` award → `IconAward`;
  `Ss` infinity → `IconInfinity`; `Ns` arrow → `IconArrowLeft`; `Me` lock → `IconLock`;
  `Zt` external → `IconExternalLink`; `ys` upload → `IconUpload`; `ae` pen → `IconPen`;
  `re` clock → `IconClock`; `js` book → `IconBook`; `fs` calendar → `IconCalendar`;
  `bs` users → `IconUsers`; `xs` play → `IconPlay`; `ae`/`zs`(category) → `IconCode` fallback.
- Category icons by name: "Web Development"→IconCode, "Data Science"→IconDatabase,
  "Mobile Development"→IconSmartphone, "Cloud Computing"→IconCloud, "DevOps"→IconTool, else IconCode.

## Design tokens
- Site background gradient (Home/Course): `bg-gradient-to-br from-[#030417] via-[#061032] to-[#081225]`
- Futuristic admin classes available (from styles/futuristic.css): `card-futuristic`, `card-title`, `btn-neon`
- Primary gradient buttons: `bg-gradient-to-r from-[#00F0D0] to-[#6B6BFF] text-black font-semibold`
- Fonts: `font-Lexend`, `font-Poppins` (utilities exist in live.css)

## Behavior conventions
- `window.addEventListener("khub:courseCreated", refresh)` pattern must be preserved in pages that
  list courses, with cleanup.
- `confirm(...)` / `alert(...)` calls preserved as-is.

## Output style
- Single default-export component per file unless the extract defines multiple page-level components;
  in that case keep them as separate default-export files as instructed per task.
- If an extract has helper subcomponents, inline them in the same file (non-exported) — EXCEPT when
  the task tells you otherwise.