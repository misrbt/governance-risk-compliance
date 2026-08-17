export type FindingOwnerTeam = 'AUDIT' | 'COMPLIANCE'
export type FindingStatus = 'PENDING' | 'COMPLIED' | 'VERIFIED_COMPLIANCE'
export type ReviewVerdict = 'VERIFIED_COMPLIANCE' | 'NOT_ACCEPTABLE'
export type ResponseStatus = 'COMPLIED' | 'IN_PROGRESS' | 'NOT_APPLICABLE'
export type FindingTargetType = 'DEPARTMENT' | 'BRANCH' | 'POSITION' | 'USER' | 'ORGANIZATION'

export interface FindingTarget {
  type: FindingTargetType
  refId: number | null
  label: string
}

export interface FindingResponseAttachment {
  id: number
  fileName: string
  fileSize: number | null
  mimeType: string | null
  uploadedAt: string
}

export interface FindingReview {
  id: number
  verdict: ReviewVerdict
  note: string
  createdAt: string
  reviewedBy: { id: number; fullName: string }
}

export interface FindingResponse {
  id: number
  note: string
  targetComplianceDate: string | null
  responseStatus: ResponseStatus
  createdAt: string
  submittedBy: { id: number; fullName: string }
  attachments: FindingResponseAttachment[]
  review: FindingReview | null
}

export interface FindingAssignee {
  id: number
  status: FindingStatus
  user: { id: number; fullName: string }
  responses: FindingResponse[]
}

export interface FindingAssigneeSummary {
  total: number
  verified: number
}

export interface Finding {
  id: number
  code: string
  description: string
  recommendation: string
  deadline: string | null
  ownerTeam: FindingOwnerTeam
  status: FindingStatus
  target: FindingTarget
  createdAt: string
  updatedAt: string
  branch: { id: number; branchName: string } | null
  policy: { id: number; title: string } | null
  assignedOfficer: { id: number; fullName: string }
  createdBy: { id: number; fullName: string }
  assignees: FindingAssignee[]
}

export interface FindingListItem {
  id: number
  code: string
  description: string
  recommendation: string
  deadline: string | null
  ownerTeam: FindingOwnerTeam
  status: FindingStatus
  target: FindingTarget
  createdAt: string
  updatedAt: string
  branch: { id: number; branchName: string } | null
  policy: { id: number; title: string } | null
  assignedOfficer: { id: number; fullName: string }
  createdBy: { id: number; fullName: string }
  assigneeSummary: FindingAssigneeSummary
}

export interface PersonnelOption {
  id: number
  fullName: string
  branch: { id: number; branchName: string } | null
}

export interface OfficerOption {
  id: number
  fullName: string
}
