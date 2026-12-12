import Lean.Data.Json

/-- Grants belong to a single user. A benefit may have several independent sources. -/
structure Grant where
  membership : String
  benefit : String
  deriving DecidableEq, Lean.ToJson, Lean.FromJson

def revoke (expired : String) (grants : List Grant) : List Grant :=
  grants.filter (fun g => g.membership != expired)

def hasAccess (grants : List Grant) (benefit : String) : Prop :=
  ∃ g ∈ grants, g.benefit = benefit

theorem preservesSharedBenefit (grants : List Grant) (expired surviving benefit : String)
    (different : surviving ≠ expired) (stillActive : (⟨surviving, benefit⟩ : Grant) ∈ grants) :
    hasAccess (revoke expired grants) benefit := by
  refine ⟨⟨surviving, benefit⟩, ?_, rfl⟩
  simp [revoke, stillActive, different]

theorem revokeIdempotent (grants : List Grant) (expired : String) :
    revoke expired (revoke expired grants) = revoke expired grants := by
  simp [revoke, List.filter_filter]

#print axioms preservesSharedBenefit
#print axioms revokeIdempotent
