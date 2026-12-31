import {test, expect, type Page} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const offline = pathToFileURL(resolve('TA-Workbench.html')).href
async function addTerm(page: Page) {
  await page.getByRole('button',{name:'新建学期'}).click()
  await page.getByLabel('学期名称').fill('Studio term')
  await page.getByLabel('开始日期',{exact:true}).fill('2030-04-01')
  await page.getByLabel('结束日期',{exact:true}).fill('2030-06-30')
  await page.getByLabel('设为当前学期').check()
  await page.getByRole('button',{name:'保存学期'}).click()
  await expect(page.getByRole('heading',{name:'Studio term'})).toBeVisible()
}
async function addCourse(page: Page) {
  await page.locator('.toolbar__action').click()
  await page.getByLabel('课程代码').fill('ART101')
  await page.getByLabel('课程名称').fill('Field Drawing')
  await page.getByRole('button',{name:'保存课程'}).click()
  await expect(page.getByRole('heading',{name:'Field Drawing'})).toBeVisible()
}
async function select(page: Page, field: string, option: RegExp) {
  await page.locator('label').filter({hasText:new RegExp('^'+field)}).locator('.dropdown-select__trigger').click()
  await page.getByRole('option',{name:option}).click()
}
async function backup(page: Page) {
  const pending=page.waitForEvent('download')
  await page.getByRole('button',{name:'下载 JSON 备份'}).click()
  const file=await pending
  return JSON.parse(await readFile(await file.path(),'utf8'))
}

for(const [name, start] of [['web','/'],['offline',offline]]) {
  test(name+' starts empty and retains new data across reloads',async({page})=>{
    await page.goto(start)
    await expect(page.getByText('先建立你的第一个学期')).toBeVisible()
    await page.getByRole('link',{name:'前往设置'}).click()
    const first=await backup(page)
    for(const table of ['semesters','teachers','courses','course_teachers','sessions','tasks','task_updates','resources'])
      expect(first[table]).toEqual([])
    await addTerm(page)
    await page.getByRole('link',{name:'课程',exact:true}).click()
    await addCourse(page)
    await page.reload()
    await expect(page.getByRole('heading',{name:'Field Drawing'})).toBeVisible()
    await page.getByRole('link',{name:'设置',exact:true}).click()
    const saved=await backup(page)
    expect(saved.courses[0].semester_id).toEqual(saved.semesters[0].id)
    const csv=page.waitForEvent('download')
    await page.getByRole('button',{name:'courses CSV',exact:true}).click()
    expect(await readFile(await (await csv).path(),'utf8')).toContain('Field Drawing')
    if(name==='offline'){
      await page.locator('input[type=file]').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(first))})
      const automatic=page.waitForEvent('download')
      await page.getByRole('button',{name:'确认恢复并替换'}).click()
      await automatic
      await expect(page.getByText(/恢复完成/)).toBeVisible()
      expect((await backup(page)).courses).toEqual([])
    }
  })
}

test('course staff, month calendar, session editing and deletion',async({page})=>{
  await page.goto('/settings')
  await addTerm(page)
  await page.getByRole('button',{name:'添加教师'}).click()
  await page.getByLabel('姓名').fill('Example Teacher')
  await page.getByRole('button',{name:'保存教师'}).click()
  await expect(page.getByText('Example Teacher').first()).toBeVisible()
  await page.goto('/courses')
  await addCourse(page)
  await page.getByRole('link',{name:'Field Drawing'}).click()
  await select(page,'教师',/Example Teacher/)
  await select(page,'角色',/Coordinator/)
  await page.getByRole('button',{name:'添加关联'}).click()
  await expect(page.locator('.relation-list')).toContainText('Example Teacher')
  await page.goto('/schedule')
  await page.getByRole('button',{name:'月',exact:true}).click()
  await page.getByRole('button',{name:'在 2030-04-08 添加活动'}).click()
  await page.getByLabel('活动主题').fill('Studio critique')
  await select(page,'活动类型',/Workshop/)
  await page.getByRole('button',{name:'保存活动'}).click()
  await page.getByRole('link',{name:/Studio critique/}).click()
  await page.getByRole('button',{name:'编辑活动'}).click()
  await page.getByLabel('活动主题').fill('Group critique')
  await page.getByRole('button',{name:'保存活动'}).click()
  await expect(page.getByRole('heading',{name:'Group critique'})).toBeVisible()
  page.once('dialog',dialog=>void dialog.accept())
  await page.getByRole('button',{name:'删除活动'}).click()
  await expect(page).toHaveURL(/\/schedule$/)
  await expect(page.getByRole('link',{name:/Group critique/})).toHaveCount(0)
})

test('task history, status groups, filtering and missing resources',async({page})=>{
  await page.goto('/settings')
  await addTerm(page)
  await page.goto('/tasks?new=1')
  await page.getByLabel('任务名称').fill('Check sketchbooks')
  await page.getByRole('button',{name:'保存任务'}).click()
  await page.getByRole('link',{name:/Check sketchbooks/}).click()
  await page.getByLabel('进展内容').fill('Asked for a reply')
  await select(page,'保存后的状态',/Waiting/)
  await page.getByLabel('保存后的等待对象').fill('Teacher')
  await page.getByRole('button',{name:'保存进展'}).click()
  await expect(page.locator('.timeline-item').first()).toContainText('Asked for a reply')
  await page.goto('/')
  await page.getByRole('link',{name:/正在等待/}).click()
  await expect(page.getByRole('heading',{name:'Check sketchbooks'})).toBeVisible()
  await page.getByRole('button',{name:'排序'}).click()
  await page.getByRole('option',{name:/优先级/}).click()
  await page.goto('/resources?new=1')
  await page.getByLabel('资源名称').fill('Drawing guide')
  await page.getByRole('button',{name:'保存资源'}).click()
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
  await page.getByLabel('任务名称').fill('Return materials')
  await page.getByLabel('仅记录截止日期').check()
  await page.getByLabel('截止时间（可选）').fill('2030-04-04')
  await page.getByLabel('在日程显示截止日').check()
  await page.getByRole('button',{name:'保存任务'}).click()
  await expect(page.getByRole('link',{name:/Return materials/})).toBeVisible()
  await page.goto('/schedule')
  await page.getByRole('link',{name:/Return materials/}).click()
  await expect(page.getByRole('heading',{name:'Return materials'})).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
})
