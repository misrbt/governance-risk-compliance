export type FindingOwnerTeam = 'AUDIT' | 'COMPLIANCE'
export type FindingStatus = 'PENDING' | 'COMPLIED' | 'VERIFIED_COMPLIANCE'
export type ResponseComplianceStatus = 'PENDING' | 'COMPLIED'
export type ReviewVerdict = 'VERIFIED_COMPLIANCE' | 'NOT_ACCEPTABLE'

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
  targetComplianceDate: string
  complianceStatus: ResponseComplianceStatus
  createdAt: string
  submittedBy: { id: number; fullName: string }
  attachments: FindingResponseAttachment[]
  review: FindingReview | null
}

export interface Finding {
  id: number
  code: string
  description: string
  recommendation: string
  deadline: string
  ownerTeam: FindingOwnerTeam
  status: FindingStatus
  createdAt: string
  updatedAt: string
  branch: { id: number; branchName: string }
  personnel: { id: number; fullName: string }
  policy: { id: number; title: string } | null
  assignedOfficer: { id: number; fullName: string }
  createdBy: { id: number; fullName: string }
  responses: FindingResponse[]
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
