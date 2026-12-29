function day(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'),
    String(date.getDate()).padStart(2,'0')].join('-')
}

function reviews(records, user) {
  const problems = new Map()
  for (const record of Object.values(records)) {
    if (record?.user !== user || !record.slug) continue
    if (!problems.has(record.slug)) problems.set(record.slug, {...record, dates: []})
    problems.get(record.slug).dates.push(record.date)
  }
  const intervals = [1, 3, 7, 14, 30]
  for (const problem of problems.values()) {
    problem.dates.sort()
    const next = new Date(problem.dates.at(-1) + 'T12:00:00')
    const key = JSON.stringify([user, problem.slug, problem.dates.at(-1)])
    problem.auto = records['retry:' + key] ? 'Hard' : 'Normal'
    problem.rating = records['rating:' + key] || problem.auto
    const base = intervals[Math.min(problem.dates.length, intervals.length) - 1]
    problem.interval = problem.rating === 'Hard' ? Math.min(3, Math.ceil(base / 3))
      : problem.rating === 'Easy' ? base * 2 : base
    next.setDate(next.getDate() + problem.interval)
    problem.due = day(next)
  }
  return [...problems.values()].sort((a,b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title))
}

function dailyPlan(queue, today, previous) {
  const slots = []
  for (const slot of previous?.slots || []) {
    const p = queue.find(p => p.slug === slot.slug)
    if (!p) continue
    // A completed slot still takes up today's capacity.
    if (previous.date === today || !p.dates.some(d => d >= previous.date && d < today)) {
      slots.push({...slot, carried: slot.carried || previous.date !== today})
    }
  }
  const candidates = queue.filter(p => p.due <= today && !slots.some(s => s.slug === p.slug))
  function priority(p) {
    const overdue = (Date.parse(today) - Date.parse(p.due)) / 86400000
    return overdue / p.interval + (p.rating === 'Hard' ? 2 : 0)
  }
  candidates.sort((a,b) => priority(b) - priority(a))
  for (const p of candidates.slice(0, 2 - slots.length)) {
    slots.push({slug:p.slug, carried:false})
  }
  return {date:today, slots}
}
