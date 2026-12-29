const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path').resolve('extension')
const id = require('node:crypto').createHash('sha256').update(path).digest('hex')
  .slice(0,32).replace(/./g,c=>String.fromCharCode(97+parseInt(c,16)))

async function test() {
  const browser = await chromium.launchPersistentContext('', {
    channel:'chromium', headless:true,
    args:['--disable-extensions-except='+path,'--load-extension='+path]
  })
  try {
    browser.setDefaultTimeout(6000)
    const page = await browser.newPage()
    page.on('pageerror', console.error)
    let username = 'alice'
    const solves = []
    const attempts = []
    function solve(daysAgo) {
      const date = new Date()
      date.setDate(date.getDate()-daysAgo)
      solves.unshift({title:'Two Sum',titleSlug:'two-sum',timestamp:String(Math.floor(date/1000))})
    }
    solve(2)
    await browser.route('https://leetcode.com/**', route => {
      if (!route.request().url().endsWith('/graphql/')) return route.fulfill({contentType:'text/html',body:'<body>Problem</body>'})
      const {variables} = route.request().postDataJSON()
      const data = variables.user ? {recentAcSubmissionList: username==='alice'?solves:[], recentSubmissionList:attempts} :
        {userStatus:{isSignedIn:true,username}}
      return route.fulfill({json:{data}})
    })
    await page.goto('https://leetcode.com/problems/two-sum/')
    const button = page.locator('#launch')
    await button.getByText('1').waitFor()
    await button.click()
    await page.getByText('1 due today').waitFor()
    assert.equal(await page.locator('article a').getAttribute('href'),page.url())
    solve(0)
    solve(0)
    await page.evaluate(()=>fetch('/submissions/detail/123/check/').then(r=>r.text()))
    await page.getByText('All caught up').waitFor()
    const popup = await browser.newPage()
    await popup.goto('chrome-extension://'+id+'/popup.html')
    await popup.locator('summary').click()
    const next = new Date()
    next.setDate(next.getDate()+3)
    assert.ok((await popup.locator('summary').innerText()).includes(next.toLocaleDateString('sv-SE')))
    assert.equal((await popup.getByText(/^Solved on/).innerText()).split(', ').length,2)
    const dates = await popup.evaluate(() => {
      const records = []
      return [1,2,3,4,5,6].map(i => {
        records.push({user:'test',slug:'sample',date:'2026-03-0'+i})
        return reviews(records,'test')[0].due
      })
    })
    assert.deepEqual(dates, ['2026-03-02','2026-03-05','2026-03-10','2026-03-18','2026-04-04','2026-04-05'])
    await popup.locator('select').selectOption('Hard')
    next.setDate(next.getDate()-2)
    await popup.getByText(new RegExp('Eligible ' + next.toLocaleDateString('sv-SE'))).waitFor()
    const plans = await popup.evaluate(() => {
      const records = {}
      for (const slug of ['a','b','c','d']) {
        records[slug] = {user:'test',slug,title:slug,date:'2026-02-01'}
      }
      records['retry:' + JSON.stringify(['test','d','2026-02-01'])] = true
      function picks(date, previous) {
        return dailyPlan(reviews(records,'test'), date, previous)
      }
      const first = picks('2026-02-03')
      records.one = {...records.d,date:first.date}
      const partial = picks(first.date, first)
      const later = picks('2026-02-09', partial)
      records.two = {...records.a,date:later.date}
      records.three = {...records[later.slots[1].slug],date:later.date}
      const finished = picks(later.date, later)
      return {first,partial,later,finished}
    })
    assert.deepEqual(plans.first.slots.map(s=>s.slug), ['d','a'])
    assert.deepEqual(plans.partial,plans.first)
    assert.deepEqual(plans.later.slots,[{slug:'a',carried:true},{slug:'b',carried:false}])
    assert.deepEqual(plans.finished,plans.later)
    username = 'bob'
    await page.reload()
    await popup.getByText(/bob ·/).waitFor()
    assert.equal(await popup.locator('article').count(),0)
    username = 'alice'
    solves.length = 0
    await page.reload()
    await popup.getByText('All caught up').waitFor()
    for (const title of ['Alpha','Beta','Gamma']) {
      solve(3)
      solves[0].title = title
      solves[0].titleSlug = title.toLowerCase()
    }
    attempts.push({...solves[0],statusDisplay:'Accepted'},
      {...solves[0],timestamp:Number(solves[0].timestamp)-1,statusDisplay:'Wrong Answer'})
    await page.reload()
    await popup.getByText('1 of 2 completed today').waitFor()
    assert.equal(await popup.locator('article:visible').count(),2)
    assert.equal(await popup.locator('article:visible a').first().innerText(),'Gamma ↗')
    assert.equal(await popup.locator('select option:checked').first().innerText(),'Auto · Hard')
    solve(0)
    solves[0].title = 'Gamma'
    solves[0].titleSlug = 'gamma'
    await page.reload()
    await popup.getByText('2 of 2 completed today').waitFor()
    await popup.getByText('All caught up').waitFor()
    assert.equal(await popup.locator('article:visible').count(),2)
    console.log('Widget, rescheduling, popup history and account isolation passed')
  } finally { await browser.close() }
}
test().catch(error=>{ console.error(error); process.exitCode=1 })
