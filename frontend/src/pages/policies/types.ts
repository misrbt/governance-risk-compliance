export type PolicyType = 'POLICY' | 'MEMORANDUM' | 'CIRCULAR'
export type PolicyStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
export type PolicyTargetScope = 'ALL' | 'SPECIFIC'

export interface PolicyAttachment {
  id: number
  fileName: string
  fileSize: number | null
  mimeType: string | null
  uploadedAt: string
}

export interface PolicyTargetRef {
  id: number
  department: { id: number; name: string } | null
  branch: { id: number; branchName: string } | null
}

export interface Policy {
  id: number
  title: string
  description: string | null
  type: PolicyType
  category: string | null
  memoNumber: string | null
  memoDate: string | null
  publishDate: string | null
  descriptionImageUrl: string | null
  version: number
  groupId: number
  status: PolicyStatus
  targetScope: PolicyTargetScope
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  createdBy: { id: number; fullName: string }
  targets: PolicyTargetRef[]
  attachments: PolicyAttachment[]
  _count: { acknowledgements: number }
  myAcknowledgedAt: string | null
  needsMyAcknowledgement: boolean
}
