const embedded = location.protocol === 'https:'
const storage = chrome.storage.local
const host = document.createElement('div')
document.body.append(host)
const root = host.attachShadow({mode:'open'})
root.innerHTML = `
<style>
:host{all:initial;display:block;color:#192824;font:14px/1.45 system-ui,sans-serif}
:host(.floating){position:fixed;right:16px;bottom:15%;z-index:2147483647}
*{box-sizing:border-box}
button,a{font:inherit;cursor:pointer;color:inherit}
button{border:none;background:none}
#launch{float:right;clear:both;background:#113e35;color:white;font-weight:650;border-radius:24px;padding:11px 16px;box-shadow:0 3px 14px #102e3533}
#launch span{color:#acffcc;font-size:18px}
section{width:min(360px,92vw);background:white;overflow:auto;max-height:min(580px,72vh);overscroll-behavior:contain}
.filler{padding:18px 0}
:host(.floating) section{border-radius:18px;margin-bottom:10px;box-shadow:0 8px 40px #102e3540;border:1px solid #dae6df}
header{background:#113e35;color:white;padding:18px 20px}
strong{color:#acffcc}
h2{font-size:24px;margin:14px 0 0}
small{display:block;color:#587068;font-size:12px;margin-top:4px}
header small{color:#d2e9e0}
main,footer{padding:0 20px}
h3{font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#537468;margin:18px 0 4px}
article{padding:12px 0;border-bottom:1px solid #e4ece8}
a{font-weight:650;text-decoration:none;color:#096752;overflow-wrap:anywhere}
a:hover{text-decoration:underline}
summary{cursor:pointer}
main>details{padding:14px 0;font-weight:600}
article{font-weight:400}
label{display:block;margin-top:8px;font-size:12px}
select{border:1px solid #bfd6cc;border-radius:6px;background:white;color:#096752;padding:3px}
footer{background:#f2f7f4;padding-block:12px;margin-top:12px;font-size:12px;overflow-wrap:anywhere}
</style>
<section aria-label="SpaceLeet review queue">
<header><strong>↻ SpaceLeet</strong><h2></h2><small></small></header>
<main></main><footer></footer>
</section>
<button id="launch"><span>↻</span> Reviews <b></b></button>`
const $ = selector => root.querySelector(selector)
const panel = $('section')
const launch = $('#launch')
host.classList.toggle('floating', embedded)
panel.hidden = embedded
launch.hidden = !embedded
launch.setAttribute('aria-expanded','false')
launch.onclick = () => {
  panel.hidden = !panel.hidden
  launch.setAttribute('aria-expanded', String(!panel.hidden))
  if (!panel.hidden) sync()
}
root.addEventListener('keydown', event => {
  if (embedded && event.key === 'Escape' && !panel.hidden) {
    launch.click()
    launch.focus()
  }
})

function add(parent, tag, text) {
  const node = document.createElement(tag)
  node.textContent = text
  parent.append(node)
  return node
}

async function render() {
  const data = await storage.get(null)
  const queue = reviews(data, data.account)
  const today = day()
  const key = 'plan:' + data.account
  const plan = dailyPlan(queue, today, data[key])
  if (queue.length && (data[key]?.date !== today || data[key].slots.length !== plan.slots.length)) {
    await storage.set({[key]:plan})
    return
  }
  const assigned = plan.slots.map(slot => ({...queue.find(p => p.slug === slot.slug), ...slot}))
  const due = assigned.filter(p => p.dates.at(-1) !== today)
  const done = assigned.filter(p => p.dates.at(-1) === today)
  const rest = queue.filter(p => !assigned.some(item => item.slug === p.slug))
  $('b').textContent = due.length || ''
  $('h2').textContent = due.length ? due.length + ' due today' : queue.length ? 'All caught up' : 'Start practicing'
  $('header small').textContent = assigned.length ? done.length + ' of ' + assigned.length + ' completed today'
    : queue.length ? 'Next review ' + queue[0].due : 'Your accepted solutions will appear here.'
  const main = $('main')
  const expanded = new Set([...main.querySelectorAll('details[open]')].map(el => el.dataset.slug))
  main.replaceChildren()
  if (!queue.length) {
    const link = add(main,'a','Open LeetCode ↗')
    link.style.display = 'block'
    link.className = 'filler'
    link.href = 'https://leetcode.com/problemset/'
    link.target = '_blank'
    link.rel = 'noopener'
  }
  for (const [label, items] of [['Practice now',due],['Completed today',done],['Library',rest]]) {
    if (!items.length) continue
    let container = main
    if (label === 'Library') {
      container = add(main,'details','')
      container.dataset.slug = ':library'
      container.open = expanded.has(':library')
      add(container,'summary','Other problems (' + items.length + ')')
    } else add(main,'h3', label)
    for (const p of items) {
      const row = add(container,'article','')
      const link = add(row,'a', p.title + ' ↗')
      link.href = 'https://leetcode.com/problems/' + encodeURIComponent(p.slug) + '/'
      link.target = '_blank'
      link.rel = 'noopener'
      const details = add(add(row,'small',''),'details','')
      details.dataset.slug = p.slug
      details.open = expanded.has(p.slug)
      const timing = label === 'Practice now' ? (p.carried ? 'Carried over' : 'Today')
        : p.due <= today ? 'Ready for a future session' : 'Eligible ' + p.due
      add(details,'summary', timing + ' · Last solved ' + p.dates.at(-1))
      const select = add(add(row,'label','Last solve '),'select','')
      const ratingKey = 'rating:' + JSON.stringify([data.account,p.slug,p.dates.at(-1)])
      for (const rating of ['', 'Hard', 'Normal', 'Easy']) {
        add(select,'option',rating || 'Auto · ' + p.auto).value = rating
      }
      select.value = data[ratingKey] || ''
      select.onchange = () => select.value ? storage.set({[ratingKey]:select.value}) : storage.remove(ratingKey)
      add(details,'div','Solved on ' + p.dates.join(', '))
    }
  }
  $('footer').textContent = data.notice || (data.account ? data.account + ' · Saved in this browser' : 'Sign in on LeetCode to sync recent solves.')
}

async function query(query, variables = {}) {
  const response = await fetch('/graphql/', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({query, variables})
  })
  if (!response.ok) throw Error(response.status)
  const result = await response.json()
  if (result.errors) throw Error('Query failed')
  return result.data
}

let syncing = false
async function sync() {
  if (syncing || !chrome.runtime.id) return
  syncing = true
  try {
    const {userStatus} = await query('query { userStatus { isSignedIn username } }')
    if (!userStatus.isSignedIn) {
      await storage.set({account:null, notice:'Sign in on LeetCode to track solves.'})
      return
    }
    const user = userStatus.username
    const {recentAcSubmissionList, recentSubmissionList = []} = await query(
      'query($user:String!) { recentAcSubmissionList(username:$user, limit:20) { title titleSlug timestamp } recentSubmissionList(username:$user, limit:20) { titleSlug timestamp statusDisplay } }',
      {user})
    const updates = {account:user, notice:''}
    for (const {title, titleSlug:slug, timestamp} of recentAcSubmissionList) {
      const solved = new Date(Number(timestamp)*1000)
      if (!slug || !title || !Number.isFinite(solved.getTime())) continue
      const date = day(solved)
      updates[JSON.stringify([user,slug,date])] = {user,slug,title,date}
    }
    const accepted = new Set()
    for (const attempt of recentSubmissionList.slice().sort((a,b) => b.timestamp - a.timestamp)) {
      const date = day(new Date(Number(attempt.timestamp)*1000))
      const key = JSON.stringify([user,attempt.titleSlug,date])
      if (attempt.statusDisplay === 'Accepted') accepted.add(key)
      else if (accepted.has(key)) updates['retry:' + key] = true
    }
    await storage.set(updates)
  } catch {
    await storage.set({notice:'Sync unavailable. Showing saved reviews. Reopen LeetCode to retry.'})
  } finally {
    syncing = false
  }
}

chrome.storage.onChanged.addListener(render)
render()
if (embedded) {
  sync()
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { render(); sync() }
  })
  let pending
  new PerformanceObserver(list => {
    if (list.getEntries().some(entry => /\/submissions\/detail\/\d+\/check/.test(entry.name))) {
      clearTimeout(pending)
      pending = setTimeout(sync, 1500)
    }
  }).observe({type:'resource'})
  setInterval(() => {
    if (!document.hidden && location.pathname.includes('/problems/')) sync()
    if (!document.hidden) render()
  }, 60000)
}
