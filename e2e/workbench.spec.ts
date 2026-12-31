import {test, expect, type Page} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const offline = pathToFileURL(resolve('TA-Workbench.html')).href
async function addTerm(page: Page) {
  await page.getByRole('button',{name:'New semester'}).click()
  await page.getByLabel('Semester name').fill('Studio term')
  await page.getByLabel('Start date',{exact:true}).fill('2030-04-01')
  await page.getByLabel('End date',{exact:true}).fill('2030-06-30')
  await page.getByLabel('Set as current semester').check()
  await page.getByRole('button',{name:'Save semester'}).click()
  await expect(page.getByRole('heading',{name:'Studio term'})).toBeVisible()
}
async function addCourse(page: Page) {
  await page.locator('.toolbar__action').click()
  await page.getByLabel('Course code').fill('ART101')
  await page.getByLabel('Course name').fill('Field Drawing')
  await page.getByRole('button',{name:'Save course'}).click()
  await expect(page.getByRole('heading',{name:'Field Drawing'})).toBeVisible()
}
async function select(page: Page, field: string, option: RegExp) {
  await page.locator('label').filter({hasText:new RegExp('^'+field)}).locator('.dropdown-select__trigger').click()
  await page.getByRole('option',{name:option}).click()
}
async function backup(page: Page) {
  const pending=page.waitForEvent('download')
  await page.getByRole('button',{name:'Download JSON backup'}).click()
  const file=await pending
  return JSON.parse(await readFile(await file.path(),'utf8'))
}

for(const [name, start] of [['web','/'],['offline',offline]]) {
  test(name+' starts empty and retains new data across reloads',async({page})=>{
    await page.goto(start)
    await expect(page.getByText('Create your first semester')).toBeVisible()
    await page.getByRole('link',{name:'Go to settings'}).click()
    const first=await backup(page)
    for(const table of ['semesters','teachers','courses','course_teachers','sessions','tasks','task_updates','resources'])
      expect(first[table]).toEqual([])
    await addTerm(page)
    await page.getByRole('link',{name:'Courses',exact:true}).click()
    await addCourse(page)
    await page.reload()
    await expect(page.getByRole('heading',{name:'Field Drawing'})).toBeVisible()
    await page.getByRole('link',{name:'Settings',exact:true}).click()
    const saved=await backup(page)
    expect(saved.courses[0].semester_id).toEqual(saved.semesters[0].id)
    const csv=page.waitForEvent('download')
    await page.getByRole('button',{name:'courses CSV',exact:true}).click()
    expect(await readFile(await (await csv).path(),'utf8')).toContain('Field Drawing')
    if(name==='offline'){
      await page.locator('input[type=file]').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(first))})
      const automatic=page.waitForEvent('download')
      await page.getByRole('button',{name:'Restore and replace data'}).click()
      await automatic
      await expect(page.getByText(/Restore complete/)).toBeVisible()
      expect((await backup(page)).courses).toEqual([])
    }
  })
}

test('course staff, month calendar, session editing and deletion',async({page})=>{
  await page.goto('/settings')
  await addTerm(page)
  await page.getByRole('button',{name:'Add instructor'}).click()
  await page.getByLabel('Name',{exact:true}).fill('Example Teacher')
  await page.getByRole('button',{name:'Save instructor'}).click()
  await expect(page.getByText('Example Teacher').first()).toBeVisible()
  await page.goto('/courses')
  await addCourse(page)
  await page.getByRole('link',{name:'Field Drawing'}).click()
  await select(page,'Instructor',/Example Teacher/)
  await select(page,'Role',/Coordinator/)
  await page.getByRole('button',{name:'Assign role'}).click()
  await expect(page.locator('.relation-list')).toContainText('Example Teacher')
  await page.goto('/schedule')
  await page.getByRole('button',{name:'Month',exact:true}).click()
  await page.getByRole('button',{name:'Add session on 2030-04-08'}).click()
  await page.getByLabel('Session title').fill('Studio critique')
  await select(page,'Session type',/Workshop/)
  await page.getByRole('button',{name:'Save session'}).click()
  await page.getByRole('link',{name:/Studio critique/}).click()
  await page.getByRole('button',{name:'Edit session'}).click()
  await page.getByLabel('Session title').fill('Group critique')
  await page.getByRole('button',{name:'Save session'}).click()
  await expect(page.getByRole('heading',{name:'Group critique'})).toBeVisible()
  page.once('dialog',dialog=>void dialog.accept())
  await page.getByRole('button',{name:'Delete session'}).click()
  await expect(page).toHaveURL(/\/schedule$/)
  await expect(page.getByRole('link',{name:/Group critique/})).toHaveCount(0)
})

test('task history, status groups, filtering and missing resources',async({page})=>{
  await page.goto('/settings')
  await addTerm(page)
  await page.goto('/tasks?new=1')
  await page.getByLabel('Task name').fill('Check sketchbooks')
  await page.getByRole('button',{name:'Save task'}).click()
  await page.getByRole('link',{name:/Check sketchbooks/}).click()
  await page.getByLabel('Progress note').fill('Asked for a reply')
  await select(page,'New status',/Waiting/)
  await page.getByLabel('Who are you waiting for?').fill('Teacher')
  await page.getByRole('button',{name:'Save update'}).click()
  await expect(page.locator('.timeline-item').first()).toContainText('Asked for a reply')
  await page.goto('/')
  await page.getByRole('link',{name:/Show waiting tasks/}).click()
  await expect(page.getByRole('heading',{name:'Check sketchbooks'})).toBeVisible()
  await page.getByRole('button',{name:'Sort by'}).click()
  await page.getByRole('option',{name:/Priority/}).click()
  await page.goto('/resources?new=1')
  await page.getByLabel('Resource name').fill('Drawing guide')
  await page.getByRole('button',{name:'Save resource'}).click()
  await expect(page.getByRole('heading',{name:'Drawing guide'})).toBeVisible()
  await page.goto('/')
  await expect(page.locator('.resource-attention-panel')).toContainText('Drawing guide')
  await page.goto('/settings')
  const saved=await backup(page)
  expect(saved.task_updates[0].task_id).toEqual(saved.tasks[0].id)
  expect(saved.resources[0].status).toBe('Missing')
})

test('mobile navigation and adding a dated task to the calendar',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.goto('/settings')
  await addTerm(page)
  await page.goto('/tasks?new=1')
  await page.getByLabel('Task name').fill('Return materials')
  await page.getByLabel('Date only').check()
  await page.getByLabel('Due date (optional)').fill('2030-04-04')
  await page.getByLabel('Show deadline on calendar').check()
  await page.getByRole('button',{name:'Save task'}).click()
  await expect(page.getByRole('link',{name:/Return materials/})).toBeVisible()
  await page.goto('/schedule')
  await page.getByRole('link',{name:/Return materials/}).click()
  await expect(page.getByRole('heading',{name:'Return materials'})).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
})

test('English workspace navigation stays accessible on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(offline)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-GB')
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await addTerm(page)
  for (const name of ['Dashboard', 'Courses', 'Schedule', 'Tasks', 'Resources', 'Settings']) {
    await page.evaluate(() => window.scrollTo(0, 0))
    const link = page.getByRole('link', { name, exact: true })
    await expect(link).toBeInViewport({ ratio: 0.99 })
    await link.click()
    await expect(link).toHaveAttribute('aria-current', 'page')
    await expect(page.locator('main h1')).toBeVisible()
    await page.screenshot({path: test.info().outputPath(name + "-mobile.jpg"), quality: 84})
    await expect(page.locator('body')).not.toContainText(/\p{Script=Han}/u)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), name).toBeLessThanOrEqual(0)
  }
})
