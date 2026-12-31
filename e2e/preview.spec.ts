import {test, expect} from '@playwright/test'

// Only the temporary Playwright profile receives these fictional records.
test('preview a complete teaching week with fictional records', async({page}, info)=>{
  await page.setViewportSize({width:1440,height:930})
  await page.clock.setFixedTime(new Date('2030-04-02T01:00:00Z'))
  await page.goto('/')
  await expect(page.getByText('Create your first semester')).toBeVisible()
  await page.screenshot({path:info.outputPath('empty.jpg'),quality:86})
  const stamp='2030-04-01T03:00:00Z'
  const record={created_at:stamp,updated_at:stamp}
  const semester={...record,id:'term',name:'Example Studio · Spring 2030',start_date:'2030-04-01',end_date:'2030-06-30',is_current:true,status:'Active'}
  const course={...record,id:'drawing',semester_id:'term',code:'ART101',name:'Field Drawing',status:'Active'}
  const sessions=['Sketching the riverfront','Colour and shade','Outdoor drawing workshop','Group review'].map((topic,i)=>({
    ...record,id:'class-'+i,course_id:'drawing',topic,activity_type:['Lecture','Tutorial','Workshop','Meeting'][i],
    start_at:'2030-04-0'+(i+2)+'T03:00:00Z',end_at:'2030-04-0'+(i+2)+'T04:00:00Z',venue:'Studio '+(i+1),status:i===2?'Tentative':'Confirmed'
  }))
  const tasks=['Review sketchbook list','Print field maps','Confirm field trip brief','Prepare workshop kits','Check access to studio'].map((title,i)=>({
    ...record,id:'task-'+i,semester_id:'term',course_id:'drawing',title,category:'Course Preparation',priority:'Medium',
    status:['Inbox','In Progress','Waiting','Not Started','Waiting'][i],due_at:i===4?undefined:'2030-04-0'+(i+1)+'T07:00:00Z',
    next_action:'Check materials',current_progress:'Draft ready',waiting_for:'Studio lead'
  }))
  const data={schema_version:1,exported_at:stamp,semesters:[semester],courses:[course],teachers:[],course_teachers:[],
    sessions,tasks,task_updates:[],resources:[{...record,id:'guide',semester_id:'term',course_id:'drawing',name:'Workshop guide',resource_type:'Document',status:'Missing',is_sensitive:false}]}
  await page.goto('/settings')
  await page.locator('input[type=file]').setInputFiles({name:'fictional.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
  await page.getByRole('button',{name:'Restore and replace data'}).click()
  await expect(page.getByText(/Restore complete/)).toBeVisible()
  await page.goto('/')
  await expect(page.locator('.resource-attention-panel')).toContainText('Workshop guide')
  await expect(page.getByText('Confirm field trip brief').first()).toBeVisible()
  await page.screenshot({path:info.outputPath('dashboard.jpg'),quality:86})
  await page.goto('/schedule')
  await expect(page.locator('.calendar-grid')).toContainText('Outdoor drawing workshop')
  await page.screenshot({path:info.outputPath('calendar.jpg'),quality:86})
})
