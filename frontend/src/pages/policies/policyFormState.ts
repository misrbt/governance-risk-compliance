import type { PolicyTargetScope, PolicyType } from './types'

export type PolicyDescriptionMode = 'TEXT' | 'IMAGE'

export interface PolicyFormState {
  title: string
  descriptionMode: PolicyDescriptionMode
  description: string
  descriptionImageFile: File | null
  existingDescriptionImageUrl: string | null
  type: PolicyType
  category: string
  memoNumber: string
  memoDate: string
  publishDate: string
  targetScope: PolicyTargetScope
  targetDepartmentIds: number[]
  targetBranchIds: number[]
}

export const emptyPolicyForm: PolicyFormState = {
  title: '',
  descriptionMode: 'TEXT',
  description: '',
  descriptionImageFile: null,
  existingDescriptionImageUrl: null,
  type: 'POLICY',
  category: '',
  memoNumber: '',
  memoDate: '',
  publishDate: '',
  targetScope: 'ALL',
  targetDepartmentIds: [],
  targetBranchIds: [],
}
