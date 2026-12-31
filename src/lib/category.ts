import type { Course, CourseCategory, TaskCategory } from '../types'

export const courseCategories: CourseCategory[] = ['Course', 'Field Trip']
export const taskCategories: TaskCategory[] = ['General Admin', 'Course Preparation']
export const sessionActivityTypes = ['Lecture', 'Tutorial', 'Workshop', 'Meeting', 'Office Hours', 'Field Trip', 'Other'] as const

export type CanonicalTaskCategory = 'General Admin' | 'Course Preparation'

export function normaliseTaskCategory(category: TaskCategory | string): CanonicalTaskCategory {
  if (category === 'Workshop' || category === 'Field Trip' || category === 'Course Preparation') return 'Course Preparation'
  return 'General Admin'
}

export function taskCategoryLabel(category: TaskCategory | string): string {
  return normaliseTaskCategory(category) === 'Course Preparation' ? 'Course Preparation · 课程准备（course oriented）' : 'General Admin · 综合行政（无关课程）'
}

export function taskCategoryMatches(category: TaskCategory, filter: TaskCategory): boolean {
  return normaliseTaskCategory(category) === normaliseTaskCategory(filter)
}

export function categorySlug(value: string): string {
  return value.toLowerCase().replaceAll(' ', '-')
}

export function courseCategory(course?: Course): CourseCategory {
  return course?.category ?? 'Course'
}
